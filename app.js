"use strict";

const featured = [
  {
    id: 1,
    title: "Air Force",
    price: 119,
    colors: [
      {
        code: "black",
        img: "./img/air.png",
      },
      {
        code: "darkblue",
        img: "./img/air2.png",
      },
    ],
  },
  {
    id: 2,
    title: "Air Jordan",
    price: 149,
    colors: [
      {
        code: "lightgray",
        img: "./img/jordan.png",
      },
      {
        code: "green",
        img: "./img/jordan2.png",
      },
    ],
  },
  {
    id: 3,
    title: "Blazer",
    price: 109,
    colors: [
      {
        code: "lightgray",
        img: "./img/blazer.png",
      },
      {
        code: "green",
        img: "./img/blazer2.png",
      },
    ],
  },
  {
    id: 4,
    title: "Crater",
    price: 129,
    colors: [
      {
        code: "black",
        img: "./img/crater.png",
      },
      {
        code: "lightgray",
        img: "./img/crater2.png",
      },
    ],
  },
  {
    id: 5,
    title: "Hippie",
    price: 99,
    colors: [
      {
        code: "gray",
        img: "./img/hippie.png",
      },
      {
        code: "black",
        img: "./img/hippie2.png",
      },
    ],
  },
];

function detect(text) {
  const normalized = text.toLowerCase();
  const laptop = /\b(laptops?|computers?|notebooks?|thinkpads?|coding|gaming|programming|ssd|ram|ryzen|core i[57])\b/.test(normalized);
  const bag = /\b(bags?|backpacks?|rucksacks?|carryalls?|totes?|duffels?|luggage|compartments?)\b/.test(normalized);
  const shoe = /\b(shoes?|sneakers?|trainers?|footwear|altra|nike|size\s*(?:(?:us|uk)\s*)?\d+)\b/.test(normalized);
  const product = allProducts.find((item) => normalized.includes(item.name.toLowerCase()));
  let choices = categoryKeys.filter((category, index) => [laptop, bag, shoe][index]);
  const laptopCarrier = /\blaptop\s+(bag|backpack|sleeve)\b|\b(bag|backpack|sleeve)\b[^!?]*\b(?:for|fits?|holds?|carry)\b[^!?]*\blaptop\b/.test(normalized);
  if (bag && laptopCarrier && !/\b(coding|gaming|ssd|ram)\b/.test(normalized)) choices = choices.filter((category) => category !== "laptop");
  if (product && choices.length <= 1) choices = categoryKeys.filter((category) => products[category].includes(product));
  const budget = normalized.match(/\b(?:under|below|up to|within|budget(?: of)?)\s*(?:₹\s*|rs\.?\s*|inr\s*)?([0-9][\d,]*(?:\.\d+)?)\s*(k\b)?/);
  const size = normalized.match(/\b(?:size\s*(?:(?:us|uk)\s*)?|(?:us|uk)\s+)(\d{1,2}(?:\.5)?)\b/);
  const ram = normalized.match(/\b(8|16|32)\s*gb(?:\s+ram)?\b/);
  const ssd = normalized.match(/\b(1\s*tb|512\s*gb)\s*(?:ssd|storage)\b|\b(1\s*tb)\b/);
  const capacity = normalized.match(/\b(18|24|32)\s*(?:l\b|lit[er]+s?\b)/);
  const color = normalized.match(/\b(black|navy|grey|gray|green|olive|sand|brown)\b/);
  const brand = normalized.match(/\b(altra|nike|jordan)\b/);
  const comparison = /\b(compare|comparison|side[- ]by[- ]side)\b/.test(normalized);
  const portability = /\b(lightweight|ultralight|portable|lighter|lightest|easy to carry|low weight)\b/.test(normalized);
  const quick = /\b(quick(?:ly)?|urgent|in a hurry|asap)\b/.test(normalized);
  return {
    choices, product, quick,
    laptopMode: comparison ? "compare" : portability || quick ? "portable" : "",
    portability,
    large: /\b(larger? text|big text|easier to read)\b/.test(normalized),
    budget: budget ? Number(budget[1].replaceAll(",", "")) * (budget[2] ? 1000 : 1) : "",
    size: size?.[1] ? String(Number(size[1]) + (/\buk\b/.test(size[0]) ? 1 : 0)) : "", ram: ram?.[1] || "", ssd: ssd ? (ssd[0].includes("tb") ? "1024" : "512") : "",
    capacity: capacity?.[1] || "",
    color: color ? (color[1] === "gray" ? "Grey" : color[1][0].toUpperCase() + color[1].slice(1)) : "",
    brand: brand ? brand[1][0].toUpperCase() + brand[1].slice(1) : "",
    laptopUse: /\b(coding|programming|developer|work)\b/.test(normalized) ? "Coding & work" : /\b(gaming|video editing|creative)\b/.test(normalized) ? "Gaming & creative" : /\b(student|study|college)\b/.test(normalized) ? "Study & everyday" : "",
    bagUse: /\b(travel|weekend|carry.on|trip)\b/.test(normalized) ? "Travel" : /\b(commute|everyday|work|school)\b/.test(normalized) ? "Everyday" : "",
    sleeve: /\b16[- ]?inch\b/.test(normalized) ? "16" : /\b15(?:\.6)?[- ]?inch\b/.test(normalized) ? "15.6" : /\b14[- ]?inch\b/.test(normalized) ? "14" : ""
  };
}

const categoryKeys = ["laptop", "bag", "shoe"];
const categoryNames = { laptop: "Laptops", bag: "Bags", shoe: "Shoes" };
const legacyDetails = [
  { design: "Ankle-strap sneaker", use: "Everyday streetwear", upper: "Paneled, leather-look upper", fastening: "Laces and ankle strap", fit: "A higher collar with an adjustable ankle strap." },
  { design: "Basketball-inspired high-top", use: "Streetwear", upper: "Paneled upper with contrasting overlays", fastening: "Laces", fit: "A high collar and structured profile." },
  { design: "Retro court high-top", use: "Casual wear", upper: "Paneled upper with a contrasting side mark", fastening: "Laces", fit: "A slim, tall silhouette with a flat sole." },
  { design: "Casual trainer", use: "Everyday wear", upper: "Low-cut upper with layered panels", fastening: "Laces", fit: "A low collar with a raised, speckled midsole." },
  { design: "Knit low-top", use: "Casual wear", upper: "Textured, knit-look upper", fastening: "Laces", fit: "A low collar and flexible-looking knitted profile." }
];
const originalProducts = featured.map((product, index) => ({
  id: String(product.id), name: product.title, price: product.price, brand: index === 1 ? "Jordan" : "Nike",
  img: product.colors[0].img, colors: product.colors.map(({ code }) => ({ darkblue: "Navy", lightgray: "Light grey" }[code] || code[0].toUpperCase() + code.slice(1))),
  variants: product.colors.map(({ img }) => img), sizes: [42, 43, 44], sizeSystem: "EU",
  design: legacyDetails[index].design, fit: legacyDetails[index].fit, details: {
    "Best for": legacyDetails[index].use, "Upper": legacyDetails[index].upper,
    "Fastening": legacyDetails[index].fastening, "Size scale": "EU 42–44 in the demo catalog"
  }
}));
const products = { ...manufacturerCatalog, shoe: [...originalProducts, ...manufacturerCatalog.shoe] };
const allProducts = [...manufacturerCatalog.laptop, ...manufacturerCatalog.bag, ...products.shoe];
const $ = (selector) => document.querySelector(selector);
const wrapper = $(".sliderWrapper");
const highlights = $("#productHighlights");
const money = (p) => p.source ? "₹" + p.price.toLocaleString("en-IN") : "$" + p.price;
const dataKey = "sneakers-webmorph-layout";
let preferences = {};
try { preferences = JSON.parse(localStorage.getItem(dataKey)) || {}; } catch {}
let view = { category: null, filters: {}, quick: false, standard: false, laptopMode: "compare" };
let previous = null;
let visible = originalProducts;
let index = 0;
let color;
let size;
let touchStart;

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
function status(text) {
  $("#shoppingStatus").textContent = text;
  $("#shoppingStatus").hidden = !text;
  $("#shoppingContext").hidden = !text && $("#shoppingChoices").hidden;
}
function clearChoices() {
  $("#shoppingChoices").hidden = true;
  $("#shoppingChoices").replaceChildren();
}
function savePreviousView() {
  previous = { view, product: visible[index]?.id };
}
function department(category, request = null, productId = null, followUp = false) {
  savePreviousView();
  const filters = {};
  if (request) {
    filters.budget = request.budget;
    if (category === "laptop") Object.assign(filters, { use: request.laptopUse, ram: request.ram, ssd: request.ssd });
    if (category === "bag") Object.assign(filters, { use: request.bagUse, capacity: request.capacity, sleeve: request.sleeve, color: request.color });
    if (category === "shoe") Object.assign(filters, { color: request.color, size: request.size, brand: request.brand });
  }
  const applied = followUp ? { ...view.filters, ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)) } : filters;
  view = {
    category, filters: applied,
    quick: Boolean(request?.quick || (followUp && !request?.laptopMode && view.quick)),
    standard: Boolean(preferences[category]) && !request?.laptopMode,
    laptopMode: category === "laptop" ? request?.laptopMode || (followUp ? view.laptopMode : "compare") : "compare",
    portability: Boolean(request?.portability || (followUp && !request?.laptopMode && view.portability))
  };
  clearChoices();
  rebuild(productId ?? request?.product?.id);
  if (productId) window.scrollTo(0, 0);
}
function matchingProducts() {
  if (!view.category) return [];
  const f = view.filters;
  const matches = products[view.category].filter((p) => {
    const matchingColors = p.colors?.filter((name) => !f.color || name.toLowerCase().includes(f.color.toLowerCase())) || [];
    let sizeMatches = !f.size;
    if (!sizeMatches && p.sizeSystem !== "EU") {
      sizeMatches = p.sizesByColor
        ? matchingColors.some((name) => p.sizesByColor[name]?.includes(Number(f.size)))
        : p.sizes?.includes(Number(f.size));
    }
    return (!f.budget || (p.source && p.price <= f.budget)) && (!f.use || p.use === f.use) &&
      (!f.ram || p.ram >= Number(f.ram)) && (!f.ssd || p.ssd >= Number(f.ssd)) &&
      (!f.capacity || p.capacity >= Number(f.capacity)) &&
      (!f.sleeve || Number(p.sleeve?.match(/\d+(?:\.\d+)?/)?.[0]) >= Number(f.sleeve)) &&
      (!f.color || matchingColors.length > 0) && (!f.brand || p.brand === f.brand) && sizeMatches;
  });
  if (isPortableView() || (view.category === "laptop" && view.portability && !view.standard)) {
    matches.sort((a, b) => laptopWeight(a) - laptopWeight(b) || a.price - b.price);
  }
  return matches;
}
function laptopWeight(product) {
  return Number(product.weight?.match(/\d+(?:\.\d+)?/)?.[0] || Infinity);
}
function isPortableView() {
  return view.category === "laptop" && !view.standard && view.laptopMode === "portable";
}
function renderNavigation() {
  const links = {
    laptop: isPortableView() ? [["laptopResults", "Lightweight shortlist"], ["product", "Key specifications"]]
      : [["laptopResults", "Compare"], ["product", "Specifications"], ["performance", "Performance"]],
    bag: [["product", "Capacity & design"], ["packing", "What fits"]],
    shoe: [["product", "Fit & sizes"], ["variants", "Colors & sizes"]]
  };
  const nav = $("#taskNav");
  nav.classList.toggle("productNames", Boolean(view.category));
  nav.hidden = !view.category || !visible.length;
  nav.innerHTML = visible.map((product, item) =>
    button(product.name, 'class="menuItem" data-slide-index="' + item + '" aria-pressed="false"')).join("");
  const sections = $("#shoppingSections");
  sections.hidden = !view.category || !visible.length;
  sections.innerHTML = sections.hidden ? "" : (
    (view.standard ? [["product", "Product details"]] : links[view.category].filter(([id]) => !view.quick || !["packing", "performance"].includes(id)))
    .map(([id,label]) => '<a class="shopSection" href="#' + id + '">' + label + '</a>').join("")
  );
  document.querySelectorAll(".departmentNav [data-department]").forEach((control) =>
    control.setAttribute("aria-pressed", String(control.dataset.department === view.category)));
}
function configureSlides() {
  wrapper.innerHTML = visible.map((p, n) => '<div class="sliderItem addedSlide">' +
      '<img class="sliderImg" src="' + esc(imagePath(p.img)) + '" alt="' + esc(p.name) + '"' + (n > 1 ? ' loading="lazy"' : '') + '>' +
      '<div class="sliderBg"></div><h1 class="sliderTitle">' + esc(p.name) + '</h1><h2 class="sliderPrice">' + esc(money(p)) + '</h2>' +
      '<a class="buyButton" href="#product">BUY NOW!</a></div>').join("");
  wrapper.style.transitionDuration = "0s";
  wrapper.style.transform = "translateX(" + (-index * 100) + "%)";
  wrapper.getBoundingClientRect();
  wrapper.style.transitionDuration = "";
}
function rebuild(id) {
  $(".payment").style.display = "none";
  $("#storeHome").hidden = Boolean(view.category);
  document.body.classList.toggle("adaptiveShop", Boolean(view.category));
  document.body.classList.toggle("quickShop", Boolean(view.quick));
  document.body.dataset.department = view.category || "";
  $("#layoutFeedback").hidden = !view.category;
  visible = matchingProducts();
  index = Math.max(0, visible.findIndex((p) => p.id === id));
  $(".slider").hidden = !visible.length;
  $("#product").hidden = !visible.length;
  renderNavigation();
  configureSlides();
  renderLayoutOptions();
  renderCurrent(true);
  if (!visible.length) renderLaptopWorkflow();
  if (view.category && !visible.length) {
    const choices = $("#shoppingChoices");
    choices.innerHTML = button("Show all " + categoryNames[view.category].toLowerCase(), 'data-action="clear"');
    choices.hidden = false;
    status("No products match that search.");
  } else {
    clearChoices();
    status("");
  }
}
function specs(entries) {
  return '<dl class="shopSpecs">' + entries.map(([name,value]) => '<div><dt>' + esc(name) + '</dt><dd>' + esc(value) + '</dd></div>').join("") + '</dl>';
}
function laptopComparison(p) {
  const alternatives = visible.filter((candidate) => candidate !== p).slice(0,2);
  const comparisons = [p, ...alternatives];
  const rows = [["Demo price", money], ["Processor", (item) => item.cpu], ["Memory", (item) => item.ram + " GB"], ["SSD", (item) => item.ssd + " GB"],
    ["Graphics", (item) => item.gpu], ["Battery capacity", (item) => item.battery], ["Weight", (item) => item.weight]];
  return '<div id="tech-compare" class="compareScroll" tabindex="0" aria-label="Compare laptops"><table><caption>Compare laptops</caption><thead><tr><th scope="col">Specification</th>' +
    comparisons.map((item) => '<th scope="col">' + esc(item.name) + '<small>' +
      (item === p ? "Selected" : "Matching option") + '</small></th>').join("") +
    '</tr></thead><tbody>' + rows.map(([label, value]) =>
      '<tr><th scope="row">' + label + '</th>' + comparisons.map((item) => '<td>' + esc(value(item)) + '</td>').join("") + '</tr>').join("") +
    '<tr><th scope="row">Product page</th>' + comparisons.map((item) => '<td>' +
      button("View details", 'class="workflowButton" data-compare="' + esc(item.id) + '" aria-label="View details for ' + esc(item.name) + '"') + '</td>').join("") + '</tr>' +
    '</tbody></table></div>';
}
function laptopReason() {
  if (view.standard) return "Standard catalog view.";
  const filters = view.filters;
  const budget = filters.budget ? " within " + money({ price: Number(filters.budget), source: true }) : "";
  const workload = filters.use === "Coding & work" ? " coding laptops" : filters.use ? " laptops for " + filters.use.toLowerCase() : " laptops";
  return isPortableView()
    ? "Showing the lightest" + workload + budget + " first for a quicker choice."
    : "Showing" + workload + budget + " side by side" + (view.portability ? ", lightest first." : ".");
}
function renderLaptopWorkflow(product) {
  const container = $("#laptopWorkflow");
  container.hidden = view.category !== "laptop" || !product;
  if (container.hidden) return;
  const modes = $("#laptopModes");
  $("#laptopReason").textContent = laptopReason();
  modes.innerHTML = button("Compare specs", 'class="workflowButton" data-laptop-mode="compare" aria-pressed="' + (!view.standard && view.laptopMode === "compare") + '"') +
    button("Lightweight picks", 'class="workflowButton" data-laptop-mode="portable" aria-pressed="' + isPortableView() + '"') +
    (previous ? button("Undo", 'class="workflowButton" data-action="undo"') : "");
  const results = $("#laptopResults");
  results.hidden = view.standard;
  if (view.standard) { results.replaceChildren(); return; }
  if (!isPortableView()) { results.innerHTML = laptopComparison(product); return; }
  results.innerHTML = '<section class="portableList" aria-labelledby="shortlist-title"><h2 id="shortlist-title">Lightweight shortlist</h2><ol>' +
    matchingProducts().slice(0,3).map((item) => '<li><div><strong>' + esc(item.name) +
      '</strong><p>' + esc(item.weight + " · " + item.ram + " GB RAM · " + item.ssd + " GB SSD · " + money(item)) + '</p></div>' +
      button("View details", 'class="workflowButton" data-compare="' + esc(item.id) + '" aria-label="View details for ' + esc(item.name) + '"') + '</li>').join("") + '</ol></section>';
}
function adaptiveDetails(p) {
  const source = p.source ? '<p><a href="' + esc(p.source) + '" target="_blank" rel="noopener">' + esc(p.sourceLabel) + ' ↗</a> · Demo price</p>' : "";
  if (view.standard) return view.category === "laptop"
    ? specs([["Processor",p.cpu],["Memory",p.ram + " GB"],["SSD storage",p.ssd + " GB"],["Weight",p.weight]]) + source
    : source;
  if (view.category === "laptop") return isPortableView() ?
    specs([["Weight",p.weight],["Memory",p.ram + " GB"],["SSD storage",p.ssd + " GB"],["Display",p.screen]]) + source :
    (view.quick ? "" : '<section id="performance"><h2>Performance & buying details</h2>' +
      specs([["Display",p.screen],["Weight",p.weight],["Ports",p.ports],["Operating system",p.os],["Connectivity",p.wireless]]) +
      '<p>' + esc(p.notes) + '</p></section>') + source;
  if (view.category === "bag") return specs([["Capacity",p.capacity+" L"],["Laptop fit",p.sleeve],["Organization",p.pockets],["Dimensions",p.dimensions],["Weight",p.weight],["Material",p.material]]) +
    (view.quick ? "" : '<section id="packing"><h2>What fits</h2><p>' + p.packing.map(esc).join(" · ") + '</p></section>') + source;
  return (view.quick ? "" : '<section><h2>Fit & construction</h2><p>' + esc(p.fit || p.design) + '</p>' +
    (p.details ? specs(Object.entries(p.details)) : "") + '</section>') + source;
}
function pickCard(category, p, description) {
  return '<button type="button" class="storePick" data-department="' + category + '" data-pick="' + esc(p.id) + '">' +
    '<span class="pickMedia ' + category + '"><img src="' + esc(imagePath(p.img)) + '" alt="" loading="lazy"></span>' +
    '<span class="pickText"><span class="pickCategory">' + esc(categoryNames[category]) + '</span>' +
    '<strong>' + esc(p.name) + '</strong><span>' + esc(description) + '</span></span></button>';
}
function renderHome() {
  const picks = [
    ["laptop", manufacturerCatalog.laptop.find((p) => p.id === "thinkpad-t14s-gen-5"), "A portable 14-inch laptop for work and study."],
    ["bag", manufacturerCatalog.bag.find((p) => p.id === "aer-travel-pack-4-28l"), "28 L of organized carry with room for a laptop."],
    ["shoe", originalProducts[0], "An ankle-strap classic from our original sneaker lineup."]
  ];
  $("#introArt").innerHTML = picks.map(([department, p]) =>
    '<span class="introCutout ' + department + '"><img src="' + esc(imagePath(p.img)) + '" alt=""></span>').join("");
  $("#homePicks").innerHTML = picks.map(([category, p, description]) => pickCard(category, p, description)).join("");
}
function renderDepartmentGuide(p) {
  const guide = $("#departmentGuide");
  guide.hidden = !p || view.quick || isPortableView();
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
  } else {
    const sneakers = [originalProducts[0], originalProducts[1], originalProducts[2]];
    guide.innerHTML = '<div class="guideWrap"><h2>From the original sneaker lineup</h2><p>Explore three silhouettes that started the collection.</p>' +
      '<div class="shoeEdit">' + sneakers.map((item) => pickCard("shoe", item, item.design)).join("") + '</div></div>';
  }
}
function renderHighlights(p) {
  if (!view.category) {
    highlights.hidden = true;
    highlights.removeAttribute("aria-label");
    return;
  }
  highlights.hidden = !p;
  if (!p) return;
  const sizes = p.sizesByColor?.[color] || p.sizes || [];
  const sizeLabel = p.sizeSystem === "EU" ? "EU" : "US Men";
  const sizeValue = size ? sizeLabel + " " + size : sizes.length > 4
    ? sizeLabel + " " + sizes[0] + "–" + sizes.at(-1) + " · " + sizes.length + " options"
    : sizes.length ? sizeLabel + " " + sizes.join(", ") : "See official size guide";
  const details = {
    laptop: () => isPortableView() ?
      [["↔", "Weight", p.weight], ["▤", "Memory", p.ram + " GB"], ["▣", "SSD storage", p.ssd === 1024 ? "1 TB" : p.ssd + " GB"], ["◫", "Battery capacity", p.battery]] :
      [["▦", "Processor", p.cpu], ["▤", "Memory", p.ram + " GB"], ["▣", "SSD storage", p.ssd === 1024 ? "1 TB" : p.ssd + " GB"], ["◫", "Battery capacity", p.battery]],
    bag: () => [["▣", "Capacity", p.capacity + " L"], ["↔", "Laptop fit", p.sleeve], ["▦", "Organization", p.pockets], ["◇", "Design", p.design]],
    shoe: () => [["◇", "Brand", p.brand], ["↔", size ? "Selected size" : "Available sizes", sizeValue], ["◉", "Color", color], ["▦", "Best for", p.details?.["Best for"] || p.design]]
  };
  highlights.setAttribute("aria-label", p.name + " key details");
  highlights.innerHTML = details[view.category]().map(([icon, label, value]) =>
    '<div class="feature"><span class="featureGlyph" aria-hidden="true">' + icon + '</span><span class="featureTitle">' +
    esc(label) + '</span><span class="featureDesc">' + esc(value) + '</span></div>').join("");
}
function variants(p) {
  const colorGroup = $(".colors");
  const sizeGroup = $(".sizes");
  colorGroup.hidden = !p.colors?.length;
  sizeGroup.hidden = !p.sizes?.length;
  colorGroup.innerHTML = (p.colors || []).map((name, n) => view.category
    ? button(name, 'data-color-index="' + n + '" aria-pressed="' + (color === name) + '"')
    : '<button class="color" type="button" data-color-index="' + n + '" aria-label="' + esc(name) + '" aria-pressed="' + (color === name) + '" style="background-color:' + esc(name) + '"></button>'
  ).join("");
  const available = p.sizesByColor?.[color] || p.sizes || [];
  sizeGroup.innerHTML = available.map((n) => button(view.category ? (p.sizeSystem === "EU" ? "EU " : "US ") + n : n,
    'class="size" data-size="' + n + '" aria-pressed="' + (String(size) === String(n)) + '"')).join("");
}
function renderCurrent(reset) {
  const p = visible[index];
  if (!p) {
    renderHighlights();
    renderDepartmentGuide();
    return;
  }
  if (reset) {
    const f = view.filters;
    color = p.colors?.find((name) => (!f.color || name.toLowerCase().includes(f.color.toLowerCase())) &&
      (!f.size || !p.sizesByColor || p.sizesByColor[name]?.includes(Number(f.size)))) || p.colors?.[0];
    size = p.sizeSystem !== "EU" && (p.sizesByColor?.[color] || p.sizes)?.includes(Number(f.size)) ? Number(f.size) : null;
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
  variants(p);
  renderHighlights(p);
  if (reset) renderLaptopWorkflow(p);
  if (reset) renderDepartmentGuide(p);
  $("#adaptiveDetails").hidden = !view.category;
  $("#adaptiveDetails").innerHTML = view.category ? adaptiveDetails(p) : "";
  $("#product").dataset.kind = view.category || "";
}
function renderLayoutOptions() {
  if (!view.category) return;
  $("#layoutActions").innerHTML = button(view.standard ? "Use adapted layout" : "Use standard layout", 'data-action="layout"') +
    button("Remember this layout", 'data-action="remember"') +
    button(view.quick ? "Show full details" : "Show quick view", 'data-action="quick"') +
    (previous ? button("Undo layout change", 'data-action="undo"') : "");
}
function moveTo(next) {
  if (next < 0 || next >= visible.length || next === index) return;
  index = next;
  renderCurrent(true);
}
function planShoppingGoal(query) {
  const intent = detect(query);
  const detail = intent.quick || intent.budget || intent.ram || intent.ssd || intent.size || intent.capacity ||
    intent.color || intent.brand || (view.category === "laptop" && intent.laptopMode);
  const contextual = Boolean(view.category && detail && !intent.choices.length);
  const sameCategory = intent.choices.length === 1 && intent.choices[0] === view.category;
  const continuation = /\b(?:make it|make these|instead|keep my budget|same budget|this one|these options)\b/i.test(query);
  return { intent, categories: contextual ? [view.category] : intent.choices, followUp: contextual || (sameCategory && continuation) };
}
function applyShoppingGoal(plan, category = plan.categories[0]) {
  if (categoryKeys.includes(category)) department(category, plan.intent, null, plan.followUp);
}
function restoreShoppingLayout() {
  if (!previous) return false;
  const restored = previous;
  view = restored.view;
  previous = null;
  rebuild(restored.product);
  status("Previous layout restored.");
  return true;
}
$("#shopSearch").addEventListener("submit", (event) => {
  event.preventDefault();
  const query = $(".searchInput").value.trim();
  if (!query) return;
  const plan = planShoppingGoal(query);
  if (plan.categories.length === 1) return applyShoppingGoal(plan);
  $("#shoppingContext").hidden = false;
  $("#shoppingChoices").hidden = false;
  status(plan.categories.length ? "Which category should we open first?" : "Choose a category to start shopping.");
  $("#shoppingChoices").replaceChildren(...(plan.categories.length ? plan.categories : categoryKeys).map((category) => {
    const option = document.createElement("button");
    option.type = "button";
    option.textContent = categoryNames[category];
    option.addEventListener("click", () => applyShoppingGoal(plan, category));
    return option;
  }));
  $("#shoppingChoices button")?.focus();
});
document.addEventListener("click", (event) => {
  const control = event.target.closest("button, .menuItem");
  if (!control) return;
  const p = visible[index];
  const { department: category, pick, slideIndex, colorIndex, size: chosen, action, compare, laptopMode } = control.dataset;
  if (category) department(category, null, pick);
  else if (control.matches(".shopHome")) { $(".searchInput").value = ""; department(null); window.scrollTo(0,0); }
  else if (action === "store-picks") { department(null); $("#storePicks").scrollIntoView(); }
  else if (slideIndex !== undefined) {
    moveTo(Number(slideIndex));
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
    $(".sizes [aria-pressed='true']")?.focus({ preventScroll: true });
  } else if (compare) {
    moveTo(visible.findIndex((item) => item.id === compare));
    $("#product").tabIndex = -1;
    $("#product").focus({ preventScroll: true });
    $("#product").scrollIntoView();
  } else if (laptopMode) {
    savePreviousView();
    view = { ...view, laptopMode, quick: false, standard: false, portability: false };
    rebuild();
    $('#laptopModes [data-laptop-mode="' + laptopMode + '"]')?.focus({ preventScroll: true });
  }
  else if (control.matches(".productButton")) {
    $(".payment").style.display = "flex";
    $(".payment .close").focus();
  } else if (control.matches(".close, .payButton")) {
    $(".payment").style.display = "none";
    if (control.matches(".payButton")) {
      $("#shoppingContext").hidden = false;
      status("Demo checkout complete. No payment collected.");
      $("#shoppingStatus").scrollIntoView({block:"center"});
    } else $(".productButton").focus();
  } else if (action === "clear") {
    view.filters = {};
    rebuild();
  } else if (action === "layout" || action === "quick") {
    savePreviousView();
    view = { ...view, [action === "layout" ? "standard" : "quick"]: !view[action === "layout" ? "standard" : "quick"] };
    rebuild(p?.id);
  } else if (action === "remember") {
    preferences[view.category] = view.standard;
    try { localStorage.setItem(dataKey, JSON.stringify(preferences)); } catch {}
    status("Layout saved for " + categoryNames[view.category].toLowerCase() + ".");
  } else if (action === "undo") restoreShoppingLayout();
});
$(".slider").addEventListener("keydown", (event) => {
  if (!["ArrowLeft","ArrowRight"].includes(event.key)) return;
  event.preventDefault();
  moveTo(index + (event.key === "ArrowLeft" ? -1 : 1));
});
$(".slider").addEventListener("touchstart", (event) => {
  const touch = event.touches[0];
  touchStart = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
}, { passive: true });
$(".slider").addEventListener("touchend", (event) => {
  if (!touchStart) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - touchStart.x;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(touch.clientY - touchStart.y) * 1.4) moveTo(index + (dx < 0 ? 1 : -1));
  touchStart = null;
}, { passive: true });
$(".slider").addEventListener("touchcancel", () => { touchStart = null; }, { passive: true });
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && $(".payment").style.display === "flex") {
    $(".payment").style.display = "none";
    $(".productButton").focus();
  }
});
renderHome();
rebuild();
