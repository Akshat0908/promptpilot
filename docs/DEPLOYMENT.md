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
