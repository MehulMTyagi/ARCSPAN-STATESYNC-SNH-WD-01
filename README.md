# Switchyard StateSync

Switchyard is an e-commerce storefront that can resume a shopping workflow across authenticated browsers and devices. The storefront opens after email sign-in. A returning signed-in browser can reopen cached shopping state offline. The catalog covers laptops, bags, shoes, headphones and monitors. Checkout is a simulation with catalog demo prices.

## Baseline and migration

The `47f9930` baseline used classic browser scripts served by Vercel. Product data and images were repository assets. The only backend route was the Gemini shopping endpoint. There was no database, customer identity, service worker or IndexedDB. `workspace.js` stored the cart in localStorage. The storefront also stored layout preferences there. Search, product selection, comparisons, and checkout lived mostly in memory. The existing Playwright suite was browser-only with route-level assistant fixtures. The repository had a local build command and a linked Vercel project, without a checked-in GitHub Actions workflow.

Removed the intent parser, component registry and runtime layout composer, adaptive navigation and guided purchasing paths, Gemini endpoint, intent-based shopping suggestions, inspector, layout metrics, adaptive-layout preferences, old demo documentation and obsolete tests. Removed the corresponding AI SDK, Gemini provider, and Zod dependencies. The historical Git remote and Vercel project name were retained to preserve URLs and commits. Existing remote secrets, including the dormant Gemini environment binding, were left in place to avoid deleting rollback credentials. StateSync reads no AI configuration. The storefront retains its original theme, product carousel and shopping chat. The chat answers from the bundled catalog and only opens a product when the shopper selects it.

## Architecture and database

| Layer | Files | Responsibility |
| --- | --- | --- |
| Storefront | `index.html`, `style.css`, `app.mjs`, existing catalog and images | Keyword search, explicit filters, sorting, pagination, product variants and photos, specifications, comparison, shortlist, cart, and staged demo checkout. |
| Shopping chat | `shopping-chat.mjs` | Catalog lookups and explicit product links using the classic chat interface. |
| State schema | `statesync-state.mjs` | Schema version 2, catalog-aware validation, legacy cart migration, and projection of queued edits. The schema stores no credentials, tokens, or payment fields. |
| Browser engine | `statesync-browser.mjs` | IndexedDB transactions, per-account storage, pending edits, auth session handling, retry, recovery, device status, and real measurements. BroadcastChannel tells other tabs to reread the durable record. |
| Cloud | `supabase/migrations/20261206162823_statesync_operational_state.sql` | Supabase Auth and an authenticated PostgreSQL exchange. Private tables hold normalized catalog data, versioned accounts, devices and sessions, operation receipts, conflicts, history, and demo orders. |
| Offline and deployment | `sw.js`, `scripts/build.mjs`, `vercel.json` | Bundles the static app; precaches the shell; caches requested product images; excludes auth and API responses from caching. SW cache names include a build hash. |

The browser sends the affected fields, observed values, device and session IDs, and a stable operation UUID. The database derives the account from the authenticated request and locks one account row per transaction. The private function validates keys, data shapes, catalog IDs and sizes. Private tables enable RLS, and the ordinary browser roles have no direct table access. The public wrapper is callable only with authentication. The database rate-limits mutation bursts and uses size limits on exchanges and snapshots.

### Conflict and recovery rules

- Cart quantities are independent per product variant. Independent edits merge. Concurrent writes to the same variant are surfaced as conflicts. A stale quantity cannot silently restore a removed line.
- Search and filters are independent fields. If the server still has the observed value, the change is applied. If both changes agree, the operation succeeds. Otherwise the manager displays both values and lets the shopper choose. Stale conflict resolutions remain open with the latest cloud value.
- Navigation is a coherent group containing route, department, product, previous product, tab, image, and semantic scroll anchor. Product choices use per-product fields. StateSync automatically restores the last synchronized account session after email sign-in or a browser restart. Subsequent changes from other devices are available through the header’s StateSync Manager while the active tab stays in place.
- Confirmation uses an order UUID. The PostgreSQL transaction recalculates the total from its catalog and records the result once, then updates cart lines and clears the review. A repeated request returns the existing outcome. Restoration never completes an order.
- Local history is bounded to 30 entries. PostgreSQL retains the latest 40 meaningful snapshots and returns the most recent 20. Operation receipts are retained to support retry deduplication. History restoration leaves today's cart intact and does not replay purchases.

## Running and deploying

```sh
npm ci
npm run dev
npm run lint
npm run typecheck
npm run test:unit
npm run build
npm run test:e2e
```

Set `STATESYNC_SUPABASE_URL` and `STATESYNC_SUPABASE_PUBLISHABLE_KEY` during the build. They are public connection settings. Local builds can read them from the ignored `.env.statesync.local`. Never put a Supabase service-role key in the browser or build environment. For a fresh backend apply the checked-in SQL migration, then set the Supabase Auth Site URL and redirect allowlist to the deployed storefront. Use a supported SMTP sender for public self-service registration. Email confirmations remain enabled. The deployed storefront requires Supabase settings for sign-in. The test server has a separate local-only guest bundle for offline storage regression tests, while account tests exercise the production sign-in gate.

The browser tests can exercise hosted Supabase by setting two confirmed test accounts in the ignored `.env.statesync.test` using `STATESYNC_TEST_EMAIL`, `STATESYNC_TEST_PASSWORD`, `STATESYNC_TEST_OTHER_EMAIL`, and `STATESYNC_TEST_OTHER_PASSWORD`, then running `npm run build` and `npm run test:cloud`. Set `STATESYNC_VERIFY_EDGE=1` and `STATESYNC_VERIFY_FIREFOX=1` to exercise installed Edge and Playwright Firefox. The same-account test runs in independent browser contexts. The database integration suite executes the real SQL migration in PostgreSQL via PGlite.

The inspector is available through `?demo=1` after sign-in and can see only the signed-in account's snapshots. Set `STATESYNC_INSPECTOR_USER_ID` to restrict it to a demonstration account. Timings are actual browser measurements. Incremental sync counts acknowledged operations. Recovery accuracy compares schema fields after reconstruction, with browser tests checking visible state separately.

## Judge walkthrough

1. Sign in to the same confirmed test account in two browsers. Use **StateSync Manager** to see device names, last active times and sync status.
2. On the laptop, search for gaming laptops, apply price and RAM filters, view a product, select a variant where available, and open Specifications. Add it to the cart and continue to demo order review.
3. Close the laptop tab after **Synchronized**. On the other browser, **Resume previous session** and point to the product, open specs, cart, and unfinished review. Nothing completes automatically.
4. Take one browser offline. Add a different item there. Add another item on the online device. Set different minimum prices in both browsers.
5. Reconnect. Show both cart additions. In **Resolve conflicts**, compare the two prices and choose one.
6. Open **StateSync inspector** while signed in. Show the version, pending operations, latest acknowledgment, recovered field count, and measured timings.

## Acceptance and known boundaries

| SNH-WD-01 output | Implementation evidence |
| --- | --- |
| State capture | Schema tests and browser exercises for query, unsent draft, filters, navigation, variants, comparison, cart, and review. |
| State synchronization | Hosted Supabase login and authenticated PostgreSQL RPC, durable queued edits, acknowledgments and retry. |
| Conflict resolution | Real PostgreSQL transaction tests for independent cart changes, conflicting filters, explicit resolution and duplicate operation IDs. |
| Cross-device recovery | Authenticated browser-context test automatically resumes the stored product, photo/color and specifications without a recovery prompt. |
| Offline/online transition | Persistent-browser reopen with the cached shell and offline cart edits; cloud test reconnects a queued offline device. |
| Unfinished workflows | Guided demo checkout resumes the review and delivery selection without placing an order. Database tests reject duplicate completion. |

The store does not collect personal delivery addresses or card information. Inventory, delivery quotes, payment gateways and promo codes are outside the demo. Scroll recovery uses anchors plus an offset, so exact pixel alignment can differ across screen sizes. The database is provisioned and email/password sign-in was tested with confirmed accounts. Public email delivery and auth redirects need production dashboard configuration and verification. Registered-device lists report last activity rather than claiming live presence. Sync polls while the app is open, without relying on browser background execution. Connection loss cannot make an unsent local change available elsewhere until reconnection.

## Verification record

The build, ESLint and JavaScript type checking for the state schema and build script passed. Two Node cases exercised versioned state migration and real PostgreSQL transaction behavior. Five Playwright cases passed, including actual Supabase authentication and synchronization between Chrome and a mobile-sized Edge browser. Other cases covered closing and reopening offline, refresh and unfinished checkout, old-session recovery, unavailable catalog IDs and removed assistant assets.

In that hosted test run the desktop snapshot measured **785 bytes**, capture **3.9 ms**, local commit **1.4 ms**, and the last acknowledged cloud exchange **99.5 ms**. Reconciliation after reconnect took **331.9 ms**. The mobile reconstruction took **17.5 ms** and matched **19 of 19** expected browsing state fields. The measured desktop browser acknowledged **14 operations** in the scripted flow. These are observations from one run. They are not latency targets or an evaluation of human shopping time.

The storefront build and StateSync acceptance tests are ready for a controlled demo using a confirmed account. Public signup email delivery and its redirect allowlist need production dashboard setup. The existing repository and Vercel domain are retained. The database migration only adds StateSync resources, without deleting existing user data.

The sign-in layout adapts [E-commerce Login UI by Prabhatsinh Rathod](https://www.figma.com/community/file/1054719955443726102/e-commerce-login-ui), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Switchyard uses its own typography, colors, catalog imagery and authentication flow.

## Skiper interaction update

The Next.js App Router serves the storefront and exports to `out/` for Vercel. TypeScript modules in `components/` manage shared search, motion, tooltips and numeric code entry. Tailwind provides shell utilities. The existing StateSync client owns the storefront DOM inside its Next.js boundary so the shopping session still works in the service worker’s offline shell. The local Playwright fixture serves `public/` only for guest storage tests.

Email code sign-in uses the existing Supabase project. To deliver numeric codes for existing accounts, configure the Magic Link email template to include `{{ .Token }}` and configure public SMTP delivery. Password sign-in remains available.

See [design-qa.md](design-qa.md) for component coverage, source access, and verification.
