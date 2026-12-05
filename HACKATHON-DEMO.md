# Switchyard hackathon demo

Open [the storefront](./index.html) in Chrome or Edge. Use a fresh browser session so any remembered layouts do not affect the demo.

1. Search for **Compare coding laptops under ₹70,000**. The comparison moves above the product slider and shows the two matching laptops together.
2. Search for **Make it lightweight and quick**. The budget and coding goal carry over. The storefront replaces the table with a shorter list ordered by weight and promotes weight in the product highlights.
3. Click **Undo** to restore the comparison, then search for **Travel bag for a 15.6-inch laptop**. Show how the same page now emphasizes capacity, laptop fit, and what fits inside.

For the conversational version, open **Shopping chat** and send the same prompts. Leave the chat open so the audience can see the page rearrange after each message. Send **Undo** in chat to restore the previous layout.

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
