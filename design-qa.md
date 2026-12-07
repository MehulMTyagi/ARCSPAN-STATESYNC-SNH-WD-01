# Switchyard interaction QA

final result: passed

The result applies to the Switchyard adaptations. Browser screenshots were captured at 1440, 768 and 390 pixels. The comparison sheet pairs the source and Switchyard captures for the sign-in entry point, numeric entry, command search and chat. The source rows depict independent demos. Switchyard places those interactions inside its existing shopping and account flows.

| Reference | Delivered in Switchyard | Coverage |
| --- | --- | --- |
| 21 Family Wallet | Centered, animated sign-in card with existing email authentication | Adapted. The public demo also shows phone, passkey and wallet options. Switchyard uses email and opens sign-in on arrival. |
| 56 Devouring Details sign-in | Credential fields with animated focus and submit feedback | Adapted. No disappearing-text or particle animation captures entered credentials. |
| 68 Animated number input | Six-digit entry with per-digit animation, paste, mobile autofill and Supabase verification | Adapted. The browser test intercepts email sending and verification. Real numeric email delivery requires the project template and SMTP setup. |
| 106 Smooth caret | Animated caret on compatible storefront inputs | Adapted from the public component. Native fields retain the caret where browser APIs do not provide reliable selection geometry, including email, native number fields, IME and reduced-motion use. |
| 23 Minimal Card Expand | Recommendation-card hover expansion and animated StateSync disclosures | Adapted to existing product and account actions. |
| 42 Animated Icons 001 | Press feedback on existing commerce actions | Adapted. The source icon collection and waveform demo are outside the shopping interface. |
| 99 Animated Icons 002 | Directional hover feedback on product recommendation links | Adapted from the public example. |
| 43 Vercel Tooltip | Storefront control tooltips with pointer and keyboard support | Adapted. |
| 46 Next.js gooey menu | Anchored shopping assistant opening with actionable suggestion buttons | Adapted. The menu opens the existing assistant. |
| 64 Gooey Effect | Gooey backdrop on the chat launcher | Used the registry SVG filter, with attribution. The drag demonstration is outside the shopping interface. |
| 92 Vercel Command Search | Ctrl/⌘ K, catalog suggestions, arrow keys, Enter and Escape | Adapted. The header search still opens full results. |
| 101 Custom Tooltip | Bordered arrow tooltips and accessible trigger descriptions | Adapted from the public example. |
| 104 Scroll Reveal Grid Cards | Four animated highlights below the product hero, with a two-column mobile layout | Adapted. Motion follows the user's reduced-motion preference. |

The official Skiper registry returned public source for 64, 99, 101 and 106. It returned a Pro license requirement for the other nine IDs. Those nine behaviors were independently implemented from the public previews and documentation. Exact Pro source and bundled demo assets were not available. [Skiper registry guide](https://www.skiper-ui.com/docs/quick-start)

## Verification

- Captured reference and application views at desktop, tablet and phone sizes. Opened the source login, command palette and tooltip states where accessible.
- Compared reference and implementation captures side by side. The desktop keyboard shortcut now becomes a search icon on touch-sized layouts, and the chat uses the launcher as its animation origin.
- Verified the exported Next.js page opens sign-in without hydration errors. An initial hydration conflict was fixed by giving the existing StateSync runtime an isolated DOM boundary.
- Playwright covers password authentication and recovery with real Supabase, mocked code request and verification, offline reopening, product variants, cart and checkout, keyboard command search, and chat prompts.
- Lint, type checking, the production export and the state and database test suites passed.
