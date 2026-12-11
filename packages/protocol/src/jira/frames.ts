import { z } from 'zod';
import { FrameType } from '../connection/values.js';
import { ErrorCode } from '../errors/error-codes.js';
import { jiraReplySchema, jiraRequestSchema } from './schemas.js';

export const jiraRequestFrameSchema = z.strictObject({
  type: z.literal(FrameType.JiraRequest),
  requestId: z.uuid(),
  request: jiraRequestSchema,
});

export const jiraResultFrameSchema = z.strictObject({
  type: z.literal(FrameType.JiraResult),
  requestId: z.uuid(),
  reply: z.discriminatedUnion('ok', [
    z.strictObject({ ok: z.literal(true), jira: jiraReplySchema }),
    z.strictObject({ ok: z.literal(false), code: z.enum(ErrorCode) }),
  ]),
});
