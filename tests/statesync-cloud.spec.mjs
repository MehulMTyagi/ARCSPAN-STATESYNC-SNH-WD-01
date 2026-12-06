import { test, expect, chromium, firefox } from "@playwright/test";

const email=process.env.STATESYNC_TEST_EMAIL, password=process.env.STATESYNC_TEST_PASSWORD;
const otherEmail=process.env.STATESYNC_TEST_OTHER_EMAIL, otherPassword=process.env.STATESYNC_TEST_OTHER_PASSWORD;
test.skip(!email||!password||!otherEmail||!otherPassword,"Real Supabase test account credentials are required.");
test.setTimeout(120000);
async function signIn(page,emailAddress=email,pass=password) {
  await page.locator("#syncToggle").click();
  await page.getByLabel("Email",{exact:true}).fill(emailAddress);
  await page.getByLabel("Password",{exact:true}).fill(pass);
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page.locator("#cloudActions")).toBeVisible({timeout:20000});
  await expect(page.locator("#syncStatus")).toContainText(/Synchronized|Conflict detected/,{timeout:20000});
  await page.locator('#syncDialog [data-close]').click();
}
async function search(page,query) {
  await page.getByRole("searchbox").fill(query);
  await page.getByRole("button",{name:"Search",exact:true}).click();
  await expect(page.locator("#catalogTitle")).toContainText(query);
}
async function price(page,value) {
  if (!(await page.locator("#filters").evaluate(node=>node.open))) await page.locator("#filters summary").click();
  await page.getByLabel("Min price (₹)",{exact:true}).fill(String(value));
  await page.getByRole("button",{name:"Apply filters"}).click();
}
async function synced(page) {
  await expect(page.locator("#syncStatus")).toContainText(/Synchronized|Conflict detected/,{timeout:25000});
  await expect(page.locator("#syncMeta")).toContainText("Pending: 0",{timeout:25000});
}

test("real Supabase restores between desktop and mobile, reconciles offline cart edits and isolates accounts",async({browser})=>{
  const desktop=await browser.newContext({viewport:{width:1440,height:900}});
  const edge=process.env.STATESYNC_VERIFY_EDGE==="1"?await chromium.launch({channel:"msedge",executablePath:process.env.EDGE_PATH||"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"}):null;
  const mobile=await (edge||browser).newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try {
    const a=await desktop.newPage(), b=await mobile.newPage();
    const url=new URL(process.env.STATESYNC_TEST_URL||"http://127.0.0.1:4189/");
    url.searchParams.set("demo","1");
    await a.goto(url.href);
    await signIn(a);
    if(await a.locator("#recovery").isVisible()) await a.getByRole("button",{name:"Resume previous session"}).click();
    if(await a.locator("#checkoutDialog").isVisible()) await a.getByRole("button",{name:"Close checkout",exact:true}).click();
    const baseline=9000+Date.now()%5000;
    await search(a,"travel pack");
    await price(a,baseline);
    await synced(a);

    await a.locator("#results").getByRole("button",{name:"View Travel Pack 4 28L"}).click();
    await a.getByRole("combobox",{name:"Color",exact:true}).selectOption({label:"Olive"});
    await a.getByRole("button",{name:"Specifications",exact:true}).click();
    await a.getByRole("button",{name:"Buy now",exact:true}).click();
    await a.getByRole("combobox",{name:"Delivery option"}).selectOption("pickup");
    await a.getByRole("button",{name:"Review demo order"}).click();
    await expect(a.getByRole("button",{name:"Complete demo order"})).toBeVisible();
    await a.getByRole("button",{name:"Close checkout",exact:true}).click();
    await synced(a);

    await b.goto(url.href);
    await signIn(b);
    await expect(b.locator("#recovery")).toBeVisible({timeout:20000});
    await expect(b.locator("#recoverySummary")).toContainText("Travel Pack 4 28L");
    await b.getByRole("button",{name:"Resume previous session"}).click();
    await expect(b.locator("#productTitle")).toHaveText("Travel Pack 4 28L");
    await expect(b.getByRole("combobox",{name:"Color",exact:true}).locator("option:checked")).toHaveText("Olive");
    await expect(b.locator("#specificationPanel")).toBeVisible();
    await expect(b.locator("#checkoutContent")).toContainText("Pickup preview");
    await expect(b.getByRole("button",{name:"Complete demo order"})).toBeVisible();
    await b.getByRole("button",{name:"Close checkout",exact:true}).click();
    if(process.env.STATESYNC_VERIFY_FIREFOX==="1") {
      const crossBrowser=await firefox.launch({executablePath:firefox.executablePath()});
      try {
        const c=await crossBrowser.newPage({viewport:{width:900,height:750}});
        await c.goto(url.href);
        await signIn(c);
        await c.getByRole("button",{name:"Resume previous session"}).click();
        await expect(c.locator("#productTitle")).toHaveText("Travel Pack 4 28L");
        await expect(c.getByRole("combobox",{name:"Color",exact:true}).locator("option:checked")).toHaveText("Olive");
      } finally {await crossBrowser.close();}
    }

    await desktop.setOffline(true);
    await a.getByRole("button",{name:"Add to cart"}).click();
    await a.getByRole("button",{name:"Back to results"}).click();
    await price(a,baseline+100);
    await b.getByRole("button",{name:"Back to results"}).click();
    await price(b,baseline+200);
    await b.locator("#results").getByRole("button",{name:"View Travel Pack 4 35L"}).click();
    await b.getByRole("button",{name:"Add to cart"}).click();
    await synced(b);

    await desktop.setOffline(false);
    await expect(a.locator("#syncStatus")).toContainText("Conflict detected",{timeout:30000});
    await expect(a.locator("#syncMeta")).toContainText("Pending: 0",{timeout:30000});
    await a.locator("#syncToggle").click();
    await a.locator("#conflictDetails summary").click();
    const conflict=a.locator("#conflictsList .sync-row").filter({has:a.getByText("filter.min",{exact:true})}).first();
    await expect(conflict).toContainText(String(baseline+200));
    await conflict.getByRole("button",{name:"Keep cloud value"}).click();
    await expect(conflict).toHaveCount(0,{timeout:20000});
    const outcome=await a.locator("#inspectorData").textContent();
    const restored=await b.locator("#inspectorData").textContent();
    const snapshot=JSON.parse(outcome);
    const mobileSnapshot=JSON.parse(restored);
    expect(snapshot.snapshotBytes).toBeGreaterThan(0);
    expect(mobileSnapshot.metrics.recovery.restored).toBeGreaterThan(0);
    console.log("STATESYNC_METRICS "+JSON.stringify({
      bytes:snapshot.snapshotBytes,...snapshot.metrics,recovery:mobileSnapshot.metrics.recovery,
      mobileReconstructionMs:mobileSnapshot.metrics.restoreMs
    }));
    await a.locator("#syncDialog [data-close]").click();
    await a.locator("#cartToggle").click();
    await expect(a.locator("#cartItems")).toContainText("Travel Pack 4 28L");
    await expect(a.locator("#cartItems")).toContainText("Travel Pack 4 35L");
    await a.getByRole("button",{name:"Close cart",exact:true}).click();

    await a.locator("#syncToggle").click();
    await a.getByRole("button",{name:"Sign out",exact:true}).click();
    await expect(a.getByRole("button",{name:"Sign in",exact:true})).toBeVisible();
    await a.locator("#syncDialog [data-close]").click();
    await signIn(a,otherEmail,otherPassword);
    await expect(a.locator("#cartToggle")).toHaveText("Cart (0)");
    await expect(a.locator("#recoverySummary")).not.toContainText("Travel Pack");
  } finally {await desktop.close();await mobile.close();await edge?.close();}
});
