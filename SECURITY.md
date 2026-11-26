# Security model

PromptPilot is a local-first single-user workbench. It is designed to preserve user work and keep optional AI provider credentials off the client. It is not a security boundary for untrusted users sharing the same browser profile.

## Trust boundaries

- Form fields, JSON imports, browser storage and provider responses are untrusted data. Input sizes and types are validated.
- Rendered user text is assigned through DOM `textContent` or form `value`, never `innerHTML` or evaluated JavaScript.
- Imports rebuild checks and scenarios from normalized fields. Imported file names, scores, scripts, unknown fields and provider metadata are not treated as instructions.
- The Node static router serves only explicitly named assets. It cannot serve `.env`, source configuration or arbitrary filesystem paths.
- Provider credentials use a server-side environment variable and a request header. They do not appear in a provider URL, browser bundle, export, log or client error.
- The app's sensitive-data and instruction-override warnings are heuristic. They do not prove content is safe, private or injection-resistant.

## Data and deletion

Drafts, saved prompts and observations are stored in localStorage on this device. Other users or scripts with access to the same browser profile can read them. Browser storage may be cleared by the browser, exceed quota, or fail; the UI reports memory-only operation. JSON exports contain the prompt and any observations, so treat them as your own data. Clearing history removes this app's history key; starting a new draft removes the draft key. To remove all local data and downloaded exports, use browser site-data controls and delete your exports.

## Public AI endpoints

The hosted static demo does not enable Gemini or accept provider keys. The optional Node API has origin validation, body and response limits, two concurrency slots, per-address and global per-process rate limits, timeouts, safe errors and disconnect cancellation. Origin checks are not authentication, and process-local rate limits are not a financial cap or distributed abuse control. Use an authenticated gateway and provider-enforced quotas before exposing paid capacity publicly. Never rely on a frontend environment variable to keep a key secret.

## Reporting

Do not publish credentials, private prompts or full malicious payloads in a public issue. Use GitHub's private vulnerability reporting when available on this repository; otherwise report a minimal non-sensitive description to the repository owner through a trusted channel you already use. No dedicated incident-response SLA is promised.
