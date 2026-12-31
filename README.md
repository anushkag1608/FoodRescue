# FoodRescue — AI upgrade

FoodRescue connects restaurants, NGOs and volunteers to reduce food waste. This upgrade preserves the original GitHub Pages + Express/Render + TiDB architecture, role checks, donation workflow and database schema.

## Three AI features

1. **RescueBot:** a task-specific, supervised TF-IDF nearest-example intent classifier. It learns weighted text features from labelled question examples in `backend/intelligence.js`, ranks user questions and returns verified knowledge-base answers. It is not a general-purpose generative LLM.
2. **Food photo recognition:** CLIP zero-shot classification with the MIT-licensed public model `Xenova/clip-vit-base-patch32` and Transformers.js 3.8.1. Its candidate labels include common Indian foods and international dishes. The model runs inside a browser worker, not a hosted inference service. Photos are not uploaded. First use downloads about 154 MB of open model weights, plus runtime/tokenizer assets; the browser can cache them. The top matches are suggestions, not dependable identification, ingredient, allergen, freshness or safety checks. Food category is included in the listing description; no database migration is needed.
3. **AI Impact Analytics:** authenticated database-backed charts, a trained natural-language chart intent classifier and a least-squares regression estimate of future donation postings. A minimum data threshold prevents a misleading forecast from sparse prototype records. Insights use actual counts. Charts group by date posted, not delivery date, and show current outcomes.

## Model API key and security

The Express backend calls its own private, loopback-only HTTP model API using an `X-API-Key` header. `FOODRESCUE_AI_KEY` is an **optional server-only** credential (at least 32 characters); if absent, the server creates a random 256-bit key on startup. The user-facing routes still require the existing authenticated JWT and rate limit. No AI key belongs in browser JavaScript, GitHub files, or chat messages.

This is genuine local ML and a key-authenticated internal AI API, **not Google Gemini or a commercial third-party API**. If a course specifically requires an externally hosted API key, confirm this implementation satisfies its marking rubric before presenting it as equivalent.

## Run locally

From the repository root in VS Code:

1. Create a local MySQL-compatible database using `backend/schema.sql` if you do not have one. Use a local/test database, not production.
2. Copy `backend/.env.example` to `backend/.env`; enter the local DB settings and an independent random JWT secret. Keep .env untracked.
3. In PowerShell: `cd backend`, `npm.cmd ci`, `npm.cmd test`, `npm.cmd start`.
4. Open a second terminal or VS Code Live Server at http://127.0.0.1:5500/index.html. API configuration automatically uses port 5000 for localhost and the established Render URL on GitHub Pages.
5. Open a restaurant account, select any clear food-only photo, click Identify Food with AI, then select the correct suggestion. Post the donation using the ordinary form.
6. Ask RescueBot: "How do I claim food?" or "How do I confirm delivery?"
7. Click AI Analytics on any dashboard. Try "show meal portions for the last 14 days", status breakdown, donation trends and forecast. Data from a fresh database will be empty until records exist.

## Deployment

- Publish the changes to a new branch derived from `ai-integration` and open a pull request to `fullstack-deployment`.
- Review the changed files. Merge when ready. Keep existing TiDB credentials, database and schema unchanged.
- Ensure Render tracks `fullstack-deployment`, root directory `backend`, build command `npm ci`, start command `node server.js` (or `npm start`). Existing successful settings need not change. Optionally generate `FOODRESCUE_AI_KEY` in the Render Environment page.
- Wait for Render's successful deployment and GitHub Pages publication. Then verify through the live app using existing demonstration accounts.
- No Gemini key, paid AI API, new hosting service or schema change is required. Browser photo identification still needs an internet connection for the initial model download.

## Tests

`cd backend; npm test` checks the FAQ classifier, natural-language chart intents, dates and zero-filled time series, regression constraints, internal API-key rejection, public JWT requirements, analytics data against a mock DB, and image suggestion mapping. The model can also be tested manually using a real food photo. Production database and deployment must be tested after publishing.

## Model credits

- OpenAI CLIP model, ONNX conversion by Xenova: https://huggingface.co/Xenova/clip-vit-base-patch32 (MIT license; model revision 6b7c523703ae26e39be4b03774966f8571c7f523)
- Transformers.js v3.8.1: https://huggingface.co/docs/transformers.js/v3.8.1/en/index
