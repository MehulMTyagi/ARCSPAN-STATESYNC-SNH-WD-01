"use strict";

const chatPanel = $("#shopChat");
const chatToggle = $("#shopChatToggle");
const chatInput = $("#shopChatInput");
const chatLog = $("#shopChatLog");
const chatHistory = [];
let chatPending = false;
const assistancePrompts = ["Help me choose", "Show technical specs"];
const starterPrompts = [...assistancePrompts, "Find a laptop for frequent travel"];

function addChatMessage(text, { user = false, actions = [], sources = [], record = true } = {}) {
  if (record) {
    chatHistory.push({ role: user ? "user" : "assistant", content: text.slice(0, 700) });
    if (chatHistory.length > 8) chatHistory.shift();
  }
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
        record: false, actions: starterPrompts.map((prompt) => ({ label: prompt, run: () => submitChat(prompt) }))
      });
    }
    chatInput.focus();
  } else chatToggle.focus();
}

function catalogAnswer(text, plan) {
  const question = /\b(?:what|which|how|does|is|can it|tell me about|details for)\b/i;
  const topic = /\b(price|cost|ram|memory|storage|ssd|weight|weigh|battery|ports?|capac\w*|size|materials?|colors?|colours?|fit)\b/i;
  if (!question.test(text) || (!topic.test(text) && !plan.intent.detailFields.length)) return null;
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
    color: (product.colorLabels || product.colors)?.join(", "),
    fit: product.sleeve || product.fit
  };
  const aliases = {
    price: /\b(price|cost|how much)\b/i, ram: /\b(ram|memory)\b/i, storage: /\b(storage|ssd)\b/i,
    weight: /\b(weight|weigh)\b/i, battery: /\bbattery\b/i, ports: /\bports?\b/i, capacity: /\bcapac\w*\b/i,
    size: /\bsizes?\b/i, material: /\bmaterials?\b/i, color: /\b(colou?rs?)\b/i, fit: /\bfit\b/i
  };
  const facts = Object.entries(aliases).filter(([field, pattern]) => catalog[field] && pattern.test(text))
    .map(([field]) => field[0].toUpperCase() + field.slice(1) + ": " + catalog[field]);
  for (const field of plan.intent.detailFields) {
    if (field in aliases) continue;
    const row = productFactRows(product)[field];
    if (row?.[2]) facts.push(row[1] + ": " + row[2]);
  }
  return { product, facts };
}

function summarizeLayout() {
  if (laptopLayout() === "quick" && !visible.length) return laptopReason() + " No laptops match the current filters.";
  if (!visible.length) return "I couldn’t find a match in " + categoryNames[view.category] + ". Try a higher budget or say “show all”.";
  const count = visible.length + (visible.length === 1 ? " match" : " matches");
  if (view.detailFields?.length && laptopLayout() !== "quick") return "Requested details are at the top of the storefront. " + count + ".";
  if (!view.standard && view.category === "laptop") return laptopReason() + " " + count + ".";
  if (view.category === "bag") return "I opened Bags with capacity, compartments and laptop fit up front. " + count + ".";
  if (view.category === "shoe") return "I opened Shoes with product names, available sizes and colors. " + count + ".";
  return "I opened " + categoryNames[view.category] + ". " + count + ".";
}

function announceChatLayout(category, prefix = "") {
  const chosen = visible[index];
  window.scrollTo({ top: 0, behavior: "instant" });
  addChatMessage(prefix && visible.length ? prefix + "\n\n" + summarizeLayout() : summarizeLayout(), {
    actions: chosen && laptopLayout() !== "quick" ? [{ label: "View " + chosen.name, run: () => {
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
function applyChatPlan(plan, category = plan.categories[0]) {
  applyShoppingGoal(plan, category);
  announceChatLayout(category);
}

function respondLocally(text) {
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
  if (plan.intent.readable !== undefined && !plan.intent.choices.length && !plan.intent.laptopMode && !plan.intent.budget) {
    setReadable(plan.intent.readable);
    addChatMessage(plan.intent.readable ? "I turned on larger text and controls." : "I restored the standard text and controls.");
    return;
  }
  const facts = catalogAnswer(text, plan);
  if (facts) {
    focusProductDetails(facts.product, plan.intent.detailFields);
    addChatMessage(facts.product.name + "\n" + (facts.facts.length ? facts.facts.join("\n") : "The demo catalog doesn’t list that detail."), {
      sources: facts.product.source ? [{ label: facts.product.sourceLabel, url: facts.product.source }] : []
    });
    return;
  }
  if (plan.categories.length === 1 || plan.intent.compound) {
    applyChatPlan(plan);
  } else if (plan.categories.length > 1) {
    addChatMessage("Which department should I open first?", {
      actions: plan.categories.map((category) => ({ label: categoryNames[category], run: () => applyChatPlan(plan, category) }))
    });
  } else if (plan.intent.expertise) {
    addChatMessage("What are you shopping for?", {
      actions: categoryKeys.map((category) => ({ label:categoryNames[category], run:() => applyChatPlan(plan, category) }))
    });
  } else {
    addChatMessage("I can help you shop for laptops, bags, shoes, headphones, and monitors. Tell me the product and what matters to you, such as budget, size, or weight.");
  }
}

function storefrontContext() {
  const numeric = ["budget", "ram", "ssd", "capacity", "sleeve", "size"];
  const fields = [...numeric, "brand", "color", "sizeSystem", "use"];
  const filters = Object.fromEntries(fields.filter((key) => view.filters[key])
    .map((key) => [key, numeric.includes(key) ? Number(view.filters[key]) : view.filters[key]]));
  return { category: view.category, selected: visible[index]?.id || null,
    mode: view.category === "laptop" ? (view.standard ? "standard" : view.laptopMode) : null, readable: view.readable, filters };
}

function focusProductDetails(product, fields) {
  if (!product || !fields.length) return;
  const category = categoryKeys.find(key => products[key].includes(product));
  department(category, { detailFields:fields, laptopMode:laptopLayout() === "quick" ? "browse" : null }, product.id, view.category === category);
}
function handleAIReply(result, message = "") {
  if (!result || typeof result.reply !== "string" || result.reply.length > 700 || !["answer", "shop", "clarify", "undo", "home", "layout"].includes(result.action)) {
    throw new Error("Invalid AI shopping reply");
  }
  if (result.action === "shop" && result.confidence === "uncertain") {
    addChatMessage("Which matters most for this request: browsing, comparing options, or buying quickly?");
    return;
  }
  const parsed = detect(message);
  const fields = [...new Set([...parsed.detailFields, ...(Array.isArray(result.detailFields) ?
    result.detailFields.filter(field => Object.hasOwn(detailTerms, field)) : [])])];
  if (result.action === "shop") {
    const category = result.category;
    if (!categoryKeys.includes(category)) throw new Error("Unknown shopping category");
    if (!WebMorph.validAssistantFilters(result.filters) ||
        ["html","javascript","css","schema","layout"].some(key => Object.hasOwn(result, key))) {
      throw new Error("Invalid shopping plan");
    }
    if (parsed.choices.length > 1 && !parsed.compound) {
      addChatMessage("Which department should I open first?", {
        actions:parsed.choices.map(choice => ({ label:categoryNames[choice], run:() => applyChatPlan(planShoppingGoal(message), choice) }))
      });
      return;
    }
    const f = result.filters || {};
    const hinted = WebMorph.validateHints(result.components);
    if (result.components !== undefined && (!Array.isArray(result.components) || result.components.some(id => !hinted.includes(id)))) {
      throw new Error("Unregistered component hint");
    }
    const hints = hinted.filter(id => id !== "bundle" || parsed.compound);
    const signals = [...new Set([...hints, ...parsed.signals])];
    const selected = products[category].find((product) => product.id === result.productId);
    const laptopMode = category === "laptop" && parsed.laptopMode && (!result.mode || result.mode === "browse") ? parsed.laptopMode : laptopModes.includes(result.mode) ? result.mode : null;
    department(category, {
      signals, hints, source:"assistant", categories:parsed.compound ? parsed.choices : [],
      expertise:parsed.expertise || (["beginner","expert"].includes(result.expertise) ? result.expertise : null),
      deadline:parsed.deadline || (["today","this week","flexible"].includes(result.deadline) ? result.deadline : null),
      flexible:parsed.flexible, detailFields:fields, comparisonIds:parsed.comparisonIds, comparisonGoal:parsed.comparisonGoal,
      comparison:parsed.comparison, budget:parsed.budget || f.budget, ram:parsed.ram || f.ram, ssd:parsed.ssd || f.ssd,
      capacity:parsed.capacity || f.capacity, sleeve:parsed.sleeve || f.sleeve,
      size: f.size, sizeSystem: f.sizeSystem, color: f.color, brand: f.brand, laptopMode, rank: result.rank,
      laptopUse: f.use || parsed.laptopUse, bagUse: f.use || parsed.bagUse, shoeUse: f.use || parsed.shoeUse, quick: !parsed.flexible && (parsed.quick || result.quick === true),
      readable: parsed.readable ?? (typeof result.readable === "boolean" ? result.readable : undefined)
    }, selected?.id, view.category === category && (result.preserveFilters === true || (view.laptopMode === "compare" && laptopMode === "compare" && !parsed.comparisonIds.length && Boolean(parsed.comparisonGoal))));
    announceChatLayout(category, result.reply);
  } else if (result.action === "layout") {
    if (typeof result.readable !== "boolean") throw new Error("Unknown layout preference");
    setReadable(result.readable);
    addChatMessage(result.reply);
  } else if (result.action === "undo") {
    addChatMessage(restoreShoppingLayout() ? "I restored the previous layout." : "There’s no earlier layout to restore yet.");
  } else if (result.action === "home") {
    department(null);
    window.scrollTo({ top: 0, behavior: "instant" });
    addChatMessage("Back on the Switchyard landing page.");
  } else if (result.action === "clarify") {
    if (parsed.compound) {
      applyChatPlan(planShoppingGoal(message));
      return;
    }
    const choices = Array.isArray(result.choices) ? [...new Set(result.choices)].filter((value) => categoryKeys.includes(value)) : [];
    addChatMessage(result.reply, {
      actions: choices.map((category) => ({
        label: categoryNames[category], run: () => submitChat("Open " + categoryNames[category].toLowerCase())
      }))
    });
  } else {
    const cited = Array.isArray(result.sourceIds) ? result.sourceIds : [];
    const departmentChoice = parsed.choices.length === 1 ? parsed.choices[0] : result.category;
    const current = visible[index];
    const target = parsed.product || allProducts.find(item => item.id === result.productId) ||
      (categoryKeys.includes(departmentChoice) && departmentChoice !== view.category ? products[departmentChoice][0] : current);
    focusProductDetails(target, fields);
    addChatMessage(result.reply, { sources: allProducts.filter((item) => cited.includes(item.id) && item.source)
      .map((item) => ({ label: item.sourceLabel, url: item.source })) });
  }
}

async function submitChat(raw) {
  const text = raw.trim();
  if (!text || chatPending) return;
  const history = chatHistory.slice(-8);
  const initialView = view;
  chatInput.value = "";
  addChatMessage(text, { user: true });
  const mode = $("#shopChatMode");
  mode.hidden = false;
  if (location.protocol === "file:" || assistancePrompts.some(prompt => prompt.toLowerCase() === text.toLowerCase())) {
    mode.textContent = "Local catalog mode";
    respondLocally(text);
    return;
  }
  const feedback = $("#shopChatStatus");
  const send = $("#shopChatForm button[type=submit]");
  chatPending = true;
  send.disabled = true;
  feedback.textContent = "Finding the best match…";
  feedback.hidden = false;
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, history, context: storefrontContext() }),
      signal: AbortSignal.timeout(21_000)
    });
    if (!response.ok) throw new Error("AI unavailable");
    const result = await response.json();
    if (view !== initialView) {
      addChatMessage("Your browsing goal changed while I was checking. Send the request again to apply it to this view.");
      return;
    }
    const applyReply = () => {
      if (view !== initialView) {
        addChatMessage("Your shopping goal changed. Send the request again to apply it to this view.");
        return;
      }
      try {
        handleAIReply(result, text);
        mode.textContent = "AI shopping assistant";
      } catch {
        mode.textContent = "Local catalog mode";
        addChatMessage("The assistant returned an unusable plan. I’ll use the local catalog.", { record:false });
        respondLocally(text);
      }
    };
    if (["shop","layout","answer"].includes(result?.action) &&
        ($("dialog[open]") || document.activeElement?.closest("#laptopResults :is(input,select,textarea)"))) {
      addChatMessage("Your update is ready. Apply it when you finish what you’re editing.",
        { record:false, actions:[{ label:"Apply shopping update", run:applyReply }] });
    } else applyReply();
  } catch {
    mode.textContent = "Local catalog mode";
    addChatMessage("AI is unavailable right now. I’ll use the local catalog for this request.", { record: false });
    if (view === initialView) respondLocally(text);
  } finally {
    feedback.hidden = true;
    send.disabled = false;
    chatPending = false;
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
