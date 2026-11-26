# Validation record

26 November 2026 — version 1.1.0

- `npm run check`: consistent formatting and JavaScript syntax checks pass.
- `npm run test:coverage`: **29 tests pass**, including valid and incomplete briefs, input limits, untrusted text, corrupt history, deduplication, provider response validation, network outages, truncated output, request origin validation, body limits, rate limiting, and the complete HTTP refinement path with a mocked provider.
- Measured unit-test line coverage: `engine.js`, `history.js`, `lib/http.mjs`, and `lib/gemini.mjs` each 100%; `server.mjs` 88.52%. This does not measure browser UI coverage. The test runner's aggregate also includes test files and is not presented as application-wide coverage.
- `npm run build`: static build succeeds.
- Browser QA: sample generation, history restoration, and keyboard-only arrow-key tab switching verified in the local preview.
- A read-only CI workflow runs formatting, tests, and build on `main` pushes and pull requests. Its actual result must be checked on GitHub.
- No real provider key has been used. Mocked Gemini tests validate integration behavior, not model output quality.
- No judging score or future leaderboard position is claimed. The participant's supplied screenshot shows the earlier version received 96.24/100; that score has not been re-evaluated for this release.

## Code and behavior improvements

- Separate HTTP policy, provider integration, browser history, and prompt analysis modules.
- Consistent source formatting with a pinned development-only formatter and reproducible lockfile.
- History validates stored data, preserves actual provider output, and deduplicates repeated prompts.
- AI requests reject malformed, empty, blocked, or truncated responses, exclude thought parts, and retain local results after failures.
- Per-server configuration and limiter state allow deterministic tests without modifying process environment.
- Bounded rate-limiter memory, `Retry-After`, method and media-type checks, request/header timeouts, and no upstream error-body disclosure.
- Proper roving keyboard focus for tabs, associated form feedback, busy state, reduced-motion and forced-colors support.
- System fonts remove third-party font requests and improve offline resilience.

## Deployment limits

The public Sites deployment runs all local features. Gemini refinement still requires the Node server and a configured server-side key. Docker execution, a real Gemini response, and Google Cloud Run deployment remain unverified. Hack2Skill re-submission is left to the participant; the supplied screenshot shows one attempt remaining.
