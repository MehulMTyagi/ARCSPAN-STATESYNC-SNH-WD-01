"use strict";

function detect(text) {
  const normalized = text.toLowerCase();
  const laptop = /\b(laptops?|computers?|notebooks?|thinkpads?|victus|alienware|zenbook|tuf|loq|legion|asus|hp|dell|lenovo|coding|gaming|programming|software development|ssd|ram|ryzen|core i[57])\b/.test(normalized);
  const bag = /\b(bags?|backpacks?|rucksacks?|carryalls?|totes?|duffels?|luggage|compartments?)\b/.test(normalized);
  const shoe = /\b(shoes?|sneakers?|trainers?|footwear|altra|nike|size\s*(?:(?:us|uk)\s*)?\d+)\b/.test(normalized);
  const namedMatches = namedLaptops(normalized);
  const product = allProducts.find(item => normalized.includes(item.name.toLowerCase())) ||
    (namedMatches.length === 1 ? products.laptop.find(item => item.id === namedMatches[0]) : undefined);
  const headphone = /\b(headphones?|headsets?|sony|wh-1000xm5|wh-ch720n|ult wear)\b/.test(normalized);
  const monitor = /\b(monitors?|proart|pa278qv|vg27aq|vg249q1a)\b/.test(normalized);
  let choices = categoryKeys.filter((category, index) => [laptop, bag, shoe, headphone, monitor][index]);
  if ((headphone || monitor) && !/\b(laptops?|computers?|notebooks?|thinkpads?)\b/.test(normalized)) {
    choices = choices.filter(category => category !== "laptop");
  }
  const laptopCarrier = /\blaptop\s+(bag|backpack|sleeve)\b|\b(bag|backpack|sleeve)\b[^!?]*\b(?:for|fits?|holds?|carry)\b[^!?]*\blaptop\b/.test(normalized);
  if (bag && laptopCarrier && !/\b(?:laptops?|computers?|notebooks?)\s+(?:and|plus)\b/.test(normalized) && !/\b(coding|gaming|ssd|ram)\b/.test(normalized)) choices = choices.filter((category) => category !== "laptop");
  if (product && choices.length <= 1) choices = categoryKeys.filter((category) => products[category].includes(product));
  const budget = normalized.match(/\b(?:under|below|up to|within|budget(?: of)?)\s*(?:₹\s*|rs\.?\s*|inr\s*)?([0-9][\d,]*(?:\.\d+)?)\s*(k\b)?/);
  const size = normalized.match(/\b(?:size\s*(?:(?:us|uk)\s*)?|(?:us|uk)\s+)(\d{1,2}(?:\.5)?)\b/);
  const ram = normalized.match(/\b(8|16|32)\s*gb(?:\s+ram)?\b/);
  const ssd = normalized.match(/\b(1\s*tb|512\s*gb)\s*(?:ssd|storage)\b|\b(1\s*tb)\b/);
  const capacity = normalized.match(/\b(18|24|32)\s*(?:l\b|lit[er]+s?\b)/);
  const color = normalized.match(/\b(black|white|navy|blue|grey|gray|green|olive|sand|brown|cream|beige|taupe|silver|pink|red|orange|coral|yellow|teal|lime|charcoal|seafoam|sage)\b/);
  const brand = normalized.match(/\b(altra|nike|jordan|hp|asus|alienware|dell|lenovo)\b/);
  const comparison = /\b(compare|comparison|side[- ]by[- ]side)\b/.test(normalized);
  const comparisonIds = comparison ? namedMatches : [];
  if (comparisonIds.length && !choices.length) choices = ["laptop"];
  const light = /\b(lightweight|ultralight|lighter|lightest|easy to carry|low weight)\b/.test(normalized);
  const portability = light || /\b(portable|travel(?:ling|ing)?|commut(?:e|ing)|flights?|back and forth|on the go)\b/.test(normalized);
  const batteryFirst = /\b(largest|bigger|biggest) battery\b|\bbattery (?:capacity )?first\b/.test(normalized);
  const flexible = /\b(no rush|not urgent|take my time|flexible delivery)\b/.test(normalized);
  const quick = !flexible && /\b(quick(?:ly)?|urgent(?:ly)?|in a hurry|asap|right now|today)\b/.test(normalized);
  const delivery = /\b(deliver\w*|shipping|dispatch|arriv\w*)\b/.test(normalized);
  const deadline = /\b(?:today|same.day|tonight)\b/.test(normalized) ? "today" :
    /\b(?:this week|by the weekend|within a week)\b/.test(normalized) ? "this week" :
    delivery ? "flexible" : null;
  const expertise = /\b(beginner|first.time|new to|explain simply|simplify|help me (?:choose|decide|pick)|what should i look for)\b/.test(normalized) ? "beginner" :
    /\b(expert|advanced|technical breakdown|full specs|technical specs|(?:show|see) (?:me )?(?:the )?(?:specs|specifications))\b/.test(normalized) ? "expert" : null;
  const tradeoffs = /\b(trade[- ]?offs?|balance weight|weight versus|weight vs)\b/.test(normalized);
  const recommendations = /\b(recommend\w*|suggest\w*|top picks)\b/.test(normalized);
  const compound = choices.length > 1 && !/\bor\b/.test(normalized) &&
    /\b(and|plus|alongside|both|bundle|kit|setup|together)\b/.test(normalized);
  const coding = /\b(coding|programming|developer|software development|compiling|compiler|virtual machines?)\b/.test(normalized);
  const gaming = /\b(gaming|games|esports|video editing|creative)\b/.test(normalized);
  const study = /\b(study|studying|student|college|school|office|documents|office work)\b/.test(normalized);
  const detailFields = Object.entries(detailTerms).map(([field, pattern]) => ({ field, position: normalized.search(pattern) }))
    .filter(match => match.position >= 0).sort((first, second) => first.position - second.position).map(match => match.field);
  const readable = /\b(larger? text|big(?:ger)? text|text (?:larger|bigger)|easier to read|low vision)\b/.test(normalized) ? true
    : /\b(normal text|default text|smaller text|text smaller)\b/.test(normalized) ? false : undefined;
  return {
    choices, product, quick, flexible, readable, comparison, detailFields, expertise, deadline, compound,
    comparisonIds, comparisonGoal: comparison ? (portability ? "travel" : gaming ? "gaming" : coding ? "work" : undefined) : undefined,
    signals: [recommendations && "recommendations", compound && "bundle", delivery && "delivery", expertise === "beginner" && "guide", expertise === "expert" && "specs", tradeoffs && "tradeoffs", coding && "work", gaming && "gaming", portability && "portable", comparison && "compare", quick && "quick", budget && "budget", (bag && (capacity || /pack|carry|fits?|sleeve/.test(normalized))) && "packing",
      (bag && /\b(travel|weekend|trip|carry.on|flight)\b/.test(normalized)) && "bagTravel",
      (bag && /\b(commut(?:e|ing)|school|office|everyday)\b/.test(normalized)) && "bagCommute",
      (shoe && /\b(trail|hiking)\b/.test(normalized)) && "shoeTrail",
      (shoe && /\b(everyday|casual|walking|comfort)\b/.test(normalized)) && "shoeEveryday", (size || color || /\bfit\b/.test(normalized)) && "fit"].filter(Boolean),
    laptopMode: comparison ? "compare" : quick ? "quick" : portability ? "portable" : coding ? "work" : gaming ? "gaming" : "",
    portability,
    rank: light ? "weight" : batteryFirst ? "battery" : null,
    budget: budget ? Number(budget[1].replaceAll(",", "")) * (budget[2] ? 1000 : 1) : "",
    size: size?.[1] ? String(Number(size[1]) + (/\buk\b/.test(size[0]) ? 1 : 0)) : "", ram: ram?.[1] || "", ssd: ssd ? (ssd[0].includes("tb") ? "1024" : "512") : "",
    capacity: capacity?.[1] || "",
    color: color ? (color[1] === "gray" ? "Grey" : color[1][0].toUpperCase() + color[1].slice(1)) : "",
    brand: brand && !(comparison && comparisonIds.length) ?
      ({ hp:"HP", asus:"ASUS", dell:"Alienware" }[brand[1]] || brand[1][0].toUpperCase() + brand[1].slice(1)) : "",
    laptopUse: gaming ? "Gaming & creative" : study && !coding ? "Study & everyday" : coding || /\bwork\b/.test(normalized) ? "Coding & work" : "",
    bagUse: /\b(travel|weekend|carry.on|trip)\b/.test(normalized) ? "Travel" : /\b(commute|everyday|work|school)\b/.test(normalized) ? "Everyday" : "",
    shoeUse: /\b(trail|hiking)\b/.test(normalized) ? "Trail" : /\broad\b/.test(normalized) ? "Road" :
      /\bracing\b/.test(normalized) ? "Racing" : /\b(everyday|casual|walking)\b/.test(normalized) ? "Everyday" : "",
    sleeve: /\b16[- ]?inch\b/.test(normalized) ? "16" : /\b15(?:\.6)?[- ]?inch\b/.test(normalized) ? "15.6" : /\b14[- ]?inch\b/.test(normalized) ? "14" : ""
  };
}

const categoryKeys = ["laptop", "bag", "shoe", "headphone", "monitor"];
const categoryNames = { laptop: "Laptops", bag: "Bags", shoe: "Shoes", headphone:"Headphones", monitor:"Monitors" };
const departmentRanks = { laptop: ["price", "weight", "battery"], bag: ["price", "capacity"], shoe: ["price"], headphone:["price","weight"], monitor:["price"] };
const allProducts = Object.values(products).flat();
const $ = (selector) => document.querySelector(selector);
const wrapper = $(".sliderWrapper");
const highlights = $("#productHighlights");
const checkout = $(".payment");
let checkoutOrder = null;
const money = (p) => "₹" + p.price.toLocaleString("en-IN");
const laptopModes = ["browse", "compare", "work", "gaming", "portable", "quick"];
const narrowComparison = matchMedia("(max-width: 680px)");
const dataKey = "sneakers-webmorph-layout";
let preferences = {};
try { preferences = JSON.parse(localStorage.getItem(dataKey)) || {}; } catch {}
if (!preferences || Array.isArray(preferences) || typeof preferences !== "object") preferences = {};
/** @type {{ category:string|null, filters:Record<string,string|number>, quick:boolean, standard:boolean, laptopMode:string, readable:boolean, rank?:string, signals?:string[], hints?:string[], detailFields?:string[], comparisonIds?:string[], comparisonGoal?:string, differencesOnly?:boolean, inferred?:string, pathStep?:number, pathPanel?:string, preferredPanel?:string, portability?:boolean, expertise?:string, deadline?:string, categories?:string[], urgency?:string, source?:string }} */
let view = { category: null, filters: {}, quick: false, standard: false, laptopMode: "browse", readable: Boolean(preferences.readable) };
let previous = null;
let visible = originalProducts;
let index = 0;
let color;
let size;
let touchStart;

function namedLaptops(query) {
  const matches = products.laptop.map(product => {
    const model = product.name.match(/\b(?:[a-z]\d{2}[a-z]?|victus|alienware|zenbook|tuf|loq(?: 15irx9)?|legion 5)\b/i)?.[0];
    const fullName = query.indexOf(product.name.toLowerCase());
    const position = fullName < 0 && model ? query.search(new RegExp("\\b" + model + "\\b", "i")) : fullName;
    return { id:product.id, position };
  });
  return matches.filter(item => item.position >= 0).sort((a,b) => a.position - b.position).slice(0,3).map(item => item.id);
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}
function button(label, attrs) {
  return '<button type="button" ' + attrs + '>' + esc(label) + '</button>';
}
function imagePath(file) {
  return file?.startsWith("./") ? file : "./img/" + file;
}
function productColorLabel(product, name) {
  return product.colorLabels?.[product.colors.indexOf(name)] || name;
}
function matchesProductColor(product, name, query) {
  if (!query) return true;
  const colorWords = (value) => value.toLowerCase().replace(/\bgray\b/g, "grey").match(/[a-z]+/g) || [];
  const words = [...colorWords(productColorLabel(product, name)), ...colorWords(name)];
  const terms = colorWords(query);
  return terms.length > 0 && terms.every((word) => words.includes(word));
}
function shopStatus(text) {
  $("#shoppingStatus").textContent = text;
  $("#shoppingStatus").hidden = !text;
  $("#shoppingContext").hidden = !text && $("#shoppingChoices").hidden;
}
function clearChoices() {
  $("#shoppingChoices").hidden = true;
  $("#shoppingChoices").replaceChildren();
}
function savePreviousView() {
  previous = snapshot();
}
function savePreferences() {
  try { localStorage.setItem(dataKey, JSON.stringify(preferences)); } catch {}
}
function department(category, request = null, productId = null, followUp = false) {
  savePreviousView();
  /** @type {Record<string, string|number>} */
  const filters = {};
  const existingComparison = followUp && view.category === "laptop" && view.laptopMode === "compare";
  if (request) {
    filters.budget = request.budget;
    filters.brand = request.brand;
    if (category === "laptop") Object.assign(filters, { use: existingComparison && request.laptopMode === "compare" ? undefined : request.laptopUse, ram: request.ram, ssd: request.ssd });
    if (category === "bag") Object.assign(filters, { use: request.bagUse, capacity: request.capacity, sleeve: request.sleeve, color: request.color });
    if (category === "shoe") Object.assign(filters, { color: request.color, size: request.size, sizeSystem: request.sizeSystem, use: request.shoeUse });
  }
  const applied = WebMorph.normalizeConstraints(followUp ? { ...view.filters, ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)) } : filters);
  const requestedMode = request?.quick && request?.laptopMode !== "compare" ? "quick" : request?.laptopMode;
  const laptopMode = category === "laptop" ? requestedMode ||
    (followUp && !(request?.flexible && view.laptopMode === "quick") ? view.laptopMode : "browse") : "browse";
  const standard = (followUp ? view.standard : Boolean(preferences[category])) && !request?.laptopMode && !request?.expertise;
  const carrySignals = followUp && (!request?.laptopMode || request.laptopMode === "quick") ? (view.signals || []).filter(signal =>
    !(request?.flexible && signal === "quick") &&
    !(request?.expertise && ["guide","specs"].includes(signal))) : [];
  const categories = request?.categories?.length ? request.categories : followUp ? view.categories : [];
  const signals = WebMorph.validateHints([...new Set([...carrySignals, ...(request?.signals || []), laptopMode,
    categories?.length > 1 && "bundle", request?.deadline && "delivery",
    (request?.expertise || view.expertise) === "beginner" && "guide",
    (request?.expertise || view.expertise) === "expert" && "specs",
    applied.budget && "budget", request?.comparison && comparisonPanels[category], request?.quick && "quick", request?.portability && "portable",
    applied.use === "Coding & work" && "work", applied.use === "Gaming & creative" && "gaming",
    category === "shoe" && (applied.size || applied.color) && "fit",
    category === "bag" && (applied.capacity || applied.sleeve || applied.use) && "packing"].filter(id => id && id !== "browse"))]);
  view = {
    category, filters: applied, signals, hints: request?.hints || [],
    categories,
    expertise: request?.expertise || view.expertise || "unspecified",
    deadline: request?.deadline || (followUp && view.deadline ? (request?.flexible ? "flexible" : view.deadline) : null),
    urgency: request?.flexible ? "flexible" : followUp ? view.urgency : "unspecified",
    source: request?.source || "control",
    pathPanel: followUp ? view.pathPanel : undefined,
    pathStep: followUp ? view.pathStep : undefined,
    comparisonIds: request?.comparisonIds?.length ? request.comparisonIds
      : followUp && view.category === category && (!request?.laptopMode || request.laptopMode === "compare") ? view.comparisonIds : undefined,
    differencesOnly: followUp && view.category === category && view.differencesOnly,
    comparisonGoal: request?.comparisonGoal || (existingComparison ? view.comparisonGoal : undefined),
    detailFields: request?.detailFields?.length ? request.detailFields : followUp ? view.detailFields : [],
    quick: category === "laptop" ? signals.includes("quick") : Boolean(request?.quick || (followUp && !request?.flexible && view.quick)),
    readable: request?.readable ?? view.readable,
    standard, laptopMode,
    rank: (departmentRanks[category]?.includes(request?.rank) ? request.rank : null) ||
      (followUp && (!request?.laptopMode || request.laptopMode === view.laptopMode) ? view.rank : null),
    portability: Boolean(request?.portability || (followUp && !request?.laptopMode && view.portability))
  };
  clearChoices();
  const retainedProduct = previous.view.category === category ? previous.product : selectedProducts[category];
  rebuild(productId ?? request?.product?.id ?? retainedProduct);
  if (productId) window.scrollTo(0, 0);
}
function matchingProducts(f = view.filters) {
  if (!view.category) return [];
  const matches = products[view.category].filter((p) => {
    const matchingColors = p.colors?.filter((name) => matchesProductColor(p, name, f.color)) || [];
    let sizeMatches = !f.size;
    if (!sizeMatches && (f.sizeSystem || "US") === (p.sizeSystem === "EU" ? "EU" : "US")) {
      sizeMatches = p.sizesByColor
        ? matchingColors.some((name) => p.sizesByColor[name]?.includes(Number(f.size)))
        : p.sizes?.includes(Number(f.size));
    }
    const productUse = p.use || (view.category === "shoe" ? "Everyday" : undefined);
    return (!f.budget || p.price <= Number(f.budget)) && (!f.use || productUse === f.use) &&
      (!f.ram || p.ram >= Number(f.ram)) && (!f.ssd || p.ssd >= Number(f.ssd)) &&
      (!f.capacity || p.capacity >= Number(f.capacity)) &&
      (!f.sleeve || Number(p.sleeve?.match(/\d+(?:\.\d+)?/)?.[0]) >= Number(f.sleeve)) &&
      (!f.color || matchingColors.length > 0) && (!f.brand || p.brand === f.brand) && sizeMatches;
  });
  const rankers = {
    price: (a, b) => a.price - b.price,
    weight: (a, b) => laptopWeight(a) - laptopWeight(b) || a.price - b.price,
    battery: (a, b) => batteryCapacity(b) - batteryCapacity(a) || a.price - b.price,
    capacity: (a, b) => b.capacity - a.capacity || a.price - b.price
  };
  const rank = laptopLayout() === "quick" ? "price"
    : isPortableView() ? travelSort()
      : view.rank || (view.category === "laptop" && view.portability && !view.standard ? "weight" : null);
  if (rankers[rank]) matches.sort(rankers[rank]);
  return matches;
}
function batteryCapacity(product) {
  return Math.max(0, ...(product.battery?.match(/\d+(?:\.\d+)?/g) || []).map(Number));
}
function laptopWeight(product) {
  return Number(product.weight?.match(/\d+(?:\.\d+)?/)?.[0] || Infinity);
}
function laptopLayout() {
  return view.category === "laptop" && !view.standard ? (lockedLayout()?.mode || view.laptopMode) : "browse";
}
function isPortableView() { return laptopLayout() === "portable"; }
function travelSort() { return view.rank || preferences.travelSort || "weight"; }
function renderNavigation() {
  const links = {
    laptop: [["product", "Specifications"], ["performance", "Performance"]],
    bag: [["product", "Capacity & design"], ["packing", "What fits"]],
    shoe: [["product", "Fit & sizes"], ["variants", "Colors & sizes"]],
    headphone: [["product", "Headphone details"], ["accessorySpecs", "Sound & connectivity"]],
    monitor: [["product", "Monitor details"], ["accessorySpecs", "Display & ports"]]
  };
  const nav = $("#taskNav");
  nav.classList.toggle("productNames", Boolean(view.category));
  nav.hidden = !view.category || !activeSchema.regions.showcase;
  nav.innerHTML = visible.map((product, item) =>
    button(product.name, 'class="menuItem" data-slide-index="' + item + '" aria-pressed="false"')).join("");
  const sections = $("#shoppingSections");
  sections.hidden = !view.category || (!visible.length && !layoutPlan.length);
  sections.innerHTML = sections.hidden ? "" : (
    (layoutPlan.length ? activeSchema.navigation.map(({target,label}) => [target,label]) : view.standard ? [["product", "Product details"]] : links[view.category].filter(([id]) => !view.quick || !["packing", "performance"].includes(id)))
    .map(([id,label]) => '<a class="shopSection" href="#' + id + '">' + label + '</a>').join("") +
    (view.category === "laptop" && (view.standard || view.laptopMode === "browse") && visible.length > 1
      ? button("Compare specs", 'class="compareEntry" data-laptop-mode="compare"') : "")
  );
  document.querySelectorAll(".departmentNav [data-department]").forEach((control) =>
    control.setAttribute("aria-pressed", String(control.getAttribute("data-department") === view.category)));
}
function configureSlides() {
  if ($(".slider").hidden) {
    wrapper.replaceChildren();
    return;
  }
  wrapper.innerHTML = visible.map((p, n) => '<div class="sliderItem addedSlide">' +
      '<img class="sliderImg" src="' + esc(imagePath(p.img)) + '" alt="' + esc(p.name) + '"' + (n > 1 ? ' loading="lazy"' : '') + '>' +
      '<div class="sliderBg"></div><h1 class="sliderTitle">' + esc(p.name) + '</h1><h2 class="sliderPrice">' + esc(money(p)) + '</h2>' +
      '<a class="buyButton" href="#product">BUY NOW!</a></div>').join("");
  wrapper.style.transitionDuration = "0s";
  wrapper.style.transform = "translateX(" + (-index * 100) + "%)";
  wrapper.getBoundingClientRect();
  wrapper.style.transitionDuration = "";
}
function arrangeShoppingLayout() {
  $("#shoppingLayout").dataset.placement = activeSchema.placement;
  $("#laptopResults").dataset.columns = String(activeSchema.columns);
  const details = $("#adaptiveDetails");
  const next = activeSchema.regions.detailsFirst ? $("#variants") : null;
  if (details.nextElementSibling !== next) details.parentElement.insertBefore(details, next);
}

function rebuild(id, { contextual = false } = {}) {
  const started = performance.now();
  if (!contextual) $("#orderRecommendations").hidden = true;
  const oldPositions = panelPositions();
  $("#storeHome").hidden = Boolean(view.category);
  document.body.classList.toggle("adaptiveShop", Boolean(view.category));
  document.body.classList.toggle("quickShop", !view.standard && view.quick);
  document.body.classList.toggle("readableShop", view.readable);
  document.body.dataset.laptopLayout = laptopLayout();
  document.body.dataset.department = view.category || "";
  $("#layoutFeedback").hidden = !view.category;
  visible = matchingProducts();
  index = Math.max(0, visible.findIndex((p) => p.id === id));
  if (visible[index]) selectedProducts[view.category] = visible[index].id;
  activeSchema = planForView();
  layoutPlan = activeSchema.panels.map(({ id, score, expanded, actions }) => ({ id, score, expanded, actions }));
  if (layoutPlan.some(panel => panel.id === comparisonPanels[view.category]) && !view.comparisonIds) {
    const current = visible[index];
    view.comparisonIds = (current ? [current, ...visible.filter(product => product !== current)] : [])
      .slice(0,3).map(product => product.id);
  }
  document.body.dataset.density = activeSchema.density;
  $(".slider").hidden = !activeSchema.regions.showcase;
  $("#product").hidden = !activeSchema.regions.purchase;
  arrangeShoppingLayout();
  renderNavigation();
  configureSlides();
  renderLayoutOptions();
  renderCurrent(true);
  animatePanels(oldPositions);
  updateComparisonNotice();
  recordComposition(started);
  if (contextual) return;
  if (view.category && !visible.length && !layoutPlan.length) {
    const choices = $("#shoppingChoices");
    choices.innerHTML = button("Show all " + categoryNames[view.category].toLowerCase(), 'data-action="clear"');
    choices.hidden = false;
    shopStatus("No products match that search.");
  } else {
    clearChoices();
    shopStatus("");
  }
}
function specs(entries) {
  return '<dl class="shopSpecs">' + entries.map(([name,value]) => '<div><dt>' + esc(name) + '</dt><dd>' + esc(value) + '</dd></div>').join("") + '</dl>';
}
const comparisonOrder = {
  travel: ["Weight", "Battery capacity", "Ports"],
  gaming: ["Graphics", "Processor", "Memory", "SSD"],
  work: ["Processor", "Memory", "SSD"]
};
function productComparison() {
  const category = view.category;
  const isLaptop = category === "laptop";
  const plural = categoryNames[category].toLowerCase();
  const singular = { laptop:"Laptop", bag:"Bag", shoe:"Shoe", headphone:"Headphones", monitor:"Monitor" }[category];
  const selected = view.comparisonIds || [];
  const matches = new Set(visible.map(product => product.id));
  const catalog = [...visible, ...products[category].filter(product => !matches.has(product.id))];
  const controls = '<fieldset class="comparisonPicker"><legend>Choose ' + plural + ' to compare</legend>' +
    Array.from({ length:3 }, (_, slot) => {
      const choices = catalog.filter(product => product.id === selected[slot] || !selected.includes(product.id));
      return '<label>' + singular + ' ' + (slot + 1) + '<select data-comparison-slot="' + slot + '"><option value="">Choose a product</option>' +
        choices.map(product => '<option value="' + esc(product.id) + '"' + (selected[slot] === product.id ? ' selected' : '') + '>' +
          esc(product.name + (matches.has(product.id) ? "" : " (outside current filters)")) + '</option>').join("") + '</select></label>';
    }).join("") + '</fieldset>' + (isLaptop ? '<div class="workflowActions comparisonGoals" aria-label="Comparison priorities">' +
    [["travel","Travel"], ["gaming","Gaming"], ["work","Programming"]].map(([goal,label]) =>
      button(label, 'class="workflowButton" data-comparison-goal="' + goal + '" aria-pressed="' +
        (view.comparisonGoal === goal) + '"')).join("") + '</div>' : "");
  const comparisons = selected.map(id => products[category].find(product => product.id === id)).filter(Boolean);
  if (comparisons.length < 2) return controls + '<p role="status">Choose at least two ' + plural + ' to see their specs side by side.</p>';
  /** @type {Array<[string, (item:CatalogItem) => string]>} */
  const rows = [["Demo price", money], ["Processor", (item) => item.cpu], ["Memory", (item) => item.ram + " GB"], ["SSD", (item) => item.ssd + " GB"],
    ["Graphics", (item) => item.gpu], ["Battery capacity", (item) => item.battery], ["Weight", (item) => item.weight],
    ["Ports", (item) => item.ports], ["Display", (item) => item.screen]];
  if (!isLaptop) {
    /** @type {Array<[string, (item:CatalogItem) => string]>} */
    const categoryRows = category === "bag"
      ? [["Capacity", item => item.capacity + " L"], ["Laptop fit", item => item.sleeve], ["Material", item => item.material], ["Design", item => item.design]]
      : [["Fit", item => item.fit], ["Best for", item => item.details?.["Best for"] || item.use], ["Upper", item => item.details?.Upper], ["Design", item => item.design]];
    const accessory = accessoryFields[category];
    const selectedRows = accessory ? accessory.map(field => [productFactRows(comparisons[0])[field][1], item => productFactRows(item)[field][2]]) : categoryRows;
    rows.splice(1, rows.length - 1, ...selectedRows);
  }
  const mobile = '<section class="compareCards" aria-label="Comparison at a glance"><h2>Compare at a glance</h2><ul>' +
    comparisons.map((item) => '<li><h3>' + esc(item.name) + '</h3>' +
      specs(isLaptop ? [["Demo price", money(item)], ["Memory", item.ram + " GB"], ["Weight", item.weight]] :
        rows.slice(0,3).map(([label, value]) => [label, value(item) || "—"])) + '</li>').join("") + '</ul></section>';
  const leadRows = comparisonOrder[view.comparisonGoal] || [];
  rows.sort((first, second) => (leadRows.includes(first[0]) ? leadRows.indexOf(first[0]) : leadRows.length) -
    (leadRows.includes(second[0]) ? leadRows.indexOf(second[0]) : leadRows.length));
  const toggle = button(view.differencesOnly ? "Show all specs" : "Show only relevant differences",
    'class="workflowButton comparisonDifference" data-differences-only aria-pressed="' + Boolean(view.differencesOnly) +
    '" aria-controls="tech-compare"');
  const laptopLabels = { memory:"Memory", graphics:"Graphics", storage:"SSD" };
  const requestedLabels = (view.detailFields || []).map(field =>
    (isLaptop && laptopLabels[field]) || productFactRows(comparisons[0])[field]?.[1])
    .filter(label => rows.some(([name]) => name === label));
  const relevantLabels = requestedLabels.length ? requestedLabels : leadRows;
  const relevant = view.differencesOnly && relevantLabels.length ? rows.filter(([label]) => relevantLabels.includes(label)) : rows;
  const displayed = view.differencesOnly ? relevant.filter(([, value]) =>
    new Set(comparisons.map(value).filter(Boolean).map(item => String(item).trim().toLowerCase())).size > 1) : rows;
  const travelCards = view.comparisonGoal === "travel" ? '<section class="travelComparison"><h2>Travel trade-offs</h2><ul>' +
    comparisons.map(item => '<li><strong>' + esc(item.name) + '</strong>' +
      specs([["Weight",item.weight],["Battery capacity",item.battery],["Ports",item.ports]]) + '</li>').join("") + '</ul></section>' : "";
  return controls + toggle + (view.differencesOnly ? "" : travelCards + mobile) + '<details class="compareDetails" open><summary>Full comparison specs</summary><div id="tech-compare" class="compareScroll" tabindex="0" aria-label="Compare ' + plural + '">' +
    (!displayed.length ? '<p class="comparisonEmpty" role="status">The selected products share the same listed specs for this goal.</p>' : "") +
    '<table><caption>Compare ' + plural + '</caption><thead><tr><th scope="col">Specification</th>' +
    comparisons.map((item) => '<th scope="col">' + esc(item.name) + '<small>' +
      (matches.has(item.id) ? "Matches current filters" : "Outside current filters") + '</small></th>').join("") +
    '</tr></thead><tbody>' + displayed.map(([label, value]) =>
      '<tr><th scope="row">' + label + '</th>' + comparisons.map((item) => '<td>' + esc(value(item) || "—") + '</td>').join("") + '</tr>').join("") +
    '<tr><th scope="row">Product page</th>' + comparisons.map((item) => '<td>' +
      button("View details", 'class="workflowButton" data-compare="' + esc(item.id) + '" aria-label="View details for ' + esc(item.name) + '"') + '</td>').join("") + '</tr>' +
    '</tbody></table></div></details>';
}
function updateComparisonDetails() {
  const details = $(".compareDetails");
  if (details) details.open = Boolean(view.differencesOnly) || (!narrowComparison.matches && !view.readable && view.comparisonGoal !== "travel");
}

function laptopReason() {
  if (view.standard) return "Standard catalog view.";
  const filters = view.filters;
  const budget = filters.budget ? " within " + money({ price: Number(filters.budget) }) : "";
  const workload = filters.use === "Coding & work" ? " coding laptops" : filters.use ? " laptops for " + String(filters.use).toLowerCase() : " laptops";
  const reasons = {
    browse: "Showing" + workload + budget + ".",
    work: "Programming picks put processor, memory and storage first" + budget + ".",
    gaming: "Gaming picks put graphics, display and processor first" + budget + ".",
    portable: "Travel picks show " + ({ battery: "the largest listed battery capacity", price: "the lowest demo prices" }[travelSort()] || "the lightest options") + " first" + budget + ".",
    quick: "Quick checkout puts demo price and order review first" + budget + ".",
    compare: "Showing" + workload + budget + " side by side" +
      (view.portability || view.rank === "weight" ? ", lightest first." :
        view.rank === "battery" ? ", largest listed battery first." :
        view.rank === "price" ? ", lowest demo price first." : ".")
  };
  return reasons[laptopLayout()];
}
function travelList() {
  return '<section class="portableList" aria-labelledby="shortlist-title"><h2 id="shortlist-title">Travel shortlist</h2><ol>' +
      [...visible].sort((a,b) => travelSort() === "battery" ? batteryCapacity(b) - batteryCapacity(a) : travelSort() === "price" ? a.price - b.price : laptopWeight(a) - laptopWeight(b)).slice(0,3).map((item) => '<li><div><strong>' + esc(item.name) +
        '</strong><p>' + esc(item.weight + " · " + item.battery + " battery capacity · " + money(item)) + '</p></div>' +
        detailsButton(item, "Check ports") + '</li>').join("") + '</ol></section>';
}
function workloadList(gaming) {
  return '<section class="workPicks"><h2>' + (gaming ? "Graphics & display picks" : "Programming picks") + '</h2><ul>' +
      visible.slice(0,3).map((item) => '<li><h3>' + esc(item.name) + '</h3>' +
        specs(gaming ? [["Processor", item.cpu], ["GPU", item.gpu], ["RAM", item.ram + " GB"], ["SSD", item.ssd + " GB"]] :
          [["Processor", item.cpu], ["Memory", item.ram + " GB"], ["SSD", item.ssd + " GB"]]) +
        detailsButton(item, gaming ? "View graphics details" : "View development specs") + '</li>').join("") + '</ul></section>';
}
function detailsButton(item, label) {
  return button(label, 'class="workflowButton" data-compare="' + esc(item.id) + '" aria-label="' + esc(label + " for " + item.name) + '"');
}
function budgetForm() {
  const budget = budgetDrafts.get(view.category) ?? view.filters.budget;
  return '<form id="quickBudget"><label for="quickBudgetInput">Maximum budget (₹)</label><div><input id="quickBudgetInput" name="budget" type="number" min="1" max="1000000" step="1" required value="' +
    esc(budget || "") + '"><button class="workflowButton" type="submit">Apply budget</button></div></form>';
}
function quickCheckout() {
  const budget = view.filters.budget;
  const budgetField = budgetForm();
  if (!visible.length) {
    const nearest = matchingProducts({ ...view.filters, budget: null }).sort((a,b) => a.price - b.price)[0];
    return '<section class="quickCheckout"><h2>No matches' + (budget ? " within " + money({ price: Number(budget) }) : "") + '</h2>' + budgetField +
      (nearest && budget ? '<p>Lowest matching demo price is ' + esc(money(nearest)) + '.</p>' +
        button("Set budget to " + money(nearest), 'class="workflowButton" data-budget="' + nearest.price + '"') :
        button("Clear filters", 'class="workflowButton" data-action="clear"')) + '</section>';
  }
  return '<section class="quickCheckout"><h2>Choose a laptop</h2>' + budgetField + '<ol>' +
    visible.map((item) => '<li><strong>' + esc(item.name) + '</strong><span>' + esc(money(item)) + '</span>' +
      button("Review demo order", 'class="workflowButton" data-checkout="' + esc(item.id) + '" aria-label="' +
        esc("Review demo order for " + item.name) + '"') + '</li>').join("") + '</ol></section>';
}
function adaptiveDetails(p) {
  const source = p.source ? '<p><a href="' + esc(p.source) + '" target="_blank" rel="noopener">' + esc(p.sourceLabel) + ' ↗</a> · Demo price</p>' : "<p>Demo price</p>";
  if (view.standard) return view.category === "laptop"
    ? specs([["Processor",p.cpu],["Memory",p.ram + " GB"],["SSD storage",p.ssd + " GB"],["Weight",p.weight]]) + source
    : source;
  if (accessoryFields[view.category]) {
    const facts = productFactRows(p);
    const keys = [...new Set([...(view.detailFields || []), ...accessoryFields[view.category]])];
    return '<section id="accessorySpecs"><h2>Specifications</h2>' +
      specs(keys.map(key => facts[key]).filter(row => row?.[2]).map(([,label,value]) => [label,value])) + '</section>' + source;
  }
  if (view.category === "laptop") {
    const detailSections = {
      portable: ["travelDetails", "Ports & connectivity", [["Weight",p.weight],["Battery capacity",p.battery],["Ports",p.ports],["Connectivity",p.wireless]]],
      work: ["developmentDetails", "Development specs", [["Processor",p.cpu],["Memory",p.ram + " GB"],["SSD storage",p.ssd + " GB"],["Operating system",p.os],["Ports",p.ports]]],
      gaming: ["graphicsDetails", "Graphics & display", [["Processor",p.cpu],["GPU",p.gpu],["RAM",p.ram + " GB"],["SSD storage",p.ssd + " GB"],["Display",p.screen]]]
    };
    const sections = layoutPlan.map(panel => detailSections[panel.id]).filter(Boolean);
    if (!sections.length) sections.push(["performance","Performance & buying details",
      [["Display",p.screen],["Weight",p.weight],["Ports",p.ports],["Operating system",p.os],["Connectivity",p.wireless]]]);
    return sections.map(([id,title,rows]) => '<section id="' + id + '"><h2>' + title + '</h2>' + specs(rows) + '</section>').join("") +
      '<p>' + esc(p.notes) + '</p>' + source;
  }
  if (view.category === "bag") return specs([["Capacity",p.capacity+" L"],["Laptop fit",p.sleeve],["Organization",p.pockets],["Dimensions",p.dimensions],["Weight",p.weight],["Material",p.material]]) +
    (view.quick ? "" : '<section id="packing"><h2>What fits</h2><p>' + p.packing.map(esc).join(" · ") + '</p></section>') + source;
  return (view.quick ? "" : '<section><h2>Fit & construction</h2><p>' + esc(p.fit || p.design) + '</p>' +
    (p.details ? specs(Object.entries(p.details)) : "") + '</section>') + source;
}
function pickCard(category, p, description, laptopMode = "") {
  const mode = laptopMode ? ' data-laptop-mode="' + esc(laptopMode) + '"' : "";
  return '<button type="button" class="storePick" data-department="' + category + '" data-pick="' + esc(p.id) + '"' + mode + '>' +
    '<span class="pickMedia ' + category + '"><img src="' + esc(imagePath(p.img)) + '" alt="" loading="lazy"></span>' +
    '<span class="pickText"><span class="pickCategory">' + esc(categoryNames[category]) + '</span>' +
    '<strong>' + esc(p.name) + '</strong><span>' + esc(description) + '</span></span></button>';
}
const orderPairings = {
  bag: ["shoe", "portable"],
  shoe: ["bag", "portable"],
  portable: ["bag", "shoe"],
  headphone: ["gaming", "monitor"],
  gaming: ["headphone", "monitor"],
  monitor: ["headphone", "gaming"]
};

const orderPicks = {
  bag: { category:"bag", id:"aer-travel-pack-4-28l", reason:"A 28 L travel pack with a laptop sleeve." },
  shoe: { category:"shoe", id:"mens-voyager-al0a85sq", reason:"Mesh walking shoes for sightseeing and everyday wear." },
  portable: { category:"laptop", id:"asus-zenbook-14-oled", mode:"portable", reason:"From 1.20 kg, with a 75 Wh battery and two Thunderbolt ports." },
  headphone: { category:"headphone", id:"sony-whch720n", reason:"Over-ear headphones with active noise cancellation and a 3.5 mm wired option." },
  gaming: { category:"laptop", id:"hp-victus-15-fb3008la", mode:"gaming", reason:"A gaming laptop with dedicated RTX graphics and a 144 Hz display." },
  monitor: { category:"monitor", id:"asus-tuf-vg27aq", reason:"A 27-inch QHD gaming monitor with up to 165 Hz refresh." }
};

function showOrderRecommendations(ids) {
  const groups = new Set();
  for (const category of categoryKeys) {
    for (const product of products[category]) {
      if (!ids.includes(product.id)) continue;
      if (category !== "laptop") groups.add(category);
      else if (product.use === "Gaming & creative") groups.add("gaming");
      else if (laptopWeight(product) <= 1.5) groups.add("portable");
    }
  }

  const recommended = new Set([...groups].flatMap(group => orderPairings[group]));
  const cards = [...recommended].filter(group => !groups.has(group)).flatMap(group => {
    const { category, id, mode, reason } = orderPicks[group];
    const product = products[category].find(item => item.id === id);
    return product ? [pickCard(category, product, reason + " · " + money(product), mode)] : [];
  });

  $("#orderPicks").innerHTML = cards.join("");
  $("#orderRecommendations").hidden = !cards.length;
  if (cards.length) $("#orderPicksTitle").focus({ preventScroll:true });
}

function renderHome() {
  /** @type {Array<[string,CatalogItem,string]>} */
  const picks = [
    ["laptop", manufacturerCatalog.laptop.find((p) => p.id === "asus-zenbook-14-oled"), "A portable 14-inch laptop for work and study."],
    ["bag", manufacturerCatalog.bag.find((p) => p.id === "aer-travel-pack-4-28l"), "28 L of organized carry with room for a laptop."],
    ["shoe", originalProducts[0], "An ankle-strap classic from our original sneaker lineup."]
  ];
  $("#introArt").innerHTML = picks.map(([department, p]) =>
    '<span class="introCutout ' + department + '"><img src="' + esc(imagePath(p.img)) + '" alt=""></span>').join("");
  $("#homePicks").innerHTML = picks.map(([category, p, description]) => pickCard(category, p, description)).join("");
}
function renderDepartmentGuide(p) {
  const guide = $("#departmentGuide");
  guide.hidden = !p || view.quick || (view.category === "laptop" && laptopLayout() !== "browse");
  if (guide.hidden) {
    guide.innerHTML = "";
    return;
  }
  if (view.category === "laptop") {
    const alternatives = ["Study & everyday", "Coding & work", "Gaming & creative"].map((use) =>
      products.laptop.find((item) => item.use === use && item !== p) || products.laptop.find((item) => item.use === use));
    guide.innerHTML = '<div class="guideWrap"><h2>Choose by workload</h2><p>Start with the kind of work you do most, then compare the specs.</p>' +
      '<div class="pickGrid">' + alternatives.map((item) =>
        pickCard("laptop", item, item.use + " · " + item.ram + " GB RAM")).join("") + '</div></div>';
  } else if (view.category === "bag") {
    const alternative = [...products.bag].sort((a,b) => Math.abs(a.capacity - (p.capacity < 22 ? 28 : 16)) - Math.abs(b.capacity - (p.capacity < 22 ? 28 : 16)))[0];
    guide.innerHTML = '<div class="guideWrap bagGuide"><div><h2>Plan what you’ll carry</h2><p>Check the fit before you pick a capacity. Here’s what the ' +
      esc(p.name) + ' is useful for carrying.</p><ul class="packingList">' + p.packing.map((item) => '<li>' + esc(item) + '</li>').join("") +
      '</ul></div><div><h3>' + (alternative.capacity > p.capacity ? "Need more room?" : "Prefer a smaller carry?") + '</h3>' +
      pickCard("bag", alternative, alternative.capacity + " L · " + alternative.design) + '</div></div>';
  } else if (view.category === "shoe") {
    const sneakers = [originalProducts[0], originalProducts[1], originalProducts[2]];
    guide.innerHTML = '<div class="guideWrap"><h2>From the original sneaker lineup</h2><p>Explore three silhouettes that started the collection.</p>' +
      '<div class="shoeEdit">' + sneakers.map((item) => pickCard("shoe", item, item.design)).join("") + '</div></div>';
  } else {
    guide.innerHTML = '<div class="guideWrap"><h2>Explore more ' + esc(categoryNames[view.category].toLowerCase()) +
      '</h2><div class="pickGrid">' + products[view.category].filter(item => item !== p).map(item => pickCard(view.category,item,item.take)).join("") + '</div></div>';
  }
}
const accessoryFields = {
  headphone:["noise", "playback", "weight", "connectivity", "drivers"],
  monitor:["refresh", "resolution", "panel", "ports", "stand"]
};
const detailTerms = {
  capacity: /\b(capacity|volume|lit(?:re|er)s?)\b/, design: /\b(design|style|silhouette)\b/,
  type: /\b(?:type|kind) of (?:bag|shoe|backpack)|\b(?:bag|shoe) type\b/,
  material: /\b(materials?|fabric|construction|upper|made (?:of|from))\b/,
  fit: /\b(fit|sleeve|fits)\b/, organization: /\b(pockets?|compartments?|organization)\b/,
  size: /\b(sizes?|sizing)\b/, color: /\b(colou?rs?|colou?rways?)\b/, brand: /\bbrand\b/,
  use: /\b(best for|use case|intended use)\b/, weight: /\b(weight|weighs?)\b/,
  battery: /\bbatter(?:y|ies)\b/, ports: /\b(ports?|connectivity|usb-c|hdmi)\b/,
  noise: /\b(anc|noise.cancel(?:ing|ling|lation)?|noise reduction)\b/, playback: /\b(playback|battery life|listening time)\b/,
  connectivity: /\b(bluetooth|wireless|wired|codecs?)\b/, drivers: /\bdrivers?\b/,
  refresh: /\b(refresh|hertz|\d+\s*hz)\b/, resolution: /\b(resolution|1440p|1080p|qhd|fhd)\b/,
  panel: /\b(panel|ips|screen size)\b/, stand: /\b(stand|ergonomic|height adjustment)\b/,
  display: /\b(display|screen)\b/, processor: /\b(processor|cpu)\b/,
  graphics: /\b(graphics|gpu)\b/, memory: /\b(memory|ram)\b/, storage: /\b(storage|ssd)\b/
};
function productFactRows(p) {
  return {
    noise: ["◉", "Noise cancellation", p.details?.["Noise cancellation"]],
    playback: ["◫", "Playback with ANC", p.details?.["Playback with ANC"]],
    connectivity: ["↔", "Connectivity", p.details?.Connectivity], drivers: ["◉", "Drivers", p.details?.Drivers],
    refresh: ["▣", "Max refresh rate", p.details?.["Max refresh rate"]],
    resolution: ["▣", "Resolution", p.details?.Resolution], panel: ["▦", "Panel", p.details?.Panel],
    stand: ["↔", "Stand adjustment", p.details?.["Stand adjustment"]],
    capacity: ["▣", "Capacity", p.capacity && p.capacity + " L"], design: ["◇", "Design", p.design],
    type: ["▦", "Type", p.design && (p.design.match(/backpack|daypack|sling|duffel|tote|sneaker|trainer|high-top|low-top/i)?.[0] || p.design)],
    material: ["▤", p.details ? "Upper material" : "Material", p.material || p.details?.Upper],
    fit: ["↔", p.sleeve ? "Laptop fit" : "Fit", p.sleeve || p.fit],
    organization: ["▦", "Organization", p.pockets], size: ["↔", "Available sizes", p.sizes?.length && p.sizeSystem + " " + p.sizes.join(", ")],
    color: ["◉", "Color", (p.colorLabels || p.colors)?.join(", ")], brand: ["◇", "Brand", p.brand],
    use: ["▦", "Best for", p.details?.["Best for"] || p.use || p.design],
    weight: ["↔", "Weight", p.weight], battery: ["◫", "Battery capacity", p.battery], ports: ["▦", "Ports", p.ports],
    display: ["▣", "Display", p.screen], processor: ["▦", "Processor", p.cpu], graphics: ["◫", "GPU", p.gpu],
    memory: ["▤", "RAM", p.ram && p.ram + " GB"], storage: ["▣", "SSD storage", p.ssd && (p.ssd === 1024 ? "1 TB" : p.ssd + " GB")]
  };
}
function renderHighlights(p) {
  if (!view.category) {
    highlights.hidden = true;
    highlights.removeAttribute("aria-label");
    return;
  }
  highlights.hidden = !activeSchema.regions.showcase;
  if (highlights.hidden) return;
  const sizes = p.sizesByColor?.[color] || p.sizes || [];
  const sizeLabel = p.sizeSystem === "EU" ? "EU" : "US Men";
  const sizeValue = size ? sizeLabel + " " + size : sizes.length > 4
    ? sizeLabel + " " + sizes[0] + "–" + sizes.at(-1) + " · " + sizes.length + " options"
    : sizes.length ? sizeLabel + " " + sizes.join(", ") : "See official size guide";
  const requested = view.standard ? [] : view.detailFields || [];
  const laptopGoal = isPortableView() ? "travel" : laptopLayout() === "gaming" || p.use === "Gaming & creative" && view.filters.use ? "gaming"
    : view.filters.use === "Study & everyday" ? "study" : "default";
  const laptopDefaults = {
    travel: ["weight", "battery", "ports", "display"],
    gaming: ["processor", "graphics", "memory", "storage"],
    study: ["weight", "display", "ports", "battery"],
    default: ["processor", "memory", "storage", "battery"]
  };
  const defaults = { laptop: laptopDefaults[laptopGoal], bag: ["capacity", "fit", "design", "material"], shoe: ["brand", "size", "color", "use"] };
  const values = productFactRows(p);
  if (values.size) values.size = ["↔", size ? "Selected size" : "Available sizes", sizeValue];
  if (values.color && color) values.color = ["◉", "Color", productColorLabel(p, color)];
  const rows = [...new Set([...requested, ...(defaults[view.category] || accessoryFields[view.category])])].map(key => values[key]).filter(row => row?.[2]).slice(0, 4);
  highlights.setAttribute("aria-label", p.name + " key details");
  highlights.innerHTML = rows.map(([icon, label, value]) =>
    '<div class="feature"><span class="featureGlyph" aria-hidden="true">' + icon + '</span><span class="featureTitle">' +
    esc(label) + '</span><span class="featureDesc">' + esc(value) + '</span></div>').join("");
}
function variants(p) {
  const colorGroup = $(".colors");
  const sizeGroup = $(".sizes");
  colorGroup.hidden = !p.colors?.length;
  sizeGroup.hidden = !p.sizes?.length;
  colorGroup.innerHTML = (p.colors || []).map((name, n) => view.category
    ? button(productColorLabel(p, name), 'data-color-index="' + n + '" aria-pressed="' + (color === name) + '"')
    : '<button class="color" type="button" data-color-index="' + n + '" aria-label="' + esc(productColorLabel(p, name)) + '" aria-pressed="' + (color === name) + '" style="background-color:' + esc(name) + '"></button>'
  ).join("");
  const available = p.sizesByColor?.[color] || p.sizes || [];
  sizeGroup.innerHTML = available.map((n) => button(view.category ? (p.sizeSystem === "EU" ? "EU " : "US ") + n : n,
    'class="size" data-size="' + n + '" aria-pressed="' + (String(size) === String(n)) + '"')).join("");
}
function renderCurrent(reset) {
  const p = visible[index];
  if (!p || !activeSchema.regions.showcase) {
    renderHighlights();
    renderDepartmentGuide();
    if (reset) renderWorkspace(p);
    return;
  }
  if (reset) {
    const f = view.filters;
    const saved = variantMemory[p.id] || {};
    const candidates = p.colors?.filter((name) => matchesProductColor(p, name, f.color) &&
      (!f.size || !p.sizesByColor || p.sizesByColor[name]?.includes(Number(f.size)))) || [];
    color = candidates.includes(saved.color) ? saved.color : candidates[0] || p.colors?.[0];
    size = (f.sizeSystem || "US") === (p.sizeSystem === "EU" ? "EU" : "US") &&
      (p.sizesByColor?.[color] || p.sizes)?.includes(Number(f.size)) ? Number(f.size) : (p.sizesByColor?.[color] || p.sizes)?.includes(saved.size) ? saved.size : null;
  }
  for (const [n, slide] of [...wrapper.children].entries()) {
    slide.setAttribute("aria-hidden", String(n !== index));
    slide.inert = n !== index;
  }
  wrapper.style.transform = "translateX(" + (-index * 100) + "%)";
  const nav = $("#taskNav");
  nav.querySelectorAll("[data-slide-index]").forEach((control, position) => {
    control.setAttribute("aria-pressed", String(position === index));
  });
  const active = nav.querySelector('[aria-pressed="true"]');
  if (active) {
    const item = active.getBoundingClientRect();
    const row = nav.getBoundingClientRect();
    if (item.left < row.left || item.right > row.right) nav.scrollLeft += item.left - row.left - 8;
  }
  $(".productTitle").textContent = view.category ? p.name : p.name.toUpperCase();
  $(".productPrice").textContent = money(p);
  $(".productDesc").textContent = p.take || [p.brand, p.design].filter(Boolean).join(" · ");
  const img = imagePath(p.variants?.[p.colors.indexOf(color)] || p.img);
  $(".productImg").src = img;
  $(".productImg").alt = p.name;
  if (wrapper.children[index]?.querySelector(".sliderImg") && view.category) wrapper.children[index].querySelector(".sliderImg").src = img;
  variantMemory[p.id] = { color, size };
  variants(p);
  renderHighlights(p);
  if (reset) renderWorkspace(p);
  if (reset) renderDepartmentGuide(p);
  $("#adaptiveDetails").hidden = !view.category;
  $("#adaptiveDetails").innerHTML = view.category ? adaptiveDetails(p) : "";
  $("#product").dataset.kind = view.category || "";
}
function renderLayoutOptions() {
  if (!view.category) return;
  $("#layoutActions").innerHTML = button(view.standard ? "Use adapted layout" : "Use standard layout", 'data-action="layout"') +
    button("Help me choose", 'data-action="shopping-guide"') +
    button("Show technical specs", 'data-action="technical-specs"') +
    layoutManagementControls() + button("Remember this layout", 'data-action="remember"') +
    button(view.quick ? "Show full details" : "Show quick view", 'data-action="quick"') +
    button(view.readable ? "Use standard text" : "Use larger text", 'data-action="readable" aria-pressed="' + view.readable + '"') +
    (previous ? button("Undo layout change", 'data-action="undo"') : "");
}
function moveTo(next, browsing = false) {
  if (next < 0 || next >= visible.length || next === index) return;
  const previousProduct = visible[index];
  index = next;
  selectedProducts[view.category] = visible[index].id;
  renderCurrent(true);
  updateSchemaFacts();
  if (browsing) noteProductInspection(previousProduct);
}
function planShoppingGoal(query) {
  const intent = detect(query);
  const detail = intent.signals.includes("recommendations") || intent.quick || intent.flexible || intent.expertise || intent.deadline || intent.signals.includes("tradeoffs") || intent.budget || intent.ram || intent.ssd || intent.size || intent.capacity ||
    intent.color || intent.brand || intent.detailFields.length || intent.readable !== undefined ||
    (view.category === "laptop" && (intent.laptopMode || intent.rank || intent.laptopUse));
  const contextual = Boolean(view.category && detail && !intent.choices.length);
  const sameCategory = intent.choices.length === 1 && intent.choices[0] === view.category;
  const continuation = /\b(?:make it|make these|compare (?:these|those|them)|instead|keep my budget|same budget|this one|these options)\b/i.test(query);
  const confidence = contextual ? "contextual" : intent.choices.length === 1 || intent.compound ? "explicit" : "uncertain";
  return { intent, confidence, categories: contextual ? [view.category] : intent.choices, followUp: contextual || (sameCategory && continuation) };
}
function applyShoppingGoal(plan, category = plan.categories[0]) {
  if (categoryKeys.includes(category)) department(category, { ...plan.intent,
    categories:plan.intent.compound ? plan.categories : [], source:"local"
  }, null, plan.followUp);
  else if (plan.intent.readable !== undefined) setReadable(plan.intent.readable);
}
function restoreShoppingLayout() {
  if (!previous) return false;
  const restored = previous;
  previous = null;
  applySnapshot(restored);
  shopStatus("Previous layout restored.");
  return true;
}
function setReadable(readable) {
  if (view.readable === readable) return;
  savePreviousView();
  view = { ...view, readable };
  rebuild(previous.product);
  shopStatus(readable ? "Larger text and controls are on." : "Standard text and controls restored.");
}
function updateBudget(budget) {
  savePreviousView();
  budgetDrafts.delete(view.category);
  view = { ...view, filters: { ...view.filters, budget } };
  rebuild(previous.product);
  $("#quickBudgetInput")?.focus({ preventScroll: true });
}
function openCheckout(product) {
  if (!product) return;
  const choice = product === visible[index] && laptopLayout() !== "quick"
    ? [productColorLabel(product, color), size && (product.sizeSystem === "EU" ? "EU " : "US ") + size].filter(Boolean)
    : [];
  showCheckout({ label:product.name, price:product.price, ids:[product.id], variant:choice.join(" · ") });
}

function showCheckout({ label, price, ids, variant = "", fromCart = false }) {
  checkoutOrder = { ids, fromCart };
  $("#orderRecommendations").hidden = true;
  $("#checkoutProduct").textContent = label;
  $("#checkoutPrice").textContent = money({ price });
  $("#checkoutVariant").textContent = variant;
  $("#checkoutVariant").hidden = !variant;
  checkout.returnValue = "";
  checkout.showModal();
}
$("#shopSearch").addEventListener("submit", (event) => {
  event.preventDefault();
  const query = $(".searchInput").value.trim();
  if (!query) return;
  const plan = planShoppingGoal(query);
  if (plan.categories.length === 1 || plan.intent.compound || (!plan.categories.length && plan.intent.readable !== undefined)) return applyShoppingGoal(plan);
  $("#shoppingContext").hidden = false;
  $("#shoppingChoices").hidden = false;
  shopStatus(plan.categories.length ? "Which category should we open first?" : "Choose a category to start shopping.");
  $("#shoppingChoices").replaceChildren(...(plan.categories.length ? plan.categories : categoryKeys).map((category) => {
    const option = document.createElement("button");
    option.type = "button";
    option.textContent = categoryNames[category];
    option.addEventListener("click", () => applyShoppingGoal(plan, category));
    return option;
  }));
  $("#shoppingChoices button")?.focus();
});
$("#laptopResults").addEventListener("submit", (event) => {
  if (event.target.id !== "quickBudget") return;
  event.preventDefault();
  const budget = Number(new FormData(event.target).get("budget"));
  if (Number.isInteger(budget) && budget > 0 && budget <= 1_000_000) updateBudget(budget);
});
checkout.addEventListener("close", () => {
  const order = checkoutOrder;
  checkoutOrder = null;
  if (checkout.returnValue !== "confirm" || !order) return;
  if (order.fromCart) emptyCart();
  clearChoices();
  shopStatus("Demo order complete. No payment collected.");
  showOrderRecommendations(order.ids);
  $("#shoppingStatus").scrollIntoView({ block:"start" });
});
$("#laptopResults").addEventListener("change", event => {
  const picker = event.target;
  if (!(picker instanceof HTMLSelectElement) || picker.dataset.comparisonSlot === undefined) return;
  const slot = Number(picker.dataset.comparisonSlot);
  const selected = Array.from({ length:3 }, (_, index) => view.comparisonIds?.[index] || "");
  const id = picker.value;
  if (id && (!products[view.category].some(product => product.id === id) || selected.some((value, index) => index !== slot && value === id))) return;
  savePreviousView();
  selected[slot] = id;
  view = { ...view, comparisonIds:selected };
  renderWorkspace(visible[index]);
  $('[data-comparison-slot="' + slot + '"]')?.focus({ preventScroll:true });
});
document.addEventListener("click", (event) => {
  if (!(event.target instanceof HTMLElement)) return;
  const control = event.target.closest("button, .menuItem");
  if (!(control instanceof HTMLElement)) return;
  const p = visible[index];
  const { department: category, pick, slideIndex, colorIndex, size: chosen, action, compare, comparisonGoal, laptopMode, travelSort: sort, budget, checkout: productId } = control.dataset;
  if (category) {
    const fromRecommendations = Boolean(control.closest("#orderPicks"));
    const request = fromRecommendations && category === "laptop" && laptopMode
      ? { laptopMode, laptopUse:laptopMode === "gaming" ? "Gaming & creative" : undefined } : null;
    department(category, request, pick);
    if (fromRecommendations) {
      const navigation = $("#shoppingSections");
      navigation.tabIndex = -1;
      navigation.focus();
    }
  } else if (action === "dismiss-order-picks") {
    $("#orderRecommendations").hidden = true;
    $("#shoppingStatus").tabIndex = -1;
    $("#shoppingStatus").focus();
  } else if (control.matches(".shopHome")) { $(".searchInput").value = ""; department(null); window.scrollTo(0,0); }
  else if (action === "store-picks") { department(null); $("#storePicks").scrollIntoView(); }
  else if (slideIndex !== undefined) {
    moveTo(Number(slideIndex), true);
  } else if (!view.category && control.matches(".menuItem")) {
    moveTo([...$("#taskNav").children].indexOf(control));
  } else if (typeof colorIndex !== "undefined" && p) {
    color = p.colors[Number(colorIndex)];
    if (p.sizesByColor && !p.sizesByColor[color]?.includes(Number(size))) size = null;
    renderCurrent(false);
    $(".colors [aria-pressed='true']")?.focus({ preventScroll: true });
  } else if (chosen) {
    size = Number(chosen);
    renderCurrent(false);
    inferShoppingPath("shoeEveryday");
    $(".sizes [aria-pressed='true']")?.focus({ preventScroll: true });
  } else if (control.hasAttribute("data-differences-only")) {
    savePreviousView();
    view = { ...view, differencesOnly:!view.differencesOnly };
    renderWorkspace(p);
    $("[data-differences-only]")?.focus({preventScroll:true});
  } else if (comparisonGoal && Object.hasOwn(comparisonOrder, comparisonGoal)) {
    savePreviousView();
    view = { ...view, comparisonGoal };
    renderWorkspace(p);
    $('[data-comparison-goal="' + comparisonGoal + '"]')?.focus({ preventScroll:true });
  } else if (compare) {
    const panel = control.closest("[data-component]")?.getAttribute("data-component");
    const position = visible.findIndex((item) => item.id === compare);
    if (panel === comparisonPanels[view.category] && position === -1) department(view.category, null, compare);
    else moveTo(position);
    if (laptopLayout() === "quick" && $("#product").hidden) {
      department("laptop", { laptopMode: panel === "portable" ? "portable" : panel === "gaming" ? "gaming" : "work" }, compare, true);
    }
    const target = $(({ portable:"#travelDetails", work:"#developmentDetails", gaming:"#graphicsDetails" })[panel] || "#product") || $("#product");
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView();
  } else if (laptopModes.includes(laptopMode)) {
    savePreviousView();
    view = { ...view, signals: laptopMode === "browse" ? [] : [laptopMode], hints: [], inferred:undefined, laptopMode, quick: laptopMode === "quick", standard: false, portability: false, rank: null };
    rebuild(p?.id);
    const target = $(!layoutPlan.length ? "#shoppingSections" : "#laptopResults");
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView();
  } else if (sort === "weight" || sort === "battery") {
    savePreviousView();
    view = { ...view, rank: sort };
    rebuild();
    $('[data-travel-sort="' + sort + '"]').focus({ preventScroll: true });
  } else if (budget) {
    updateBudget(Number(budget));
  } else if (productId || control.matches("#product .productButton")) {
    openCheckout(productId ? visible.find((item) => item.id === productId) : p);
  } else if (action === "clear") {
    savePreviousView();
    view = { ...view, filters: {}, signals:(view.signals || []).filter(signal => signal !== "budget") };
    rebuild();
  } else if (action === "layout" || action === "quick") {
    savePreviousView();
    if (action === "layout") view = { ...view, standard: !view.standard };
    else if (view.category === "laptop") view = { ...view, quick: !view.quick, signals:(view.signals || []).filter(signal => signal !== "quick"), laptopMode: view.quick ? "browse" : "quick", standard: false, rank: null };
    else view = { ...view, quick: !view.quick };
    rebuild(p?.id);
  } else if (action === "shopping-guide" || action === "technical-specs") {
    const guide = action === "shopping-guide";
    department(view.category, { expertise:guide ? "beginner" : "expert", flexible:view.quick }, null, true);
    const target = $(guide ? "#panel-guide" : "#panel-specs");
    if (target) {
      if (target instanceof HTMLDetailsElement) target.open = true;
      const heading = target.querySelector("h2");
      if (heading) {
        heading.tabIndex = -1;
        heading.focus();
      }
    } else $('[data-action="' + action + '"]')?.focus({ preventScroll:true });
  } else if (action === "readable") {
    setReadable(!view.readable);
    $('[data-action="readable"]').focus({ preventScroll: true });
  } else if (action === "remember") {
    preferences.savedViews ||= {};
    preferences.savedViews[view.category] = snapshot();
    preferences[view.category] = view.standard;
    preferences.readable = view.readable;
    if (isPortableView()) preferences.travelSort = travelSort();
    savePreferences();
    shopStatus("Layout saved for " + categoryNames[view.category].toLowerCase() + ".");
  } else if (action === "undo" && restoreShoppingLayout()) {
    $("#shoppingStatus").tabIndex = -1;
    $("#shoppingStatus").focus({ preventScroll: true });
  }
});
$(".slider").addEventListener("keydown", (event) => {
  if (!["ArrowLeft","ArrowRight"].includes(event.key)) return;
  event.preventDefault();
  moveTo(index + (event.key === "ArrowLeft" ? -1 : 1), true);
});
$(".slider").addEventListener("touchstart", (event) => {
  const touch = event.touches[0];
  touchStart = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
}, { passive: true });
$(".slider").addEventListener("touchend", (event) => {
  if (!touchStart) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - touchStart.x;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(touch.clientY - touchStart.y) * 1.4) moveTo(index + (dx < 0 ? 1 : -1), true);
  touchStart = null;
}, { passive: true });
$(".slider").addEventListener("touchcancel", () => { touchStart = null; }, { passive: true });
let lastWheelSlide = -Infinity;
$(".slider").addEventListener("wheel", event => {
  const horizontal = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
  if (!horizontal || (!event.shiftKey && Math.abs(horizontal) <= Math.abs(event.deltaY))) return;
  const next = index + Math.sign(horizontal);
  if (next < 0 || next >= visible.length) return;
  event.preventDefault();
  if (performance.now() - lastWheelSlide < 450) return;
  lastWheelSlide = performance.now();
  moveTo(next, true);
}, {passive:false});
