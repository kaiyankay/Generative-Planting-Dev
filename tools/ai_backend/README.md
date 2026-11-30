# Local AI backend (Phase 02.2) — offline by default

A small server for this computer only. It serves the site and, on the same origin, the assistant API that will
later carry requests to Claude Sonnet. **In this phase it sends nothing to any provider.**

- No live request has ever been made by this code: not a message, not a model listing, not a token count, not a
  connectivity check. The tests run with the network blocked and assert that the request counter is 0.
- The model id `claude-sonnet-5-5` is a **candidate that has not been verified** against the account. It is read
  from configuration and never looked up.
- No real key was needed, read or stored to build or test this.

Standard library Python only (3.9 or newer). Nothing to install.

## Files (paths from the repository root)

| Path | What it is |
|---|---|
| `tools/ai_backend/server.py` | the server: static site + `/api/ai/*`, bound to `127.0.0.1` |
| `tools/ai_backend/config.py` | reads the environment and `.env`; decides offline / ready / misconfigured |
| `tools/ai_backend/tools.py` | the server-side tool allowlist and the checks of a tool call |
| `tools/ai_backend/tool_schemas.json` | the tool definitions, generated from `src/design/assistant.js` (currently a provisional copy) |
| `tools/ai_backend/provider.py` | the only code that could contact the provider (`VendorTransport`), behind the gate |
| `tools/ai_backend/tests/` | offline tests; `fake_transport.py` is a scripted fixture for tests only |
| `tools/ai_backend/run_tests.py` | runs the tests and writes `docs/phase-02-2/qa/backend_tests.json` |
| `.env.example` | example configuration without a secret (tracked) |
| `.env` | your local configuration (ignored by git, never served, never published). Does not exist yet. |

## Start

```
python3 -I tools/ai_backend/server.py --port 8801
```

It prints the address (`http://127.0.0.1:8801/`) and one status line, for example
`AI: offline (AI_LIVE_ENABLED=false)`. The page and the API share that origin. There is no option to bind to
another address. `tools/serve.py` still works as before and has no API.

## Endpoints

### `GET /api/ai/health`

Configuration status only. The provider is never contacted by this endpoint.

```json
{ "service": "planting-intelligence-ai", "status": "offline", "liveEnabled": false, "keyPresent": false,
  "model": "claude-sonnet-5-5", "modelVerified": false,
  "caps": { "maxRounds": 3, "maxOutputTokens": 1024, "requestTimeoutSeconds": 30, "maxRequestsPerSession": 20,
            "maxRequestsTotal": 100, "maxBodyBytes": 65536, "maxTextChars": 2000, "maxContextBytes": 49152 },
  "vendorRequests": 0, "requestsCounted": 0, "toolSchemaVersion": "...", "reason": "...", "warnings": [],
  "note": "configuration status only; the provider is never contacted by this endpoint" }
```

`status` is `offline` whenever `AI_LIVE_ENABLED` is not `true` (a key that is present changes nothing),
`misconfigured` when live mode was asked for but the key is empty, a number is invalid, the model is not a
Sonnet id or the tool schema file cannot be used, and `ready` otherwise. The key is reported as present or not
present: never its value, a prefix or its length. `vendorRequests` counts requests handed to the network by
`provider.py` since the server started.

### `POST /api/ai/turn`

One round of an assistant turn. Body (JSON):

```
first round   { "sessionId": "...", "turnId": "...", "step": "site" | "conditions" | "beds",
                "text": "<the user's words>", "context": { ...the workspace's context summary... } }
later rounds  { "sessionId": "...", "turnId": "...", "step": "<the same step>",
                "toolResults": [ { "toolUseId": "...", "name": "...", "ok": true, "content": <any JSON> } ] }
```

Answer when live (in this phase only reachable in tests, through an injected fixture transport):

```
{ "turnId": "...", "round": 1, "stop": "tool_use" | "end" | "refusal" | "max_tokens",
  "toolCalls": [ { "id": "...", "name": "...", "arguments": { ... } } ],
  "rejectedCalls": [ { "name": "...", "code": "NO_TOOL" | "WRONG_STEP" | "BAD_ARGUMENTS" } ],
  "message": "..." | null, "usage": { "input_tokens": 0, "output_tokens": 0 } | null, "roundsRemaining": 2 }
```

- `toolCalls` are proposals to run in the browser through `AssistantTools.run`; nothing is applied by the server.
- A call the allowlist refuses is listed in `rejectedCalls` and never in `toolCalls`. On the next round the server
  itself answers it to the model as an error; the browser sends results only for the calls it was given, all of
  them, in one request.
- The conversation of a turn is kept in the server's memory (bounded, gone when the turn ends or the server
  stops), so the browser sends only tool results. `context` is used in the first round only.
- With `refusal` and `max_tokens` no tool call is forwarded, even if the cut-off reply contained one.
- A turn ends with `end`, `refusal`, `max_tokens`, an error from the provider, a change of step, or the round limit.

Errors are `{ "error": { "code": "...", "message": "..." } }`. Checks run in this order:

| Check | Status | Code |
|---|---|---|
| unknown path under `/api/` | 404 | `NOT_FOUND` |
| wrong method | 405 | `METHOD_NOT_ALLOWED` |
| `Host` is not `127.0.0.1:<port>` / `localhost:<port>`, `Origin` missing (POST) or not `http://<Host>`, or `Sec-Fetch-Site` is not same-origin | 403 | `ORIGIN_NOT_ALLOWED` |
| not `Content-Type: application/json` | 415 | `UNSUPPORTED_MEDIA_TYPE` |
| no `Content-Length` | 411 | `LENGTH_REQUIRED` |
| body larger than `AI_MAX_BODY_BYTES` (at most one byte past the cap is read) | 413 | `BODY_TOO_LARGE` |
| not a JSON object | 400 | `BAD_JSON` |
| `model`, `tools`, `system`, `max_tokens`, `apiKey`, `messages`, `tool_choice` ... sent by the page | 400 | `FIELD_NOT_ALLOWED` |
| any other unknown field, bad ids, text and toolResults together or both missing, empty text | 400 | `BAD_REQUEST` |
| step not `site` / `conditions` / `beds` | 400 | `BAD_STEP` |
| context not an object / larger than three quarters of the body cap | 400 | `BAD_CONTEXT` / `CONTEXT_TOO_LARGE` |
| text longer than `AI_MAX_TEXT_CHARS` | 400 | `TEXT_TOO_LONG` |
| malformed tool results (or, later, results that do not answer the previous round's calls) | 400 | `BAD_TOOL_RESULTS` |
| **the gate: live mode is not on** — "AI is not enabled on this server. Nothing was sent to any provider." | 503 | `AI_DISABLED` |
| session / process request budget used up | 429 | `SESSION_LIMIT` / `TOTAL_LIMIT` |
| turn state | 409 | `TURN_EXISTS`, `UNKNOWN_TURN`, `TURN_BUSY`, `STEP_CHANGED`, `ROUND_LIMIT` |
| provider failure (reported once, never retried) | 502 / 504 | `PROVIDER_ERROR`, `BAD_PROVIDER_REPLY` / `PROVIDER_TIMEOUT` |

Validation comes before the gate so that all of it can be tested offline; the gate comes before anything that
could touch a transport. Everything else under `/api/` answers 404 as JSON. No CORS header is ever sent.

## Tools per step

`tools.py` decides what the model may be offered, from `tool_schemas.json`:

- `site`: only tools that read and belong to every step (`getContext`, `queryAt`)
- `conditions`: those + the conditions tools
- `beds`: those + the beds tools

Every tool call in a reply is checked again (`check_call`): the tool exists, is allowed in the step, the
arguments are an object, no unknown argument, required ones present, and type / enum / minimum / maximum of the
top-level arguments. The browser's own engine still validates each proposal in full before anything can be applied.
A schema file whose step lists disagree with these rules is refused and the backend stays closed.

`tool_schemas.json` is at present a provisional copy of the definitions in `src/design/assistant.js`
(`COMMON_TOOLS`, `CONDITION_TOOLS`, `BED_TOOLS`). Regenerate it when they change.

## What is checked, and what is not

Checked here: bind address, origin and host, body size, request shape, step, tool allowlist, model and limits
fixed by the server, request budgets, rounds, secrets kept out of logs / answers / static files, no background
requests. Dotfiles and dot-directories (`.env`, `.env.local`, `.git/`, `.venv/` ...) are never served.

Not checked or not done here: there is no user authentication (the server is for one person on `127.0.0.1`); the
request budgets are counts, not money; the model id, the key's permissions and the API version header
(`anthropic-version: 2026-10-21`) have never been tried against the real service; streaming is not used; the
geometry and evidence inside tool arguments are validated by the browser's engine, not here.

Logging: one line per API request on stderr — method, path, status, error code. Never headers, bodies, the
user's text, the context or anything of the key. Static requests are silent.

## Tests

```
.venv/bin/python tools/ai_backend/run_tests.py                              # writes docs/phase-02-2/qa/backend_tests.json
.venv/bin/python -m unittest discover -s tools/ai_backend/tests -v          # same tests, no file
```

All tests are offline. A guard refuses and records any attempt to reach another computer; the suite fails if
one is recorded or if `provider.VENDOR_REQUESTS` is not 0. Replies "from the provider" are hand-written fixtures
in `tests/fake_transport.py`, labelled "fixture, not model output". Nothing outside the test code can select
that fixture: no environment variable, command-line flag, header or request field.

## Later: when activation is explicitly authorized

Nothing below has been done. These are the steps from the setup specification, with the real paths.

1. Create the local file and protect it, without showing its content anywhere:
   `cp .env.example .env && chmod 600 .env`, then open `.env` (repository root) in an editor and paste the key
   after `ANTHROPIC_API_KEY=` privately. Prefer a key that has not been pasted anywhere before. Save. **Leave
   `AI_LIVE_ENABLED=false`** until spending has been explicitly permitted. Check with `git status` that `.env`
   is not listed.
2. After the budget and the test are confirmed: set `AI_LIVE_ENABLED=true` in `.env` (locally only), restart the
   server, and confirm `GET /api/ai/health` says `ready`. Verify the Sonnet model id and the key's permission
   with one minimal authorized request. Record the model that answered and the usage, never the key. If the
   model is not available: stop and report. No other model is tried automatically.
3. Run the bounded end-to-end tests under the agreed budget. Set `AI_LIVE_ENABLED=false` again afterwards.

Points to settle at that moment (they cannot be confirmed offline):

- `AI_MAX_OUTPUT_TOKENS=1024` is small for the current Sonnet: its thinking counts toward this limit, so replies
  may stop with `max_tokens` before a tool call is written. Raise the value, or decide then whether the request
  should ask for less thinking.
- Refusals are passed through as `stop: "refusal"`; no fallback model is configured, on purpose.
- If the request fails with a certificate error, the Python installation lacks root certificates (a property of
  the installation, not of this code).

Public deployment is a different matter: GitHub Pages is static and never holds the key or this backend.
`tools/deploy_preview.sh` refuses to publish a commit that tracks a `.env*` file (other than `.env.example`) or
contains a string that looks like an Anthropic key (`sk-ant-` followed by 20 or more key characters).
