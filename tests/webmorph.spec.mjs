import { test, expect } from "@playwright/test";
import engine from "../webmorph.js";
import catalog from "../manufacturer-catalog.js";

async function search(page, text) {
  const field = page.getByRole("textbox", {name:"Shopping goal"});
  await field.fill(text);
  await field.press("Enter");
}
async function options(page) {
  await page.locator("#layoutFeedback details").evaluate(el => { el.open = true; });
}
const panels = page => page.locator("#laptopResults > [data-component]").evaluateAll(nodes => nodes.map(node => node.dataset.component));
test.beforeEach(async ({page}) => {
  await page.route("https://fonts.googleapis.com/**", route => route.abort());
  await page.goto("/");
});

for (const [prompt, panel, destination] of [
  ["Find a programming laptop","work","Development specs"],
  ["I need a gaming laptop","gaming","Graphics & display"],
  ["Find a laptop for travelling","portable","Ports & connectivity"]
]) test(prompt, async ({page}) => {
  await search(page,prompt);
  expect(await panels(page)).toEqual([panel]);
  await expect(page.locator("#shoppingSections a").first()).toHaveAttribute("href","#panel-" + panel);
  await page.locator("#panel-" + panel + " [data-compare]").first().click();
  await expect(page.getByRole("heading",{name:destination,exact:true}).last()).toBeVisible();
  await expect(page.locator("#tech-compare")).toHaveCount(0);
});

test("travel places the workspace beside the showcase while gaming leads with specs", async ({page}) => {
  const region = page.locator("#shoppingLayout");
  const workflow = page.locator("#laptopWorkflow");
  const carousel = page.locator(".slider");
  await search(page, "Find a laptop for travelling");
  await expect(region).toHaveAttribute("data-placement", "side");
  const side = await workflow.boundingBox();
  const showcase = await carousel.boundingBox();
  expect(showcase.x).toBeGreaterThan(side.x + side.width - 2);
  const switcher = await page.locator("#taskNav").boundingBox();
  expect(Math.abs(switcher.y - side.y)).toBeLessThan(2);
  expect(Math.abs(showcase.y - (switcher.y + switcher.height))).toBeLessThan(2);
  await expect(page.locator(".slider + #productHighlights + #product")).toBeVisible();

  await search(page, "I need a gaming laptop");
  await expect(region).toHaveAttribute("data-placement", "stack");
  expect((await carousel.boundingBox()).y).toBeGreaterThan((await workflow.boundingBox()).y);
  await expect(page.locator("#adaptiveDetails + #variants")).toHaveCount(1);

  await search(page, "Find a laptop for travelling");
  await page.setViewportSize({width:390,height:844});
  expect((await carousel.boundingBox()).y).toBeGreaterThan((await workflow.boundingBox()).y);
  await expect(page.locator(".basketButton + #adaptiveDetails")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test("budget and urgent purchase take distinct paths and require an explicit budget change", async ({page}) => {
  await search(page,"laptops under ₹70,000");
  expect(await panels(page)).toEqual(["budget"]);
  await expect(page.locator(".slider")).toBeVisible();
  await search(page,"I urgently need a laptop under ₹50,000");
  expect(await panels(page)).toEqual(["quick"]);
  await expect(page.locator(".slider")).toBeHidden();
  await expect(page.locator("#taskNav")).toBeHidden();
  await expect(page.locator("[data-checkout]")).toHaveCount(0);
  await page.getByRole("button",{name:"Set budget to ₹58,990"}).click();
  await page.locator("[data-checkout]").click();
  await expect(page.locator("#checkoutPrice")).toHaveText("₹58,990");
  await expect(page.locator("dialog input")).toHaveCount(0);
  await page.getByRole("button",{name:"Complete demo order"}).click();
  await expect(page.locator("#shoppingStatus")).toContainText("Demo order complete");
});

test("previously unseen compound goal composes modules and changes density in place", async ({page}) => {
  await page.evaluate(() => { document.body.dataset.session = "same document"; });
  await search(page,"Laptop for compiling on flights under 100k");
  expect(await panels(page)).toEqual(expect.arrayContaining(["work","portable","budget"]));
  await expect(page.locator("#panel-work")).toBeVisible();
  await page.setViewportSize({width:360,height:780});
  await expect(page.locator("#laptopResults > details:not([open])")).toHaveCount(2);
  await page.locator('#shoppingSections [href="#panel-work"]').click();
  await expect(page.locator("#panel-work h2")).toBeVisible();
  await search(page,"make the text larger");
  await expect(page.locator("body")).toHaveClass(/readableShop/);
  await expect(page.locator("body")).toHaveAttribute("data-session","same document");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test("explicit feedback, saved composition, lock, undo and usage persist", async ({page}) => {
  const query = "laptop for programming on flights";
  await search(page,query);
  await options(page);
  await page.locator("#feedbackSection").selectOption("work");
  await page.getByRole("button",{name:"Prioritize section"}).click();
  expect((await panels(page))[0]).toBe("work");
  await page.getByRole("button",{name:"Remember this layout"}).click();
  await page.getByRole("button",{name:"Lock layout"}).click();
  await search(page,"gaming laptop");
  expect((await panels(page))[0]).toBe("work");
  await page.getByRole("button",{name:"Unlock layout"}).click();
  expect(await panels(page)).toEqual(["gaming"]);
  await page.getByRole("button",{name:"Restore saved layout"}).click();
  expect((await panels(page))[0]).toBe("work");
  await page.locator("#panel-work [data-compare]").first().click();
  await page.reload();
  await search(page,query);
  expect((await panels(page))[0]).toBe("work");
  await expect(page.locator("#laptopReason")).toContainText("previous interactions");
  await search(page,"gaming laptop");
  await page.locator("#laptopModes [data-action=undo]").click();
  expect((await panels(page))[0]).toBe("work");
});

test("shoe selection and cart survive department, layout, reload and simulated checkout", async ({page}) => {
  await page.locator(".departmentNav [data-department=shoe]").click();
  await page.getByRole("button",{name:"Navy Blue",exact:true}).click();
  await page.locator(".sizes [data-size='42']").click();
  await page.locator("[data-add-cart]").click();
  await search(page,"find a laptop for frequent travel");
  await page.locator(".departmentNav [data-department=shoe]").click();
  await expect(page.locator(".colors [aria-pressed=true]")).toHaveText("Navy Blue");
  await expect(page.locator(".sizes [aria-pressed=true]")).toHaveText("EU 42");
  await page.reload();
  await page.getByRole("button",{name:"Cart (1)",exact:true}).click();
  await expect(page.locator("#cartItems")).toContainText("Navy Blue · EU 42");
  await page.locator("#reviewCart").click();
  await expect(page.locator("#checkoutPrice")).toHaveText("₹9,990");
  await page.getByRole("button",{name:"Complete demo order"}).click();
  await expect(page.locator("#cartToggle")).toHaveText("Cart (0)");
  const picks = page.locator("#orderPicks .storePick");
  await expect(picks.first()).toHaveAttribute("data-department", "bag");
  await expect(picks.last()).toHaveAttribute("data-laptop-mode", "portable");
});

test("confirmed checkout suggests related products and opens the relevant laptop layouts", async ({page}) => {
  const recommendations = page.locator("#orderRecommendations");
  const pickIds = () => recommendations.locator(".storePick").evaluateAll(cards => cards.map(card => card.dataset.pick));
  const buy = () => page.locator("#product").getByRole("button", {name:"BUY NOW!"}).click();
  const confirm = () => page.getByRole("button", {name:"Complete demo order"}).click();

  await page.locator(".departmentNav [data-department=bag]").click();
  await buy();
  await page.getByRole("button", {name:"Cancel", exact:true}).click();
  await expect(recommendations).toBeHidden();
  await buy();
  await confirm();
  await expect(recommendations.getByRole("heading")).toBeFocused();
  await expect.poll(pickIds).toEqual(["mens-voyager-al0a85sq", "asus-zenbook-14-oled"]);
  await recommendations.getByRole("button", {name:/ASUS Zenbook/}).click();
  await expect(page.locator("#panel-portable")).toBeVisible();
  await expect(page.locator(".productTitle")).toContainText("ASUS Zenbook");
  await buy();
  await confirm();
  await expect.poll(pickIds).toEqual(["aer-travel-pack-4-28l", "mens-voyager-al0a85sq"]);

  await page.locator(".departmentNav [data-department=headphone]").click();
  await buy();
  await confirm();
  await expect.poll(pickIds).toEqual(["hp-victus-15-fb3008la", "asus-tuf-vg27aq"]);
  await recommendations.getByRole("button", {name:/HP Victus/}).click();
  await expect(page.locator("#panel-gaming")).toBeVisible();
  await buy();
  await confirm();
  await expect.poll(pickIds).toEqual(["sony-whch720n", "asus-tuf-vg27aq"]);
  await recommendations.getByRole("button", {name:/ASUS TUF/}).click();
  await buy();
  await confirm();
  await expect.poll(pickIds).toEqual(["sony-whch720n", "hp-victus-15-fb3008la"]);
  await recommendations.getByRole("button", {name:"Dismiss"}).click();
  await expect(recommendations).toBeHidden();
});

test("cart checkout combines complementary picks without repeating ordered categories", async ({page}) => {
  for (const category of ["bag", "shoe"]) {
    await page.locator(".departmentNav [data-department=" + category + "]").click();
    if (category === "shoe") await page.locator(".sizes button").first().click();
    await page.locator("[data-add-cart]").click();
  }
  await page.getByRole("button", {name:"Cart (2)", exact:true}).click();
  await page.locator("#reviewCart").click();
  await page.getByRole("button", {name:"Complete demo order"}).click();
  const pick = page.locator("#orderPicks .storePick");
  await expect(pick).toHaveCount(1);
  await expect(pick).toHaveAttribute("data-pick", "asus-zenbook-14-oled");
  await expect(page.locator("#cartToggle")).toHaveText("Cart (0)");
});

test("ambiguous search requests clarification and chat handles an offline provider", async ({page}) => {
  await search(page,"shoes or laptops");
  await expect(page.locator("#shoppingChoices button")).toHaveCount(2);
  await page.locator("#shoppingChoices button").first().click();
  await page.route("**/api/chat",route => route.fulfill({ status:503, json:{error:"Unavailable"} }));
  await page.locator("#shopChatToggle").click();
  await page.locator("#shopChatInput").fill("a bag for my 16-inch laptop");
  await page.locator("#shopChatInput").press("Enter");
  await expect(page.locator("#shopChatMode")).toHaveText("Local catalog mode");
  expect(await panels(page)).toContain("packing");
});

test("a model plan uses registered hints only and omits an unsolicited comparison", async ({page}) => {
  await page.route("**/api/chat",route => route.fulfill({json:{action:"shop",category:"laptop",mode:"work",components:["work","portable"],
    reply:"Here are the development and travel options.",filters:{use:"Coding & work"}}}));
  await page.locator("#shopChatToggle").click();
  await page.locator("#shopChatInput").fill("I build software between client offices");
  await page.locator("#shopChatInput").press("Enter");
  await expect(page.locator("#shopChatMode")).toHaveText("AI shopping assistant");
  expect(await panels(page)).toEqual(expect.arrayContaining(["work","portable"]));
  expect(engine.validateHints(["work","unregistered"])).toEqual([]);
  expect(engine.validPlan([{id:"work",score:24,expanded:true,actions:["unknown"]}],"laptop")).toBe(false);
  expect(engine.validPlan([{id:"work",score:24,expanded:true,actions:["development"],style:"custom"}],"laptop")).toBe(false);
});

test("checkout and navigation preserve the original departments and motion preference", async ({page}) => {
  await page.locator(".departmentNav [data-department=laptop]").click();
  await expect(page.locator("#tech-compare")).toHaveCount(0);
  await search(page,"Compare coding laptops under 70k");
  await expect(page.locator("#tech-compare thead th")).toHaveCount(3);
  await search(page,"Make those lighter and keep my budget");
  await expect(page.locator("#laptopReason")).toContainText("70,000");
  expect(await page.evaluate(() => document.getAnimations().filter(a => a.effect?.target?.hasAttribute("data-component")).length)).toBe(0);
  await page.locator(".departmentNav [data-department=shoe]").click();
  expect(await page.locator("#taskNav button").count()).toBe(catalog.shoe.length);
  await search(page,"Altra shoes size 9");
  await expect(page.locator("#panel-fit")).toBeVisible();
});

test("secondary navigation reaches the selected product's own specs", async ({page}) => {
  await search(page,"A gaming laptop I can take on flights");
  await page.locator("#panel-gaming [data-compare]").first().click();
  await expect(page.locator("#graphicsDetails")).toBeFocused();
  await page.locator("#panel-portable [data-compare]").first().click();
  await expect(page.locator("#travelDetails")).toBeFocused();
});

test("task panels animate with motion enabled", async ({page}) => {
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.evaluate(() => {
    window.panelAnimations = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function(...args) {
      if (this.hasAttribute("data-component")) window.panelAnimations.push(this.id);
      return animate.apply(this,args);
    };
  });
  await search(page,"Find a laptop for travelling");
  expect(await page.evaluate(() => window.panelAnimations)).toContain("panel-portable");
});

test("an uncertain model decision asks for clarification before changing the view", async ({page}) => {
  await page.route("**/api/chat",route => route.fulfill({json:{action:"shop",confidence:"uncertain",reply:"I need clarification.",category:"laptop",mode:"work"}}));
  await page.locator("#shopChatToggle").click();
  await page.locator("#shopChatInput").fill("something for the weekend");
  await page.locator("#shopChatInput").press("Enter");
  await expect(page.locator("#shopChatLog")).toContainText("Which matters most");
  await expect(page.locator("#storeHome")).toBeVisible();
});

test("the highlights strip changes facts with shopping intent and requested attributes", async ({page}) => {
  const labels = () => page.locator("#productHighlights .featureTitle").allTextContents();
  await search(page, "Travel friendly laptop");
  expect(await labels()).toEqual(["Weight", "Battery capacity", "Ports", "Display"]);
  await search(page, "Gaming laptop");
  expect(await labels()).toEqual(["Processor", "GPU", "RAM", "SSD storage"]);
  await search(page, "Laptop for study and office");
  expect(await labels()).toEqual(["Weight", "Display", "Ports", "Battery capacity"]);
  await search(page, "Bag capacity, design, type of bag and material");
  expect(await labels()).toEqual(["Capacity", "Design", "Type", "Material"]);
  await search(page, "Shoes by size, color, design and upper material");
  expect(await labels()).toEqual(["Available sizes", "Color", "Design", "Upper material"]);
});
test("an attribute question in chat promotes actual catalog details", async ({page}) => {
  await page.locator(".departmentNav [data-department=bag]").click();
  await page.route("**/api/chat", route => route.fulfill({json:{action:"answer",reply:"Here is the listed material.",detailFields:["material"],sourceIds:[]}}));
  await page.locator("#shopChatToggle").click();
  await page.locator("#shopChatInput").fill("What is this bag made of?");
  await page.locator("#shopChatInput").press("Enter");
  await expect(page.locator("#productHighlights .featureTitle").first()).toHaveText("Material");
  await expect(page.locator("#productHighlights .featureDesc").first()).toContainText("nylon");
});

test("changed highlights animate below the carousel and respect reduced motion", async ({page}) => {
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.evaluate(() => {
    const original = Element.prototype.animate;
    Element.prototype.animate = function(frames, options) {
      if (this.id === "productHighlights") window.highlightFrames = frames;
      return original.call(this, frames, options);
    };
  });
  await search(page, "Gaming laptop");
  const strip = page.locator("#productHighlights");
  await expect(page.locator(".slider + #productHighlights")).toBeVisible();
  await search(page, "Travel friendly laptop");
  const frames = await page.evaluate(() => window.highlightFrames);
  expect(frames[0].filter).toBe("blur(3px)");
  expect(frames[0].opacity).toBeLessThan(frames[1].opacity);
  expect(frames[1].transform).not.toBe(frames[2].transform);
  await page.emulateMedia({reducedMotion:"reduce"});
  await search(page,"Laptop for office");
  expect(await strip.evaluate(el => el.getAnimations().length)).toBe(0);
});

test("key details stay directly between the carousel and purchase section in every department", async ({page}) => {
  const switcher = page.locator("#productShowcase > #taskNav:has(+ .slider)");
  const purchase = page.locator("#taskNav + .slider + #productHighlights + #product");
  await expect(switcher).toBeHidden();
  await page.locator(".departmentNav [data-department=laptop]").click();
  await expect(purchase).toBeVisible();
  await expect(switcher).toBeVisible();
  await search(page, "Travel friendly laptop");
  await expect(page.locator(".slider + #productHighlights .featureTitle").first()).toHaveText("Weight");
  await search(page, "Gaming laptop");
  await expect(page.locator(".slider + #productHighlights .featureTitle").first()).toHaveText("Processor");
  for (const [department, query, panel] of [
    ["shoe", "Trail shoes", "#panel-shoeTrail"],
    ["bag", "Travel bag for a weekend trip", "#panel-bagTravel"]
  ]) {
    await page.locator('.departmentNav [data-department="' + department + '"]').click();
    await expect(purchase).toBeVisible();
    await search(page, query);
    await expect(page.locator(panel)).toBeVisible();
    await expect(switcher).toBeVisible();
    await expect(purchase).toBeVisible();
    await expect(purchase.getByRole("button", {name:"BUY NOW!"})).toBeVisible();
  }
});

test("choose and keep exactly the named or manually selected comparison laptops", async ({page}) => {
  await search(page, "Compare Alienware and Victus");
  const picker = page.locator("[data-comparison-slot]");
  const columns = page.locator("#tech-compare thead th:not(:first-child)");
  await expect(columns).toHaveCount(2);
  await expect(columns.first()).toContainText("Alienware");
  await expect(columns.nth(1)).toContainText("Victus");
  await picker.nth(1).selectOption("legion-5-16irx9");
  await expect(columns.nth(1)).toContainText("Legion 5");
  await page.locator("#taskNav [data-slide-index]").first().click();
  await expect(columns.first()).toContainText("Alienware");
  await expect(columns.nth(1)).toContainText("Legion 5");
  await picker.nth(0).selectOption("");
  await expect(page.locator("#tech-compare")).toHaveCount(0);
  await expect(page.getByText("Choose at least two laptops", {exact:false})).toBeVisible();

  await search(page, "Compare coding laptops under 70000");
  await picker.nth(1).selectOption("legion-5-16irx9");
  await expect(columns.nth(1)).toContainText("Outside current filters");
  await expect(columns.nth(1)).toContainText("Legion 5");
});

test("a shortlist is inferred from browsing and follow-up intent changes the same comparison", async ({page}) => {
  await page.locator(".departmentNav [data-department=laptop]").click();
  const notice = page.locator("#comparisonNotice");
  for (const index of [1,0,1]) await page.locator('[data-slide-index="' + index + '"]').click();
  await expect(notice).toBeHidden();
  await page.locator('[data-slide-index="3"]').click();
  await expect(notice).toContainText("Compare the laptops you viewed?");
  await notice.getByText("Why am I seeing this?").click();
  await expect(notice).toContainText("You browsed at least three different laptops");
  expect(await notice.evaluate(el => el.getBoundingClientRect().bottom < document.querySelector("#shopChatToggle").getBoundingClientRect().top)).toBe(true);
  await notice.getByRole("button",{name:"Compare laptops"}).click();
  await expect(notice).toBeHidden();
  const selected = () => page.locator("[data-comparison-slot]").evaluateAll(nodes => nodes.map(node => node.value));
  const models = await selected();
  expect(models.every(Boolean)).toBe(true);
  await search(page,"Compare these for travel");
  expect(await selected()).toEqual(models);
  await expect(page.getByRole("heading",{name:"Travel trade-offs"})).toBeVisible();
  await expect(page.locator("#tech-compare")).toBeHidden();
  await search(page,"Compare these for gaming");
  expect(await selected()).toEqual(models);
  await expect(page.locator("#tech-compare tbody th").first()).toHaveText("Graphics");
});

test("monitor and headphone comparisons show only different specs on request", async ({page}) => {
  await search(page, "Compare monitors");
  const table = page.locator("#tech-compare");
  await expect(table.getByRole("rowheader",{name:"Max refresh rate"})).toBeVisible();
  await expect(table.getByRole("columnheader",{name:/ProArt PA278QV/})).toBeVisible();
  await search(page, "Compare headphones");
  await expect(table.getByRole("rowheader",{name:"Noise cancellation"})).toBeVisible();
  await expect(table.getByRole("rowheader",{name:"Playback with ANC"})).toBeVisible();
  await page.getByRole("button",{name:"Show only relevant differences"}).click();
  await expect(table.getByRole("rowheader",{name:"Noise cancellation"})).toHaveCount(0);
  await expect(table.getByRole("rowheader",{name:"Connectivity"})).toHaveCount(0);
  await expect(table.getByRole("rowheader",{name:"Playback with ANC"})).toBeVisible();
  await page.getByRole("button",{name:"Show all specs"}).click();
  await expect(table.getByRole("rowheader",{name:"Noise cancellation"})).toBeVisible();
});

test("swiping bags and using the shoe carousel each suggest an independent comparison", async ({page}) => {
  const notice = page.locator("#comparisonNotice");
  await page.locator(".departmentNav [data-department=bag]").click();
  const swipe = () => page.locator(".slider").evaluate(el => {
    const touch = clientX => new Touch({identifier:1,target:el,clientX,clientY:100});
    el.dispatchEvent(new TouchEvent("touchstart",{touches:[touch(260)]}));
    el.dispatchEvent(new TouchEvent("touchend",{changedTouches:[touch(130)]}));
  });
  await swipe();
  await expect(notice).toBeHidden();
  await swipe();
  await expect(notice).toContainText("Compare the bags you viewed?");
  await notice.getByRole("button",{name:"Dismiss comparison suggestion"}).click();
  await swipe();
  await expect(notice).toBeHidden();

  await page.locator(".departmentNav [data-department=shoe]").click();
  await page.locator(".slider").press("ArrowRight");
  await expect(notice).toBeHidden();
  await page.locator(".slider").press("ArrowRight");
  await notice.getByRole("button",{name:"Compare shoes"}).click();
  await expect(page.locator("#tech-compare caption")).toHaveText("Compare shoes");
  await expect(page.locator("#tech-compare thead th")).toHaveCount(4);
  await expect(page.locator("#tech-compare tbody th")).toContainText(["Upper"]);
});
test("bags and shoes offer distinct steps with working progression", async ({page}) => {
  await search(page,"Travel bag for a weekend trip");
  await page.getByRole("button",{name:"Next: Check dimensions"}).click();
  await expect(page.locator("#panel-bagTravel .taskStep h2")).toBeFocused();
  await page.getByRole("button",{name:"Next: Review bag"}).click();
  await page.locator("#panel-bagTravel").getByRole("button",{name:"Review demo order"}).click();
  await expect(page.locator("#checkoutTitle")).toBeVisible();
  await page.keyboard.press("Escape");

  await search(page,"Bag for commuting to the office");
  await expect(page.locator("#panel-bagCommute .taskStep h2")).toHaveText("Check laptop fit");
  await search(page,"Trail shoes");
  await expect(page.locator("#panel-shoeTrail .taskStep h2")).toHaveText("Check terrain suitability");
  await search(page,"Everyday walking shoes");
  await expect(page.locator("#panel-shoeEveryday .taskStep h2")).toHaveText("Choose your size");
});
test("in-context feedback immediately moves a panel and its navigation link first", async ({page}) => {
  await search(page,"Laptop for programming on flights");
  expect((await panels(page))[0]).not.toBe("work");
  await page.getByRole("button",{name:"Show programming picks first"}).click();
  expect((await panels(page))[0]).toBe("work");
  await expect(page.locator("#shoppingSections a").first()).toHaveAttribute("href","#panel-work");
});

test("compound goals retain both departments and expose a validated layout explanation", async ({page}) => {
  await page.goto("/?demo=1");
  await search(page, "Expert shopping for a laptop and a bag for flights, weight versus battery under 100k");
  await expect(page.locator("#shoppingChoices")).toBeHidden();
  await expect(page.locator("#panel-bundle")).toContainText("Bags");
  await expect(page.locator("#panel-tradeoffs meter")).not.toHaveCount(0);
  const schema = () => page.locator("#layoutSchema").evaluate(el => JSON.parse(el.textContent));
  expect((await schema()).intent.categories).toEqual(["laptop","bag"]);
  expect((await schema()).intent.expertise).toBe("expert");
  expect((await schema()).columns).toBe(2);
  await page.locator("#panel-bundle").getByRole("button", {name:"Browse bags"}).click();
  await expect(page.locator("body")).toHaveAttribute("data-department", "bag");
  await expect(page.locator("#panel-bundle")).toContainText("Laptops");
  await page.getByText("Why this layout?", {exact:true}).click();
  await expect(page.locator("#layoutExplanationText")).toContainText("Removed");
});

test("expertise and urgency recompose the layout and protect an in-progress input on resize", async ({page}) => {
  await search(page, "I am a beginner buying a laptop");
  await page.getByRole("button", {name:"Stay within a budget"}).click();
  const budget = page.locator("#quickBudgetInput");
  await budget.fill("71234");
  await page.setViewportSize({width:390,height:844});
  await expect(budget).toBeFocused();
  await expect(budget).toHaveValue("71234");
  await page.locator(".searchInput").focus();
  await expect(budget).toHaveValue("71234");
  await page.locator("#quickBudget").getByRole("button", {name:"Apply budget"}).click();

  await search(page, "make it urgent and keep my budget for delivery today");
  await expect(page.locator("#panel-quick")).toBeVisible();
  await expect(page.locator(".slider")).toBeHidden();
  await expect(page.locator("#panel-delivery")).toHaveCount(1);
  await search(page, "no rush, keep my budget and show technical specs");
  await expect(page.locator("#panel-specs")).toBeVisible();
  await expect(page.locator("#panel-guide")).toHaveCount(0);
  await expect(page.locator(".slider")).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute("data-density", "compact");
});

test("malformed provider output falls back to a validated local composition", async ({page}) => {
  await page.route("**/api/chat", route => route.fulfill({json:{ action:"shop", category:"laptop", mode:"work",
    reply:"A suggestion", components:["work","unknown"], filters:{ budget:9999999 }, html:"<b>untrusted</b>" }}));
  await page.locator("#shopChatToggle").click();
  await page.locator("#shopChatInput").fill("gaming laptop");
  await page.locator("#shopChatInput").press("Enter");
  await expect(page.locator("#shopChatMode")).toHaveText("Local catalog mode");
  await expect(page.locator("#panel-gaming")).toBeVisible();
  await expect(page.locator("#panel-work")).toHaveCount(0);
});

test("AI shopping changes wait while the shopper edits a budget", async ({page}) => {
  await search(page, "laptops under 90k");
  let finish;
  const held = new Promise(resolve => { finish = resolve; });
  await page.route("**/api/chat", async route => {
    await held;
    await route.fulfill({json:{action:"shop",category:"laptop",mode:"gaming",components:["gaming"],
      reply:"Gaming options.",filters:{use:"Gaming & creative"}}});
  });
  await page.locator("#shopChatToggle").click();
  await page.locator("#shopChatInput").fill("Find gaming laptops");
  await page.locator("#shopChatInput").press("Enter");
  const budget = page.locator("#quickBudgetInput");
  await budget.fill("76666");
  finish();
  const apply = page.getByRole("button", {name:"Apply shopping update"});
  await expect(apply).toBeVisible();
  await expect(budget).toBeFocused();
  await expect(budget).toHaveValue("76666");
  await expect(page.locator("#panel-gaming")).toHaveCount(0);
  await apply.click();
  await expect(page.locator("#panel-gaming")).toBeVisible();
  await search(page, "laptops under 90k");
  await expect(page.locator("#quickBudgetInput")).toHaveValue("76666");
});

test("plain-language shopping assistance is discoverable and keeps the active budget", async ({page}) => {
  await page.locator("#shopChatToggle").click();
  await page.locator("#shopChat").getByRole("button", {name:"Help me choose", exact:true}).click();
  await page.locator("#shopChat").getByRole("button", {name:"Laptops", exact:true}).click();
  await expect(page.locator("#panel-guide")).toBeVisible();
  await page.locator("#shopChatClose").click();

  await search(page, "laptops under 85000");
  await page.locator("#layoutFeedback summary").click();
  await page.locator("#layoutActions").getByRole("button", {name:"Show technical specs"}).click();
  await expect(page.locator("#panel-specs h2")).toBeFocused();
  await expect(page.locator("#quickBudgetInput")).toHaveValue("85000");
  await expect(page.locator("#panel-guide")).toHaveCount(0);

  await search(page, "Help me choose");
  await expect(page.locator("#panel-guide")).toBeVisible();
  await expect(page.locator("#panel-specs")).toHaveCount(0);
});
