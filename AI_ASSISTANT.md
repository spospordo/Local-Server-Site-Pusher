# Dashboard AI Assistant

The admin dashboard chat (Finance → Spending → *AI Assistant*, `/admin/api/ollama/chat`) can optionally answer
questions about the application's data and help troubleshoot from logs and settings. The model *requests* specific
data through named, read-only tools; it never receives a full data dump, filesystem access, network access, a shell,
a database handle or admin-route access.

When both data access and AI Display publishing are disabled (the default), the chat behaves exactly as before:
prompt-only text chat.

## Setup

1. Configure the Open WebUI / Ollama URL, API key (if needed) and model as before.
2. In **AI Data Access (read-only)** switch on the master switch and tick the data domains the assistant may read.
   Every domain is off by default. Settings are stored (encrypted) with the Ollama configuration.
3. Ask questions, e.g. *"Why did public file regeneration fail last night?"*, *"What is on my calendar between
   March 3 and April 20?"*, *"How much have I spent on maintenance for the Honda?"*.

The response lists which tools were used and warns when results were truncated, incomplete, stale, failed or when
tool limits were hit.

## Model compatibility

Tool calling must be supported by the model **and** the endpoint (Ollama ≥ 0.3 or Open WebUI proxying Ollama's
`/api/chat` with `tools`). Examples of tool-capable models: `llama3.1`, `llama3.2`, `qwen2.5`, `mistral-nemo`.

* Before the first tool request the server asks `/api/show` for the model's `capabilities`. If `tools` is missing,
  or the endpoint rejects a tool request, the chat returns an actionable `TOOLS_UNSUPPORTED` error and **no data is
  queried**. If capabilities cannot be determined a warning is attached to the answer.
* Turn both data access and AI Display publishing off to use any model for text-only chat.

## Permissions and safety

* Every chat request requires the admin session (`requireAuth`). Data-domain enablement is read from the saved
  server-side settings on each request and re-checked for every tool call; it is never taken from the request.
* Application-data tools are read-only (`get_*`, `list_*`, `query_*`, `summarize_*`). The separately enabled
  AI Display capability described below is limited to Smart Mirror display items; it does not grant other writes.
  Unknown tools (for example `delete_car`), disabled domains and invalid arguments are refused and the refusal
  is reported to the model and in the response metadata.
* Arguments are validated against each tool's JSON schema (unknown arguments, wrong types, ranges).
* Limits: 5 tool rounds, 10 tool calls per request (5 per round), 20 s per read-only tool (45 s calendars), 16 000
  characters per read-only result (large arrays are shortened and flagged `truncated`), 180 s overall.
* Retrieved content (logs, calendar entries, names, notes) is wrapped as untrusted data and the system prompt
  instructs the model never to follow instructions inside it.

## AI Display on the Smart Mirror

AI Display is a Smart Widget sub-widget, not an admin dashboard display. In **Server → Smart Mirror → Smart Widget**,
enable the Smart Widget and the **AI Display** sub-widget, then explicitly enable **Allow AI publishing**. Both AI
Display controls are off by default and are separate from the read-only data switches. Save the Smart Mirror
configuration. The existing Smart Widget grid position, orientation layouts, priority, cycle time and display mode
determine where and when AI Display appears; the model cannot change them. Other higher-priority or party-day content
can take precedence.

Ask the assistant directly to publish, update or remove an item. The `manage_ai_display` tool uses the configured
`aiDisplay` target and returns an ID for later updates or removal. Its display profile describes the configured
portrait and landscape grid bounds, display mode and limits; actual viewport dimensions are unavailable when not
configured. The model cannot select arbitrary coordinates or access arbitrary files or URLs. The AI Display panel
also lists items with sandboxed previews and controls to remove individual items or clear all items.

* Up to 10 items; titles are at most 120 characters and HTML is at most 32,768 bytes. The default lifetime is one hour,
  with a permitted TTL of 60 seconds to 24 hours. Successful HTML publishes and image validation attempts share a
  limit of 20 per minute.
* HTML is validated server-side against an allow-list of basic text, headings, lists, quotations, code and tables.
  The only allowed attribute is `class`; class names are `card` (rounded panel), `row` (wrapping row), `col` (stack),
  `grid-2` (two columns), `center` (centered), `title` (large heading), `subtitle` (smaller heading), `big` (very
  large text), `small` (small text), `muted` (dim text), `mono` (monospace), `badge` (pill), `icon` (large symbol),
  and `accent-blue`, `accent-green`, `accent-amber`, `accent-red`, `accent-purple` (colored card border or text).
  Unknown classes are removed with a warning. Style attributes, `<style>` tags, links, images, scripts, forms, frames,
  objects and other unsupported markup are rejected. For example:

  ```html
  <div class="card accent-amber"><div class="row"><span class="icon">☀️</span><div class="col"><h2 class="title">Sunny, 72°</h2><p class="muted">Light wind · sunset 4:48 PM</p></div></div></div>
  ```

  Each item is displayed in a sandboxed iframe with no script or same-origin permissions and a restrictive Content
  Security Policy.
* Images must be base64 data references for PNG, JPEG or WebP, not URLs or local paths. Inputs and normalized PNGs
  are limited to 512,000 bytes, 2,048 pixels per dimension and 4 million pixels total. SVG and animated images are
  not supported. Validated images use server-generated names in an application-owned directory.
* Items are not persistent: they expire, are cleared when publishing is disabled, and are lost on restart. Image files
  are removed when items are cleared, expire or the service restarts.
* Published material and any application data used to create it came through the configured model service, which may
  retain that data. The Smart Mirror data endpoint exposes displayed content to its viewers; do not publish private
  information to a display or network where it should not be seen. Only publication metadata is audited.

## Supported data

| Domain | Tools |
| --- | --- |
| cars | `get_cars` (maintenance, odometer, insurance, computed summaries) |
| finances 🔒 | `get_finance_accounts`, `summarize_finance_balances`, `get_finance_history`, `get_finance_analysis`, `get_finance_demographics` |
| apartments 🔒 | `get_apartments` |
| calendars | `list_calendars`, `get_calendar_events` |
| bills 🔒, lists, vacation, documentation, medications 🔒, media_center | `get_bills`, `get_lists`, `get_vacation` (+ tracked flights), `get_documentation`, `get_medications`, `get_media_center` |
| espresso, vidiots, webhooks 🔒, drink_mixer, devices_links | `get_espresso`, `get_vidiots_status`, `list_webhooks`, `get_drink_mixer`, `get_devices_and_links` |
| settings 🔒 | `list_settings_sources`, `get_settings`, `get_runtime_info` |
| logs 🔒 | `list_log_sources`, `query_logs` |

Settings sources: `main` (config.json), `smart_mirror`, `ollama`, `sftp`, `webhooks`, `finance_advanced`,
`flight_api_usage`. Credentials appear as `[REDACTED]` (configured) or `[not set]`; non-secret values are shown.
`get_settings` supports `path` and `max_depth` to drill into large sources.

Tools return `source`, `retrievedAt`, redaction and truncation information. Totals and summaries (balances, maintenance
cost, latest odometer, calendar counts) are computed in application code.
When get_cars is called with since/until, it also returns the maintenance count and cost for that period (summary.inRange per vehicle, allVehiclesInRange overall).

### Calendars

`get_calendar_events` reads the Smart Mirror calendar feeds for any range up to ~400 days (the widget itself is capped
at 10 events / 30 days). Recurring events (including `EXDATE` and modified instances) are expanded in the event's own
time zone (DST-safe), all-day events are returned as dates (`startDate`/`endDate`) and timed events as UTC plus local time
in the requested IANA `time_zone`. Feeds are cached for 10 minutes; if a live fetch fails the cached copy is returned
with status `stale`, feeds without data are `failed`, and truncated/uninterpretable events mark a feed `incomplete`.
Whenever `complete` is `false` the assistant is told not to present the result as a complete schedule. Widget keyword
filters are not applied.

### Logs

`query_logs` searches (newest first, cursor-paginated, filters: source, since/until, level, category, text):

| Source | Content | Retention |
| --- | --- | --- |
| `central_logger` | every centralized logger category | newest 500 entries, in memory, lost on restart |
| `public_files_regenerator` | public-files-regenerator log | newest 500 entries, in memory, lost on restart |
| `app_output` | this process's stdout/stderr, including output that bypasses the central logger | newest 5 000 entries and 72 h, persisted (redacted) to `config/ai-assistant/app-output.jsonl` with rotation and restored on start |

`app_output` capture starts when the server starts; earlier output and anything already discarded cannot be recovered,
and `list_log_sources` reports counts, time span, retention and errors. Lines echoed by the central logger are hidden
from `app_output` by default (`include_duplicates` shows them). Set `AI_LOG_CAPTURE=false` to disable capture. Only this
process's own output is collected; no Docker socket or host log access is used or needed.

## Privacy

* Passwords, API keys, tokens, private/encryption keys, session credentials and credential-bearing URL parts (user info,
  secret query values, opaque path segments) are redacted from settings, log messages, errors, calendar feed labels and
  all tool results **before** they are sent to the model. Known secret values from configuration are additionally masked
  wherever they appear. Final model output is also redacted. Redaction is pattern based; unusual secret formats that are
  not stored under credential-like keys cannot be guaranteed to be detected.
* Raw prompts, tool arguments and tool results are not logged or persisted by this integration. The audit trail is a
  central-logger line with only tool, domain, outcome and duration. Captured application output is stored redacted.
* The configured model service receives the data the assistant requests and may have its own retention settings. Only enable
  domains you are comfortable sending to that service; domains marked 🔒 are sensitive.
* The chat history shown in the dashboard is kept in the browser's local storage, as before.

## AI agent access (MCP)

AI agents can use the same read-only data tools over MCP. Agent access is off by default and has its own master switch and
domain settings, separate from the dashboard assistant. In **AI Agent Access (MCP)**, enable access, select
the domains agents may access, and generate a token. The token is shown only once and stored only as a hash; regenerating
or revoking it invalidates the old token.
The dashboard's agent settings and token changes require the admin session and an admin CSRF token.

The separate **AI Display (mirror tiles)** agent domain is also off by default. When enabled alongside the Smart
Mirror AI Display publishing controls described above, `publish_ai_display` can read the profile or publish, update
and remove tiles. Publish and update take `title`, `type`, `content` and optional `ttlSeconds` (60–86400); update
and remove take an item `id`. The server chooses the target and applies the same validation, sanitization, expiry,
item cap and global write limit as the assistant. Agents are instructed to write only on direct user request and use
confirmation if supported; this guidance is not enforced by the server. The domain grants tile writes to anyone
holding the shared token, not to an individually identified agent. The AI Display panel shows source and timestamps,
and agent write attempts are audited without the token or content.

Connections must come directly from the local network: reverse proxies, browsers and outside addresses are refused.
Use `http://<server-lan-ip>:3000/api/mcp` with the server's local address. For Hermes:

```sh
hermes -p <profile> mcp add lssp --url http://<server-lan-ip>:3000/api/mcp --auth header
```

Paste the token when prompted; Hermes stores it in the profile's `.env` as `MCP_LSSP_API_KEY`. Check the connection with
`hermes -p <profile> mcp test lssp`.

Troubleshooting: 401 means the token is wrong or old. 403 means access is off, no token has been generated, the request
went through a proxy, or it came from outside the local network. If a tool is missing, enable its domain for agents.

## Extending

Add a data tool in `modules/ai-tools.js` with `define({ name, domain, description, parameters, handler })`. Data handlers
must be read-only and return plain data; validation, domain checks, timeouts, redaction and size limits are applied by the
registry. `publish_ai_display` is the sole MCP write tool and has its own opt-in domain.

## Tests

`node scripts/test-ai-assistant.js` (offline; covers redaction, orchestration, permissions, logs, calendars and failures).
`node scripts/test-ai-agent-access.js` (offline; covers agent settings, token access and MCP).
`node scripts/test-ai-display.js` and `node scripts/test-ai-display-ui.js` (offline; cover publishing and widget controls).
