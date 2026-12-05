# Switchyard hackathon demo

Open [Switchyard](https://switchyard-webmorph.vercel.app) in a fresh browser session. Use **Shopping chat** for Gemini or the search bar for local intent detection.

1. Open **Laptops**. Start with the product slider and ordinary product links.
2. Ask **Find a laptop for programming**. The programming cards move above the carousel. They lead with processor, memory and storage. **View development specs** goes straight to the selected product's technical details.
3. Ask **Find a laptop for frequent travel**. The cards give way to a compact shortlist. Weight and battery capacity move up, **Check ports** replaces the development action, and the shopper can change the ranking. Choose **Largest battery first** and use **Remember this layout** under Layout options to save it for future travel searches.
4. Ask **I urgently need a laptop under ₹50,000**. The slider and spec-heavy details give way to a budget form and order-review workflow. The catalog has zero matches at that price. Explicitly accept the nearest supported budget, then review a simulated order. The preview collects no personal or payment details.
5. Ask **Compare coding laptops under ₹70,000**, then **Make those lighter and keep my budget**. The shortlist keeps the budget and workload. **Undo** restores the comparison. On a phone or with **Use larger text**, the comparison opens as stacked cards with full specs available on demand.

## Two-minute judging script

| Time | Action | What to point out |
|---|---|---|
| 0:00–0:20 | Start on Laptops. Search **Laptop for compiling on flights under 100k**. | Programming, travel and budget panels share the page. The navigation follows their order. Open a model's development specs or check its ports. |
| 0:20–0:40 | Open Layout options, choose Programming picks and select **Prioritize section**. Select **Remember this layout**, then **Lock layout**. | A user preference affects the order. A locked department keeps that composition while product matches can change. Unlock before the next step. |
| 0:40–1:05 | Ask chat **I urgently need a laptop under ₹50,000**. Accept the offered budget only if desired. | The shopper sees an honest empty result and controls the budget change. Order review collects no payment details. |
| 1:05–1:30 | Choose **Restore saved layout**, then narrow the window or ask for larger text. | Previously selected constraints return. Lower-priority components collapse and the registered actions remain reachable. |
| 1:30–1:50 | In Shoes, choose a size, add the shoe to Cart, then switch to Bags. Open the cart. | The item and chosen variant survive the department change. |
| 1:50–2:00 | Show the measured comparison below. | State exactly which task, interactions and timings were measured. |

The original sneaker storefront supplied the visual base and the first five shoe entries. WebMorph adds the catalog, intent detection, task-specific layouts, Gemini integration, and the reversible storefront transformations. Catalog prices, including the legacy sneakers, are sample INR values. Battery figures are listed capacities, and the demo does not claim inventory or delivery dates.

### AI shopping chat

On Vercel, the chat sends the current message, up to eight recent turns, and the active department and filters to a server function. The model receives Switchyard's demo catalog. It can answer questions or propose a supported storefront action. Switchyard validates the action and handles the actual products, layout, source links, and checkout.

The deployed function uses the project's Vercel AI Gateway authentication by default. Enable AI Gateway for the team if the provider asks for account activation. Alternatively, add `GOOGLE_GENERATIVE_AI_API_KEY` as a server-side Vercel environment variable and redeploy to use Gemini directly. Keep the key out of client code and Git.

The widget shows **AI shopping assistant** after a successful model reply. Opening the HTML file directly, or using the site when the model is unavailable, uses **Local catalog mode**.

## Measured walkthrough

The task was to retrieve the demo price and RAM for the ThinkPad L14 Gen 5 (AMD) and ThinkPad T14 Gen 5 (AMD) from Home. Both match the coding use case and cost less than ₹70,000 in the demo catalog.

| Path | Steps measured | Clicks |
| --- | --- | ---: |
| Standard catalog browsing | Click Laptops, then each of the two named products | 3 |
| Adaptive search | Type the comparison request, then click Search | 1 after typing |

Chrome automation verified the prices and RAM in both paths. This is a controlled click count for the two specified paths. It does not include typing effort and does not measure shopper time or preferences.
