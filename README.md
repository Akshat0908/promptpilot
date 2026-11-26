# PromptPilot

[Open the public demo](https://promptpilot-vibeathon-akshat.agarwalkanu06.chatgpt.site) · [Public source repository](https://github.com/Akshat0908/promptpilot)

**Make every prompt count.** A local-first prompt engineering workbench for the PromptWars AI Prompt Challenge.

## Problem and solution

Vague requests often omit the audience, output structure, or constraints. PromptPilot helps users turn those requests into explicit, testable prompts. It pairs a structured editor with transparent feedback rather than an unexplained “AI quality” score.

## Features

- Objective, audience, format, tone, and constraints editor.
- Eight-section prompt builder using deterministic rules; no key required.
- Six transparent structure checks with actionable suggestions.
- Five generated evaluation cases: happy path, missing context, conflicting requirements, untrusted source, and uncertainty.
- Three editable sample briefs, copy, JSON export, and up to 20 browser-local history entries.
- Optional server-side Gemini refinement with explicit confirmation before sending form fields.
- Responsive layout, keyboard focus indicators, labeled inputs, accessible dialogs, keyboard tab navigation, and live status messages.

## Run

Requires Node.js 20+; Node.js 22 is recommended. No runtime dependency installation is necessary. For the formatting check and contributor tooling, run `npm ci --ignore-scripts` first.

```sh
npm start
```

Open http://localhost:8080. Optional configuration:

```sh
cp .env.example .env
# Edit .env locally; never commit the real key.
node --env-file=.env server.mjs
```

The environment file is not loaded by `npm start`; use the explicit command above or platform environment variables.

```sh
npm ci --ignore-scripts
npm run check
npm test
npm run test:coverage
npm run build
```

The static build in `dist/` supports every local feature. Gemini refinement requires `server.mjs` and a server-side `GEMINI_API_KEY`. No browser key field is provided.

## Architecture

Browser → pure `public/engine.js` analyzer → rendered prompt, checks and test specifications. History is stored in localStorage on the current device. Only the optional `/api/refine` call sends current form fields to the Node server and then Google Gemini. The server uses built-in Node HTTP and fetch; there are no third-party runtime dependencies. HTTP validation lives in `lib/http.mjs`, provider handling in `lib/gemini.mjs`, and validated browser persistence in `public/history.js`.

## API

- `GET /healthz`: readiness.
- `GET /api/config`: AI availability and model name, never credentials.
- `POST /api/refine`: validated JSON `{brief,audience,format,tone,constraints}`. Requires configuration. Returns the local report with a Gemini-authored prompt.

## Security and privacy

User text renders through `textContent`; it is never inserted as HTML. Server routes use a static allowlist. Responses include CSP, frame restrictions and content-type protection. AI requests have body limits, field validation, a timeout, same-origin checking, and an in-memory eight-request-per-minute per-address limiter. Proxy deployments may share an address; this is a prototype limiter, not distributed abuse protection. Public AI usage should use a restricted provider key, quotas, and authenticated access before enabling paid capacity. The code does not log prompts or credentials. System fonts work offline and avoid third-party font requests.

## Honest limitations

Structure scores are rule-based signals, not measures of model accuracy. Evaluation cases are specifications; the app does not execute or grade model responses. Sensitive-data and instruction-override warnings are heuristic and cannot guarantee detection. Gemini availability depends on provider access, model lifecycle, quotas, and configuration. The Gemini live path has not been verified with a real provider key; success and failure paths are tested with an injected mock provider. There is no account system or shared cloud history.

## Submission

See [docs/SUBMISSION.md](docs/SUBMISSION.md) for a description, demo script, LinkedIn draft, GitHub steps, and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for Cloud Run deployment. Challenge category provided by the participant: “Promptars - AI PROMPT CHALLENGE”. The detailed challenge statement was not supplied, so exact problem-statement alignment must still be checked.

## License

MIT. See LICENSE.

## Contributing and validation

Run `npm run check`, `npm test`, and `npm run build` before publishing. Use `npm run format` for consistent formatting. The pinned formatter is a development-only dependency. The CI workflow uses read-only repository permissions. See [validation evidence](docs/VALIDATION.md) for measured coverage and limits.
