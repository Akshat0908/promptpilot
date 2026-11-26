# PromptPilot

**Make every prompt count.** A local-first prompt engineering workbench for the PromptWars AI Prompt Challenge.

[Open the public demo](https://promptpilot-vibeathon-akshat.agarwalkanu06.chatgpt.site) · [Public source](https://github.com/Akshat0908/promptpilot) · [Validation](docs/VALIDATION.md)

## What it does

PromptPilot turns a rough request into an explicit, reusable prompt. Users define an objective, audience, format, tone, and constraints, then review six transparent structure checks and five evaluation scenarios.

Version 1.2 adds practical workbench features:

- Draft autosave and recovery after refresh.
- Editable prompt revisions with evaluation observations reset when the prompt changes.
- JSON export and validated import, including manually recorded evaluation notes.
- An outdated-result warning that prevents copying or exporting an earlier result after the draft changes.
- Up to 20 validated local history entries, deduplicated by prompt.
- A memory fallback when browser storage is unavailable, with a visible status message.
- Keyboard-accessible tabs and dialogs, responsive layouts, reduced-motion and forced-colors support.
- Optional, cancellable server-side Gemini refinement with confirmation before sending form fields.

The structure score measures the original brief, including after manually editing a prompt. It is not a prediction of answer accuracy. Evaluation pass/fail entries are **recorded by the user**, not executed or graded by the app. Importing a report recalculates its checks and scenarios instead of trusting imported scores or executable content.

## Run locally

Node.js 22 is used by the supplied container; CI checks Node.js 22 and 24. The application has no third-party runtime dependencies.

```sh
npm start
```

Open http://localhost:8080. For optional Gemini configuration:

```sh
cp .env.example .env
# Edit .env on your own device; never commit a real key.
node --env-file=.env server.mjs
```

`npm start` does not automatically load `.env`. The static demo does not need a key and does not make AI requests.

## Development checks

The pinned formatter is development-only. Install its locked version and run:

```sh
npm ci --ignore-scripts
npm run check
npm test
npm run test:coverage
npm run build
```

`npm run format` formats source. `npm run check` checks formatting, syntax of every JavaScript module, duplicate HTML IDs, and self-contained script assets. The read-only CI workflow repeats checks, tests, and build on supported Node versions.

## Architecture

| Module              | Responsibility                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------- |
| `public/engine.js`  | Pure input validation, structured prompt construction, explainable checks and test specifications |
| `public/reports.js` | Report validation, import, prompt revisions and manual evaluation records                         |
| `public/history.js` | Bounded, validated history and deduplication                                                      |
| `public/storage.js` | Draft/history persistence, cross-tab reads and memory fallback                                    |
| `public/api.js`     | Browser transport, cancellation and safe response handling                                        |
| `public/views.js`   | Text-only DOM rendering and report download                                                       |
| `public/app.js`     | User events and workbench state                                                                   |
| `lib/http.mjs`      | HTTP policy, body validation, rate limits and concurrency limits                                  |
| `lib/static.mjs`    | Explicit static route allowlist, in-memory release cache and ETag revalidation                    |
| `lib/gemini.mjs`    | Bounded provider response parsing and provider failure handling                                   |
| `server.mjs`        | Routing, request IDs, disconnect cancellation and graceful shutdown                               |

Browser storage stays on the current browser profile. Only an explicitly confirmed AI refinement sends the current form fields to the Node server and Google Gemini. History and evaluation notes are not sent. No user prompts, credentials, provider error bodies or URL query strings are logged by application code.

## API and operational behavior

- `GET /healthz`: readiness.
- `GET /api/config`: AI availability and model name, never credentials.
- `POST /api/refine`: JSON `{brief,audience,format,tone,constraints}`. Requires a configured server-side key.
- Request bodies are capped at 20 KB; provider response bodies at 256 KB; usable prompts at 30,000 characters.
- AI requests have per-server limits of eight requests per address per minute, 30 total per minute, and two concurrent provider requests. Rejected rate-limit requests include `Retry-After`.
- Header/request/provider timeouts bound work. Disconnecting the browser aborts provider work. SIGTERM/SIGINT trigger shutdown with a 10-second deadline.
- Static responses use an allowlist, content types, ETags, CSP and other security headers on the Node server. The hosted static demo uses the hosting platform's HTTP policy; server header guarantees do not automatically apply to other static hosts.

These limits are per process, not a distributed quota or spending cap. Proxy clients may share an address. Before enabling a paid public AI endpoint, use provider-enforced quotas and an authenticated gateway appropriate to the deployment. A provider key, multi-user identity and paid AI operation are not configured by this repository.

## Deployment

`npm run build` produces `dist/` with an explicit static-mode declaration. All local workbench features work on static hosting; the browser does not probe a nonexistent API. `server.mjs` and the checked-in non-root Dockerfile support the optional server deployment.

See [deployment and operations](docs/DEPLOYMENT.md), [security model](SECURITY.md), [validation evidence](docs/VALIDATION.md), and [submission kit](docs/SUBMISSION.md).

## Limits

No real Gemini response, load target, security certification, uptime SLA, or future judging score is claimed. Provider success and failure paths are tested using injected mocks. Browser recovery, editing, stale-result protection, evaluation notes and JSON round-trip are manually verified. The source has no multi-user database or authentication system. Browser storage is not encrypted; avoid sensitive data and export important work.

## License

MIT; see LICENSE.
