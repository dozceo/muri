# Your own inbox service

The tray on the bench shows new downloads and the thoughts you save. If you want mail, messages or anything else to land there too, run a small service that answers these calls, then put its address and key in **Settings, Inbox**.

Every request carries your key in an `x-bench-key` header. Answers are JSON.

| Call | What it does |
| --- | --- |
| `GET /items` | The letters waiting, newest first |
| `PATCH /items/:id` | `{"status":"done"}`, or `{"status":"snoozed","snooze_until":"2026-01-01T09:00:00Z"}` |
| `GET /blocks`, `PUT /blocks` | The three blocks on the bench for each mode |
| `GET /blueprints`, `PUT /blueprints`, `DELETE /blueprints/:id` | The rolls in the crate |

`/blocks` and `/blueprints` may answer with an empty list.

A letter looks like this:

```json
{
  "id": "42",
  "source": "gmail",
  "sender": "Green Gym",
  "title": "Send me the price again",
  "body": "And is there a discount for six months?",
  "kind": "reply",
  "mode": "sell",
  "priority": 2,
  "url": "https://mail.google.com/mail/u/0/#inbox/...",
  "received_at": "2026-01-01T09:00:00Z"
}
```

- `source` decides how it looks: `whatsapp` is a green card, `gmail` and `zoho` are envelopes, `github`, `deploy`, `app`, `calls` and `file` are slips, and `thought` is a yellow note.
- `kind` is the pile: `reply`, `do` or `read`.
- `mode` is `build`, `sell`, `create` or `ops`.
- `priority` goes from 0 to 3. The highest lies on top.

The service must allow requests from the room (CORS for `room://app` and wherever you host the page).
