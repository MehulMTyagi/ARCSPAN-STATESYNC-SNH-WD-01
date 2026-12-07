# Switchyard interaction QA

The result applies to the Switchyard adaptations. Browser screenshots were captured at 1440, 768 and 390 pixels. The comparison sheet pairs the source and Switchyard captures for the sign-in entry point, numeric entry, command search and chat. The source rows depict independent demos. Switchyard places those interactions inside its existing shopping and account flows.

| Reference | Delivered in Switchyard | Coverage |
| --- | --- | --- |
| 21 Family Wallet | Centered pill launcher and bottom-anchored, 361 px sign-in sheet using existing email authentication | Adapted. The public demo also shows phone, passkey and wallet options. Switchyard requires email sign-in at launch. |
| 56 Devouring Details sign-in | Email glyphs disperse on Enter or submit before authentication | Adapted. The canvas samples visible email glyphs in memory. Passwords are excluded. |
| 68 Animated number input | Single-line six-digit entry with rolling digits, paste, mobile autofill and Supabase verification | Adapted. The browser test intercepts email sending and verification. Real numeric email delivery requires the project template and SMTP setup. |
| 106 Smooth caret | Animated caret on compatible storefront inputs | Adapted from the public component. Native fields retain the caret where browser APIs do not provide reliable selection geometry, including email, native number fields, IME and reduced-motion use. |
| 23 Minimal Card Expand | Expandable cards in the four-item key-detail strip and the product recommendations | One key detail is featured above three smaller cards. Selecting a smaller card animates it into the featured position. |
| 42 Animated Icons 001 | Press feedback and an animated confirmation check on Add to cart | Adapted. The source icon collection and waveform demo are outside the shopping interface. |
| 99 Animated Icons 002 | Directional hover feedback on product recommendation links | Adapted from the public example. |
| 43 Vercel Tooltip | Storefront control tooltips with pointer and keyboard support | Adapted. |
| 46 Next.js gooey menu | Compact launcher that expands upward on mouse hover or click and reveals menu actions with a short blur transition | Adapted. The menu opens the existing assistant. |
| 64 Gooey Effect | Gooey backdrop on the chat launcher | Used the registry SVG filter, with attribution. The drag demonstration is outside the shopping interface. |
| 92 Vercel Command Search | Inline shortcut hint and dark command palette anchored to the header search, with catalog suggestions, arrow keys, Enter and Escape | Adapted. The header search still opens full results. |
| 101 Custom Tooltip | Bordered arrow tooltips and accessible trigger descriptions | Adapted from the public example. |
| 104 Scroll Reveal Grid Cards | Four staggered highlights below the product hero, with icons and text entering from opposite directions and a two-column mobile layout | Adapted. Motion follows the user's reduced-motion preference. |

The official Skiper registry returned public source for 64, 99, 101 and 106. It returned a Pro license requirement for the other nine IDs. Those nine behaviors were independently implemented from the public previews and documentation. Exact Pro source and bundled demo assets were not available. [Skiper registry guide](https://www.skiper-ui.com/docs/quick-start)

## Awwwards MCP reference capture

Awwwards MCP 1.23.0 recorded Skiper's login stack, hover census data for previews 23, 42, 46 and 99, and a screenshot and scroll map for preview 104. Capture attempts for the remaining states encountered timeouts, ambiguous scroll containers or missing selectors. Public browser previews supplemented partial MCP results where available. The comparison is based on observable states. It does not establish pixel-level parity.

## Supplied Skiper UI archives

The twelve ZIPs contained saved web pages and compiled browser assets. The new pass used their component markup and motion parameters to refine 21, 23, 42, 46, 56, 68, 92, 99, 101, 104 and 106. The existing 64 filter matched the archive’s color matrix and remains tuned to Switchyard's launcher size. There was no standalone 43 archive. Existing keyboard and pointer tooltip behavior covers that reference. The storefront uses its own components, catalog assets and authentication.

The supplied login shows phone, passkey and crypto wallet modes. Switchyard uses its existing email password and email-code flows. Only the email field participates in the particle animation. The four detail cards reveal on scroll. The selected card moves into the full-width position and shows the full specifications action. The chat menu accepts a typed question and the header exposes the existing account logout.

## Verification

- Captured reference and application views at desktop, tablet and phone sizes. Opened the source login, command palette and tooltip states where accessible.
- Compared reference and implementation captures side by side. The shortcut key is shown inside the search bar. The command palette opens in place and the chat menu grows upward from its launcher.
- Verified the exported Next.js page opens sign-in without hydration errors. An initial hydration conflict was fixed by giving the existing StateSync runtime an isolated DOM boundary.
- Playwright covers password authentication and recovery with real Supabase, mocked code request and verification, offline reopening, product variants, cart and checkout, keyboard command search, and chat prompts.
- Lint, type checking, the production export and the state and database test suites passed.

The Awwwards pass captured the revised launcher, sign-in panel, search, key details, expanded recommendation, chat menu and chat panel at 390, 768 and 1440 pixels. None of those states produced horizontal overflow. Lint, TypeScript, the Next.js production export, two unit and database tests, and nine Playwright tests passed.
