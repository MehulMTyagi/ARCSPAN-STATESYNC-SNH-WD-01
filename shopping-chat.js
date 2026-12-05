"use strict";

const chatPanel = $("#shopChat");
const chatToggle = $("#shopChatToggle");
const chatInput = $("#shopChatInput");
const chatLog = $("#shopChatLog");
const starterPrompts = [
  "Compare coding laptops under ₹70,000",
  "Travel bag for a 15.6-inch laptop",
  "Altra shoes in size 9"
];

function addChatMessage(text, { user = false, actions = [], sources = [] } = {}) {
  const message = document.createElement("div");
  message.className = "shopChatMessage" + (user ? " shopChatUser" : "");
  const label = document.createElement("strong");
  label.textContent = user ? "You" : "Switchyard";
  const body = document.createElement("p");
  body.textContent = text;
  message.append(label, body);
  for (const { label: title, url } of sources) {
    const link = document.createElement("a");
    link.textContent = title + " ↗";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener";
    message.append(link);
  }
  if (actions.length) {
    const row = document.createElement("div");
    row.className = "shopChatActions";
    for (const { label: title, run } of actions) {
      const option = document.createElement("button");
      option.type = "button";
      option.textContent = title;
      option.addEventListener("click", run);
      row.append(option);
    }
    message.append(row);
  }
  chatLog.append(message);
  chatLog.scrollTop = chatLog.scrollHeight;
}

function setChatOpen(open) {
  chatPanel.hidden = !open;
  chatToggle.setAttribute("aria-expanded", String(open));
  chatToggle.hidden = open;
  if (open) {
    if (!chatLog.childElementCount) {
      addChatMessage("Tell me what you’re looking for. I can open the right department and rearrange it around your goal.", {
        actions: starterPrompts.map((prompt) => ({ label: prompt, run: () => submitChat(prompt) }))
      });
    }
    chatInput.focus();
  } else chatToggle.focus();
}

function catalogAnswer(text, plan) {
  const question = /\b(?:what|which|how|does|is|can it|tell me about|details for)\b/i;
  const topic = /\b(price|cost|ram|memory|storage|ssd|weight|weigh|battery|ports?|capac\w*|size|materials?|colors?|colours?|fit)\b/i;
  if (!question.test(text) || !topic.test(text)) return null;
  const named = allProducts.find((item) => text.toLowerCase().includes(item.name.toLowerCase()));
  const refersToSelected = /\b(this|it|current|selected)\b/i.test(text);
  if (!named && !refersToSelected && (plan.intent.choices.length || plan.intent.laptopMode)) return null;
  const product = named || visible[index];
  if (!product) return null;
  const catalog = {
    price: money(product) + " demo price",
    ram: product.ram && product.ram + " GB RAM",
    storage: product.ssd && (product.ssd === 1024 ? "1 TB SSD" : product.ssd + " GB SSD"),
    weight: product.weight,
    battery: product.battery,
    ports: product.ports,
    capacity: product.capacity && product.capacity + " L",
    size: product.sizes?.length ? product.sizeSystem + " " + product.sizes.join(", ") : undefined,
    material: product.material || product.details?.Upper,
    color: product.colors?.join(", "),
    fit: product.sleeve || product.fit
  };
  const aliases = {
    price: /\b(price|cost|how much)\b/i, ram: /\b(ram|memory)\b/i, storage: /\b(storage|ssd)\b/i,
    weight: /\b(weight|weigh)\b/i, battery: /\bbattery\b/i, ports: /\bports?\b/i, capacity: /\bcapac\w*\b/i,
    size: /\bsizes?\b/i, material: /\bmaterials?\b/i, color: /\b(colou?rs?)\b/i, fit: /\bfit\b/i
  };
  const facts = Object.entries(aliases).filter(([field, pattern]) => catalog[field] && pattern.test(text))
    .map(([field]) => field[0].toUpperCase() + field.slice(1) + ": " + catalog[field]);
  return { product, facts };
}

function summarizeLayout() {
  if (!visible.length) return "I couldn’t find a match in " + categoryNames[view.category] + ". Try a higher budget or say “show all”.";
  const count = visible.length + (visible.length === 1 ? " match" : " matches");
  if (!view.standard && view.category === "laptop") return laptopReason() + " " + count + ".";
  if (view.category === "bag") return "I opened Bags with capacity, compartments and laptop fit up front. " + count + ".";
  if (view.category === "shoe") return "I opened Shoes with product names, available sizes and colors. " + count + ".";
  return "I opened the laptop catalog. " + count + ".";
}

function applyChatPlan(plan, category = plan.categories[0]) {
  applyShoppingGoal(plan, category);
  const chosen = visible[index];
  window.scrollTo({ top: 0, behavior: "instant" });
  addChatMessage(summarizeLayout(), {
    actions: chosen ? [{ label: "View " + chosen.name, run: () => {
      const position = view.category === category ? visible.findIndex(({ id }) => id === chosen.id) : -1;
      if (position < 0) department(category, null, chosen.id);
      else moveTo(position);
      setChatOpen(false);
      $("#product").tabIndex = -1;
      $("#product").focus({ preventScroll: true });
      $("#product").scrollIntoView();
    } }] : []
  });
}

function submitChat(raw) {
  const text = raw.trim();
  if (!text) return;
  chatInput.value = "";
  addChatMessage(text, { user: true });
  if (/^(?:undo(?: that| layout change)?|go back|previous layout)[.!]?$/i.test(text)) {
    addChatMessage(restoreShoppingLayout() ? "I restored the previous layout." : "There’s no earlier layout to restore yet.");
    return;
  }
  if (/^(?:home|go home|back to home)[.!]?$/i.test(text)) {
    department(null);
    window.scrollTo({ top: 0, behavior: "instant" });
    addChatMessage("Back on the Switchyard landing page.");
    return;
  }
  if (view.category && /^show all(?: products| (?:laptops|bags|shoes))?[.!]?$/i.test(text)) {
    department(view.category);
    window.scrollTo({ top: 0, behavior: "instant" });
    addChatMessage(summarizeLayout());
    return;
  }
  if (/^why\b/i.test(text) && view.category) {
    addChatMessage(summarizeLayout());
    return;
  }
  const plan = planShoppingGoal(text);
  const facts = catalogAnswer(text, plan);
  if (facts) {
    addChatMessage(facts.product.name + "\n" + (facts.facts.length ? facts.facts.join("\n") : "The demo catalog doesn’t list that detail."), {
      sources: facts.product.source ? [{ label: facts.product.sourceLabel, url: facts.product.source }] : []
    });
    return;
  }
  if (plan.categories.length === 1) {
    applyChatPlan(plan);
  } else if (plan.categories.length > 1) {
    addChatMessage("Which department should I open first?", {
      actions: plan.categories.map((category) => ({ label: categoryNames[category], run: () => applyChatPlan(plan, category) }))
    });
  } else {
    addChatMessage("I can help you shop for laptops, bags, and shoes. Tell me the product and what matters to you, such as budget, size, or weight.");
  }
}

chatToggle.addEventListener("click", () => setChatOpen(true));
$("#shopChatClose").addEventListener("click", () => setChatOpen(false));
$("#shopChatForm").addEventListener("submit", (event) => {
  event.preventDefault();
  submitChat(chatInput.value);
});
chatPanel.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setChatOpen(false);
});
