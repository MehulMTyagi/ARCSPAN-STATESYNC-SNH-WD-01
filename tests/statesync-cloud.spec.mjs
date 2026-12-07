import { test, expect, chromium, firefox } from "@playwright/test";

async function choose(page,label,choice) {
  await page.getByRole("button",{name:label,exact:true}).click();
  const options=page.getByRole("listbox",{name:label,exact:true});
  if(typeof choice==="number") await options.getByRole("option").nth(choice).click();
  else await options.getByRole("option",{name:choice,exact:true}).click();
}
async function openStateSync(page) {
  await page.locator("#syncToggle").click();
}

const email=process.env.STATESYNC_TEST_EMAIL, password=process.env.STATESYNC_TEST_PASSWORD;
const otherEmail=process.env.STATESYNC_TEST_OTHER_EMAIL, otherPassword=process.env.STATESYNC_TEST_OTHER_PASSWORD;
test.skip(!email||!password||!otherEmail||!otherPassword,"Real Supabase test account credentials are required.");
test.setTimeout(120000);
async function signIn(page,emailAddress=email,pass=password) {
  const launcher=page.locator("#authLauncher");
  await expect(launcher).toBeVisible();
  await launcher.click();
  await expect(page.getByRole("heading",{name:"Sign in to Arcspan"})).toBeVisible();
  await expect(page.locator("#storefront")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(launcher).toBeFocused();
  await expect(page.locator("#storefront")).toBeHidden();
  await launcher.click();
  await page.getByLabel("Email",{exact:true}).fill(emailAddress);
  await page.getByLabel("Password",{exact:true}).fill(pass);
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page.locator("#storefront")).toBeVisible({timeout:20000});
  await expect(page.locator("#syncAccount")).toHaveText(emailAddress);
  await expect(page.locator("#syncStatus")).toContainText(/Synchronized|Conflict detected/,{timeout:20000});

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
  await expect(page.locator("#syncPending")).toHaveText("0",{timeout:25000});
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
    if(await a.locator("#checkoutDialog").isVisible()) await a.getByRole("button",{name:"Close checkout",exact:true}).click();
    const baseline=9000+Date.now()%5000;
    await search(a,"travel pack");
    await price(a,baseline);
    await synced(a);

    await a.locator("#results").getByRole("button",{name:"View Travel Pack 4 28L"}).click();
    await choose(a,"Color","Olive");
    await a.getByRole("button",{name:"Specifications",exact:true}).click();
    await a.getByRole("button",{name:"Buy now",exact:true}).click();
    await choose(a,"Delivery option","Pickup preview");
    await a.getByRole("button",{name:"Review demo order"}).click();
    await expect(a.getByRole("button",{name:"Complete demo order"})).toBeVisible();
    await a.getByRole("button",{name:"Close checkout",exact:true}).click();
    await synced(a);

    await b.goto(url.href);
    await signIn(b);
    await expect(b.locator("#productTitle")).toHaveText("Travel Pack 4 28L");
    await expect(b.locator("#color option:checked")).toHaveText("Olive");
    await expect(b.locator("#specificationPanel")).toBeVisible();
    await b.locator("#cartToggle").click();
    await b.getByRole("button",{name:"Resume demo checkout",exact:true}).click();
    await expect(b.locator("#checkoutContent")).toContainText("Pickup preview");
    await expect(b.getByRole("button",{name:"Complete demo order"})).toBeVisible();
    await b.getByRole("button",{name:"Close checkout",exact:true}).click();
    if(process.env.STATESYNC_VERIFY_FIREFOX==="1") {
      const crossBrowser=await firefox.launch({executablePath:firefox.executablePath()});
      try {
        const c=await crossBrowser.newPage({viewport:{width:900,height:750}});
        await c.goto(url.href);
        await signIn(c);
        await expect(c.locator("#productTitle")).toHaveText("Travel Pack 4 28L");
        await expect(c.locator("#color option:checked")).toHaveText("Olive");
      } finally {await crossBrowser.close();}
    }

    await desktop.setOffline(true);
    await a.getByRole("button",{name:"Add to cart"}).click();
    await search(a,"travel pack");
    await price(a,baseline+100);
    await search(b,"travel pack");
    await price(b,baseline+200);
    await b.locator("#results").getByRole("button",{name:"View Travel Pack 4 35L"}).click();
    await b.getByRole("button",{name:"Add to cart"}).click();
    await synced(b);

    await desktop.setOffline(false);
    await expect(a.locator("#syncStatus")).toContainText("Conflict detected",{timeout:30000});
    await expect(a.locator("#syncPending")).toHaveText("0",{timeout:30000});
    await openStateSync(a);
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

    // Keep the search filters while browsing a shoe, then reopen the account on both devices.
    await search(b,"travel pack");
    const newMin = baseline + 300;
    await price(b,newMin);
    await b.locator("#departments").getByRole("button",{name:"Shoes",exact:true}).click();
    await expect(b.locator("#size option").nth(1)).toBeAttached();
    await choose(b,"Color",1);
    await choose(b,"Size",1);
    const title = await b.locator("#productTitle").textContent();
    const [color,size] = await Promise.all([b.locator("#color").inputValue(),b.locator("#size").inputValue()]);
    await b.getByRole("searchbox").fill("shoe shopping draft");
    await synced(b);
    await b.reload();
    await expect(b.locator("#productTitle")).toHaveText(title);
    await expect(b.locator("#color")).toHaveValue(color);
    await expect(b.locator("#size")).toHaveValue(size);
    await synced(b);
    await a.getByRole("button",{name:"Log out",exact:true}).click();
    await expect(a.getByRole("button",{name:"Sign in",exact:true})).toBeVisible();
    await signIn(a);
    await expect(a.locator("#productTitle")).toHaveText(title);
    await expect(a.locator("#color")).toHaveValue(color);
    await expect(a.locator("#size")).toHaveValue(size);
    await expect(a.getByRole("searchbox")).toHaveValue("shoe shopping draft");
    await a.locator("#cartToggle").click();
    await expect(a.locator("#cartItems")).toContainText("Travel Pack 4 28L");
    await a.getByRole("button",{name:"Close cart",exact:true}).click();
    await search(a,"travel pack");
    await expect(a.getByLabel("Min price (₹)",{exact:true})).toHaveValue(String(newMin));
    await openStateSync(a);
    await expect(a.locator("#syncOtherDevices")).not.toHaveText("0");
    await a.getByRole("button",{name:"Sign out",exact:true}).click();
    await expect(a.getByRole("button",{name:"Sign in",exact:true})).toBeVisible();
    await signIn(a,otherEmail,otherPassword);
    await expect(a.locator("#cartToggle")).toHaveAccessibleName("Cart (0)");
  } finally {await desktop.close();await mobile.close();await edge?.close();}
});

test("email code entry uses the sign-in and verification endpoints",async({page})=>{
  const requests=[];
  const reply=(route,body,status=200)=>route.fulfill({status,json:body,headers:{"access-control-allow-origin":"*"}});
  await page.route(/\/auth\/v1\/otp(?:\?|$)/,async route=>{
    requests.push({action:"send",data:route.request().postDataJSON()});
    await reply(route,{});
  });
  await page.route(/\/auth\/v1\/verify(?:\?|$)/,async route=>{
    requests.push({action:"verify",data:route.request().postDataJSON()});
    await reply(route,{code:"otp_expired",msg:"Test code expired"},403);
  });
  const address="shopper@example.com";
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.goto("/");
  await page.locator("#authLauncher").click();
  await page.getByRole("button",{name:"Use a sign-in code"}).click();
  await page.getByLabel("Email",{exact:true}).fill(address);
  await page.getByLabel("Email",{exact:true}).press("Enter");
  await expect(page.locator("canvas.email-particles")).toBeVisible();
  await expect(page.getByLabel("Email",{exact:true})).toHaveValue(address);
  await expect(page.locator("canvas.email-particles")).toHaveCount(0);
  await expect(page.locator("#authStatus")).toContainText("Check your email");
  await page.getByLabel("Email code",{exact:true}).fill("12ab3456");
  await expect(page.getByLabel("Email code",{exact:true})).toHaveValue("1234");
  await page.getByLabel("Email code",{exact:true}).fill("123456");
  await expect(page.locator("#emailCodeDisplay")).toHaveText("123456");
  await page.getByRole("button",{name:"Verify code",exact:true}).click();
  await expect(page.locator("#authStatus")).toContainText("Test code expired");
  expect(requests).toEqual([
    {action:"send",data:expect.objectContaining({email:address,create_user:false})},
    {action:"verify",data:expect.objectContaining({email:address,token:"123456",type:"email"})},
  ]);
  await expect(page.locator("#storefront")).toBeHidden();
});

async function simultaneousCartEdits(a,b,mutateA,mutateB) {
  const rpc=/\/rest\/v1\/rpc\/statesync_exchange(?:\?|$)/;
  const sideEffects=[];
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  const handler=async route=>{
    const op=route.request().postDataJSON()?.p_operation;
    const field=op?.fields?.find(entry=>entry.key.startsWith("cart."));
    if(!field) return route.continue();
    if(sideEffects.length>=2) return route.continue();
    const outcome={field};
    sideEffects.push(outcome);
    if(sideEffects.length===2) release();
    await gate;
    const reply=await route.fetch();
    outcome.status=reply.status();
    outcome.body=await reply.json();
    await route.fulfill({response:reply});
  };
  await a.route(rpc,handler);
  await b.route(rpc,handler);
  try {
    await Promise.all([mutateA(),mutateB()]);
    await expect.poll(()=>sideEffects.filter(result=>result.body).length,{timeout:10000}).toBe(2);
    expect(sideEffects.map(result=>result.status)).toEqual([200,200]);
    return sideEffects;
  } finally {
    release();
    await Promise.all([a.unroute(rpc,handler),b.unroute(rpc,handler)]);
  }
}

test("same account merges simultaneous edits on different cart lines and flags the same line",async({browser})=>{
  const desktop=await browser.newContext({viewport:{width:1440,height:900}});
  const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const first="ASUS Zenbook 14 OLED (UX3405MA)", second="Lenovo LOQ 15IRX9";
  const firstKey="cart.asus-zenbook-14-oled:0:", secondKey="cart.loq-15irx9:0:";
  const closeCart=page=>page.getByRole("button",{name:"Close cart",exact:true}).click();
  const openCart=page=>page.locator("#cartToggle").click();
  const remove=(page,name)=>page.getByRole("button",{name:"Remove "+name,exact:true}).click();
  const add=page=>page.getByRole("button",{name:"Add to cart",exact:true}).click();
  const showLaptop=(page,id)=>page.locator('#taskNav [data-product="'+id+'"]').click();
  const assertLine=(page,key,quantity)=>quantity===null
    ? expect(page.locator('#cartItems input[data-line="'+key.slice(5)+'"]')).toHaveCount(0)
    : expect(page.locator('#cartItems input[data-line="'+key.slice(5)+'"]')).toHaveValue(String(quantity));
  async function refreshCart(page) {
    await openStateSync(page);
    await page.locator("#syncNow").click();
    await synced(page);
    await page.getByRole("button",{name:"Close",exact:true}).click();
    await openCart(page);
  }
  try {
    const a=await desktop.newPage(),b=await mobile.newPage();
    const url=process.env.STATESYNC_TEST_URL||"http://127.0.0.1:4189/";
    await a.goto(url);await signIn(a);
    await openCart(a);
    for(const [name,key] of [[first,firstKey],[second,secondKey]]) {
      if(await a.locator('#cartItems input[data-line="'+key.slice(5)+'"]').count()) {
        await remove(a,name);
        await assertLine(a,key,null);
      }
    }
    await closeCart(a);
    await a.locator("#departments").getByRole("button",{name:"Laptops",exact:true}).click();
    await showLaptop(a,"loq-15irx9");
    await a.locator("#quantity").fill("1");
    await add(a);await synced(a);
    await showLaptop(a,"asus-zenbook-14-oled");
    await a.locator("#quantity").fill("1");
    await synced(a);
    await b.goto(url);await signIn(b);await openCart(b);
    await assertLine(b,secondKey,1);
    await assertLine(b,firstKey,null);

    const independent=await simultaneousCartEdits(a,b,()=>add(a),()=>remove(b,second));
    for(const {field,body} of independent) {
      expect(body.ack.accepted).toContain(field.key);
      expect(body.ack.conflicts).toEqual([]);
    }
    await synced(a);await synced(b);await closeCart(b);
    for(const page of [a,b]) {
      await refreshCart(page);
      await assertLine(page,firstKey,1);
      await assertLine(page,secondKey,null);
      if(page===a) await closeCart(page);
    }

    const overlap=await simultaneousCartEdits(a,b,()=>add(a),()=>remove(b,first));
    expect(overlap.map(({field})=>field.base)).toEqual([1,1]);
    const winner=overlap.find(result=>result.body.ack.accepted.includes(firstKey));
    const loser=overlap.find(result=>result.body.ack.conflicts.length===1);
    expect(winner).toBeDefined();
    expect(loser).toBeDefined();
    const conflict=loser.body.conflicts.find(row=>row.id===loser.body.ack.conflicts[0]);
    expect(conflict).toMatchObject({field:firstKey,base_value:1,local_value:loser.field.value,remote_value:winner.field.value});
    await synced(a);await synced(b);await closeCart(b);
    await openStateSync(a);
    await a.locator("#syncNow").click();
    await expect(a.locator("#syncStatus")).toContainText("Conflict detected");
    await a.locator("#conflictDetails summary").click();
    const row=a.locator("#conflictsList .sync-row").filter({has:a.getByText(firstKey,{exact:true})}).first();
    await row.getByRole("button",{name:"Keep cloud value"}).click();
    await expect(row).toHaveCount(0,{timeout:20000});
    await a.getByRole("button",{name:"Close",exact:true}).click();

    for(const page of [a,b]) {
      await refreshCart(page);await assertLine(page,firstKey,winner.field.value);
      if(page===b || winner.field.value===null) await closeCart(page);
    }
    if(winner.field.value!==null) {
      await remove(a,first);await assertLine(a,firstKey,null);await synced(a);
    }
    console.log("CONCURRENT_CART "+JSON.stringify({
      independent:{added:1,removed:true,conflicts:0},
      overlapping:{base:1,accepted:winner.field.value,rejected:loser.field.value,conflicts:1,resolved:true},
    }));
  } finally {await desktop.close();await mobile.close();}
});
