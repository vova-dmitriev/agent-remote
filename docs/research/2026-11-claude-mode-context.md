# Claude Code permission mode and context — spike (2026-11-11)

Measured on macOS, Claude Code 2.1.322, Opus 5.5, session in cmux, not launched with bypass.

## Shift+Tab cycle

`cmux send-key shift+tab` works (cmux key name `shift+tab`). Footer line after each press:

| Press | Footer | Hook / transcript value |
|---|---|---|
| start | `⏵⏵ auto mode on (shift+tab to cycle)` | `auto` (seen in transcripts) |
| 1 | `⏸ manual mode on` | `default` (inferred) |
| 2 | `⏵⏵ accept edits on (shift+tab to cycle)` | `acceptEdits` (inferred) |
| 3 | `⏸ plan mode on (shift+tab to cycle)` | `plan` (inferred) |
| 4 | `⏵⏵ auto mode on (shift+tab to cycle)` | `auto` |

Bypass is not in the cycle without bypass at launch. Transcripts on this Mac (last 3 days) show only
`"permissionMode":"auto"` and `"permissionMode":"bypassPermissions"`; the other values are inferred from Claude Code naming.
The bypass footer text was not observed.

The footer also shows effort: `● high · /effort`.

## /model

`/model opus[1m]` is accepted (`Set model to Opus 5.5 and saved as your default for new sessions`).
**Side effect:** every `/model` writes `"model"` into `~/.claude/settings.json`, so the daemon's existing model switch
also changes the user's default for new sessions.

## Context window

Not measured. Claude Code's statusline JSON carries `context_window.used_percentage`; the daemon does not receive it.
Window sizes per model id remain unverified.
