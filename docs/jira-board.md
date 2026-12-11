# Jira board

The Mini App's **Tasks** tab shows the active sprint of one Jira board: the owner's tickets (**Mine**) and every open
ticket (**All open**), grouped by board column. A ticket opens with its status, time, attachments, comments and the
chats whose titles start with its key (`ETC-1540: …`). **Start work** creates a session in a chosen project with a
chosen agent, titled `KEY: summary`, whose first prompt is the key.

The Mac companion talks to Jira; the relay only forwards owner-checked requests. Jira credentials never leave the Mac.

## Setup on the Mac

Set three variables in the companion's environment (for the personal lane, its `.env`; never commit them):

| Variable                | Value                                                                                                                                                                 |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `REMOTE_JIRA_URL`       | Jira's base URL                                                                                                                                                       |
| `REMOTE_JIRA_AUTH_FILE` | Absolute path of a JSON file `{ "basic_auth": { "username", "password" }, "form_auth": { "username", "password" } }` (ai-automation's `auth_vvt.json` has this shape) |
| `REMOTE_JIRA_BOARD`     | The board id                                                                                                                                                          |

Restart the companion. With all three set and the file readable, the snapshot says `jira: true` and the tab works;
with the file missing or malformed it says `jira: false` and the tab explains that Jira is not configured on the Mac.
Without the variables the tab is hidden. The credentials file is read again for every Jira sign-in, so editing it
needs no restart.

## Limits

- Done tickets (the board's last column), subtasks and statuses outside the board's columns are not shown.
- Attachments up to 360 KB open in the app; larger ones open in Jira.
- A chat belongs to every ticket whose key its title names, anywhere and in any case (`ETC-1540 план`, `Ревью ETC-1407`); a chat renamed without the key leaves the ticket.
- A ticket with chats offers Continue (its newest chat) and New chat; one without chats shows the new-chat form.
