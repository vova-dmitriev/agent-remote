import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { CodedError, ErrorCode } from '@protocol';

const account = z.object({ username: z.string().min(1), password: z.string().min(1) });

/** The ai-automation credentials file: nginx Basic Auth in front of Jira, then Jira's own form login. */
const credentialsSchema = z.object({ basic_auth: account, form_auth: account });

export type JiraCredentials = z.infer<typeof credentialsSchema>;

/** Reads the owner's Jira credentials from their file on this Mac; they never leave it. */
export async function readJiraCredentials(path: string): Promise<JiraCredentials> {
  try {
    const parsed = credentialsSchema.parse(JSON.parse(await readFile(path, 'utf8')));

    return { basic_auth: parsed.basic_auth, form_auth: parsed.form_auth };
  } catch {
    throw new CodedError(ErrorCode.JIRA_NOT_CONFIGURED);
  }
}
