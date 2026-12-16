import { expect, it } from 'vitest';
import { quoteMessage } from '@/pages/session/model/message/quote-message.js';

it('quotes every line and leaves an empty line for the reply', () => {
  expect(quoteMessage('a\nb', '')).toBe('> a\n> b\n\n');
});

it('keeps the existing draft after the quote', () => {
  expect(quoteMessage('a', 'draft')).toBe('> a\n\ndraft');
});

it('cuts a long message at 280 characters', () => {
  expect(quoteMessage('x'.repeat(300), '')).toBe('> ' + 'x'.repeat(280) + '…\n\n');
});

it('keeps a code fence and blank lines inside the quote', () => {
  expect(quoteMessage('```ts\ncode\n```\n\nend', '')).toBe('> ```ts\n> code\n> ```\n>\n> end\n\n');
});
