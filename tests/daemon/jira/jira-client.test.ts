import { createServer, type IncomingMessage, type Server } from 'node:http';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ErrorCode, errorCode, HttpStatus } from '@protocol';
import { jiraSettings } from '@daemon/config.js';
import { JiraClient } from '@daemon/jira/client.js';
import { readJiraCredentials } from '@daemon/jira/credentials.js';

const credentials = {
  basic_auth: { username: 'gate', password: 'gate-secret' },
  form_auth: { username: 'owner', password: 'owner-secret' },
};

const basic = 'Basic ' + Buffer.from('gate:gate-secret').toString('base64');

let server: Server;
let url: string;
let logins: number;
let expireNext: number;
let seen: IncomingMessage[];

const body = (request: IncomingMessage) =>
  new Promise<string>((resolve) => {
    let text = '';

    request.on('data', (chunk) => (text += chunk));
    request.on('end', () => resolve(text));
  });

beforeEach(async () => {
  logins = 0;
  expireNext = 0;
  seen = [];

  server = createServer(async (request, response) => {
    seen.push(request);

    if (request.headers.authorization !== basic) {
      return void response.writeHead(HttpStatus.Unauthorized).end();
    }

    if (request.url === '/rest/auth/1/session' && request.method === 'POST') {
      const login = JSON.parse(await body(request));

      if (login.username !== 'owner' || login.password !== 'owner-secret') {
        return void response.writeHead(HttpStatus.Unauthorized).end();
      }

      logins++;

      return void response.end(
        JSON.stringify({ session: { name: 'JSESSIONID', value: `cookie-${logins}` } }),
      );
    }

    if (request.headers.cookie !== `JSESSIONID=cookie-${logins}` || expireNext-- > 0) {
      return void response.writeHead(HttpStatus.Unauthorized).end();
    }

    if (request.url === '/rest/api/2/myself') {
      return void response.end(JSON.stringify({ name: 'owner' }));
    }

    if (request.url?.startsWith('/secure/attachment/')) {
      return void response.end(Buffer.alloc(2048, 1));
    }

    response.end(JSON.stringify({ path: request.url }));
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();

  url = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`;
});

afterEach(() => new Promise<void>((resolve) => server.close(() => resolve())));

const client = (secrets = credentials) => new JiraClient({ url }, async () => secrets);

const failure = (promise: Promise<unknown>) => promise.then(() => undefined, errorCode);

describe('JiraClient', () => {
  it('signs in once through the form and sends Basic Auth and the cookie on every request', async () => {
    const jira = client();

    expect(await jira.myself()).toEqual({ name: 'owner' });

    expect(await jira.get('/rest/agile/1.0/board/588/sprint', { state: 'active' })).toEqual({
      path: '/rest/agile/1.0/board/588/sprint?state=active',
    });

    expect(logins).toBe(1);
    expect(seen.every((request) => request.headers.authorization === basic)).toBe(true);
  });

  it('shares one sign-in between requests that start together on a cold client', async () => {
    const jira = client();

    const replies = await Promise.all([
      jira.myself(),
      jira.get('/rest/agile/1.0/board/588/configuration', {}),
      jira.get('/rest/agile/1.0/board/588/sprint', { state: 'active' }),
    ]);

    expect(replies).toHaveLength(3);
    expect(logins).toBe(1);
  });

  it('signs in again once when Jira forgets the session', async () => {
    const jira = client();

    await jira.myself();
    expireNext = 1;

    expect(await jira.myself()).toEqual({ name: 'owner' });
    expect(logins).toBe(2);
  });

  it('gives up with JIRA_AUTH_FAILED when the second sign-in is refused too', async () => {
    const jira = client();

    await jira.myself();
    expireNext = 5;

    expect(await failure(jira.myself())).toBe(ErrorCode.JIRA_AUTH_FAILED);
  });

  it('answers JIRA_AUTH_FAILED for wrong credentials', async () => {
    const wrong = { ...credentials, form_auth: { username: 'owner', password: 'nope' } };

    expect(await failure(client(wrong).myself())).toBe(ErrorCode.JIRA_AUTH_FAILED);
  });

  it('answers JIRA_UNAVAILABLE when Jira cannot be reached', async () => {
    const jira = new JiraClient({ url: 'http://127.0.0.1:1' }, async () => credentials);

    expect(await failure(jira.myself())).toBe(ErrorCode.JIRA_UNAVAILABLE);
  });

  it('reads an attachment within the limit and refuses a larger one', async () => {
    const jira = client();

    expect((await jira.bytes(`${url}/secure/attachment/1/a.png`, 4096)).length).toBe(2048);

    expect(await failure(jira.bytes(`${url}/secure/attachment/1/a.png`, 1024))).toBe(
      ErrorCode.JIRA_ATTACHMENT_TOO_LARGE,
    );
  });

  it('refuses to fetch bytes from another host', async () => {
    expect(await failure(client().bytes('http://example.invalid/a.png', 4096))).toBe(
      ErrorCode.JIRA_UNAVAILABLE,
    );
  });
});

describe('Jira credentials and settings', () => {
  it('reads the ai-automation credentials file', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'jira-'));
    const path = join(directory, 'auth.json');

    await writeFile(path, JSON.stringify(credentials));

    expect(await readJiraCredentials(path)).toEqual(credentials);
  });

  it('answers JIRA_NOT_CONFIGURED for a missing or malformed file', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'jira-'));
    const path = join(directory, 'auth.json');

    expect(await failure(readJiraCredentials(path))).toBe(ErrorCode.JIRA_NOT_CONFIGURED);
    await writeFile(path, '{"basic_auth":{}}');
    expect(await failure(readJiraCredentials(path))).toBe(ErrorCode.JIRA_NOT_CONFIGURED);
  });

  it('is configured only when the URL, the credentials file and the board are all set', () => {
    const env = {
      REMOTE_JIRA_URL: 'https://jira.test',
      REMOTE_JIRA_AUTH_FILE: '/x/auth.json',
      REMOTE_JIRA_BOARD: '588',
    };

    expect(jiraSettings(env)).toEqual({ url: 'https://jira.test', authFile: '/x/auth.json', board: 588 });
    expect(jiraSettings({ ...env, REMOTE_JIRA_BOARD: '' })).toBeUndefined();
    expect(jiraSettings({ ...env, REMOTE_JIRA_BOARD: 'x' })).toBeUndefined();
    expect(jiraSettings({ ...env, REMOTE_JIRA_URL: undefined })).toBeUndefined();
  });
});
