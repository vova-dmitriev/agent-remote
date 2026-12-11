import { CodedError, ErrorCode, HttpStatus } from '@protocol';
import type { JiraCredentials } from './credentials.js';

const TIMEOUT_MS = 10_000;

const refused = (status: number) => status === HttpStatus.Unauthorized || status === HttpStatus.Forbidden;

const sessionSchema = (value: unknown) => {
  const session = (value as { session?: { name?: unknown; value?: unknown } } | null)?.session;

  return typeof session?.name === 'string' && typeof session.value === 'string'
    ? `${session.name}=${session.value}`
    : undefined;
};

/**
 * Talks to the owner's Jira from the Mac: nginx Basic Auth on every request, Jira's form login once, and again once
 * when Jira forgets the session. The cookie stays in memory; credentials are read again for every login.
 */
export class JiraClient {
  private cookie: string | undefined;
  private signingIn: Promise<void> | undefined;

  constructor(
    private readonly settings: { url: string },
    private readonly credentials: () => Promise<JiraCredentials>,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  myself() {
    return this.get<{ name: string }>('/rest/api/2/myself');
  }

  async get<T>(path: string, query: Record<string, string> = {}): Promise<T> {
    const search = new URLSearchParams(query).toString();
    const response = await this.authorized(this.settings.url + path + (search ? '?' + search : ''));

    return (await response.json().catch(() => {
      throw new CodedError(ErrorCode.JIRA_UNAVAILABLE);
    })) as T;
  }

  /** An attachment's bytes, refused past `limit` without reading the rest; only from Jira's own host. */
  async bytes(url: string, limit: number): Promise<Buffer> {
    if (new URL(url).origin !== new URL(this.settings.url).origin) {
      throw new CodedError(ErrorCode.JIRA_UNAVAILABLE);
    }

    const response = await this.authorized(url);

    if (Number(response.headers.get('content-length') ?? 0) > limit) {
      await response.body?.cancel();
      throw new CodedError(ErrorCode.JIRA_ATTACHMENT_TOO_LARGE);
    }

    const chunks: Buffer[] = [];
    let size = 0;

    for await (const chunk of response.body ?? []) {
      size += chunk.length;

      if (size > limit) {
        throw new CodedError(ErrorCode.JIRA_ATTACHMENT_TOO_LARGE);
      }

      chunks.push(Buffer.from(chunk));
    }

    return Buffer.concat(chunks);
  }

  private async authorized(url: string): Promise<Response> {
    const secrets = await this.credentials();

    if (!this.cookie) {
      await this.signIn(secrets);
    }

    const used = this.cookie;
    let response = await this.request(url, secrets);

    if (response.status === HttpStatus.Unauthorized) {
      await response.body?.cancel();

      // Another request may already have signed in again; only a cookie this request was refused with is renewed.
      if (!this.cookie || this.cookie === used) {
        await this.signIn(secrets);
      }

      response = await this.request(url, secrets);
    }

    if (refused(response.status)) {
      await response.body?.cancel();
      this.cookie = undefined;
      throw new CodedError(ErrorCode.JIRA_AUTH_FAILED);
    }

    if (!response.ok) {
      await response.body?.cancel();
      throw new CodedError(ErrorCode.JIRA_UNAVAILABLE);
    }

    return response;
  }

  /** One form login shared by every request waiting on it: parallel reads of a cold board sign in once. */
  private signIn(secrets: JiraCredentials) {
    this.signingIn ??= this.login(secrets).finally(() => {
      this.signingIn = undefined;
    });

    return this.signingIn;
  }

  private async login(secrets: JiraCredentials) {
    this.cookie = undefined;

    const response = await this.send(this.settings.url + '/rest/auth/1/session', secrets, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: secrets.form_auth.username, password: secrets.form_auth.password }),
    });

    if (!response.ok) {
      await response.body?.cancel();
      throw new CodedError(
        refused(response.status) ? ErrorCode.JIRA_AUTH_FAILED : ErrorCode.JIRA_UNAVAILABLE,
      );
    }

    this.cookie = sessionSchema(await response.json().catch(() => null)); // ignore: a body without a session is refused below

    if (!this.cookie) {
      throw new CodedError(ErrorCode.JIRA_AUTH_FAILED);
    }
  }

  private request(url: string, secrets: JiraCredentials) {
    return this.send(url, secrets, { headers: this.cookie ? { cookie: this.cookie } : {} });
  }

  private async send(url: string, secrets: JiraCredentials, init: RequestInit): Promise<Response> {
    const { username, password } = secrets.basic_auth;
    const headers = new Headers(init.headers);

    headers.set('authorization', 'Basic ' + Buffer.from(`${username}:${password}`).toString('base64'));
    headers.set('accept', 'application/json');

    try {
      return await this.fetchImpl(url, {
        ...init,
        headers,
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new CodedError(ErrorCode.JIRA_UNAVAILABLE);
    }
  }
}
