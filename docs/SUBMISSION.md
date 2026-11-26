# Submission kit

## Project title

PromptPilot — Make every prompt count

## Short description

PromptPilot is a prompt engineering workbench that turns rough requests into structured, testable AI prompts. Users define an objective, audience, output format, tone, and constraints; the app builds a prompt, exposes six transparent structure checks, and produces evaluation cases for missing inputs, conflicting instructions, and untrusted source content. Local prompt building needs no API key. Draft recovery, editable revisions, validated JSON import/export, and manual evaluation observations make the result reusable. Optional server-side Gemini refinement supports users who configure a provider key.

## Problem statement

People often interact with AI using vague requests and lack a practical way to check whether a prompt specifies what success looks like. PromptPilot makes the requirements visible and provides reusable evaluation scenarios.

## Differentiator

The feedback is inspectable: every score maps to a visible rule. Users can separate prompt structure from actual model performance, export their brief and test specifications, and work without transmitting content to an AI provider.

## Technology

HTML, CSS, JavaScript ES modules, Node.js built-in HTTP/fetch, optional Gemini API, Docker, Node test runner. Zero third-party runtime dependencies.

## 90-second demo

1. Open the app and select “Turn plans into action”.
2. Show the generated structured prompt and 100/100 structure score.
3. Open Quality checks and explain the six rules. The score measures structure, not response quality.
4. Remove the audience and constraints and rebuild; show the lower score and suggestions.
5. Restore the sample; open Test cases to show the adversarial and missing-context scenarios.
6. Edit a prompt, record an observation as “Not run”, export JSON, reopen it, and show the preserved notes.
7. Change the audience to show stale-result protection, then rebuild. Refresh to demonstrate draft recovery.
8. Explain that optional Gemini refinement requires a server-side key and asks before transmitting the form. Do not claim a live AI demo unless configured and tested.

## GitHub upload

1. Create a public repository named `promptpilot`. Do not initialize it with a README, .gitignore or license if pushing the prepared source.
2. Upload this project's files, including the `public`, `test`, `scripts`, and `docs` folders. Preserve folder structure. Do not upload the ZIP as a substitute for source code.
3. Keep only the `main` branch. Do not include `.env`, keys, `node_modules`, or deployment archives.
4. Verify the repository is public from a signed-out browser and the source size is below 10 MB.
5. Deploy using docs/DEPLOYMENT.md and copy the actual Cloud Run URL.

With GitHub CLI installed and authenticated, the prepared local main branch can be pushed with:

```sh
gh repo create promptpilot --public --source . --remote github --push
```

The repository name may need adjustment if it already exists. A Sites source repository is not a public GitHub repository.

## LinkedIn draft (review and publish yourself)

I built PromptPilot for PromptWars x Echo Engineer’s AI VIBEATHON 2026.

The idea: help people turn vague requests into clear, testable prompts. PromptPilot combines a structured editor, six transparent quality checks, reusable evaluation cases, and local prompt history. It works without an API key, with optional server-side Gemini refinement.

Building it highlighted an important distinction: a well-structured prompt is a starting point; real model performance still needs testing.

Demo: [insert verified deployed URL]
Source: [insert public GitHub URL]

#PromptWars #AIVibeathon2026 #PromptEngineering #AI #BuildInPublic

## Before spending a submission attempt

- Select the challenge category given by the participant: “PromptWars - AI Prompt Challenge”.
- Read its full statement and confirm this project matches; only the category title was provided during development.
- Supply the real public GitHub repository URL, not the source ZIP or a Sites repository.
- Supply the real deployed Cloud Run URL if required by the form.
- Publish the reviewed LinkedIn post and paste its real URL.
- Verify public access, one branch, complete source, project size below 10 MB, and working deployment.
- The supplied rules allow only two attempts. The participant has submitted the first version; their supplied screenshot shows one remaining attempt. Review this release before using it.
