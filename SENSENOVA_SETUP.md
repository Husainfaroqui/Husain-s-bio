# SenseNova setup for Husain's AI

This branch adds a Cloudflare Pages Function at `/api/chat`. The existing curated answers in `ai-knowledge.js` remain the first response source. When no prepared answer matches, `ai-portfolio.js` sends the recent conversation to SenseNova.

## Required Cloudflare configuration

1. Open the Cloudflare dashboard and select the Pages project connected to this repository.
2. Open **Settings → Variables and Secrets**.
3. Add an encrypted secret named `SENSENOVA_API_KEY`.
4. Paste the API key created in your SenseTime TokenPlan account as the secret value.
5. Add it to both Production and Preview environments if you want the preview branch to work.
6. Redeploy the Pages project after saving the secret.

Do not put the API key in frontend JavaScript, HTML, or this repository.

## Deployment notes

- The Pages Function is `functions/api/chat.js`, which serves `POST /api/chat`.
- The function calls the SenseTime TokenPlan OpenAI-compatible chat endpoint.
- The configured model is `sensenova-6.8-flash-lite`. Model access and free quota depend on the API account's current entitlements.
- This repository should be deployed from its root so Cloudflare Pages detects the `functions/` directory.
- The existing `netlify/functions/chat.js` file is not used by the Cloudflare Pages Function.

## Before production

Test the preview deployment with:
- A question already covered by `ai-knowledge.js` (should use the curated answer).
- A question not covered by the knowledge base (should call SenseNova).
- A follow-up question (should include recent conversation context).
- An empty or very long message (should be rejected safely).

The endpoint limits each request to the latest 12 text messages and rejects oversized message content. Public AI endpoints can still consume the account's quota; monitor usage in the provider dashboard and configure additional abuse protection before promoting this branch to production.
