# Switchyard WebMorph runtime composition audit

## Baseline at commit 44d2030

| Area | Finding | File evidence |
| --- | --- | --- |
| Intent detection | Storefront search used a local pattern parser. Chat already used Gemini structured output and a local fallback. The parser returned a single preferred laptop mode alongside several task signals. It did not capture expertise, a delivery target or a cross-department composition. | `app.js` detect and planShoppingGoal. `api/chat.mjs` decision schema. `shopping-chat.js` handleAIReply and respondLocally. |
| Product selection | Department and product filters constrained the catalog independently of the workspace. Multiple departments triggered a chooser. | `app.js` department, matchingProducts and search submit. |
| Layout and composition | A scored, validated list genuinely combined registered panels within one department. The rest of the storefront still depended on laptop modes and the leading panel for key placement and visibility. There was no single schema for regions, panel widths, navigation, controls and step sequences. | `webmorph.js` compose and validPlan. `workspace.js` planForView and renderWorkspace. `app.js` arrangeShoppingLayout and rebuild. |
| State and feedback | The cart, product and variant selections, per-section feedback, locks and undo were already present. Layout updates could replace controls while someone was using them. | `workspace.js` snapshot, applySnapshot and cart handlers. `app.js` renderCurrent and responsive listener. |
| Explanation and measurement | A lead-section status explained some signals. The controlled benchmark measured clicks and elapsed task time. It did not record layout update cost or the number of displayed sections. | `workspace.js` renderWorkspace. `tests/benchmark.spec.mjs`. |

## Implementation

| File | Change |
| --- | --- |
| `webmorph.js` | Normalizes category sets, compound objectives, urgency, deadline, expertise, accessibility and bounded catalog constraints. The registry has 24 entries with relevance signals, trusted actions and placement or data requirements where applicable. The schema adds region visibility, panel spans, density, ordered navigation, available controls and guided step sequences. The validator checks the complete result against its canonical locally composed form. |
| `app.js` | Resolves explicit multi-department requests without a forced chooser. Ambiguous alternatives still ask which department to open. Rebuild consumes the validated schema for the workflow, navigation, product sections and density while keeping existing catalog filtering and sort behavior. |
| `workspace.js` | Renders cross-department setup cards, product recommendations, a beginner questionnaire, spending-limit controls, technical breakdowns, weight and battery meters, and a delivery planning sequence. Reuses the comparison matrices, checkouts and steppers. Preserves budget drafts and workflow steps, defers passive device-context changes during panel interaction, and records composition explanations and measurements. |
| `shopping-chat.js`, `api/chat.mjs` | Extends the existing provider contract for expertise and timing, bounds assistant-supplied filters, and falls back when responses contain invalid action data. If a reply arrives while the shopper edits a control or uses a dialog, it offers an explicit action to apply the change. The assistant does not supply executable content or layout markup. |
| `index.html`, `style.css` | Adds a collapsible explanation, opt-in developer view, and schema-controlled panel widths using the storefront's existing colors and type. The carousel, key-detail strip and purchase section retain their established relative order. |
| `package.json`, `playwright.config.mjs`, `eslint.config.mjs`, `tests/` | Adds engine tests, an API request integration test, browser regressions, and measured composition latency and section count to the existing benchmark. Separates Node tests from Playwright discovery. |

### How it works

Search or chat supplies shopping signals and constraints. The browser combines these with device context, recent component usage, selected products, cart count and explicit feedback. The registry supplies the only allowed component IDs and actions. The composer selects eligible components, ranks them and assigns visibility, order and span. The renderer uses the same schema to arrange sections and build navigation. Existing transitions animate the change and respect reduced motion.

An explicit laptop-and-bag request introduces a setup panel that carries the relevant departments through navigation. A laptop goal can combine a technical breakdown, travel shortlist, spending limit and weight/battery chart in one view. The set of open panels and their widths respond to available space. The existing normal browse and undo controls remain available.

### Measurements and scope

Add `?demo=1` to the storefront URL, then open **Why this layout?** and **Developer demonstration**. The developer view shows the normalized intent, device context and active schema. Its timer records clicks, elapsed time, and the final displayed-section count for a manually completed standard or adaptive run. The update timer measures synchronous browser work through applying the layout. Animation duration, network time and human evaluation are separate.

The automated benchmark uses the same two model prices and RAM values in both paths. It runs three times per path in desktop Chrome. Setup and browser loading are outside the task timer. Input is filled programmatically.

| Path | Clicks | Median task time | Median synchronous layout update | Displayed sections at finish |
| --- | ---: | ---: | ---: | ---: |
| Standard catalog | 3 | 257 ms | 9.8 ms | 5 |
| Adaptive comparison | 1 | 140 ms | 7.0 ms | 7 |

Latest local run: ESLint, JavaScript type checking, and the production asset build passed. Node reported 5 passing engine and API integration tests. Playwright reported 31 passing browser cases in 25.3 seconds. The focused tests cover compound departments, an expertise and urgency change, a mobile resize with an active draft, and a provider reply held while editing.

These are local automation samples. They do not establish a human task-speed advantage. The local suite covers search and chat, desktop and narrow-screen composition, urgency, accessibility and reduced motion, keyboard focus, drafts, checkout and cart persistence, invalid model replies, provider unavailability and the existing comparisons.

### Limits

- The catalog contains demo prices and manufacturer specifications. Delivery planning records a shopper's target and identifies the stock, dispatch and transit information a carrier would need. It does not estimate delivery dates. Checkout remains simulated.
- Cross-department shopping composes a shared setup workspace. An entered budget applies to the active department. It does not optimize a combined cart total.
- Learning and the cart are browser-local. Budget drafts and step positions last for the session.
- Semantic interpretation is bounded by the registered vocabulary and local fallback. Browser tests control provider replies. They do not measure real model accuracy or validate non-Chromium browser behavior or screen-reader output.

## Previous audit and release evidence

The section below describes the earlier release and its own verification runs.


# Switchyard engineering audit

## Initial review of 70b72ae

Line references below refer to the [audited revision](https://github.com/MehulMTyagi/switchyard-webmorph/tree/70b72ae). The supplied recording illustrates a simulated intent selector. The production repository is the basis for these assessments.

| Requirement | Initial status | Evidence at the audited revision |
|---|---|---|
| Structured intent | Partial | `app.js:3` extracts department, budget, urgency, size and accessibility. `api/chat.mjs:24` validates a model decision but accepts one layout mode. |
| Component registry | Missing | `app.js:286` directly selects the renderer. Component metadata and an action registry are absent. |
| Component scoring | Missing | `app.js:130` ranks products. `renderLaptopWorkflow` selects an entire template. |
| Runtime layout schema | Missing | `app.js:169,286` independently map modes to navigation and markup. |
| Hierarchy, arrangement, navigation, sequence, density and controls | Partial | `app.js:169,216,286,326` already moves navigation, promotes travel metrics and offers urgent checkout. Combinations resolve to a single mode. |
| Animated live transformations | Partial | `app.js:202,216` rebuilds in place. `style.css` animates the product slider and honors reduced motion. Task panels have no transition. |
| Context | Partial | `app.js:263` adapts comparison for a narrow screen. Chat sends conversation history. Component priorities do not use interaction history. |
| Feedback and learning | Partial | `app.js:100,487` and the remember handler save standard layout, readability and travel sort. No component feedback or learned priorities. |
| Accessible transformations | Implemented for larger text and reduced motion | `app.js:263,522` and `style.css` provide larger controls, stacked comparison and OS motion support. |
| Explanation, undo, restore and lock | Partial | `app.js:268,513` explains modes and restores one preceding view. No saved composition or lock. |
| Shopping state | Partial | `app.js:97,442,535` retains a product in some transitions but resets variants and has only single-product checkout. No cart. |
| Fallback and clarification | Implemented | `shopping-chat.js:127,222` handles provider failure locally. `app.js:500` and the search form request a department for ambiguous input. |
| Workflow metrics | Partial | `HACKATHON-DEMO.md` documents a controlled three-click vs one-click comparison. No repeatable benchmark or elapsed-time measurement in the repo. |
| Content and tooling | Mixed | `index.html`, `manufacturer-catalog.js` and `app.js:535` already use INR, catalog descriptions and clearly simulated checkout. `package.json` had dependencies only, with no lint, type, production build or E2E commands. |

## Delivered architecture

The search form extracts structured shopping constraints locally. Chat sends a bounded history and storefront context to the existing Gemini function. Its Zod output schema describes an objective, category, urgency, budget, product constraints, accessibility preference, confidence and suggested component IDs. A low-confidence shopping action asks for clarification. The local parser remains available on provider failure.

The browser combines the structured intent and current catalog matches with eight registered components in `webmorph.js`. Eligibility depends on department and requested signals. The scorer accounts for the primary objective, urgency, explicit section votes, bounded local interaction counts and approved model hints. Available width, urgency and readability determine which secondary panels start collapsed. The same ordered plan supplies the navigation targets and trusted renderers in `workspace.js`. Rendering accepts registered IDs and exact registered action lists. Model output supplies data. All markup and handlers live in the repository.

The existing slider, photos, department guides, comparison table, size selectors and checkout remain the underlying storefront. Local storage holds cart lines, preferences and saved layouts. Session memory holds the active product and its variants. An explicit saved snapshot can restore a particular selection. Undo restores the preceding layout without undoing a cart purchase.

## Compliance and verification

| Requirement | Delivered behavior | Evidence |
|---|---|---|
| 1. Structured intent | Search and chat capture multiple objectives, urgency, budget, constraints and readability. Ambiguity can trigger clarification. | `app.js` detect and department, `api/chat.mjs` decision, `shopping-chat.js` handleAIReply |
| 2. Registry | Eight reusable panel definitions declare department, supported signals, actions and base priority. | `webmorph.js` registry |
| 3. Prioritization | Scores and sorts eligible panels from current intent, feedback and prior interactions. | `webmorph.js` compose, feedback E2E |
| 4. Orchestration | A validated ordered array drives rendering and navigation at runtime. A combined development and travel goal can simultaneously include a spending-limit panel. | `webmorph.js` validPlan, `workspace.js` planForView and renderWorkspace |
| 5. Six interface changes | Lead panel determines hierarchy. Cards, shortlists and tables change arrangement. Links follow panel order and target model-specific details. Urgency shortens the sequence to budget and review. Secondary panels collapse, and controls vary by task. | `app.js` renderNavigation and adaptiveDetails, `workspace.js` panelRenderers, secondary-navigation E2E |
| 6. Live animated transformation | Panel entrances and position changes animate within the document. The OS reduced-motion setting disables these animations. | `workspace.js` animatePanels, motion and same-document E2Es |
| 7. Context | Width changes recompose the layout. Urgency, readability, feedback and earlier section interactions influence decisions. | `app.js` narrowComparison listener, `webmorph.js` compose |
| 8. Persistent feedback | Shoppers prioritize or lower a section. A capped per-component count records navigation and control use on this browser. | `workspace.js` layoutManagementControls and click handler, persistence E2E |
| 9. Accessibility | Larger text and controls, reduced density, stacked comparisons, native expandable sections, keyboard focus on technical destinations and dialog checkout. | `style.css`, `app.js` setReadable, mobile and focus E2Es |
| 10. Explain, undo, restore, lock | The status explains the leading section and applicable constraints. Layout options allow locking, saving and restoring per department. Undo restores one preceding state. | `workspace.js` snapshot, applySnapshot and lockedLayout, feedback E2E |
| 11. Shopping state | Compatible selected products and shoe variants survive transformations. Explicit filters can select a different valid variant. Cart lines retain product, color, size and quantity across departments and reload. | `app.js` renderCurrent, `workspace.js` renderCart, cart E2E |
| 12. Unavailable or uncertain intent | Local catalog handling covers a failed provider request. Ambiguous input asks for clarification. Unsupported component hints are discarded. | `shopping-chat.js` submitChat, `webmorph.js` validateHints, offline and uncertain-response E2Es |
| 13. Workflow metrics | A repeatable benchmark checks the same prices and RAM through ordinary browsing and adaptive comparison. It records actual click events, elapsed time and successful completion. | `tests/benchmark.spec.mjs` |

## Changed files

- `webmorph.js` and `workspace.js` implement the registry, scoring, rendering, feedback, shopping state and cart.
- `app.js`, `shopping-chat.js` and `api/chat.mjs` connect the existing detectors, search, chat and product controls to the new engine.
- `index.html` and `style.css` add the cart and accessible controls within the existing theme. The catalog and image assets required no edits.
- `package.json`, `package-lock.json`, `eslint.config.mjs`, `tsconfig.json` and `storefront.d.ts` define repeatable lint and JavaScript type checks across the frontend, catalog, engine and server handler.
- `scripts/build.mjs` copies an allowlist of storefront assets into the production directory. Vercel builds the API separately. `.gitignore` and `.vercelignore` exclude generated output.
- `playwright.config.mjs`, `tests/server.mjs`, `tests/webmorph.spec.mjs` and `tests/benchmark.spec.mjs` run browser checks against the built assets. `HACKATHON-DEMO.md` contains the judging walkthrough.

## Measured evidence

The local verification on 5 December 2026 passed ESLint, TypeScript with JavaScript checking, the static production build and all 14 Playwright cases. The browser suite used desktop Chrome and a 360-pixel viewport. It exercised real storefront controls and used controlled API responses for ambiguity, combined model hints and provider failure. During testing a combined gaming/travel action focused the generic product region. The corrected handler now sends focus to the selected product's graphics section or ports section, as verified by the secondary-navigation test.

| Local Chrome task | Successful runs | Actual clicks per run | Elapsed samples | Median |
|---|---:|---:|---|---:|
| Retrieve both demo prices and RAM using the standard product navigation | 3/3 | 3 | 292, 131, 146 ms | 146 ms |
| Retrieve the same four values using adaptive comparison | 3/3 | 1 | 144, 97, 75 ms | 97 ms |

The clock starts after Home is ready and includes browser actions and result assertions. Playwright fills the prompt programmatically. These figures measure a controlled browser workload. User reading time, manual typing and model latency need separate measurement.

## Production readiness

Vercel ran the production build and marked deployment `dpl_DKfPHr9bCvyf198Wb4CCMnfphzHD` ready at [Switchyard](https://switchyard-webmorph.vercel.app). A production Chrome session sent two real Gemini requests and received HTTP 200 for both. The request for programming on flights under INR 100000 generated portable, work and budget panels. A fresh urgent laptop request under INR 50000 generated the quick panel, retained the limit and showed zero eligible order buttons. The same session added a Navy Blue Air Force variant, reloaded, and verified the cart contents. The browser recorded zero uncaught page errors during that walkthrough.

The storefront is ready for a live hackathon demonstration. Source access for judges and the event submission itself are separate from deployment.

## Operating limits

The planning vocabulary covers the registered storefront capabilities. Laptops have the broadest composition, with packing and fit panels for bags and shoes. Feedback is browser-local and learning uses bounded counters. Checkout is simulated. Prices are INR demo values and catalog configuration options can vary. The availability of live stock, delivery dates, benchmark FPS and measured battery runtime is outside the catalog. The browser suite covers Chrome with emulated narrow width. Cross-browser, screen-reader, multi-tab concurrency, load and human usability studies remain unverified.
