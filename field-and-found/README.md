# Field & Found · Session 9

Use Node.js 22 or later. From this folder, install the pinned dependencies and build:

```sh
npm ci
node build.mjs
node --test proposal-practice.test.mjs
node preview.mjs 8802
```

Open http://127.0.0.1:8802 and select **Chat**. Signed-out classroom practice uses the fictional storefront catalogue.

For approved live checks, supply `OPENAI_MODEL=gpt-4.1-mini` and the OpenAI API key in private server settings. Configure `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, and `LANGFUSE_BASE_URL` for trace export. For local env files, keep these in the Git-ignored `.env.local` and `.env.langfuse.local` and launch with:

```sh
node --env-file=.env.local --env-file=.env.langfuse.local preview.mjs 8802
```

Sign into the app to use the authorised read-only Supabase records. Ask **How much does the Woven Cotton Throw cost?** Expect the saved £36 reply and Supabase row 6. Ask **What time does the Field & Found store close on Sundays?** Expect a clear no-match reply. A completed live reply shows the selected model, reported model, LangGraph steps, trace ID and Langfuse export status.

The hosted demo provides classroom practice. The signed-in local preview supplies the server-side live OpenAI and Langfuse path.

## Session 10 Chat acceptance checks

Use Node.js 22.14.0 and the Chromium build pinned by Playwright 1.62.1.
After `npm ci`, provision Chromium with `npx playwright install chromium` if needed.

```sh
npm run test:chat -- --format progress --format html:dist/chat-cucumber.html
```

The suite tests the saved answer and citation, the missing answer, and a one-click
retry after a simulated HTTP 503. It intercepts browser requests and uses fictional
sample records. No API credentials or running preview server are needed.
