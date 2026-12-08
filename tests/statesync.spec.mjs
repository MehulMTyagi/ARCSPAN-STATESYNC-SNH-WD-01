import { test as base, expect, chromium } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

async function choose(page,label,choice) {
  await page.getByRole("button",{name:label,exact:true}).click();
  const options=page.getByRole("listbox",{name:label,exact:true});
  if(typeof choice==="number") await options.getByRole("option").nth(choice).click();
  else await options.getByRole("option",{name:choice,exact:true}).click();
}
async function openStateSync(page) {
  await page.locator("#syncToggle").click();
}

const test=base;
async function search(page, query) {
  await page.getByRole("combobox",{name:"Search products"}).fill(query);
  await page.getByRole("button",{name:"Search",exact:true}).click();
  await expect(page.locator("#catalogTitle")).toContainText(query);
}
async function filter(page, name, value) {
  if (!(await page.locator("#filters").evaluate(node=>node.open))) await page.locator("#filters summary").click();
  await page.getByLabel(name,{exact:true}).fill(String(value));
  await page.getByRole("button",{name:"Apply filters"}).click();
}
async function beginReview(page, resume = false) {
  await page.locator("#cartToggle").click();
  await page.getByRole("button",{name:resume?"Resume demo checkout":"Start demo checkout",exact:true}).click();
  if(!resume) {
    await choose(page,"Delivery option","Pickup preview");
    await page.getByRole("button",{name:"Review demo order"}).click();
  }
  await expect(page.getByRole("button",{name:"Complete demo order"})).toBeVisible();
}

test("refresh restores results, filters, search draft, product variant, comparison and checkout", async ({page})=>{
  await page.goto("/");
  await search(page,"travel pack");
  await filter(page,"Min price (₹)",10000);
  await page.locator("#results").getByRole("button",{name:"View Travel Pack 4 28L"}).click();
  await expect(page.locator("#productTitle")).toHaveText("Travel Pack 4 28L");
  await choose(page,"Color","Navy");
  await page.getByLabel("Quantity",{exact:true}).fill("2");
  await page.getByLabel("Quantity",{exact:true}).press("Tab");
  await page.getByRole("button",{name:"Specifications",exact:true}).click();
  await page.getByRole("button",{name:"Add to comparison"}).click();
  await page.getByRole("button",{name:"Add to cart"}).click();
  await expect(page.locator("#cartToggle")).toHaveAccessibleName("Cart (2)");
  await expect(page.locator("#cartToggle")).toHaveAttribute("data-quantity","2");
  await page.locator("#specs").scrollIntoViewIfNeeded();
  await page.waitForTimeout(450);
  await page.getByRole("combobox").fill("unfinished draft");
  await beginReview(page);
  await page.reload();
  await expect(page.locator("#productTitle")).toHaveText("Travel Pack 4 28L");
  await expect(page.locator("#color option:checked")).toHaveText("Navy");
  await expect(page.getByRole("combobox")).toHaveValue("unfinished draft");
  await expect(page.getByRole("button",{name:"Remove comparison",exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Back to results",exact:true})).toHaveCount(0);
  await expect(page.locator("#specificationPanel")).toBeVisible();
  await expect(page.locator("#cartToggle")).toHaveAccessibleName("Cart (2)");
  await beginReview(page,true);
  await expect(page.locator("#checkoutContent")).toContainText("Pickup preview");
  await page.getByRole("button",{name:"Complete demo order"}).click();
  await expect(page.locator("#checkoutContent")).toContainText("Demo order complete.");
  await page.reload();
  await expect(page.locator("#cartToggle")).toHaveAccessibleName("Cart (0)");
  await expect(page.locator("#checkoutDialog")).toBeHidden();
});
test("persistent browser can reopen offline and continue a cached shopping session",async({baseURL})=>{
  // Closing persistent Chromium profiles can take several seconds on Windows.
  test.setTimeout(90_000);
  const root=await mkdtemp(path.join(os.tmpdir(),"switchyard-browser-"));
  const open=()=>chromium.launchPersistentContext(root,{executablePath:process.env.CHROME_PATH||"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true});
  let context=await open();
  try {
    let page=context.pages()[0];
    await page.goto(baseURL);
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
    await search(page,"travel pack");
    await filter(page,"Min price (₹)",10000);
    await page.locator("#results").getByRole("button",{name:"View Travel Pack 4 28L"}).click();
    await page.locator("#productImage").evaluate(image=>image.decode());
    await context.close();
    context=await open();
    await context.setOffline(true);
    page=context.pages()[0];
    await page.goto(baseURL);
    await expect(page.locator("#connection")).toContainText("Offline");
    await expect(page.locator("#productTitle")).toHaveText("Travel Pack 4 28L");
    await page.getByRole("button",{name:"Add to cart"}).click();
    await expect(page.locator("#cartToggle")).toHaveAccessibleName("Cart (1)");
    await page.reload();
    await expect(page.locator("#cartToggle")).toHaveAccessibleName("Cart (1)");
  } finally {await context.close();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:150});}
});

test("recovers an older guest session and discards an unavailable product safely", async ({page}) => {
  await page.goto("/");
  await search(page,"travel pack");
  const old = new Date(Date.now()-6*24*60*60*1000).toISOString();
  async function rewrite(record) {
    await page.evaluate(payload=>new Promise((resolve,reject)=>{
      const open=indexedDB.open("switchyard-statesync",1);
      open.onerror=()=>reject(open.error);
      open.onsuccess=()=>{
        const db=open.result, tx=db.transaction("sessions","readwrite"), store=tx.objectStore("sessions"), get=store.get("guest");
        get.onsuccess=()=>{
          const data=get.result;
          data.updatedAt=payload.old;
          if(payload.missing) data.state.nav={...data.state.nav,route:"product",department:"bag",product:"discontinued-test-sku"};
          store.put(data,"guest");
        };
        tx.oncomplete=()=>{db.close();resolve();};
        tx.onerror=()=>reject(tx.error);
      };
    }),record);
  }
  await rewrite({old,missing:false});
  await page.reload();
  await expect(page.locator("#catalogTitle")).toContainText("travel pack");
  await expect(page.getByRole("button",{name:"Start new browsing"})).toHaveCount(0);
  await openStateSync(page);
  await expect(page.getByRole("dialog",{name:"StateSync Manager"})).toBeVisible();
  await expect(page.locator("#syncConnection")).toHaveText("Online");
  await page.locator("#recoveryDetails summary").click();
  await expect(page.locator("#syncRecoverySummary")).toContainText("travel pack");
  await expect(page.getByRole("button",{name:"Resume session",exact:true})).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#syncToggle")).toBeFocused();
  await rewrite({old,missing:true});
  await page.reload();
  await expect(page.locator("#home")).toBeVisible();
  await expect(page.locator("#product")).toBeHidden();
});

test("build exposes StateSync assets without the retired assistant route or bundle", async ({page,request}) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/StateSync/);
  expect((await request.get("/api/chat")).status()).toBe(404);
  expect((await request.get("/shopping-chat.js")).status()).toBe(404);
  expect((await request.get("/webmorph.js")).status()).toBe(404);
  expect((await request.get("/sw.js")).status()).toBe(200);
});

test("original storefront carousel and catalog chat work without changing the layout", async ({page}) => {
  await page.goto("/");
  await expect(page.locator(".storeIntro .introCutout")).toHaveCount(3);
  await expect(page.locator("#homePicks .storePick")).toHaveCount(3);
  await page.getByRole("button",{name:"Bags",exact:true}).first().click();
  await expect(page.locator("#taskNav + #productHero + #productHighlights")).toBeVisible();
  await expect(page.locator("#productHero")).toHaveCSS("clip-path",/polygon/);
  await page.locator("#taskNav button").nth(1).click();
  await expect(page.locator("#sliderTrack")).toHaveCSS("transform",/matrix\(1, 0, 0, 1, -[0-9.]+, 0\)/);
  await expect(page.locator("#taskNav button").nth(1)).toHaveAttribute("aria-pressed","true");
  const title=await page.locator("#productTitle").textContent();
  const heroBuy=page.getByRole("button",{name:`Buy ${title} now`,exact:true});
  await expect(heroBuy).toHaveClass(/uiverse-buy/);
  await expect(heroBuy).toHaveAttribute("data-price",await page.locator("#detailPrice").textContent());
  await heroBuy.click();
  await expect(page.getByRole("dialog",{name:"Demo checkout"})).toBeVisible();
  await page.getByRole("button",{name:"Close checkout"}).click();
  await page.getByRole("button",{name:"Shopping chat",exact:true}).click();
  await expect(page.locator("#shopChatMenu")).toBeHidden();
  await expect(page.locator("#shopChat")).toBeVisible();
  await page.locator("#shopChatInput").fill("What is the price of the ASUS Zenbook 14 OLED?");
  await page.locator("#shopChatInput").press("Enter");
  await expect(page.locator("#shopChatLog")).toContainText("Demo price");
  await expect(page.locator("#productTitle")).toHaveText(title);
  await page.locator("#shopChatInput").press("Escape");
  await expect(page.locator("#shopChatToggle")).toBeFocused();
  await expect(page.locator("#laptopWorkflow, #layoutExplanation")).toHaveCount(0);
});

test("product photo, color, size and cart stay on the same variant",async({page})=>{
  await page.goto("/");
  await page.locator("#departments").getByRole("button",{name:"Shoes",exact:true}).click();
  await page.locator("#taskNav").getByRole("button",{name:"Blazer",exact:true}).click();
  await expect(page.locator("#detailImage")).toHaveAttribute("src","/img/blazer.png");
  await page.getByRole("group",{name:"Product photos by color"}).getByRole("button",{name:"Green / White",exact:true}).click();
  await expect(page.locator("#color option:checked")).toHaveText("Green / White");
  await expect(page.locator("#productImage")).toHaveAttribute("src","/img/blazer2.png");
  await expect(page.locator("#detailImage")).toHaveAttribute("src","/img/blazer2.png");
  await page.reload();
  await expect(page.locator("#color option:checked")).toHaveText("Green / White");
  await expect(page.locator("#detailImage")).toHaveAttribute("src","/img/blazer2.png");
  await expect(page.locator("#colorLabel .morph-select-arrow")).toHaveCount(1);
  expect(await page.locator("#colorLabel").evaluate(node=>getComputedStyle(node,"::after").content)).toBe("none");
  await choose(page,"Color","White / Black");
  await expect(page.locator("#detailImage")).toHaveAttribute("src","/img/blazer.png");
  await expect(page.getByRole("button",{name:"White / Black",exact:true})).toHaveAttribute("aria-pressed","true");
  const size=await page.locator("#size option:checked").textContent();
  await page.getByRole("button",{name:"Add to cart",exact:true}).click();
  await page.locator("#cartToggle").click();
  await expect(page.locator("#cartItems")).toContainText("White / Black");
  await expect(page.locator("#cartItems")).toContainText(size.replace(/^EU /,""));
});

test("command search navigates by keyboard and the chat shortcut fills the composer", async ({page})=>{
  await page.goto("/");
  const searchBar=page.locator("#searchForm");
  await expect(searchBar.locator("kbd")).toHaveText("Ctrl K");
  await expect(page.locator("#commandOpen")).toHaveCount(0);
  await searchBar.getByRole("combobox").hover();
  await expect(page.getByRole("tooltip")).toHaveText("Open product search");
  await page.keyboard.press("Control+k");
  const search=page.getByRole("listbox",{name:"Product suggestions"});
  await expect(search).toBeVisible();
  const query=searchBar.getByRole("combobox");
  await expect(query).toBeFocused();
  await query.fill("blazer");
  const blazer=search.getByRole("option",{name:/Blazer/}).first();
  await expect(blazer).toHaveAttribute("aria-selected","true");
  await query.press("ArrowDown");
  await expect(blazer).toHaveAttribute("aria-selected","false");
  await query.press("ArrowUp");
  await query.press("Escape");
  await expect(search).toBeHidden();
  await expect(query).toBeFocused();
  await query.press("ArrowDown");
  await expect(blazer).toHaveAttribute("aria-selected","true");
  await query.press("Enter");
  await expect(search).toBeHidden();
  await expect(page.locator("#detailTitle")).toHaveText("Blazer");
  await expect(page.locator("#productHighlights .feature")).toHaveCount(4);
  const detailCards=page.locator("#productHighlights .feature");
  const first=detailCards.first().getByRole("button",{pressed:true});
  await expect(first).toBeVisible();
  const sizeScale=page.locator("#productHighlights").getByRole("button",{name:/Size scale/});
  await sizeScale.focus();
  await page.keyboard.press("Enter");
  await expect(detailCards.first().getByRole("button",{pressed:true})).toContainText("Size scale");
  await expect(sizeScale).toBeFocused();
  await expect(detailCards.nth(1)).toHaveCSS("background-color","rgb(249, 229, 188)");
  await expect(detailCards.nth(2)).toHaveCSS("background-color","rgb(212, 236, 233)");
  await expect(detailCards.nth(3)).toHaveCSS("background-color","rgb(246, 220, 217)");
  const featuredBounds=await detailCards.first().boundingBox();
  const smallBounds=await detailCards.nth(1).boundingBox();
  expect(featuredBounds.width).toBeGreaterThan(smallBounds.width*2);
  expect(featuredBounds.y).toBeLessThan(smallBounds.y);
  await detailCards.first().getByRole("button",{name:"Full specifications"}).click();
  await expect(page.locator("#specificationPanel")).toBeVisible();
  const gallery=page.locator("#departmentGuide .gallery-photo");
  await expect(gallery).toHaveCount(5);
  await expect(gallery.first().locator("img")).toHaveAttribute("src",/\/img\//);
  const firstPick=await gallery.first().locator(".gallery-name").textContent();
  await gallery.first().focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#detailTitle")).toHaveText(firstPick);
  const sheet=page.locator("[data-tear-sheet]");
  const initialRidge=await sheet.getAttribute("d");
  await page.getByRole("button",{name:"Re-pin the footer"}).click();
  await expect(sheet).not.toHaveAttribute("d",initialRidge);
  await page.getByRole("button",{name:"Shopping chat",exact:true}).hover();
  await expect(page.locator("#shopChatMenu")).toBeVisible();
  await expect(page.locator("#shopChat")).toBeHidden();
  const question=page.getByRole("textbox",{name:"Ask about a product"});
  await question.hover();
  await expect(page.locator("#shopChatMenu")).toBeVisible();
  await question.fill("Laptops under ₹70,000");
  await question.press("Enter");
  await expect(page.locator("#shopChatLog")).toContainText("Laptops under ₹70,000");
  await expect(page.locator("#shopChatLog")).toContainText("From the demo catalog");
});

test("phone chat opens on tap and fits the viewport above the keyboard",async({browser,baseURL})=>{
  const phone=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try {
    await phone.addInitScript(()=>{
      const viewport=new EventTarget();
      Object.assign(viewport,{height:innerHeight,offsetTop:0});
      Object.defineProperty(window,"visualViewport",{value:viewport});
    });
    const page=await phone.newPage();
    await page.goto(baseURL);
    const launcher=page.getByRole("button",{name:"Shopping chat",exact:true});
    await launcher.tap();
    const chat=page.locator("#shopChat"), input=chat.getByRole("textbox"), send=chat.getByRole("button",{name:"Send",exact:true});
    await expect(chat).toBeVisible();
    await expect(page.locator("#shopChatMenu")).toBeHidden();
    await expect(input).not.toBeFocused();
    await input.tap();
    await page.evaluate(()=>{
      Object.assign(visualViewport,{height:280,offsetTop:130});
      visualViewport.dispatchEvent(new Event("resize"));
      visualViewport.dispatchEvent(new Event("scroll"));
    });
    await expect(chat).toHaveClass(/chat-compact/);
    await expect.poll(async()=>{
      const panel=await chat.boundingBox(), button=await send.boundingBox();
      return panel.y>=130&&button.y+button.height<=410;
    }).toBe(true);
    await input.fill("Laptops under ₹70,000");
    await send.tap();
    await expect(chat.getByRole("log")).toContainText("From the demo catalog");
    await page.evaluate(()=>{
      Object.assign(visualViewport,{height:innerHeight,offsetTop:0});
      visualViewport.dispatchEvent(new Event("resize"));
    });
    await expect(chat).not.toHaveClass(/chat-compact/);
    await chat.getByRole("button",{name:"Close shopping chat"}).tap();
    await expect(launcher).toBeFocused();
  } finally {
    await phone.close();
  }
});

test("shortlist shows saved products, supports comparison, and returns focus after removal",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  const trigger=page.locator("#shortlistLink");
  const compareLink=page.locator("#compareLink");
  const dialog=page.getByRole("dialog",{name:"Your shortlist"});
  await expect(compareLink).toHaveText("Compare (0)");
  await expect(trigger).toHaveText("Shortlist (0)");
  await trigger.click();
  await expect(dialog.getByRole("heading",{name:"No saved products yet"})).toBeVisible();
  await dialog.getByRole("button",{name:"Continue browsing"}).click();
  await page.locator("#departments").getByRole("button",{name:"Laptops",exact:true}).click();
  const productTitle=page.locator("#detailTitle");
  await expect(productTitle).toHaveText(/\S/);
  const title=await productTitle.textContent();
  await page.getByRole("button",{name:"Save to shortlist"}).click();
  await expect(trigger).toHaveText("Shortlist (1)");
  await trigger.click();
  const entry=dialog.locator(".shortlist-card");
  await expect(entry.getByRole("heading",{name:title})).toBeVisible();
  await expect(entry.locator("strong")).toHaveText(await page.locator("#detailPrice").textContent());
  await expect(dialog.locator("#shortlistCount")).toHaveText("1 saved product");
  const compare=entry.getByRole("button",{name:"Compare "+title,exact:true});
  await compare.click();
  await expect(compare).toHaveAttribute("aria-pressed","true");
  await expect(compare).toBeFocused();
  await dialog.getByRole("button",{name:"Open comparison"}).click();
  await expect(page.locator("#comparisonTitle")).toBeVisible();
  await expect(compareLink).toHaveText("Compare (1)");
  await trigger.click();
  await entry.getByRole("button",{name:"Remove "+title+" from shortlist"}).click();
  await expect(dialog.locator("#shortlistCount")).toHaveText("0 saved products");
  await expect(dialog.getByRole("button",{name:"Continue browsing"})).toBeFocused();
  await dialog.getByRole("button",{name:"Close shortlist"}).click();
  await compareLink.click();
  await expect(page.locator("#comparisonTable").getByRole("button",{name:title,exact:true})).toBeVisible();
});
