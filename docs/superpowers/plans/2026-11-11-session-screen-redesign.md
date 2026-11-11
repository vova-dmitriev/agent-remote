# Session Screen Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the mini-app session screen after the reference screenshot: message cards with reply/speak/copy, a pill header with model/thinking, Panic and close buttons, and a composer with mode/context/effort chips, attach, voice input and a Send pill.

**Architecture:** Three parts, each shippable on its own. Part A is mini-app only. Part B carries effort, Claude context fill and permission-mode switching through protocol → daemon → relay → mini-app. Part C records audio in the mini-app, sends it to a new relay route, and the relay transcribes it with a whisper.cpp server running as a compose service on the VM.

**Tech Stack:** React + Tailwind v4 + shadcn (FSD), Vitest 5, Playwright, Storybook; NestJS relay; Node daemon; Zod protocol; whisper.cpp `whisper-server`.

**Spec:** the reference screenshot (attachment `a164309e…jpg`) plus the **Decisions** below, agreed with the owner on 2026-11-11.

## Decisions

- Brain button in the header = model / thinking switch (opens the existing `ModelDialog`).
- Panic = the existing interrupt action (`CommandActionType.Interrupt`). Close = `onBack`.
- Context chip: the ring shows fill (`usage.context.used / window`), and picking an option switches the window (`opus` ↔ `opus[1m]`) through the existing `/model` path.
- Mode chip ("Auto"): shows `session.permissionMode` and changes it.
- Effort chip: shows and changes reasoning effort through the existing `/effort` path.
- Voice: `MediaRecorder` in the mini-app → relay → local whisper.cpp on the VM. Audio is never stored.
- Reply = quote inserted into the draft as Markdown (`> …`). No protocol `replyTo`.
- Skipped: the composer's `⌄` button from the screenshot (meaning unknown, add once named).

## Global Constraints

- `apps/mini-app/AGENTS.md`: FSD layers, max 200 lines per file, max six non-index files per slice dir, one component per file, logic in `model/use-*.ts`, tokens only (no hardcoded colors), Lucide icons only, static `data-testid` from the slice's `config/test-ids.ts`, every reusable component gets a story, no assertions in `*.stories.*`.
- UI copy in `shared/lib/i18n/dictionaries` (en + ru; `ru.ts` must `satisfies Dictionary`).
- Owned vocab as `as const` objects + derived union types; wire vocab in `packages/protocol/src/<domain>/values.ts`.
- Any new daemon↔relay field or frame: bump `RELAY_PROTOCOL.Current` 17 → 18 once, add a `RelayProtocolFeature` entry, strip new fields for older relays in `snapshotForProtocol()`.
- Every relay route checks ownership; errors are `ErrorCode`s with an entry in `fault-status.ts` and mini-app text in `shared/lib/i18n/feedback.ts`.
- No commits unless the owner asks. Each task's last step runs the checks instead. Never store real chat content or audio in fixtures.
- Gates per task: `npm test`, plus `npm run check:frontend` for mini-app tasks, `npm run validate` at the end of each part.

## Review Focus

1. Replying to a long message containing a code fence or blank lines must yield a valid blockquote (every line prefixed `> `, cut at 280 chars with `…`) and keep the existing draft after it. Test in A2.
2. Mic denied, or the WebView has no `MediaRecorder` / `getUserMedia`: the mic button is hidden or shows `voiceDenied`, and the draft is untouched. Test in C3.
3. whisper down or slower than 60 s: the relay answers `TRANSCRIPTION_UNAVAILABLE`, the mic returns to idle and the draft is untouched. Test in C2.
4. Leaving the session or unmounting while recording: every `MediaStreamTrack` is stopped and the upload is aborted. Test in C3.
5. Mode target not reachable by cycling (e.g. bypass not enabled at launch): the daemon stops after `MAX_MODE_PRESSES = 6`, reports `PERMISSION_MODE_UNAVAILABLE` and sets `permissionMode` to what the screen actually shows. Test in B3.

---

# Part A: frontend only

### Task A1: Message card and footer actions

**Files:**
- Modify: `apps/mini-app/src/pages/session/ui/session-feed/message-bubble.tsx`
- Create: `apps/mini-app/src/pages/session/ui/session-feed/footer/message-footer.tsx` (+ `.stories.tsx`)
- Create: `apps/mini-app/src/pages/session/model/use-message-actions.ts`
- Modify: `apps/mini-app/src/pages/session/config/test-ids.ts`, `apps/mini-app/src/app/styles/tokens.css`, i18n `viewer.ts`
- Test: `tests/mini-app/pages/message-footer.test.ts`

**Interfaces:**
- Produces: `useMessageActions({ onReply }: { onReply: (message: HistoryMessage) => void }) → { copy(text: string): Promise<void>, speak(message: HistoryMessage): void, speaking: string | null, canSpeak: boolean, copies: number, reply: (message) => void }`
- Produces: `MessageFooter({ message, actions }: { message: HistoryMessage; actions: ReturnType<typeof useMessageActions> })`
- Produces: `SESSION_FEED_IDS.author`, `.footer`, `.reply`, `.speak`, `.copy`, `.copied`
- Produces: tokens `--color-message-agent`, `--color-message-user` (`color-mix` of `--color-primary` / `--color-danger` into `--color-surface`, with dark-mode values)

- [ ] **Step 1: Write failing test** `message-footer renders author, time and three actions`: render `MessageBubble` for an assistant message and a user message via `renderToStaticMarkup` (pattern: `apps/mini-app/tests/user-input-render.test.ts`). Assert that the HTML contains `data-testid="${SESSION_FEED_IDS.author}"` with the agent name / `You`, `SESSION_FEED_IDS.time` for **both** roles, and `.reply`, `.copy`. Add a case: with `canSpeak: false`, the HTML lacks `.speak`.
- [ ] **Step 2: Run** `npx vitest run tests/mini-app/pages/message-footer.test.ts`. Expected: FAIL (ids not defined).
- [ ] **Step 3: Implement.** Card on both roles: full width, `rounded-[20px]`, `bg-message-agent` / `bg-message-user`, author label on top (`text-primary` for user, `text-danger` for agent). Footer row: time on the left, then icon buttons `Reply`, `Volume2` (toggles to `VolumeX` while `speaking === message.id`), `Copy`. `speak` uses `speechSynthesis.speak(new SpeechSynthesisUtterance(text))` with `lang` from the app language, and `speechSynthesis.cancel()` before a new one or on toggle. `canSpeak = "speechSynthesis" in window`. `copy` = `navigator.clipboard?.writeText` + `copies++` for a `Toast` (same as `session-menu.tsx:58`). Tool lines keep their current render.
- [ ] **Step 4: Run** the test. Expected: PASS. Add stories (agent, user, pending echo) and run `npm run check:frontend`.

### Task A2: Reply as quote

**Files:**
- Create: `apps/mini-app/src/pages/session/lib/quote-message.ts`
- Modify: `apps/mini-app/src/pages/session/ui/session-page.tsx`, `session-feed/session-feed.tsx`, `session-feed/content/feed-content.tsx` (thread `onReply`)
- Modify: `apps/mini-app/src/shared/ui/markdown` blockquote style (card: `border-l-2 border-primary bg-highlight-subtle rounded-[12px] px-[12px] py-[8px]`)
- Test: `tests/mini-app/pages/quote-message.test.ts`

**Interfaces:**
- Produces: `quoteMessage(text: string, draft: string): string`
- Consumes: `controller.setPrompt(text)`, `controller.drafts.get(sessionId)` (`features/send-command/model/use-session-drafts.ts:42,65`)

- [ ] **Step 1: Write failing tests:**
```ts
expect(quoteMessage("a\nb", "")).toBe("> a\n> b\n\n")
expect(quoteMessage("a", "draft")).toBe("> a\n\ndraft")
expect(quoteMessage("x".repeat(300), "")).toBe("> " + "x".repeat(280) + "…\n\n")
expect(quoteMessage("```ts\ncode\n```\n\nend", "")).toBe("> ```ts\n> code\n> ```\n>\n> end\n\n")
```
- [ ] **Step 2: Run.** Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `quoteMessage`. It cuts at 280 chars before prefixing; an empty line becomes `>`. In `SessionPage`, `onReply = (m) => { controller.setPrompt(quoteMessage(m.text, controller.drafts.get(session.id) ?? "")); focus prompt }`. Focus via `document.getElementById("prompt")?.focus()`.
- [ ] **Step 4: Run** the tests, then `npm run check:frontend`. Expected: PASS.

### Task A3: Pill header with model, Panic and close

**Files:**
- Create: `apps/mini-app/src/pages/session/ui/header/session-header.tsx` (+ story), moving the header JSX out of `session-page.tsx:67-117`
- Create: `apps/mini-app/src/features/send-command/ui/session-actions/interrupt-button.tsx`; export it from `features/send-command/index.ts`
- Create: `apps/mini-app/src/features/switch-model/ui/model-button.tsx` (brain = Lucide `Brain`); export from `features/switch-model/index.ts`
- Modify: `apps/mini-app/src/pages/session/ui/header/session-menu.tsx` (adds search + rules items, drops the dialog it now shares)
- Test: `tests/mini-app/pages/session-header.test.ts`

**Interfaces:**
- Produces: `interruptDisabled(controller, session, connection, deviceStatus): boolean` in `features/send-command/lib/interrupt.ts`, used by both `SessionActions` and `InterruptButton`
- Produces: `InterruptButton({ session, controller, connection, deviceStatus })`, test id `COMMAND_IDS.panic`
- Produces: `ModelButton({ session, switchModel, disabled })`, which owns `choosing` state and renders `ModelDialog`; test id `SWITCH_MODEL_IDS.button`
- Produces: `SESSION_PAGE_IDS.close`, `.pill`

- [ ] **Step 1: Write failing test.** Render `SessionHeader` with an interrupt-capable running session. Assert `.pill` contains `.title`, and that `COMMAND_IDS.panic`, `SWITCH_MODEL_IDS.button` and `SESSION_PAGE_IDS.close` are present. With `session.capabilities.interrupt = false`, `panic` is absent. With `status = Ended`, `panic` has `disabled`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Layout: `[pill: title · status dot · ⋯ menu] [Brain] [Panic] [✕]`. The pill is `rounded-full bg-surface shadow-sm`, round buttons `size-[44px] rounded-full`, Panic `text-danger bg-danger/10`. `ChatSearchButton` and `SessionRulesBadge` become menu items. The `updatedAt` + `RateLimits` row stays under the header. `ArrowLeft` is replaced by `X` on the right. Keep `showBack=false` hiding close (desktop).
- [ ] **Step 4: Run** the test. Update e2e specs that used `SESSION_PAGE_IDS.back` (`rg "SESSION_PAGE_IDS.back" tests/e2e`) and run `npm run check:frontend`. Expected: PASS.

### Task A4: Composer layout

**Files:**
- Modify: `apps/mini-app/src/features/send-command/ui/composer/prompt.tsx` (`+` inside the frame on the left, mic slot, Send pill)
- Create: `apps/mini-app/src/features/send-command/ui/composer/chips-row.tsx` (`≡` = existing `SessionActions` trigger; chip slots filled in Part B)
- Modify: `apps/mini-app/src/features/send-command/ui/session-composer.tsx`, `config/test-ids.ts`
- Test: `tests/mini-app/composer/composer-layout.test.ts`

**Interfaces:**
- Produces: `ChipsRow({ children }: PropsWithChildren)`, test id `COMMAND_IDS.chips`
- Produces: `ComposerPrompt` prop `voice?: ReactNode` (slot rendered before Send; Part C fills it)

- [ ] **Step 1: Write failing test.** Render `SessionComposer`. Assert `COMMAND_IDS.chips` comes before `COMMAND_IDS.promptFrame` in the HTML, and that `COMMAND_IDS.send` contains the text `Send` (en) / `Отправить` (ru).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Send is a pill (`rounded-full px-[16px] bg-danger/10 text-danger`, label `t("send")`), centered vertically in a frame `rounded-[28px]`. `AttachmentPicker` uses Lucide `Plus`. Chips: `h-[36px] rounded-full bg-surface shadow-xs`.
- [ ] **Step 4: Run** the test, then `npm run check:frontend` and `npm run validate`. Expected: PASS. **Part A shippable.**

---

# Part B: chips data (protocol, daemon, relay)

### Task B0: Spike — verify Claude Code behaviour on the VM (no code shipped)

Record the findings in `docs/research/2026-11-claude-mode-context.md`. Later tasks pin values from it.

- [ ] **Step 1:** In a PTY-wrapped and in a cmux Claude session on the VM, press Shift+Tab repeatedly. Record the cycle order and the exact footer text per mode (e.g. `⏵⏵ accept edits on`, `⏸ plan mode on`). Check which modes appear with and without bypass enabled at launch.
- [ ] **Step 2:** Check whether `cmux send-key --force <key>` accepts a Shift+Tab key name (`cmux send-key --help`), and record the name.
- [ ] **Step 3:** Check `/model opus[1m]` and `/model sonnet[1m]` on the VM's account. Record which work, and the model id the `Stop` hook then reports in `hook.model`.
- [ ] **Step 4:** From one real transcript, confirm that the context the `/context` command shows equals `input_tokens + cache_read_input_tokens + cache_creation_input_tokens` of the last assistant row. Record the window size per model id.

Exit criterion: each of the four questions has a measured answer. If Step 1 shows the mode cannot be read from the screen, stop B3 and report back.

### Task B1: Protocol — effort, permission-mode vocab and frames

**Files:**
- Modify: `packages/protocol/src/session/values.ts`, `command-values.ts`, `schemas.ts`
- Modify: `packages/protocol/src/connection/protocol-version.ts`, `packages/protocol/src/errors/error-codes.ts`
- Modify: `apps/daemon/src/runtime/snapshot-compatibility.ts`
- Test: `tests/protocol/session-controls.test.ts`, `tests/daemon/runtime/snapshot-compatibility.test.ts`

**Interfaces:**
- Produces: `PermissionMode = { Default: 'default', AcceptEdits: 'acceptEdits', Plan: 'plan', Auto: 'auto', Bypass: 'bypassPermissions' } as const` (members confirmed by B0 Step 1), plus its type
- Produces: `sessionSchema.effort: z.enum(ReasoningEffort).optional()`
- Produces: `TerminalKey.ShiftTab: 'shift_tab'`
- Produces: `sessionPermissionModeSchema = z.strictObject({ mode: z.enum(PermissionMode), generation: id })`, frames `SessionPermissionMode { requestId, sessionId, mode }` / `SessionPermissionModeResult { requestId, mode }` (shape mirrors `SessionModel` at `schemas.ts:545` / `SessionModelResult` at `:462`)
- Produces: `RELAY_PROTOCOL.Current = 18`, `RelayProtocolFeature.SessionControls = 18`
- Produces: `ErrorCode.PERMISSION_MODE_UNAVAILABLE`, `TRANSCRIPTION_UNAVAILABLE`, `TRANSCRIPTION_FAILED` (Part C reuses the last two)

- [ ] **Step 1: Write failing tests.** Schema parses `{ effort: "high" }` on a session, rejects `{ mode: "yolo" }`. `snapshotForProtocol(snapshotWithEffort, 17)` has no `effort`, while with `18` it keeps it.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the additions above. Add `[TerminalKey.ShiftTab]: '\x1b[Z'` to `TERMINAL_KEY_BYTES` (`apps/daemon/src/code/pty-session-manager.ts:9`) and the B0 key name to `TERMINAL_KEYS` (`apps/daemon/src/cmux/client.ts:24`), because both records are exhaustive.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

### Task B2: Daemon — effort and Claude context on the snapshot

**Files:**
- Modify: `apps/daemon/src/monitor/monitor.ts` (add `setSessionEffort`), `apps/daemon/src/sessions/session-model.ts:60`, `apps/daemon/src/sessions/launch/launcher.ts`
- Modify: `apps/daemon/src/analytics/parsers/claude-usage.ts`, `apps/daemon/src/analytics/collector.ts:215`
- Modify: `apps/daemon/src/domain/claude.ts` (`ClaudeModelAlias` gains the `[1m]` ids B0 Step 3 proved; `ClaudeContextWindow` const from B0 Step 4)
- Test: `tests/daemon/sessions/session-model.test.ts`, `tests/daemon/analytics/usage-parsers.test.ts`

**Interfaces:**
- Produces: `monitor.setSessionEffort(id: string, effort: ReasoningEffort | undefined): void`
- Produces: `claudeContext(row: ClaudeUsageRow, model: string | undefined): { used: number; window: number }`

- [ ] **Step 1: Write failing tests.** (a) `switch(id, { model: "opus", effort: "high" })` calls `monitor.setSessionEffort(id, "high")`. (b) `claudeContext({ input: 10, cacheRead: 200, cacheCreation: 30, … }, "opus")` gives `{ used: 240, window: ClaudeContextWindow.Standard }`, and with `"opus[1m]"` the window is `ClaudeContextWindow.Extended`. (c) The collector stores a Claude context, so `usage.context` is no longer `null` (`analytics/report.ts:138`).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** The launcher also calls `setSessionEffort` when the launch choice has an effort. The collector keeps the last Claude row per session the same way it keeps Codex `contexts`.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

### Task B3: Daemon + relay — switch permission mode

**Files:**
- Create: `apps/daemon/src/sessions/permission-mode.ts`, `apps/daemon/src/sessions/screen-permission-mode.ts`
- Modify: `apps/daemon/src/runtime/relay-frame-router.ts:89` (route the new frame)
- Modify: `apps/server/src/sessions/sessions.controller.ts` (`@Put('permission-mode')` beside `@Put('model')` at :228), `apps/server/src/sessions/device-requests.ts` (`switchPermissionMode`), `apps/server/src/http/errors/fault-status.ts`
- Test: `tests/daemon/sessions/permission-mode.test.ts`, `tests/server/sessions/permission-mode.test.ts`

**Interfaces:**
- Produces: `screenPermissionMode(screen: string): PermissionMode | undefined`, matching footer strings copied verbatim from B0
- Produces: `monitor.setPermissionMode(id: string, mode: string): void` (same field the hook sets at `monitor.ts:277`)
- Produces: `SessionPermissionModeSwitch.switch(sessionId: string, mode: PermissionMode): Promise<PermissionMode>`
- Produces: `PUT /sessions/:id/permission-mode` body `sessionPermissionModeSchema`, gated by `RelayProtocolFeature.SessionControls` via `liveDevice(...)`

- [ ] **Step 1: Write failing tests.** Daemon, with fake adapter `readScreen` returning scripted screens: the target reached on the 2nd press means `terminalInput` was called twice with `{ key: ShiftTab }` and the result is the target. A target never shown means it throws `PERMISSION_MODE_UNAVAILABLE` after `MAX_MODE_PRESSES = 6` and calls `monitor.setPermissionMode(id, lastSeen)`. The current mode already equal to the target means 0 presses. Server: another user's session returns 404, and a device on protocol 17 returns `CAPABILITY_UNAVAILABLE`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Require `terminalInput` + `terminalSnapshot` capabilities and Idle/Running status, like `session-model.ts`. Each press is followed by polling `readScreen` in 250 ms steps for up to 1 s.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

### Task B4: Mini-app chips

**Files:**
- Create: `apps/mini-app/src/shared/ui/progress-ring/progress-ring.tsx` (+ story)
- Create: `apps/mini-app/src/features/switch-model/ui/chips/{effort-chip,context-chip}.tsx`, `apps/mini-app/src/features/switch-model/lib/context-variant.ts`
- Create: `apps/mini-app/src/features/switch-permission-mode/` (new slice: `index.ts`, `model/use-switch-permission-mode.ts`, `ui/mode-chip.tsx`, `config/test-ids.ts`)
- Modify: `apps/mini-app/src/shared/api/application-client.ts:47`, `app/api/transport/relay-operations.ts:144`, `app/api/desktop/operations.ts:53` (add `switchPermissionMode`)
- Modify: `apps/mini-app/src/features/switch-model/model/use-switch-model.ts` (effort read from `session.effort`, drop the local `choices` cache if knip reports it unused)
- Test: `tests/mini-app/features/context-variant.test.ts`, `tests/mini-app/features/composer-chips.test.ts`

**Interfaces:**
- Produces: `ProgressRing({ value }: { value: number })`, where value is clamped to 0..1 and rendered as an SVG circle using `stroke-danger`
- Produces: `contextVariant(model: string): ContextVariant` and `withContextVariant(model: string, v: ContextVariant): string`, with `ContextVariant = { Standard: 'standard', Extended: 'extended' } as const`
- Produces: `client.switchPermissionMode(sessionId: string, generation: string, mode: PermissionMode): Promise<PermissionMode>`

- [ ] **Step 1: Write failing tests.** `withContextVariant("opus", Extended) === "opus[1m]"`, `withContextVariant("opus[1m]", Standard) === "opus"`, and `contextVariant("haiku") === Standard`. Chips render: for a session with `permissionMode: "auto"`, `effort: "high"`, `usage.context: { used: 50_000, window: 200_000 }`, the HTML contains `Auto`, `High` and a ring with `data-value="0.25"`. If `usage.context` is null, the ring is not rendered.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Each chip is a `ChoiceDropdown` (`shared/ui/dropdown`). Context options are Standard / 1M, and only models with a `[1m]` alias get the 1M option. Effort options come from the session model's `efforts`. Mode options come from `PermissionMode`, disabled while `!capabilities.terminalInput`. Mount the chips in `ChipsRow` (A4).
- [ ] **Step 4: Run** the tests, then `npm run check:frontend` and `npm run validate`. Expected: PASS. **Part B shippable.**

---

# Part C: voice input

### Task C0: Spike — microphone in Telegram WebViews (no code shipped)

- [ ] **Step 1:** Deploy a story or a hidden debug route that calls `getUserMedia({ audio: true })` and records 3 s with `MediaRecorder`. Open it in Telegram iOS, Telegram Android and Telegram Desktop (macOS).
- [ ] **Step 2:** For each client, record in `docs/research/2026-11-telegram-microphone.md`: whether the permission prompt appears, whether recording works, and which `MediaRecorder.isTypeSupported` value is true out of `audio/webm;codecs=opus` and `audio/mp4`.

Exit criterion: a measured table per client. If iOS has no microphone, C3 still ships, with the mic hidden there.

### Task C1: whisper.cpp service on the VM

**Files:**
- Modify: `compose.vm.yml`, `compose.yml` (service `whisper`), `docs/vm-deploy.md`
- Modify: `apps/server/src/app/relay-config.ts` (`whisperUrl?: string`), `apps/server/src/main.ts` (`WHISPER_URL`)

- [ ] **Step 1:** Add a `whisper` service: the whisper.cpp server image pinned by digest (pick the digest by pulling it; follow `SECURITY.md`), the model `ggml-small.bin` in a named volume, the command `whisper-server --host 0.0.0.0 --port 8080 -m /models/ggml-small.bin --convert -l auto`, and no published port. Set `WHISPER_URL=http://whisper:8080` on `relay`.
- [ ] **Step 2: Verify on the VM.** Run `docker compose -f compose.vm.yml up -d whisper`, then `curl -F file=@sample-ru.ogg -F response_format=json http://whisper:8080/inference` from the relay container. Expected: JSON `{"text": …}` with the spoken words. Record the latency for a 10 s clip in `docs/vm-deploy.md`.

### Task C2: Relay transcription route

**Files:**
- Create: `apps/server/src/transcription/transcription.controller.ts`, `whisper-transcriber.ts`, `transcription.module.ts`
- Modify: `apps/server/src/app/relay.module.ts` (register; add `POST /transcriptions` to `RAW_BODY_ROUTES` at :39), `apps/server/src/auth/security.ts:78` (`RateLimitKey.Transcription`), `fault-status.ts`
- Test: `tests/server/transcription/transcription-http.test.ts` (pattern: `tests/server/attachments/attachment-http.test.ts`)

**Interfaces:**
- Produces: `POST /transcriptions`, raw body `audio/webm` or `audio/mp4`, `PrincipalGuard`, max `MAX_VOICE_BYTES = 5 * 1024 * 1024`, 20 per minute per user. Response `{ text: string }`.
- Produces: `WhisperTranscriber.transcribe(audio: Buffer, contentType: string, signal: AbortSignal): Promise<string>`, which POSTs multipart `file` to `${whisperUrl}/inference` with a 60 s timeout, using an injectable `fetch` like `notifications/worker.ts`.

- [ ] **Step 1: Write failing tests** with a fake fetcher: (a) a valid owner request returns `200 { text: "привет" }`. (b) No bearer returns 401. (c) `content-type: text/plain` returns `INVALID_REQUEST`. (d) A body over `MAX_VOICE_BYTES` returns 413. (e) A fetcher that throws or exceeds the timeout returns `TRANSCRIPTION_UNAVAILABLE`. (f) Whisper returning 500 returns `TRANSCRIPTION_FAILED`. (g) `whisperUrl` unset returns `TRANSCRIPTION_UNAVAILABLE`. Also assert that no bytes are written to the DB or disk: the attachments table row count is unchanged.
- [ ] **Step 2: Run** `npx vitest run tests/server/transcription`. Expected: FAIL.
- [ ] **Step 3: Implement** to the interfaces above.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.

### Task C3: Mic button and voice hook

**Files:**
- Create: `apps/mini-app/src/features/send-command/model/voice/use-voice-input.ts`, `apps/mini-app/src/features/send-command/lib/voice.ts`
- Create: `apps/mini-app/src/features/send-command/ui/voice/voice-button.tsx` (+ story with a fake recorder)
- Modify: `apps/mini-app/src/shared/api/application-client.ts`, `relay-operations.ts` and `desktop/operations.ts` (add `transcribe`), and `feedback.ts` + dictionaries
- Test: `tests/mini-app/features/voice.test.ts`, e2e `tests/e2e/composer/voice-input.spec.ts` (Playwright `--use-fake-device-for-media-stream`, transcription route mocked)

**Interfaces:**
- Produces: `VoiceState = { Idle: 'idle', Recording: 'recording', Transcribing: 'transcribing' } as const`
- Produces: `pickMimeType(isSupported: (t: string) => boolean): string | undefined`, `appendTranscript(draft: string, text: string): string`, `voiceSupported(w: Window): boolean`
- Produces: `useVoiceInput({ onText, signalScope }) → { state, seconds, start(), stop(), cancel(), error }`
- Produces: `client.transcribe(audio: Blob, signal: AbortSignal): Promise<string>`
- Produces: `MAX_VOICE_SECONDS = 120` (auto-stop)

- [ ] **Step 1: Write failing tests:**
```ts
expect(appendTranscript("", " hi ")).toBe("hi")
expect(appendTranscript("draft", "hi")).toBe("draft hi")
expect(appendTranscript("draft\n", "hi")).toBe("draft\nhi")
expect(pickMimeType((t) => t === "audio/mp4")).toBe("audio/mp4")
expect(pickMimeType(() => false)).toBeUndefined()
expect(voiceSupported({ navigator: {} } as Window)).toBe(false)
```
In e2e: press mic, wait 1 s, press stop, and the prompt value ends with the mocked text. If the route returns `TRANSCRIPTION_UNAVAILABLE`, the prompt is unchanged and the error notice is visible. Navigating back while recording leaves the mic indicator gone and `track.readyState === "ended"`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** The mic shows only when `voiceSupported(window)`. During recording, show a red pulsing `Square` stop button with an `m:ss` timer and disable Send. While transcribing, show a spinner. On `NotAllowedError`, show `voiceDenied`. The hook stops all tracks and aborts the request on `stop`, on unmount and on session change. Text goes in through `controller.setPrompt(appendTranscript(drafts.get(id) ?? "", text))`. Telegram haptic `impactOccurred("light")` fires on start/stop if available.
- [ ] **Step 4: Run** the tests, then `npm run check:frontend` and `npm run validate`. Expected: PASS. **Part C shippable.**
- [ ] **Step 5: Verify on a phone** in Telegram (per C0 table): record a Russian phrase, and the text lands in the draft. Then redeploy (including the Chrome extension, per the redeploy rule).
