"use strict";

let layoutPlan = [];
let activeSchema;
const budgetDrafts = new Map();
const workflowSteps = new Map();
const demoMode = new URLSearchParams(location.search).get("demo") === "1";
const runMeasurements = new Map();
let activeMeasurement = null;
let lastComposition = null;
let priorSchema = null;
const selectedProducts = {};
const variantMemory = {};
const componentMeta = id => WebMorph.registry.find(component => component.id === id);
const feedback = () => preferences.feedback || {};
const usage = () => preferences.componentUsage || {};
function lockedLayout() {
  const lock = preferences.locks?.[view.category];
  return lock && laptopModes.includes(lock.mode) && WebMorph.validPlan(lock.panels, view.category) ? lock : null;
}
function snapshot() {
  return structuredClone({ view, product: visible[index]?.id, variant: variantMemory[visible[index]?.id],
    lock: lockedLayout(), feedback: feedback() });
}
function applySnapshot(saved) {
  view = structuredClone(saved.view);
  preferences.locks ||= {};
  preferences.locks[view.category] = saved.lock || null;
  preferences.feedback = { ...saved.feedback };
  if (saved.product && saved.variant) variantMemory[saved.product] = saved.variant;
  savePreferences();
  rebuild(saved.product);
}
function planForView() {
  const locked = lockedLayout();
  const signals = new Set(view.signals || []);
  if (view.laptopMode !== "browse") signals.add(view.laptopMode);
  if (view.filters.budget) signals.add("budget");
  if (view.quick) signals.add("quick");
  const intent = WebMorph.normalizeIntent({ objective:view.laptopMode, signals:[...signals], urgent:view.quick,
    urgency:view.urgency, categories:view.categories?.length ? view.categories : [view.category],
    expertise:view.expertise, deadline:view.deadline, source:view.inferred ? "behavior" : view.source,
    budget:Number(view.filters.budget) || null, constraints:view.filters, readable:view.readable });
  const context = { department:view.category, compact:narrowComparison.matches, width:window.innerWidth,
    coarse:matchMedia("(pointer: coarse)").matches, reducedMotion:reducedLayoutMotion.matches,
    standard:view.standard, hasProducts:Boolean(visible.length), selectedId:visible[index]?.id,
    cartCount:cart.reduce((total, line) => total + line.quantity, 0),
    feedback:feedback(), preferredPanel:view.preferredPanel, history:usage(), hints:view.hints || [] };
  const lockedPanels = locked?.panels
    .filter(panel => visible.length || ["budget","quick","compare","delivery","bundle"].includes(panel.id))
    .map((panel, i) => ({ ...panel, expanded:panel.expanded && (i === 0 || !(view.readable || context.compact)) }));
  const schema = WebMorph.composeSchema(intent, context, lockedPanels);
  return WebMorph.validSchema(schema, intent, context, lockedPanels) ? schema :
    WebMorph.composeSchema(intent, { ...context, standard:true });
}

let pendingContext = false;
let refreshFrame = 0;
function refreshContext() {
  if (refreshFrame) return;
  refreshFrame = requestAnimationFrame(() => {
    refreshFrame = 0;
    if (!pendingContext || !view.category) return;
    if ($("dialog[open]") || document.activeElement?.closest("[data-component]")) return;
    pendingContext = false;
    rebuild(visible[index]?.id, { contextual:true });
  });
}
function deferContextRefresh() {
  pendingContext = Boolean(view.category);
  refreshContext();
}
const wideWorkspace = matchMedia("(min-width: 1100px)");
for (const query of [narrowComparison, wideWorkspace, matchMedia("(pointer: coarse)")]) {
  query.addEventListener("change", deferContextRefresh);
}
document.addEventListener("focusout", refreshContext);
document.addEventListener("close", refreshContext, true);
$("#laptopResults").addEventListener("input", event => {
  if (event.target instanceof HTMLInputElement && event.target.id === "quickBudgetInput") {
    budgetDrafts.set(view.category, event.target.value);
  }
});

function recordComposition(started) {
  if (!activeSchema) return;
  const regions = ["#shoppingSections", ".slider", "#productHighlights", "#product", "#departmentGuide"];
  const count = activeSchema.panels.length + regions.filter(selector => !$(selector).hidden).length;
  lastComposition = { transformationMs:Number((performance.now() - started).toFixed(2)), components:count };
  if (activeMeasurement) activeMeasurement.updates.push(lastComposition);
  const explanation = $("#layoutExplanation");
  explanation.hidden = !view.category;
  if (!view.category) { priorSchema = null; return; }

  const current = activeSchema.panels.map(panel => panel.id);
  const previousIds = priorSchema?.panels.map(panel => panel.id) || [];
  const labels = ids => ids.map(id => componentMeta(id).title).join(", ");
  const notes = [];
  if (current.length) {
    const lead = componentMeta(current[0]);
    const reasons = [];
    if (activeSchema.intent.signals.some(signal => lead.signals.includes(signal))) reasons.push("it matches the current goal");
    if (feedback()[lead.id] > 0) reasons.push("you prioritized it");
    if (usage()[lead.id]) reasons.push("you used it before");
    if (lockedLayout()) reasons.push("the layout is locked");
    notes.push(lead.title + " leads" + (reasons.length ? " because " + reasons.join(" and ") : "") + ".");
  } else notes.push("The storefront is in its standard browsing arrangement.");
  const added = current.filter(id => !previousIds.includes(id));
  const removed = previousIds.filter(id => !current.includes(id));
  const moved = current.filter((id, index) => previousIds.includes(id) && previousIds.indexOf(id) !== index);
  if (added.length) notes.push("Added " + labels(added) + ".");
  if (removed.length) notes.push("Removed " + labels(removed) + ".");
  if (moved.length) notes.push("Reordered " + labels(moved) + ".");
  if (activeSchema.placement === "side") notes.push("The workflow sits beside the product showcase on this screen.");
  if (activeSchema.columns > 1) notes.push("Supporting panels share a row where space allows.");
  if (activeSchema.panels.some(panel => !panel.expanded)) notes.push("Secondary panels are collapsed to reduce density.");
  if (activeSchema.panels[0]?.id === "quick") notes.push("The product carousel is hidden to shorten checkout.");
  if (activeSchema.intent.readable) notes.push("Larger text and controls are active.");
  $("#layoutExplanationText").textContent = notes.join(" ");
  priorSchema = activeSchema;
  if (demoMode) {
    $("#layoutDebug").hidden = false;
    $("#layoutSchema").textContent = JSON.stringify(activeSchema, null, 2);
    renderMeasurements();
  }
}

function updateSchemaFacts() {
  if (!activeSchema) return;
  activeSchema.context.selectedId = visible[index]?.id || null;
  activeSchema.context.cartCount = cart.reduce((total, line) => total + line.quantity, 0);
  if (demoMode) $("#layoutSchema").textContent = JSON.stringify(activeSchema, null, 2);
}

function renderMeasurements() {
  const last = lastComposition ? "Latest update: " + lastComposition.transformationMs + " ms in browser JavaScript, " +
    lastComposition.components + " displayed sections." : "";
  const entries = ["Standard","Adaptive"].map(mode => {
    const result = runMeasurements.get(mode);
    return result ? mode + ": " + result.clicks + " clicks, " + result.elapsedMs + " ms to completion, " +
      result.components + " sections at finish, " + (result.transformationMs == null ? "no layout update during the run" :
      result.transformationMs + " ms for the last layout update") + "." : mode + ": no completed run.";
  });
  const metrics = $("#layoutMeasurements");
  metrics.textContent = [last, ...entries].join("\n");
  metrics.dataset.transformationMs = String(lastComposition?.transformationMs ?? "");
  metrics.dataset.components = String(lastComposition?.components ?? 0);
  $("#startLayoutRun").disabled = Boolean(activeMeasurement);
  $("#finishLayoutRun").disabled = !activeMeasurement;
}
document.addEventListener("click", event => {
  if (!demoMode || !(event.target instanceof HTMLElement)) return;
  const control = event.target.closest("button");
  if (control?.id === "startLayoutRun") {
    activeMeasurement = { mode:view.standard || !layoutPlan.length ? "Standard" : "Adaptive", started:performance.now(), clicks:0, updates:[] };
    renderMeasurements();
  } else if (control?.id === "finishLayoutRun" && activeMeasurement) {
    const { mode, started, clicks, updates } = activeMeasurement;
    runMeasurements.set(mode, { clicks, elapsedMs:Math.round(performance.now() - started),
      components:lastComposition?.components ?? 0, transformationMs:updates.at(-1)?.transformationMs ?? null });
    activeMeasurement = null;
    renderMeasurements();
  } else if (activeMeasurement && !event.target.closest("#layoutDebug")) activeMeasurement.clicks++;
}, true);

const layoutRegions = "#storeHome, #shoppingSections, [data-component], .slider, #productHighlights, #product";
const reducedLayoutMotion = matchMedia("(prefers-reduced-motion: reduce)");
/** @type {WeakMap<Element, Animation>} */
const layoutAnimations = new WeakMap();

reducedLayoutMotion.addEventListener("change", event => {
  if (event.matches) {
    document.querySelectorAll(layoutRegions).forEach(element => layoutAnimations.get(element)?.cancel());
  }
  deferContextRefresh();
});

function panelPositions() {
  const positions = new Map();
  if (reducedLayoutMotion.matches) return positions;
  document.querySelectorAll(layoutRegions).forEach(element => {
    if (!element.getClientRects().length) return;
    const rect = element.getBoundingClientRect();
    const key = element.getAttribute("data-component") || element.id || "carousel";
    positions.set(key, { top: rect.top + scrollY, left:rect.left + scrollX, element, content: element.id === "productHighlights" ? element.textContent : "" });
  });
  return positions;
}
function animatePanels(before) {
  if (reducedLayoutMotion.matches) {
    document.querySelectorAll(layoutRegions).forEach(element => layoutAnimations.get(element)?.cancel());
    return;
  }
  const elements = [...document.querySelectorAll(layoutRegions)].filter(element => element.getClientRects().length);
  // Measure all final positions before starting animations so sibling offsets agree.
  const positions = elements.map(element => {
    layoutAnimations.get(element)?.cancel();
    const rect = element.getBoundingClientRect();
    return { top:rect.top + scrollY, left:rect.left + scrollX };
  });
  elements.forEach((element, index) => {
    const component = element.getAttribute("data-component");
    const old = before.get(component || element.id || "carousel");
    const distance = old ? old.top - positions[index].top : 14;
    const sideways = old ? old.left - positions[index].left : 0;
    const isHighlights = element.id === "productHighlights";
    const changedHighlights = isHighlights && old?.content !== element.textContent;
    const introduced = !old || changedHighlights || (component && old.element.tagName !== element.tagName);
    if (!introduced && Math.abs(distance) < 2 && Math.abs(sideways) < 2) return;
    const offset = Math.max(-42, Math.min(42, changedHighlights && Math.abs(distance) < 2 ? 18 : distance));
    const horizontal = Math.max(-110, Math.min(110, sideways));
    const translate = scale => "translate(" + horizontal * scale + "px," + offset * scale + "px)";
    const animation = element.animate([
      { transform: translate(1), opacity: introduced ? 0.18 : 0.58, filter: component || isHighlights ? "blur(3px)" : "none" },
      { offset: 0.2, transform: translate(0.72), opacity: 0.94, filter: component || isHighlights ? "blur(0.8px)" : "none" },
      { transform: translate(0), opacity: 1, filter: "none" }
    ], { duration: introduced ? 520 : 460, easing: "cubic-bezier(.22,.72,.26,1)" });
    layoutAnimations.set(element, animation);
  });
}
function budgetPanel() {
  if (!visible.length) return quickCheckout();
  const lowest = [...visible].sort((a,b) => a.price - b.price)[0];
  return '<section class="quickCheckout"><h2>Budget matches</h2><p>' + visible.length + ' within ' +
    esc(money({ price:Number(view.filters.budget || lowest.price) })) + '. Lowest demo price is ' + esc(money(lowest)) +
    '.</p>' + budgetForm() + detailsButton(lowest, "View lowest-priced match") + '</section>';
}
const comparisonPanels = { laptop:"compare", bag:"bagCompare", shoe:"shoeCompare", headphone:"headphoneCompare", monitor:"monitorCompare" };
const viewedProducts = { laptop:[], bag:[], shoe:[], headphone:[], monitor:[] };
const dismissedComparisons = new Set();
const dismissedPaths = new Set();

function updateComparisonNotice() {
  const notice = $("#comparisonNotice");
  const category = view.category;
  const history = viewedProducts[category];
  const matches = visible.filter(product => history?.includes(product.id));
  notice.hidden = matches.length < 3 || view.standard || Boolean(lockedLayout()) || laptopLayout() === "quick" ||
    dismissedComparisons.has(category) || layoutPlan.some(panel => panel.id === comparisonPanels[category]);
  if (notice.hidden) return;
  const label = categoryNames[category].toLowerCase();
  const message = "Compare the " + label + " you viewed?";
  const text = $("#comparisonNoticeText");
  if (text.textContent !== message) text.textContent = message;
  $("#comparisonNotice [data-compare-shortlist]").textContent = "Compare " + label;
  const reason = "You browsed at least three different " + label + " in this session. The comparison starts with your three most recently viewed matches.";
  const disclosure = $("#comparisonNoticeWhy");
  if ($("#comparisonNoticeReason").textContent !== reason) {
    disclosure.open = false;
    $("#comparisonNoticeReason").textContent = reason;
  }
}

function inferShoppingPath(id) {
  if (view.standard || lockedLayout() || layoutPlan.length || dismissedPaths.has(id)) return;
  savePreviousView();
  view = { ...view, signals:[id], inferred:id };
  rebuild(previous.product);
}
function noteProductInspection(previous) {
  const history = viewedProducts[view.category];
  if (!history || !visible[index]) return;
  if (!history.length && previous) history.push(previous.id);
  const id = visible[index].id;
  const oldPosition = history.indexOf(id);
  if (oldPosition >= 0) history.splice(oldPosition,1);
  history.push(id);
  updateComparisonNotice();
}
function taskPath(id, product) {
  const bagOrder = button("Review demo order",'class="workflowButton" data-checkout="' + esc(product.id) + '"');
  const shoeOrder = '<a class="workflowButton" href="#product">Review your size and buy</a>';
  const sizeLink = '<a class="workflowButton" href="#variants">Choose color and size</a>';
  const paths = {
    bagTravel: [
      ["Plan your packing", [["Capacity",product.capacity + " L"],["What fits",product.packing?.join(" · ")]], ""],
      ["Check dimensions", [["Dimensions",product.dimensions],["Weight",product.weight]], ""],
      ["Review bag", [["Bag",product.name],["Demo price",money(product)]], bagOrder]
    ],
    bagCommute: [
      ["Check laptop fit", [["Laptop sleeve",product.sleeve],["Design",product.design]], ""],
      ["Plan daily organization", [["Pockets",product.pockets],["Material",product.material]], ""],
      ["Review bag", [["Bag",product.name],["Demo price",money(product)]], bagOrder]
    ],
    shoeTrail: [
      ["Check terrain suitability", [["Best for",product.details?.["Best for"] || product.use],["Outsole",product.details?.Outsole],["Design",product.design]], ""],
      ["Choose trail fit", [["Fit",product.fit],["Size scale",product.sizeSystem]], sizeLink],
      ["Review shoes", [["Shoes",product.name],["Demo price",money(product)]], shoeOrder]
    ],
    shoeEveryday: [
      ["Choose your size", [["Fit",product.fit],["Size scale",product.sizeSystem]], sizeLink],
      ["Check style and construction", [["Design",product.design],["Upper",product.details?.Upper]], ""],
      ["Review shoes", [["Shoes",product.name],["Demo price",money(product)]], shoeOrder]
    ]
  };
  const registeredSteps = componentMeta(id).actions;
  const steps = activeSchema.sequences[id].map(action => paths[id][registeredSteps.indexOf(action)]);
  const position = view.pathPanel === id ? view.pathStep || 0 : workflowSteps.get(id) || 0;
  const [title,rows,action] = steps[position];
  const attrs = step => 'class="workflowButton" data-path="' + id + '" data-path-step="' + step + '"';
  return '<nav class="taskSequence workflowActions" aria-label="' + esc(componentMeta(id).title + " steps") + '">' +
    steps.map(([name], step) => button(name, attrs(step) + (position === step ? ' aria-current="step"' : ""))).join("") +
    '</nav><section class="taskStep"><h2 tabindex="-1">' + esc(title) + '</h2>' +
    specs(rows.filter(([,value]) => value)) + action +
    (position + 1 < steps.length ? button("Next: " + steps[position + 1][0], attrs(position + 1)) : "") + '</section>';
}

function renderBundle() {
  const cards = view.categories.flatMap(category => {
    const candidates = products[category];
    const picks = category === view.category ? visible : candidates;
    const carry = category === "laptop" && view.signals.includes("portable");
    const item = (category === view.category ? visible[index] : carry ?
      [...picks].sort((a,b) => laptopWeight(a) - laptopWeight(b))[0] : picks[0]);
    const title = categoryNames[category];
    if (!item) return ['<li><h3>' + esc(title) + '</h3><p>No matches for the active filters.</p></li>'];
    const attrs = 'class="workflowButton" data-bundle-department="' + category + '" data-bundle-product="' + esc(item.id) + '"';
    return ['<li><h3>' + esc(title) + '</h3><p>' + esc(item.name + " · " + money(item)) +
      '</p>' + button("Browse " + title.toLowerCase(), attrs) + '</li>'];
  });
  return '<section class="workPicks"><h2>Shop your setup</h2><p>Open each department to check its options. Any budget shown applies to the active department.</p><ul>' +
    cards.join("") + '</ul></section>';
}

function renderDelivery() {
  const deadlines = [["today","Today"], ["this week","This week"], ["flexible","Flexible"]];
  return '<section><h2>Delivery planning</h2><div class="workflowActions" role="group" aria-label="Delivery target">' +
    deadlines.map(([value,label]) => button(label, 'class="workflowButton" data-delivery-deadline="' + value +
      '" aria-pressed="' + String(value === view.deadline) + '"')).join("") +
    '</div><ol class="deliverySteps"><li><strong>Your target</strong><p>' + esc(view.deadline || "Flexible") +
    '</p></li><li><strong>Availability and dispatch</strong><p>Check live stock and dispatch with the seller.</p></li>' +
    '<li><strong>Transit and arrival</strong><p>Delivery dates require a destination and carrier quote. This demo has no shipping estimates.</p></li></ol></section>';
}

function renderQuestionnaire() {
  const priorities = [["budget","Stay within a budget"], ["specs","See technical details"]];
  if (view.category === "laptop") priorities.splice(1, 0, ["portable","Carry it often"]);
  return '<section><h2>What matters most?</h2><div class="workflowActions" role="group" aria-label="Shopping priorities">' +
    priorities.map(([id,label]) => button(label, 'class="workflowButton" data-shopping-priority="' + id + '"')).join("") +
    '</div></section>';
}

function renderBreakdown(product) {
  const rows = Object.values(productFactRows(product)).filter(([, , value]) => value)
    .map(([, label, value]) => [label, value]);
  return '<section><h2>Specification breakdown</h2><p>' + esc(product.name) + '</p>' + specs(rows) +
    '<a class="workflowButton" href="#adaptiveDetails">View full product details</a></section>';
}

function renderTradeoffs() {
  const items = visible.filter(product => Number.isFinite(laptopWeight(product)) && batteryCapacity(product) > 0).slice(0, 4);
  const maxWeight = Math.max(1, ...items.map(laptopWeight));
  const maxBattery = Math.max(1, ...items.map(batteryCapacity));
  return '<section class="workPicks"><h2>Weight and battery trade-offs</h2>' +
    (items.length ? '<p>Compare starting weight and the highest listed battery capacity. Battery capacity is measured in Wh.</p><ul>' +
      items.map(item => '<li><h3>' + esc(item.name) + '</h3><label>Weight · ' + laptopWeight(item) +
        ' kg <meter min="0" max="' + maxWeight + '" value="' + laptopWeight(item) +
        '"></meter></label><label>Battery · ' + batteryCapacity(item) + ' Wh <meter min="0" max="' +
        maxBattery + '" value="' + batteryCapacity(item) + '"></meter></label>' +
        detailsButton(item,"View specs") + '</li>').join("") + '</ul>' :
      '<p>No matching laptop lists both weight and battery capacity.</p>') + '</section>';
}

const panelRenderers = {
  bundle: renderBundle,
  recommendations: () => '<section class="workPicks"><h2>Recommended products</h2><ul>' +
    visible.slice(0, 3).map(item => '<li><h3>' + esc(item.name) + '</h3><p>' + esc(money(item)) +
      '</p><p>' + esc(item.take || item.design || item.brand) + '</p>' + detailsButton(item, "View product") + '</li>').join("") +
    '</ul></section>',
  delivery: renderDelivery,
  guide: renderQuestionnaire,
  specs: renderBreakdown,
  tradeoffs: renderTradeoffs,
  budgetGuide: () => '<section><h2>Set a spending limit</h2>' + budgetForm() + '</section>',
  shortlist: () => '<h2>Compare the laptops you viewed</h2><ol>' +
    viewedProducts.laptop.slice(-3).map(id => '<li>' + esc(products.laptop.find(item => item.id === id)?.name) + '</li>').join("") +
    '</ol>' + button("Compare viewed laptops",'class="workflowButton" data-compare-shortlist'),
  bagTravel: product => taskPath("bagTravel", product),
  bagCommute: product => taskPath("bagCommute", product),
  shoeTrail: product => taskPath("shoeTrail", product),
  shoeEveryday: product => taskPath("shoeEveryday", product),
  work: () => workloadList(false),
  gaming: () => workloadList(true),
  portable: () => travelList() + '<div class="workflowActions">' +
    [["weight","Lightest first"], ["battery","Largest battery first"]].map(([sort,label]) =>
      button(label, 'class="workflowButton" data-travel-sort="' + sort + '" aria-pressed="' + (sort === travelSort()) + '"')).join("") + '</div>',
  quick: () => quickCheckout(),
  budget: () => budgetPanel(),
  compare: () => productComparison(),
  bagCompare: () => productComparison(),
  shoeCompare: () => productComparison(),
  headphoneCompare: () => productComparison(),
  monitorCompare: () => productComparison(),
  fit: product => '<h2>' + esc(product.name) + ' fit</h2><p>' + esc(product.fit || product.design) +
    '</p><a class="workflowButton" href="#variants">Choose color and size</a>',
  packing: product => '<h2>What fits in ' + esc(product.name) + '</h2><p>' + product.packing.map(esc).join(' · ') +
    '</p><a class="workflowButton" href="#product">Check capacity and laptop fit</a>'
};
function renderWorkspace(product) {
  const area = $("#laptopWorkflow");
  const results = $("#laptopResults");
  area.hidden = !layoutPlan.length;
  if (area.hidden) { results.replaceChildren(); $("#laptopModes").replaceChildren(); return; }
  const lead = componentMeta(layoutPlan[0].id).title;
  const reasons = [];
  if (view.filters.budget) reasons.push("budget " + money({price:Number(view.filters.budget)}));
  if (view.quick) reasons.push("urgent purchase");
  if (view.readable) reasons.push("larger text");
  if (feedback()[layoutPlan[0].id] > 0) reasons.push("your preferred section");
  if (usage()[layoutPlan[0].id]) reasons.push("previous interactions");
  if (lockedLayout()) reasons.push("locked layout");
  if (view.inferred === "shortlist") reasons.push("you viewed three laptop models");
  if (view.inferred === "shoeEveryday") reasons.push("you selected a size");
  if (view.inferred === "bagTravel" || view.inferred === "bagCommute") reasons.push("you opened the packing details");
  $("#laptopReason").textContent = lead + " first" + (reasons.length ? " · " + reasons.join(" · ") : " for this shopping goal") + ".";
  const canCompare = view.category === "laptop" && visible.length > 1 && !layoutPlan.some(panel => ["compare","quick"].includes(panel.id));
  $("#laptopModes").innerHTML = (canCompare ? button("Compare specs",'class="workflowButton" data-laptop-mode="compare"') : "") +
    (view.inferred ? button("Keep browsing",'class="workflowButton" data-dismiss-path') : "") +
    (previous ? button("Undo",'class="workflowButton" data-action="undo"') : "");
  results.innerHTML = activeSchema.panels.map(panel => {
    const meta = componentMeta(panel.id);
    const promote = !lockedLayout() && layoutPlan.length > 1 && layoutPlan[0].id !== panel.id
      ? button("Show " + meta.title.toLowerCase() + " first", 'class="workflowButton sectionFeedback" data-layout-command="prefer" data-feedback-panel="' + panel.id + '"') : "";
    const content = panelRenderers[panel.id](product) + promote;
    const attrs = ' id="panel-' + panel.id + '" data-component="' + panel.id + '" data-span="' + panel.span + '"';
    return panel.expanded ? '<section' + attrs + ' aria-label="' + esc(meta.title) + '">' + content + '</section>' :
      '<details' + attrs + '><summary>' + esc(meta.title) + '</summary>' + content + '</details>';
  }).join("");
  updateComparisonDetails();
}
function layoutManagementControls() {
  const saved = preferences.savedViews?.[view.category];
  const restore = saved ? button("Restore saved layout",'data-layout-command="restore"') : "";
  const lock = button(lockedLayout() ? "Unlock layout" : "Lock layout", 'data-layout-command="lock" aria-pressed="' + Boolean(lockedLayout()) + '"');
  const choices = layoutPlan.map(panel => '<option value="' + panel.id + '">' + esc(componentMeta(panel.id).title) + '</option>').join("");
  return lock + restore + (choices ? '<label>Section <select id="feedbackSection">' + choices + '</select></label>' +
    button("Prioritize section",'data-layout-command="prefer"') + button("Lower priority",'data-layout-command="less"') : "");
}
document.addEventListener("click", event => {
  if (!(event.target instanceof HTMLElement)) return;
  const action = event.target.closest("button, a");
  if (action?.hasAttribute("data-dismiss-path") && view.inferred) {
    dismissedPaths.add(view.inferred);
    restoreShoppingLayout();
    return;
  }
  if (action?.hasAttribute("data-dismiss-compare")) {
    dismissedComparisons.add(view.category);
    updateComparisonNotice();
    $("#shopChatToggle").focus();
    return;
  }
  if (action?.hasAttribute("data-compare-shortlist")) {
    const category = view.category;
    const ids = viewedProducts[category]?.filter(id => visible.some(product => product.id === id)).slice(-3) || [];
    if (ids.length < 2) return;
    const panel = comparisonPanels[category];
    department(category, { signals:[panel], laptopMode:category === "laptop" ? "compare" : null, comparisonIds:ids }, null, true);
    const target = $("#panel-" + panel + " select");
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:"nearest"});
    return;
  }
  if (action instanceof HTMLElement && action.dataset.path && layoutPlan.some(panel => panel.id === action.dataset.path)) {
    const step = Number(action.dataset.pathStep);
    if (!Number.isInteger(step) || step < 0 || step > 2) return;
    workflowSteps.set(action.dataset.path, step);
    view = { ...view, pathPanel:action.dataset.path, pathStep:step };
    renderWorkspace(visible[index]);
    $("#panel-" + action.dataset.path + " .taskStep h2")?.focus();
    return;
  }
  if (action instanceof HTMLElement && activeSchema.controls.includes("department") && action.dataset.bundleDepartment && view.categories?.includes(action.dataset.bundleDepartment)) {
    const category = action.dataset.bundleDepartment;
    department(category, { categories:view.categories, signals:[...view.signals], source:"control",
      laptopMode:category === "laptop" && view.signals.includes("portable") ? "portable" : undefined,
      budget:view.filters.budget, deadline:view.deadline, expertise:view.expertise }, action.dataset.bundleProduct);
    $("#shoppingSections a")?.focus();
    return;
  }
  if (action instanceof HTMLElement && activeSchema.controls.includes("set-deadline") && ["today","this week","flexible"].includes(action.dataset.deliveryDeadline)) {
    const deadline = action.dataset.deliveryDeadline;
    department(view.category, { deadline, quick:deadline === "today", flexible:deadline !== "today",
      signals:["delivery"], laptopMode:deadline === "today" && view.category === "laptop" ? "quick" : undefined }, visible[index]?.id, true);
    $("#panel-delivery button[aria-pressed=true]")?.focus();
    return;
  }
  if (action instanceof HTMLElement && activeSchema.controls.includes("set-priority") && ["budget","portable","specs"].includes(action.dataset.shoppingPriority)) {
    const priority = action.dataset.shoppingPriority;
    if (priority === "budget" && !view.filters.budget) {
      savePreviousView();
      view = { ...view, signals:[...new Set([...view.signals, "budgetGuide"])], preferredPanel:"budgetGuide" };
      rebuild(visible[index]?.id);
      $("#quickBudgetInput")?.focus();
    } else {
      department(view.category, { signals:[priority], laptopMode:priority === "portable" ? "portable" : undefined,
        expertise:priority === "specs" ? "expert" : undefined }, null, true);
      $("#panel-" + priority)?.querySelector("button,a,input")?.focus();
    }
    return;
  }
  if (action?.matches('#shoppingSections a[href="#packing"]') && view.category === "bag" && visible[index] && !layoutPlan.length) {
    event.preventDefault();
    inferShoppingPath(visible[index].use === "Travel" ? "bagTravel" : "bagCommute");
    ($("#laptopWorkflow:not([hidden])") || $("#packing"))?.scrollIntoView();
    return;
  }
  const anchor = /** @type {HTMLAnchorElement|null} */ (event.target.closest('#shoppingSections a[href^="#panel-"]'));
  if (anchor) {
    const panel = document.getElementById(anchor.hash.slice(1));
    if (panel instanceof HTMLDetailsElement) panel.open = true;
  }
  const active = event.target.closest("[data-component]")?.getAttribute("data-component") || anchor?.hash.slice(7);
  if (componentMeta(active) && event.target.closest("a,button,summary")) {
    preferences.componentUsage = { ...usage(), [active]:Math.min(5,(Number(usage()[active]) || 0) + 1) };
    savePreferences();
  }
  const command = event.target.closest("[data-layout-command]")?.getAttribute("data-layout-command");
  if (!command) return;
  savePreviousView();
  if (command === "restore") {
    const saved = preferences.savedViews?.[view.category];
    if (saved?.view?.category === view.category) applySnapshot(saved);
  } else {
    if (command === "lock") {
      preferences.locks ||= {};
      preferences.locks[view.category] = lockedLayout() ? null : { mode:laptopLayout(), panels:structuredClone(layoutPlan) };
    } else {
      const id = action?.getAttribute("data-feedback-panel") || $("#feedbackSection")?.value;
      if (!componentMeta(id)) return;
      preferences.feedback = { ...feedback(), [id]:command === "prefer" ? 1 : -1 };
      view = { ...view, preferredPanel:command === "prefer" ? id : undefined };
    }
    savePreferences();
    rebuild(previous.product);
  }
  shopStatus(command === "restore" ? "Saved layout restored." : command === "lock" ?
    (lockedLayout() ? "Layout locked for this department." : "Layout unlocked.") : "Section preference saved.");
  if (action?.hasAttribute("data-feedback-panel")) {
    const lead = $("#panel-" + layoutPlan[0]?.id);
    if (lead) {
      lead.tabIndex = -1;
      lead.focus({preventScroll:true});
      lead.scrollIntoView({block:"nearest"});
    }
  } else $('[data-layout-command="' + command + '"]')?.focus({preventScroll:true});
});

const cartKey = "switchyard-cart-v1";
let cart = [];
try {
  const stored = JSON.parse(localStorage.getItem(cartKey) || "[]");
  if (Array.isArray(stored)) cart = stored.filter(line => line && allProducts.some(item => item.id === line.id) &&
    [line.color,line.size].every(value => value == null || ["number","string"].includes(typeof value)) &&
    Number.isInteger(line.quantity) && line.quantity > 0 && line.quantity <= 99);
} catch {}
function renderCart() {
  const count = cart.reduce((sum,line) => sum + line.quantity,0);
  $("#cartToggle").textContent = "Cart (" + count + ")";
  updateSchemaFacts();
  $("#reviewCart").hidden = !count;
  $("#cartItems").innerHTML = count ? cart.map((line, position) => {
    const product = allProducts.find(item => item.id === line.id);
    const choice = [productColorLabel(product,line.color),line.size && product.sizeSystem + " " + line.size].filter(Boolean);
    return '<div class="cartLine"><strong>' + esc(product.name) + '</strong><p>' + esc(choice.join(" · ")) + '</p><p>' +
      line.quantity + ' × ' + esc(money(product)) + '</p>' + button("Remove", 'data-cart-remove="' + position + '" aria-label="Remove ' + esc(product.name) + '"') + '</div>';
  }).join("") : "<p>Your cart is empty.</p>";
}
function saveCart() {
  try { localStorage.setItem(cartKey,JSON.stringify(cart)); } catch {}
  renderCart();
}
function emptyCart() { cart = []; saveCart(); }
document.addEventListener("click", event => {
  if (!(event.target instanceof HTMLElement)) return;
  const control = event.target.closest("button");
  if (!control) return;
  if (control.matches("[data-add-cart]")) {
    const product = visible[index];
    if (!product) return;
    if (product.sizes?.length && !size) {
      shopStatus("Select a size to add these shoes to your cart.");
      $(".sizes button")?.focus();
      return;
    }
    const line = cart.find(item => item.id === product.id && item.color === color && item.size === size);
    if (line) line.quantity = Math.min(99,line.quantity + 1);
    else cart.push({ id:product.id, color, size, quantity:1 });
    saveCart();
    shopStatus(product.name + " added to cart.");
  } else if (control.id === "cartToggle") {
    renderCart();
    $("#cartDialog").showModal();
  } else if (control.hasAttribute("data-cart-remove")) {
    cart.splice(Number(control.dataset.cartRemove),1);
    saveCart();
    ($("#cartItems button") || $("#cartDialog .checkoutCancel")).focus();
  } else if (control.id === "reviewCart" && cart.length) {
    $("#cartDialog").close();
    const total = cart.reduce((sum,line) => sum + allProducts.find(item => item.id === line.id).price * line.quantity,0);
    showCheckout({ label:"Shopping cart", price:total, ids:cart.map(line => line.id), fromCart:true });
  }
});
renderCart();
renderHome();
rebuild();
