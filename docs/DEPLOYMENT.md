# Deployment

## Google Cloud Run (the form specifically labels this URL)

Use an authenticated Google Cloud project with billing enabled and the Cloud Run / Cloud Build APIs available. The following can be run in Google Cloud Shell after uploading or cloning this project. Substitute your own existing project ID.

```sh
gcloud config set project YOUR_PROJECT_ID
gcloud run deploy promptpilot --source . --region asia-south1 --allow-unauthenticated --port 8080 --memory 256Mi --max-instances 1
```

The checked-in Dockerfile runs as an unprivileged user and listens on `PORT`. The deployment command returns the real service URL. Open it without signing in, generate a sample prompt, and check `/healthz` before submitting. Cloud deployments may incur charges; no deployment or billing change was performed for you.

Local features require no secret. For Gemini refinement, store the key in Google Secret Manager and bind the secret as `GEMINI_API_KEY` using Cloud Run's Secrets settings. Grant only the runtime service identity access to that secret. Set `GEMINI_MODEL` if needed (default `gemini-2.5-flash`). Never upload `.env` or enter a key into source files. Model availability must be verified for your account.

Optional Docker check:

```sh
docker build -t promptpilot .
docker run --rm -p 8080:8080 promptpilot
```

## Static hosting

`npm run build` produces `dist/`. A static deployment provides the complete local workbench. It deliberately disables Gemini refinement because no server is available. A ChatGPT Sites demo is not a Google Cloud Run URL; use the Cloud Run service URL if the organizer enforces that requirement.

## Sources

- [Google Cloud Run Node quickstart](https://docs.cloud.google.com/run/docs/quickstarts/build-and-deploy/deploy-nodejs-service)
- [Gemini generateContent API](https://aistudio.google.com/api-reference/generate-content)

## Operations and rollback

Deploy a tested source commit. The server listens on the platform `PORT`, serves `/healthz`, runs without root in the container, and drains connections on SIGTERM with a 10-second deadline. Minimum instances may remain zero; maximum instances should remain one for this small demo. Neither setting is a provider spending cap. Monitor hosting and provider quotas separately.

The Node server keeps a release-local static asset cache with ETag revalidation. Restart it after changing deployed assets; development edits do not invalidate that in-process cache. Static `dist/` hosting does not run the server or apply its response headers.

The server logs only sanitized unexpected-error events with a request ID. Users can give you the request ID from an API error without sending their prompt or secret. Do not turn on full request-body logging. Validate public access, a sample prompt, JSON export/import and optional AI availability after each deployment.

For rollback, select the previously verified deployment version in your host and restore its matching source commit. The GitHub repository should retain one branch (`main`) for the supplied submission rule; use commit history rather than an extra release branch. Report schema version 1 remains backward-compatible with existing exported prompts and history. An edited prompt clears its old manual evaluation observations so they are not incorrectly reused.

The Cloud Run project created during this task is named PromptPilot, ID `luminous-smithy-515914-s7`; it had no linked billing account when checked. No Cloud Run service URL or billing activation has been completed. The existing public demo remains on ChatGPT Sites.
