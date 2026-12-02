# Public host and evidence

Status: accepted by the human in this harness session, 2026-12-02.

Use the public GitHub repository `konradmpietras/s03e04-show-me-when` and GitHub Pages for the incident board. The human approved repository creation, commits, pushes, Pages deployments, recordings and updates for both challenge stages. Do not enable paid services.

The `main` branch holds source; the `evidence` branch holds recordings, so publishing a recording does not silently redeploy a different board build. The deployed meta tag and footer identify the source commit used by the build workflow.

Keep private logs and opaque course proofs in `../private`, outside the repository. The challenge explicitly requires its short-lived session value in the browser's config; the human was informed that publishing the board exposes that course-session value, which expires on 2026-12-09. It is not a general account credential. Never commit account credentials, API keys, private logs, receipts or replay nonces.

Undo: disable GitHub Pages and remove the repository after separate human approval. Public copies cannot be recalled.
