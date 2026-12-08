# Arcspan — StateSync Web

**SNH Spectov Hackathon · Web Development · SNH-WD-01**

Arcspan is a demo storefront that automatically saves a shopping session as you browse. Sign in with the same account on another device to reopen the exact product page, with its selected variant and your cart restored.

[Open the live demo](https://arcspan-statesync.vercel.app/) · [Watch the two-minute demo](https://github.com/MehulMTyagi/switchyard-webmorph/releases/tag/spectov-demo)

## Try the handoff

1. Sign in, open a shoe, select a color and size, then add it to the cart.
2. Leave the product page open. Arcspan syncs automatically. The **StateSync Manager** in the footer shows the last successful sync.
3. Close the browser and sign in with the same account on another device. The product page, selected options and cart return automatically.

## What StateSync preserves

| Challenge requirement | Arcspan demo |
| --- | --- |
| State capture | Product, variant, search, filters, shortlist, comparison, cart and unfinished checkout |
| Automatic sync | Changes are stored in IndexedDB and exchanged with an authenticated Supabase endpoint |
| Cross-device recovery | Sign-in restores the latest synchronized page and shopping state |
| Offline continuity | A previously loaded browser can reopen the cached storefront and queue local changes for reconnection |
| Conflict resolution | Independent edits merge. When two devices change the same field, the StateSync Manager shows both values |
| Unfinished workflows | Demo checkout resumes at the saved stage. It collects no payment details and places no real orders |

## Run locally

Requires Node.js 22+ and an existing Supabase project. Apply the migration in `supabase/migrations/` to a fresh project. Set `STATESYNC_SUPABASE_URL` and `STATESYNC_SUPABASE_PUBLISHABLE_KEY` in `.env.statesync.local`. Configure the Site URL and approved redirects in Supabase Auth for your deployment. Password sign-in also works with a confirmed account. Numeric email codes require an email template containing `{{ .Token }}` and working email delivery.

```sh
npm ci
npm run dev
npm run lint
npm run typecheck
npm run test:unit
npm run build
npm run test:e2e -- --project=local
```

For cloud tests, put two confirmed test accounts in `.env.statesync.test` using `STATESYNC_TEST_EMAIL`, `STATESYNC_TEST_PASSWORD`, `STATESYNC_TEST_OTHER_EMAIL`, and `STATESYNC_TEST_OTHER_PASSWORD`. Run `npm run build` and `npm run test:cloud`.

## Architecture

Next.js exports the storefront for Vercel. `statesync-state.mjs` validates catalog-aware state, `statesync-browser.mjs` persists and queues changes, and `sw.js` caches the storefront shell. Supabase Auth identifies the account. A PostgreSQL transaction validates and applies updates, records operation IDs for safe retry, and returns the updated snapshot. History can restore browsing state while preserving the current cart.

## Credits

The sign-in layout adapts [E-commerce Login UI by Prabhatsinh Rathod](https://www.figma.com/community/file/1054719955443726102/e-commerce-login-ui) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Interaction references come from [Skiper UI](https://skiper-ui.com/). Buy and cart button adaptations are credited in the source to JaydipPrajapati1910 and Julian956 of Uiverse. Manufacturer specification links appear on product pages.
