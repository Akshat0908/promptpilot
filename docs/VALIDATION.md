# Release validation — 1.2.0

26 November 2026

## Executed checks

- `npm run check`: formatting, syntax of all JavaScript modules, duplicate-ID and external-script checks passed.
- `npm run test:coverage`: **58 automated tests passed** with no failures or skipped tests.
- `npm run build`: static output generated with explicit static mode.
- Browser QA on the actual static build: sample prompt generation, stale-result copy/export protection, refresh recovery, prompt revision editing, saving manual observations, and JSON export/import round-trip passed. Exported notes and edited prompt text survived import.
- Responsive inspection: 390 px mobile and 1440 px desktop layouts checked. Mobile content width equaled viewport width; no horizontal overflow was observed.
- CI is configured to repeat formatting, syntax checks, tests and build on Node.js 22 and 24. Verify its actual results on the release commit before relying on CI status.

## Coverage boundaries

The measured unit-test line coverage is 100% for `engine.js`, `history.js`, `storage.js` and the browser API client; 97.73% for report validation, 96.77% for provider handling, 95.45% for HTTP utilities, 93.15% for static serving, and 78.26% for the server entry/routing module. The CLI startup/shutdown branch is included in the server denominator but is not covered by these unit tests. Browser DOM/controller modules are checked manually and are not part of those unit-coverage claims. The test runner aggregate includes test files and is not an application-wide coverage figure.

## Risk-focused tests

- Corrupt/unsupported/oversized imports; maximum-size escaped JSON round-trip; unknown fields; imported score/test replacement.
- Missing or malformed local storage, storage quotas, individual corrupt entries, history limits, deduplication, cross-tab saves and clears, and preservation of unrelated site data.
- Provider outages, invalid JSON, blocked/truncated/empty/null-part responses, oversized upstream data and server-side credential handling.
- HTTP request methods, media types, origin rejection, body size, rate-limit retry hints, concurrency release, static route protection, ETags and non-sensitive request identifiers.
- Client cancellation forwarded through the HTTP server to the provider transport. Mock provider failure followed by successful retry verifies slot release.

## Unverified or intentionally absent

No real provider credential was used. Mocked provider tests validate integration behavior, not model quality. Docker runtime, Cloud Run deployment, high-load behavior, distributed rate limiting, third-party accessibility certification, multi-user authentication, cloud backups and an uptime SLA are not claimed. The hosted static app uses platform HTTP headers; Node server header tests do not certify the platform's policy.

Manual pass/fail observations in the workbench belong to the user and are not automated model grades. The participant's first submitted version received 96.24/100 in their screenshot; no later judging score is claimed, and this release has not consumed the participant's remaining submission attempt.
