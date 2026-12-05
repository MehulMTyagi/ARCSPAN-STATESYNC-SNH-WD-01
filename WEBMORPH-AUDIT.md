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
