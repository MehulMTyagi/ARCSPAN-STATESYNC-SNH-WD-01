import { mountTearFooter } from "./components/tear-footer.ts";
import { mountGallery } from "./components/photo-gallery.ts";
import { mountCommandSearch, mountFeatureCards, mountReveal, mountTooltips } from "./components/interactions.ts";
import { mountDropdowns } from "./components/dropdowns.ts";
import { mountCodeDisplay, mountSmoothCaret, vanishEmail } from "./components/inputs.ts";
import { StateSync, defaultVariant, checkoutLines } from "./statesync-browser.mjs";
import { mountShoppingChat } from "./shopping-chat.mjs";
import { items, cartLines, initial, sku, parseSku, anchors, validValue } from "./statesync-state.mjs";

const sync = new StateSync(STATE_SYNC_CONFIG);
const el = id => document.getElementById(id);
const s = () => sync.state;
const current = () => items.get(s().nav.product);
const categories = {laptop:"Laptops",bag:"Bags",shoe:"Shoes",headphone:"Headphones",monitor:"Monitors"};
const money = value=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(value);
const html = value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[c]));
const path = file => file?.startsWith("./") ? "/"+file.slice(2) : "/img/"+file;
const date = value=>value?new Date(value).toLocaleString():"None yet";
const words = text=>String(text||"").toLowerCase().match(/[a-z0-9]+/g)||[];
const button = (text,attrs="")=>'<button type="button" '+attrs+'>'+html(text)+'</button>';
// Arrow reveal and settling motion adapted from Skiper UI Animated Icons 002.
const shoppingIcons={
  compare:'<path d="M8 8h11m-4-4 4 4-4 4M16 16H5m4-4-4 4 4 4"/><path class="compare-tail" d="M4 8h6M20 16h-6"/>',
  save:'<path d="M6 5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v15l-6-4-6 4z"/>'
};
const shoppingIcon=kind=>'<svg class="shopping-action-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shoppingIcons[kind]+'</svg>';
const shoppingAction=(text,kind,attrs)=>'<button type="button" class="motion-action icon-'+kind+'" '+attrs+'>'+shoppingIcon(kind)+'<span>'+html(text)+'</span></button>';
const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
let navigationAnimation;
let suppressScroll=false, scrollTimer, ready=false, checkoutNotice="", lastScrollKey="";
let lastTabSignature="", lastCarouselGroup=null, touchStart=null, signingIn=false;
let authNotice="", codeMode=false, codeEmail="", loginOpen=false;
let linkProduct=new URLSearchParams(location.search).get("product");

function notice(text) { el("shopNotice").textContent=text; el("shopNotice").hidden=!text; }
function options(select,list,selected) {
  const keys=Array.isArray(selected)?selected:[selected];
  select.innerHTML=list.map(([key,value])=>'<option value="'+html(key)+'"'+(keys.includes(key)?" selected":"")+">"+html(value)+"</option>").join("");
}
function focus(target) {
  if (!target) return;
  target.tabIndex=-1;
  target.focus({preventScroll:true});
}
function revealView(section) {
  navigationAnimation?.cancel();
  if(!reducedMotion.matches) navigationAnimation=section.animate([
    {opacity:.64,transform:"translateY(5px)"},{opacity:1,transform:"none"}
  ],{duration:240,easing:"cubic-bezier(.22,.65,.3,1)"});
}
function facts(p) {
  return Object.entries({Brand:p.brand,"Best for":p.use||p.design,Processor:p.cpu,Graphics:p.gpu,Memory:p.ram&&p.ram+" GB",
    Storage:p.ssd&&p.ssd+" GB",Display:p.screen,"Battery capacity":p.battery,Weight:p.weight,Ports:p.ports,
    Capacity:p.capacity&&p.capacity+" L","Laptop fit":p.sleeve,Pockets:p.pockets,Dimensions:p.dimensions,
    Material:p.material,Fit:p.fit,Wireless:p.wireless,...p.details}).filter(([,value])=>value);
}
function specList(list) {
  return '<dl class="spec-list">'+list.map(([key,value])=>"<div><dt>"+html(key)+"</dt><dd>"+html(value)+"</dd></div>").join("")+"</dl>";
}
function resultList(state) {
  const search=words(state.query);
  const list=[...items.values()].filter(p=>{
    const corpus=words([p.name,p.brand,p.use,p.design,p.take,p.cpu,p.gpu,categories[p.group]].join(" "));
    return search.every(word=>corpus.some(token=>token.includes(word)||word.length>3&&word.endsWith("s")&&token.includes(word.slice(0,-1)))) &&
      (!state.nav.department||p.group===state.nav.department) &&
      (!state["filter.groups"].length||state["filter.groups"].includes(p.group)) &&
      (!state["filter.brands"].length||state["filter.brands"].includes(p.brand)) &&
      (state["filter.min"]==null||p.price>=state["filter.min"]) && (state["filter.max"]==null||p.price<=state["filter.max"]) &&
      (state["filter.ram"]==null||(p.ram||0)>=state["filter.ram"]) && (state["filter.capacity"]==null||(p.capacity||0)>=state["filter.capacity"]) &&
      (!state["filter.use"]||p.use===state["filter.use"]);
  });
  const sorts={"price-up":(a,b)=>a.price-b.price,"price-down":(a,b)=>b.price-a.price,name:(a,b)=>a.name.localeCompare(b.name)};
  return sorts[state["filter.sort"]]?list.sort(sorts[state["filter.sort"]]):list;
}
function card(p) {
  return '<article class="card">'+
    '<button class="card-media" data-product="'+html(p.id)+'" aria-label="View '+html(p.name)+'"><img src="'+html(path(p.img))+'" alt="" loading="lazy"></button>'+
    '<div class="card-copy"><small>'+html(p.brand||categories[p.group])+' <span>· '+html(categories[p.group])+'</span></small><h3>'+html(p.name)+'</h3><p>'+html(money(p.price))+
    '</p><div class="actions">'+shoppingAction("Compare","compare",'data-compare="'+html(p.id)+'" aria-pressed="'+s().compare.includes(p.id)+'"')+
    shoppingAction(s().shortlist.includes(p.id)?"Saved":"Shortlist","save",'data-save="'+html(p.id)+'" aria-pressed="'+s().shortlist.includes(p.id)+'"')+'</div></div></article>';
}
function renderFilters(state) {
  const form=el("filterForm");
  if(form.contains(document.activeElement)) return;
  for(const key of ["min","max","ram","capacity","sort"]) form.elements.namedItem(key).value=state["filter."+key]??"";
  const values=field=>[...new Set([...items.values()].map(p=>p[field]).filter(Boolean))].sort().map(v=>[v,v]);
  options(form.elements.namedItem("brands"),values("brand"),state["filter.brands"]);
  options(form.elements.namedItem("groups"),Object.entries(categories),state["filter.groups"]);
  options(form.elements.namedItem("use"),[["","Any"],...values("use")],state["filter.use"]);
  el("filters").open=state["filter.open"];
}
function renderCatalog(state) {
  const list=resultList(state), count=Math.max(1,Math.ceil(list.length/8)), page=Math.min(count,state["filter.page"]);
  el("catalogTitle").textContent=state.query ? 'Results for "'+state.query+'"' : categories[state.nav.department]||"All products";
  el("resultsCount").textContent=list.length ? list.length+" products · Page "+page+" of "+count : "No products match. Try a different search or filter.";
  el("results").innerHTML=list.length?list.slice((page-1)*8,page*8).map(card).join(""):'<div class="results-empty"><strong>No matching products</strong><p>Try a different search or clear the active filters.</p><button type="button" class="motion-action" data-action="clear-filters">Clear filters</button></div>';
  el("pages").innerHTML=count===1?"":Array.from({length:count},(_,i)=>button(i+1,'data-page="'+(i+1)+'" '+(page===i+1?'aria-current="page" disabled':""))).join("");
  renderFilters(state);
}
function pick(p,description=p.take||p.design||p.brand) {
  return '<button type="button" class="storePick" data-product="'+html(p.id)+'"><span class="pickMedia '+p.group+
    '"><img alt="" loading="lazy" src="'+html(path(p.img))+'"></span><span class="pickText"><span class="pickCategory">'+
    html(categories[p.group])+'</span><strong>'+html(p.name)+'</strong><span>'+html(description)+'</span></span><span class="pick-arrow interactive-arrow" aria-hidden="true"><i></i></span></button>';
}
function renderGuide(p) {
  const guide=el("departmentGuide");
  if(guide.dataset.product===String(p.id)) return;
  guide.dataset.product=p.id;
  const collection=[...items.values()].filter(item=>item.group===p.group && item.id!==p.id);
  const alternatives=collection.slice(0,5);
  if(p.group==="bag" && alternatives.length) {
    const target=p.capacity<22?28:16;
    const nearby=[...collection].sort((a,b)=>Math.abs(a.capacity-target)-Math.abs(b.capacity-target))[0];
    if(nearby) alternatives.splice(0,alternatives.length,nearby,...collection.filter(item=>item.id!==nearby.id).slice(0,4));
  }
  const title="Explore more "+categories[p.group].toLowerCase();
  const packing=p.group==="bag" && p.packing?.length
    ? '<details class="gallery-packing"><summary>What fits in '+html(p.name)+'</summary><ul class="packingList">'+p.packing.map(item=>'<li>'+html(item)+'</li>').join("")+'</ul></details>'
    : "";
  guide.innerHTML='<div class="guideWrap photo-guide"><h2>'+html(title)+'</h2>'+packing+
    '<div class="gallery-scroll"><div class="gallery-track">'+alternatives.map((item,index)=>{
      const shift=(alternatives.length-1)/2-index;
      return '<button class="gallery-photo" type="button" data-product="'+html(item.id)+'" aria-label="View '+html(item.name)+
        '" style="--gallery-i:'+index+';--gallery-shift:'+shift+';--gallery-tilt:'+[-5,3,-2,4,-3][index]+
        'deg"><span class="gallery-image"><img alt="" loading="lazy" draggable="false" src="'+html(path(item.img))+'"></span><span class="gallery-name">'+html(item.name)+'</span></button>';
    }).join("")+'</div></div></div>';
  refreshGallery();
}
function carouselBuy(item) {
  const action=el("productDetailsSection").querySelector(".uiverse-buy").cloneNode(true);
  action.className="buyButton uiverse-buy hero-buy";
  action.setAttribute("aria-label","Buy "+item.name+" now");
  action.dataset.price=money(item.price);
  return action.outerHTML;
}
function renderCarousel(p,img) {
  const names=el("taskNav"), track=el("sliderTrack");
  const collection=[...items.values()].filter(item=>item.group===p.group);
  if(lastCarouselGroup!==p.group) {
    names.innerHTML=collection.map(item=>button(item.name,'class="menuItem" data-product="'+html(item.id)+'"')).join("");
    track.innerHTML=collection.map(item=>'<div class="sliderItem addedSlide" aria-hidden="true" inert>'+
      '<div class="slide-visual"><div class="sliderBg" aria-hidden="true"></div><img class="sliderImg" src="'+html(path(item.img))+
      '" alt="'+html(item.name)+'" loading="lazy"></div><div class="slide-info"><h1 class="sliderTitle">'+html(item.name)+'</h1><h2 class="sliderPrice">'+html(money(item.price))+
      '</h2>'+carouselBuy(item)+'</div></div>').join("");
    track.style.transitionDuration="0s";
    lastCarouselGroup=p.group;
  }
  const index=collection.findIndex(item=>item.id===p.id);
  [...track.children].forEach((slide,position)=>{
    const selected=position===index;
    slide.inert=!selected;
    slide.setAttribute("aria-hidden",String(!selected));
    const heading=slide.querySelector(".sliderTitle"), image=slide.querySelector(".sliderImg");
    heading.id=selected?"productTitle":"";
    image.id=selected?"productImage":"";
    if(selected) { image.src=img; image.loading="eager"; }
    names.children[position].setAttribute("aria-pressed",String(selected));
  });
  track.style.transform="translateX("+(-index*100)+"%)";
  if(track.style.transitionDuration) { track.getBoundingClientRect(); track.style.transitionDuration=""; }
  const chosen=names.children[index];
  if(chosen){
    const name=chosen.getBoundingClientRect(), row=names.getBoundingClientRect();
    if(name.left<row.left || name.right>row.right) names.scrollLeft+=name.left-row.left-12;
  }
}
function renderProduct(state,p) {
  const variant=defaultVariant(p,state);
  const img=path(p.variants?.[variant.color] || p.img);
  renderCarousel(p,img);
  el("detailImage").src=img;
  el("detailImage").alt=p.name;
  el("detailTitle").textContent=p.name;
  el("productDetailsSection").querySelector(".uiverse-buy").dataset.price=money(p.price);
  el("detailPrice").textContent=money(p.price);
  el("productDescription").textContent=p.take||[p.brand,p.design].filter(Boolean).join(" · ");
  el("departmentGuide").dataset.department=p.group;
  renderGuide(p);
  const rows=facts(p);
  const summary={laptop:["Processor","Memory","Storage","Battery capacity"],bag:["Capacity","Laptop fit","Best for","Material"],
    shoe:["Brand","Size scale","Fit","Best for"],headphone:["Brand","Noise cancellation","Playback with ANC","Connectivity"],
    monitor:["Brand","Resolution","Max refresh rate","Panel"]}[p.group];
  const indexed=new Map(rows);
  if(p.sizes?.length) indexed.set("Size scale",(p.sizeSystem||"")+" "+p.sizes[0]+"–"+p.sizes.at(-1));
  const selected=summary.filter(key=>indexed.has(key));
  const featured=[...selected,...rows.map(([key])=>key).filter(key=>!selected.includes(key))].slice(0,4).map(key=>[key,indexed.get(key)]);
  const highlights=el("productHighlights");
  if(highlights.dataset.product!==String(p.id)) {
    highlights.dataset.product=p.id;
    highlights.innerHTML=featured.map(([key,value],index)=>'<article class="feature" data-feature-index="'+index+'"><button type="button" class="feature-select" aria-pressed="'+(index===0)+'"><span class="featureGlyph" aria-hidden="true">'+
      ["▣","↔","◇","▤"][index]+'</span><span class="featureText"><span class="featureTitle">'+html(key)+'</span><span class="featureDesc">'+html(value)+
      '</span></span><span class="featureExpand" aria-hidden="true">•••</span></button><button type="button" class="feature-specs" data-action="view-specifications"'+
      (index===0?'':' hidden')+'>Full specifications <span aria-hidden="true">↗</span></button></article>').join("");
    refreshFeatures();
  }
  el("overview").innerHTML=specList(featured);
  el("facts").innerHTML=specList(rows);
  el("specAccordion").open=state.nav.open;
  el("overview").hidden=state.nav.tab!=="overview";
  el("specificationPanel").hidden=state.nav.tab!=="specifications";
  document.querySelectorAll("[data-tab]").forEach(node=>node.setAttribute("aria-pressed",String(node.dataset.tab===state.nav.tab)));
  el("source").innerHTML=p.source&&/^https:\/\//.test(p.source)?'<a target="_blank" rel="noopener noreferrer" href="'+html(p.source)+'">'+html(p.sourceLabel||"Manufacturer specifications")+"</a>":"";
  const colors=p.colorLabels||p.colors||[], sizes=p.sizesByColor?.[p.colors?.[variant.color]]||p.sizes||[];
  el("colorLabel").hidden=!colors.length; el("sizeLabel").hidden=!sizes.length;
  options(el("color"),colors.map((value,i)=>[String(i),value]),String(variant.color));
  options(el("size"),sizes.map(value=>[String(value),(p.sizeSystem||"")+" "+value]),variant.size);
  if(document.activeElement!==el("quantity")) el("quantity").value=variant.quantity;
  const photos=el("imageChoices"), focusedColor=photos.contains(document.activeElement)?document.activeElement.dataset.photoColor:null;
  photos.hidden=(p.variants?.length||0)<2;
  photos.innerHTML=(p.variants||[]).map((_,i)=>button(colors[i]||"Photo "+(i+1),
    'data-photo-color="'+i+'" aria-pressed="'+(i===variant.color)+'"')).join("");
  if(focusedColor!==null) photos.querySelector('[data-photo-color="'+focusedColor+'"]')?.focus({preventScroll:true});
  const compared=state.compare.includes(p.id), saved=state.shortlist.includes(p.id);
  el("compareCurrent").setAttribute("aria-pressed",String(compared));
  el("compareCurrent").lastElementChild.textContent=compared?"Remove comparison":"Add to comparison";
  el("shortlistCurrent").setAttribute("aria-pressed",String(saved));
  el("shortlistCurrent").lastElementChild.textContent=saved?"Remove from shortlist":"Save to shortlist";
}
function renderCompare(state) {
  const list=state.compare.map(id=>items.get(id)).filter(Boolean);
  options(el("comparePicker"),[["","Choose a product"],...[...items.values()].filter(p=>!state.compare.includes(p.id)).map(p=>[p.id,p.name])],"");
  const values=list.map(p=>new Map([["Demo price",money(p.price)],...facts(p)]));
  const keys=new Set(values.flatMap(map=>[...map.keys()]));
  el("comparisonTable").innerHTML=list.length?'<div class="table-scroll" tabindex="0"><table><thead><tr><th scope="col">Specification</th>'+
    list.map(p=>'<th scope="col">'+button(p.name,'data-product="'+html(p.id)+'"')+" "+button("Remove",'data-compare="'+html(p.id)+'" aria-label="Remove '+html(p.name)+'"')+"</th>").join("")+
    "</tr></thead><tbody>"+[...keys].map(key=>'<tr><th scope="row">'+html(key)+"</th>"+
    values.map(map=>"<td>"+html(map.get(key)||"—")+"</td>").join("")+"</tr>").join("")+"</tbody></table></div>":"<p>Add products to compare their specs side by side.</p>";
}
function renderCart() {
  const list=cartLines(s());
  const quantity=list.reduce((sum,item)=>sum+item.quantity,0);
  const cartToggle=el("cartToggle");
  cartToggle.dataset.quantity=String(quantity);
  cartToggle.setAttribute("aria-label","Cart ("+quantity+")");
  if(!el("cartItems").contains(document.activeElement)) el("cartItems").innerHTML=list.map(({key,quantity,product,color,size})=>{
    const variant=[product.colorLabels?.[color]||product.colors?.[color],size&&[product.sizeSystem,size].filter(Boolean).join(" ")].filter(Boolean).join(" · ");
    return '<article class="cart-row"><div class="cart-image"><img alt="" src="'+html(path(product.variants?.[color]||product.img))+'"></div>'+
      '<div class="cart-item"><h3>'+html(product.name)+'</h3>'+(variant?'<p>'+html(variant)+'</p>':'')+
      '<div class="cart-item-controls"><label>Quantity<input type="number" min="1" max="99" value="'+quantity+'" data-line="'+html(key)+'"></label>'+
      button("Remove",'data-remove="'+html(key)+'" aria-label="Remove '+html(product.name)+'"')+'</div></div>'+
      '<strong class="cart-line-total">'+html(money(product.price*quantity))+'</strong></article>';
  }).join("")||'<p class="empty-cart">Your cart is empty.</p>';
  el("cartTotal").textContent="Demo total "+money(list.reduce((sum,line)=>sum+line.product.price*line.quantity,0));
  el("checkoutStart").disabled=!list.length&&!s().checkout;
  el("checkoutStart").textContent=s().checkout?"Resume demo checkout":"Start demo checkout";
}
function renderCheckout() {
  const checkout=s().checkout, content=el("checkoutContent");
  if(!checkout) {
    if(checkoutNotice) content.textContent=checkoutNotice;
    else if(el("checkoutDialog").open) el("checkoutDialog").close();
    return;
  }
  if(content.contains(document.activeElement)&&(document.activeElement===el("delivery")||document.activeElement.closest(".morph-select"))) return;
  const lines=Object.entries(checkout.lines);
  const total=lines.reduce((sum,[key,n])=>sum+(parseSku(key)?.product.price||0)*n,0);
  const base="<p>Demo total "+html(money(total))+"</p>";
  content.innerHTML=checkout.stage==="delivery"?base+
    '<label>Delivery option<select id="delivery"><option value="standard">Standard delivery preview</option><option value="pickup">Pickup preview</option></select></label><p>'+
      button("Review demo order",'data-action="review"')+"</p>":
    base+"<ul>"+lines.map(([key,n])=>"<li>"+html(parseSku(key)?.product.name)+" × "+n+"</li>").join("")+
    '</ul><p>'+html(checkout.delivery==="pickup"?"Pickup preview":"Standard delivery preview")+'</p><div class="actions">'+
    button("Edit delivery",'data-action="edit-checkout"')+button("Complete demo order",'data-action="complete" class="primary"'+
      (!navigator.onLine||sync.record.queue.some(op=>op.complete===checkout.id)?" disabled":""))+"</div>";
  if(el("delivery")) el("delivery").value=checkout.delivery;
  refreshDropdowns(content);
}
function status() {
  if(!sync.db) return "Local storage unavailable";
  if(!navigator.onLine) return "Offline — changes saved locally";
  if(sync.status==="Synchronization failed") return sync.status;
  if(sync.inFlight) return "Synchronizing";
  if(sync.record.cloud?.conflicts?.length) return "Conflict detected";
  if(sync.record.queue.length) return "Pending synchronization";
  if(sync.account&&sync.record.lastSync) return "Synchronized";
  return sync.account?sync.status:"Saved on this device";
}
function historyRows() {
  return [...sync.record.history.map(row=>({...row,source:"history"})),
    ...(sync.record.cloud?.history||[]).map(row=>({id:"cloud-"+row.version,reason:row.reason,at:row.created_at,state:row.snapshot,source:"history"}))]
    .sort((a,b)=>String(b.at).localeCompare(String(a.at))).slice(0,20);
}
function describeOffer(offer) {
  if(!offer) return "";
  const state=offer.state;
  return [offer.device?offer.device.browser+" on "+offer.device.platform:offer.source==="local"?"This browser":"Previous device",date(offer.at),
    state.query&&"Search: "+state.query,items.get(state.nav?.product)?.name,"Cart: "+cartLines(state).reduce((sum,line)=>sum+line.quantity,0),
    state.checkout?(state.checkout.stage==="review"?"Order review":"Delivery selection"):"Browsing"].filter(Boolean).join(" · ");
}
function latestRecovery() {
  if (sync.offer) return sync.offer;
  return sync.hasSession(s()) && sync.record.updatedAt
    ? {source:"local",state:s(),at:sync.record.updatedAt} : null;
}
function setText(id,value) {
  const node=el(id);
  if(node.textContent!==value) node.textContent=value;
}
function manager() {
  const cloud=sync.record.cloud, info=sync.describe(), label=status();
  el("connection").hidden=navigator.onLine;
  el("connection").textContent="Offline. You are browsing the cached demo catalog.";
  const recovery=latestRecovery(), history=historyRows(), devices=cloud?.devices||[];
  el("syncToggle").setAttribute("aria-label","StateSync. "+label);
  const tone=!navigator.onLine?"offline":label==="Synchronized"?"ready":
    label==="Synchronization failed"||label==="Conflict detected"?"attention":"pending";
  el("syncIndicator").dataset.state=tone;
  el("syncStatus").dataset.state=tone;
  setText("syncStatus",label);
  setText("syncConnection",navigator.onLine?"Online":"Offline");
  setText("syncDevice",info.platform+" · This device");
  setText("syncBrowser",info.browser);
  setText("syncLast",date(sync.record.lastSync));
  setText("syncPending",String(sync.record.queue.length));
  setText("syncConflicts",String(cloud?.conflicts?.length||0));
  setText("syncOtherDevices",String(devices.filter(device=>device.device_id!==sync.device).length));
  setText("syncAccount",sync.account?.email||"");
  setText("syncError",sync.lastError);
  setText("syncRecoveryCount","("+((recovery?1:0)+history.length)+")");
  setText("syncRecoverySummary",recovery?describeOffer(recovery):"No saved shopping session yet.");
  el("cloudActions").hidden=!sync.account;
  el("syncNow").disabled=!navigator.onLine||sync.inFlight;
  el("syncRetry").hidden=label!=="Synchronization failed";
  el("syncRetry").disabled=el("syncNow").disabled;
  el("syncResume").hidden=!recovery;
  el("syncResume").disabled=Boolean(sync.record.queue.length&&recovery?.source==="cloud");
  el("largeText").checked=s().appearance;
  if(!["deviceList","historyList","conflictsList"].some(id=>el(id).contains(document.activeElement))) {
    el("deviceList").innerHTML=devices.map(d=>'<p class="sync-row">'+html(d.browser+" on "+d.platform+
      (d.device_id===sync.device?" (this device)":"")+" · Last active "+date(d.seen_at))+"</p>").join("")||(sync.account?"<p>No devices reported yet.</p>":"<p>Sign in to see registered devices.</p>");
    el("historyList").innerHTML=history.map(row=>'<div class="sync-row section-bar"><span>'+html(row.reason+" · "+date(row.at))+
      "</span>"+button("Restore browsing state",'data-history="'+html(row.id)+'"')+"</div>").join("")||"<p>No recoverable history yet.</p>";
    el("conflictsList").innerHTML=(cloud?.conflicts||[]).map(c=>'<div class="sync-row"><strong>'+html(c.field)+'</strong><p>This device: '+
      html(JSON.stringify(c.local_value))+'</p><p>Cloud: '+html(JSON.stringify(c.remote_value))+'</p><div class="actions">'+
      button("Use this change",'data-conflict="'+html(c.id)+'" data-choice="local"')+
      button("Keep cloud value",'data-conflict="'+html(c.id)+'" data-choice="remote"')+"</div></div>").join("")||"<p>No unresolved conflicts.</p>";
  }
  const allowed=Boolean(sync.account && new URLSearchParams(location.search).get("demo")==="1" &&
    (!STATE_SYNC_CONFIG.inspectOwner || STATE_SYNC_CONFIG.inspectOwner===sync.account.id));
  el("inspector").hidden=!allowed;
  el("inspectorData").textContent=allowed?JSON.stringify(info,null,2):"";
}
function access() {
  const storefront=el("storefront"), form=el("authForm"), account=sync.account;
  const launch=ready && Boolean(account) && (!sync.restoreOnSync || !navigator.onLine || sync.record.updatedAt || sync.lastError);
  const allowBrowse=Boolean(launch || (STATE_SYNC_GUEST_TEST && ready && !account));
  const wasOpen=!storefront.hidden, wasFormOpen=!form.hidden;
  const waitingForSignIn=ready && !account;
  const collapsed=waitingForSignIn && !loginOpen;
  el("walletLogin").dataset.expanded=String(!collapsed);
  el("authLauncher").setAttribute("aria-expanded",String(!collapsed));
  el("authWelcome").hidden=!collapsed;
  el("authLauncher").hidden=!collapsed;
  el("authLoader").hidden=waitingForSignIn;
  el("authPane").hidden=!waitingForSignIn||collapsed;
  el("authBack").hidden=!waitingForSignIn;
  el("headerLogout").hidden=!account;
  el("headerLogout").disabled=sync.signingOut;
  storefront.hidden=!allowBrowse;
  storefront.inert=!allowBrowse;
  el("accessScreen").hidden=allowBrowse;
  form.hidden=!waitingForSignIn||collapsed;
  if(!allowBrowse) {
    const message=!ready?"Checking your session…":account?"Restoring your shopping session…":
      authNotice||(!navigator.onLine?"Connect to the internet to sign in.":!sync.client?"Sign-in is unavailable on this deployment.":"");
    setText("authStatus",message);
    if(!waitingForSignIn) setText("authLoaderStatus",message);
    for(const control of form.querySelectorAll("button")) control.disabled=signingIn||sync.signingOut||!navigator.onLine||!sync.client;
    if(wasOpen && collapsed) el("authLauncher").focus({preventScroll:true});
    else if(!wasFormOpen&&!form.hidden) form.elements.namedItem("email").focus({preventScroll:true});
  } else if(!wasOpen && !STATE_SYNC_GUEST_TEST) {
    if(ready) scrollToAnchor(s().nav.anchor,s().nav.offset);
    focus(el("product").hidden?el("headerLogout"):el("detailTitle"));
  }
}
function draw(reason) {
  access();
  const state=s(), nav=state.nav;
  if(reason==="silent") {if(el("syncDialog").open)manager();return;}
  if(reason!=="status"&&reason!=="sync") {
    document.body.classList.toggle("large",state.appearance);
    if(document.activeElement!==el("searchInput")||["restore","cleared","loaded"].includes(reason)) el("searchInput").value=state.draft;
    el("home").hidden=nav.route!=="home";
    el("catalog").hidden=nav.route!=="browse"&&!(nav.route==="product"&&!current());
    el("product").hidden=nav.route!=="product"||!current();
    el("comparison").hidden=nav.route!=="compare";
    if(!el("catalog").hidden) renderCatalog(state);
    if(!el("product").hidden) renderProduct(state,current());
    if(!el("comparison").hidden) renderCompare(state);
    el("compareLink").textContent="Compare ("+state.compare.length+")";
    el("shortlistLink").textContent="Shortlist ("+state.shortlist.length+")";
    document.querySelectorAll("#departments button").forEach(node=>node.setAttribute("aria-pressed",String(node.dataset.department===nav.department)));
  }
  renderCart();
  if(el("checkoutDialog").open) renderCheckout();
  manager();
  refreshDropdowns();
}
function dialog(id) {
  for(const item of document.querySelectorAll("dialog[open]")) if(item.id!==id) item.close();
  if(!el(id).open) el(id).showModal();
}
function scrollToAnchor(name,offset=0) {
  const target=anchors.includes(name)?el(name):el("shop");
  if(!target?.getClientRects().length) return;
  suppressScroll=true;
  scrollTo({top:Math.max(0,target.getBoundingClientRect().top+scrollY+offset),behavior:"instant"});
  setTimeout(()=>{suppressScroll=false;},220);
}
async function navigate(route,department=s().nav.department,product=null,clear=false,{anchor:landing,stay=false}={}) {
  const anchor=landing||(route==="browse"?"catalog":route==="compare"?"comparison":route==="product"?"product":"shop");
  const nav={...initial().nav,route,department,product,previous:s().nav.product||s().nav.previous,
    anchor:stay?s().nav.anchor:anchor,offset:stay?s().nav.offset:0};
  if(product) nav.image=defaultVariant(items.get(product),s()).color;
  const clean=clear?Object.fromEntries(Object.entries(initial()).filter(([key])=>key.startsWith("filter.")||["query","draft"].includes(key))):{};
  await sync.change({...clean,nav},product?"Product viewed":route==="compare"?"Comparison opened":"Department opened",{immediate:true});
  if(stay) return;
  scrollToAnchor(anchor);
  focus(el(route==="product"?"productTitle":route==="compare"?"comparisonTitle":route==="browse"?"catalogTitle":"shop"));
  revealView(el(route==="browse"?"catalog":route==="compare"?"comparison":route));
}
function recordScroll() {
  if(suppressScroll||!ready||document.querySelector("dialog[open]")) return;
  const nav=s().nav, candidates=anchors.map(el).filter(node=>node.getClientRects().length);
  const anchor=candidates.filter(node=>node.getBoundingClientRect().top<=120).at(-1)||candidates[0];
  if(!anchor) return;
  const offset=Math.max(-4000,Math.min(4000,Math.round(-anchor.getBoundingClientRect().top)));
  const key=[nav.route,nav.product,anchor.id,Math.round(offset/32)].join("|");
  if(key===lastScrollKey) return;
  lastScrollKey=key;
  sync.change({nav:{...nav,anchor:anchor.id,offset}},"Scroll position",{expectedNav:nav});
}
addEventListener("scroll",()=>{clearTimeout(scrollTimer);scrollTimer=setTimeout(recordScroll,320);},{passive:true});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")recordScroll();});
sync.addEventListener("change",event=>{
  const reason=event.detail, nav=s().nav;
  if(reason==="cleared") {
    ready=false;
    for(const id of ["cartDialog","checkoutDialog","shortlistDialog","syncDialog"]) if(el(id).open) el(id).close();
    closeSearch();
    if(!el("shopChat").hidden) el("shopChatClose").click();
    resetShoppingChat();
    el("shopChatLog").replaceChildren();
    el("shopChatInput").value="";
  }
  if(reason==="loaded") { ready=true; el("storeMain").setAttribute("aria-busy","false"); }
  if(reason==="completed"||reason==="sync"&&sync.record.receipt?.demoTotal!=null&&!s().checkout) checkoutNotice="Demo order complete. No payment was collected.";
  draw(reason);
  if(reason==="restore"||reason==="loaded") scrollToAnchor(nav.anchor,nav.offset);
  if(["local","restore","loaded"].includes(reason)) {
    const signature=[nav.route,nav.department,nav.product].join("|");
    if(signature!==lastTabSignature) {
      lastTabSignature=signature;
      const url=new URL(location.href);
      if(nav.route==="home") url.searchParams.delete("view"); else url.searchParams.set("view",nav.route);
      if(nav.product) url.searchParams.set("product",nav.product); else url.searchParams.delete("product");
      history.replaceState(null,"",url);
    }
  }
  if(linkProduct && ready && !el("storefront").inert && (reason==="loaded"||reason==="status"||reason==="restore")) {
    const linked=items.get(linkProduct);
    linkProduct=null;
    if(linked&&nav.route==="home"&&!sync.record.updatedAt) navigate("product",linked.group,linked.id);
  }
});
function variantSelection(color=Number(el("color").value)||0) {
  const p=current(), entered=el("size").value;
  const sizes=p.sizesByColor?.[p.colors?.[color]]||p.sizes||[];
  const size=sizes.length?String(sizes.find(n=>String(n)===entered)??sizes[0]):"";
  return {color,size,quantity:Math.min(99,Math.max(1,Math.round(Number(el("quantity").value)||1)))};
}
async function toggle(field,id,max) {
  if(!items.has(id)) return;
  const list=s()[field];
  if(!list.includes(id)&&list.length>=max) { notice("Remove an item before adding another."); return; }
  await sync.change({[field]:list.includes(id)?list.filter(value=>value!==id):[...list,id]},field==="compare"?"Comparison updated":"Shortlist updated",{immediate:true});
  if(el("shortlistDialog").open) shortlist();
}
function shortlist() {
  const state=s(), list=el("shortlistItems");
  const saved=state.shortlist.map(id=>items.get(id)).filter(Boolean);
  setText("shortlistCount",saved.length+(saved.length===1?" saved product":" saved products"));
  el("shortlistCompare").hidden=!state.compare.length;
  const signature=JSON.stringify([state.shortlist,state.compare]);
  if(list.dataset.signature===signature) return;
  list.dataset.signature=signature;
  const active=document.activeElement;
  const restoreFocus=list.contains(active);
  const key=active?.dataset.focusKey;
  list.innerHTML=saved.length?saved.map(p=>{
    const compared=state.compare.includes(p.id);
    return '<article class="shortlist-card"><button class="shortlist-image" type="button" data-product="'+html(p.id)+
      '" data-focus-key="'+html(p.id)+'-view" aria-label="View '+html(p.name)+'"><img src="'+html(path(p.img))+'" alt="" loading="lazy"></button>'+
      '<div class="shortlist-copy"><small>'+html(categories[p.group])+'</small><h3>'+html(p.name)+
      '</h3><strong>'+html(money(p.price))+'</strong><div class="actions">'+
      shoppingAction("Compare","compare",'data-compare="'+html(p.id)+'" aria-label="Compare '+html(p.name)+'" aria-pressed="'+compared+'" data-focus-key="'+html(p.id)+'-compare"')+
      button("Remove",'class="shortlist-remove" data-save="'+html(p.id)+'" aria-label="Remove '+html(p.name)+' from shortlist" data-focus-key="'+html(p.id)+'-remove"')+'</div></div></article>';
  }).join(""):'<div class="shortlist-empty"><svg aria-hidden="true" viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M6 4h12v16l-6-4-6 4z"/></svg>'+
    '<h3>No saved products yet</h3><p>Save products as you browse to find them here later.</p>'+
    button("Continue browsing",'class="primary motion-action" data-action="shortlist-browse"')+'</div>';
  if(restoreFocus) {
    const next=[...list.querySelectorAll("button")].find(node=>node.dataset.focusKey===key)||list.querySelector("button");
    next?.focus({preventScroll:true});
  }
}
async function checkoutStart(p) {
  const lines=checkoutLines(p,s());
  if(!Object.keys(lines).length) return;
  checkoutNotice="";
  await sync.change({checkout:{id:crypto.randomUUID(),stage:"delivery",delivery:"standard",lines}},"Checkout started",{immediate:true});
  renderCheckout();
  dialog("checkoutDialog");
}
async function recover(offer,show=true) {
  if(!offer) return;
  if(el("syncDialog").open) el("syncDialog").close();
  await sync.resume(offer);
  if(show&&s().checkout) {checkoutNotice="";renderCheckout();dialog("checkoutDialog");}
  notice("Shopping session restored.");
}
function nextProduct(direction) {
  const p=current();
  if(!p) return;
  const group=[...items.values()].filter(item=>item.group===p.group);
  const next=group[group.findIndex(item=>item.id===p.id)+direction];
  if(next) navigate("product",p.group,next.id,false,{stay:true});
}
el("productHero").addEventListener("keydown",event=>{
  if(!["ArrowLeft","ArrowRight"].includes(event.key)) return;
  event.preventDefault();
  nextProduct(event.key==="ArrowRight"?1:-1);
});
el("productHero").addEventListener("touchstart",event=>{
  touchStart=event.touches.length===1?event.touches[0]:null;
},{passive:true});
el("productHero").addEventListener("touchend",event=>{
  if(!touchStart) return;
  const dx=event.changedTouches[0].clientX-touchStart.clientX;
  const dy=event.changedTouches[0].clientY-touchStart.clientY;
  touchStart=null;
  if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4) nextProduct(dx<0?1:-1);
},{passive:true});
el("searchInput").addEventListener("input",event=>sync.change({draft:event.target.value},"Search draft"));
async function browseQuery(query) {
  if(!validValue("query",query)) {notice("Search text contains unsupported characters or private information.");return;}
  await sync.change({query,draft:query,"filter.page":1,nav:{...initial().nav,route:"browse",anchor:"catalog"}},"Search performed",{immediate:true});
  scrollToAnchor("catalog"); focus(el("catalogTitle"));
  revealView(el("catalog"));
}
el("searchForm").addEventListener("submit",event=>{
  event.preventDefault();
  browseQuery(el("searchInput").value.trim());
});
el("filterForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const data=new FormData(event.target), number=key=>data.get(key)===""?null:Number(data.get(key));
  const min=number("min"), max=number("max");
  if(min!==null&&max!==null&&min>max) {notice("Minimum price must be at or below the maximum.");return;}
  notice("");
  await sync.change({"filter.min":min,"filter.max":max,"filter.ram":number("ram"),"filter.capacity":number("capacity"),
    "filter.brands":data.getAll("brands"),"filter.groups":data.getAll("groups"),"filter.use":data.get("use"),"filter.sort":data.get("sort"),
    "filter.page":1},"Filters updated",{immediate:true});
});
el("filters").addEventListener("toggle",e=>{if(!el("catalog").hidden&&e.target.open!==s()["filter.open"])sync.change({"filter.open":e.target.open},"Filter panel changed");});
el("specAccordion").addEventListener("toggle",e=>{if(!el("product").hidden&&e.target.open!==s().nav.open)sync.change({nav:{...s().nav,open:e.target.open}},"Specifications updated");});
function saveVariant(color) {
  const product=current();
  if(!product) return;
  return sync.change({["variant."+product.id]:variantSelection(color)},"Product variant updated",{immediate:true});
}
el("variantFields").addEventListener("change",()=>saveVariant());
el("compareForm").addEventListener("submit",e=>{e.preventDefault();toggle("compare",el("comparePicker").value,4);});
el("cartItems").addEventListener("change",e=>{
  const line=e.target.dataset.line;
  if(line) sync.change({["cart."+line]:Math.min(99,Math.max(1,Math.round(Number(e.target.value)||1)))},"Cart quantity updated",{immediate:true});
});
el("checkoutContent").addEventListener("change",e=>{
  if(e.target.id==="delivery"&&s().checkout) sync.change({checkout:{...s().checkout,delivery:e.target.value}},"Delivery option updated",{immediate:true});
});
el("largeText").addEventListener("change",e=>sync.change({appearance:e.target.checked},"Display preference updated"));
const credentials=el("authForm"), codeInput=el("emailCode"), passwordInput=credentials.elements.namedItem("password");
el("authLauncher").addEventListener("click",()=>{
  loginOpen=true;
  access();
});
function collapseSignIn() {
  if(signingIn) return;
  loginOpen=false;
  showAuthMode(false);
  el("authLauncher").focus({preventScroll:true});
}
el("authBack").addEventListener("click",collapseSignIn);
el("authPane").addEventListener("keydown",event=>{if(event.key==="Escape"&&!sync.account) collapseSignIn();});
function showAuthMode(enabled) {
  codeMode=enabled;
  codeEmail="";
  codeInput.value="";
  codeInput.dispatchEvent(new Event("input"));
  passwordInput.value="";
  passwordInput.required=!enabled;
  codeInput.required=false;
  el("passwordField").hidden=enabled;
  el("emailCodeField").hidden=true;
  el("registerAction").hidden=enabled;
  el("emailCodeMode").textContent=enabled?"Use a password":"Use a sign-in code";
  el("emailCodeMode").setAttribute("aria-pressed",String(enabled));
  credentials.querySelector(".access-submit").firstChild.textContent=enabled?"Send code ":"Sign in ";
  authNotice="";
  access();
}
el("emailCodeMode").addEventListener("click",()=>showAuthMode(!codeMode));
el("resendCode").addEventListener("click",()=>{
  codeEmail="";
  codeInput.required=false;
  credentials.requestSubmit();
});
credentials.elements.namedItem("email").addEventListener("input",()=>{
  if(codeEmail) {
    showAuthMode(true);
  }
});
credentials.addEventListener("submit",async e=>{
  e.preventDefault();
  if(signingIn||sync.signingOut||!navigator.onLine||!sync.client) return;
  const form=e.target, data=new FormData(form), register=e.submitter?.value==="register";
  const password=String(data.get("password")), email=String(data.get("email")).trim();
  if(register && password.length<8) {
    authNotice="Choose a password with at least 8 characters.";
    access();
    passwordInput.focus();
    return;
  }
  signingIn=true;
  authNotice=codeMode?(codeEmail?"Verifying code…":"Sending a sign-in code…"):register?"Creating your account…":"Signing in…";
  access();
  try {
    if(!codeEmail) await vanishEmail(form.elements.namedItem("email"));
    if(codeMode && !codeEmail) {
      await sync.sendEmailCode(email);
      codeEmail=email;
      el("emailCodeField").hidden=false;
      codeInput.required=true;
      credentials.querySelector(".access-submit").firstChild.textContent="Verify code ";
      authNotice="Check your email for a code or sign-in link.";
      codeInput.focus();
    } else {
      const signed=codeMode ? await sync.verifyEmailCode(codeEmail,codeInput.value) : await sync.signIn(email,password,register);
      authNotice=signed?"":"Check your email to confirm your account, then sign in.";
      if(signed) {form.reset();showAuthMode(false);}
    }
  } catch(error) {authNotice=error.message;}
  finally {signingIn=false;passwordInput.value="";access();}
});
document.addEventListener("click",async event=>{
  const target=event.target.closest?.("button");
  if(!target||target.disabled) return;
  if(!target.closest("#storefront")||el("storefront").inert) return;
  const d=target.dataset, state=s(), p=current();
  if(d.close) el(d.close).close();
  else if(d.department) {
    const first=[...items.values()].find(item=>item.group===d.department);
    if(first) await navigate("product",first.group,first.id,false,{anchor:"shop"});
  }
  else if(d.product&&items.has(d.product)) {
    if(el("shortlistDialog").open) el("shortlistDialog").close();
    await navigate("product",items.get(d.product).group,d.product,false,{stay:Boolean(target.closest("#taskNav"))});
  }
  else if(d.route) await navigate(d.route,d.route==="home"?null:state.nav.department,null,d.route==="home");
  else if(d.compare) await toggle("compare",d.compare,4);
  else if(d.save) await toggle("shortlist",d.save,12);
  else if(d.page) {await sync.change({"filter.page":Number(d.page)},"Result page changed");scrollToAnchor("catalog");}
  else if(d.action==="view-specifications") {
    await sync.change({nav:{...state.nav,tab:"specifications",open:true,anchor:"specs",offset:0}},"Product specifications opened",{immediate:true});
    scrollToAnchor("specs");
    focus(el("specs"));
  }
  else if(d.tab) await sync.change({nav:{...state.nav,tab:d.tab,open:d.tab==="specifications"||state.nav.open}},"Product tab changed");
  else if(d.photoColor!==undefined) await saveVariant(Number(d.photoColor));
  else if(d.remove) {target.blur();await sync.change({["cart."+d.remove]:null},"Product removed from cart",{immediate:true});}
  else if(d.history) await recover(historyRows().find(row=>row.id===d.history),false);
  else if(d.conflict) {
    const c=sync.record.cloud?.conflicts?.find(row=>row.id===d.conflict);
    if(c){target.blur();await sync.change({[c.field]:d.choice==="local"?c.local_value:c.remote_value},"Conflict resolved",{immediate:true,resolve:c.id});}
  }
  else if(d.action==="store-picks") {
    if(state.nav.route!=="home") await navigate("home",null,null,true);
    el("storePicks").scrollIntoView();
  }
  else if(d.action==="sync") {manager();dialog("syncDialog");}
  else if(d.action==="cart") {renderCart();dialog("cartDialog");}
  else if(d.action==="shortlist") {shortlist();dialog("shortlistDialog");}
  else if(d.action==="compare-current") await toggle("compare",p?.id,4);
  else if(d.action==="shortlist-browse") el("shortlistDialog").close();
  else if(d.action==="shortlist-compare") {
    el("shortlistDialog").close();
    await navigate("compare",state.nav.department,null,false);
  }
  else if(d.action==="shortlist-current") await toggle("shortlist",p?.id,12);
  else if(d.action==="clear-filters") {
    target.blur();
    await sync.change(Object.fromEntries(Object.entries(initial()).filter(([key])=>key.startsWith("filter."))),"Filters cleared",{immediate:true});
    renderFilters(s());
  }
  else if(d.action==="add-cart"&&p) {
    const variant=variantSelection(), key="cart."+sku(p,variant.color,variant.size);
    await sync.change({[key]:Math.min(99,(state[key]||0)+variant.quantity),["variant."+p.id]:variant},"Product added to cart",{immediate:true});
    notice(p.name+" added to cart.");
    const icon=target.closest("button")?.querySelector(".cart-action-icon");
    if(icon && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      icon.classList.remove("cart-action-success");
      void icon.getBoundingClientRect();
      icon.classList.add("cart-action-success");
    }
  }
  else if(d.action==="buy") await checkoutStart(p);
  else if(d.action==="begin-checkout") {
    if(state.checkout) {checkoutNotice="";renderCheckout();dialog("checkoutDialog");}
    else await checkoutStart(null);
  }
  else if(["review","edit-checkout"].includes(d.action)&&state.checkout) {
    const delivery=el("delivery")?.value||state.checkout.delivery;
    target.blur();
    await sync.change({checkout:{...state.checkout,stage:d.action==="review"?"review":"delivery",delivery}},"Checkout stage updated",{immediate:true});
  }
  else if(d.action==="complete") {
    target.disabled=true;
    try {await sync.complete();}
    catch(error){notice(error.message);target.disabled=false;}
  }
  else if(d.action==="sync-now") sync.schedule(0);
  else if(d.action==="logout") {
    authNotice="Signing out…";
    loginOpen=false;
    try {await sync.signOut();authNotice="Signed out.";}
    catch(error){authNotice=error.message;}
    finally {access();}
  }
  else if(d.action==="resume-latest") await recover(latestRecovery());
});
el("departments").innerHTML=Object.entries(categories).map(([id,name])=>button(name,'data-department="'+id+'"')).join("");
el("compareCurrent").insertAdjacentHTML("afterbegin",shoppingIcon("compare"));
el("shortlistCurrent").insertAdjacentHTML("afterbegin",shoppingIcon("save"));
const featured=["asus-zenbook-14-oled","aer-travel-pack-4-28l","1"].map(id=>items.get(id)).filter(Boolean);
const pickDescriptions=["A portable 14-inch laptop for work and study.","28 L of organized carry with room for a laptop.","An ankle-strap classic from our original sneaker lineup."];
el("homePicks").innerHTML=featured.map((item,index)=>pick(item,pickDescriptions[index])).join("");
el("homeArt").innerHTML=featured.map(item=>'<span class="introCutout '+item.group+'"><img alt="" src="'+html(path(item.img))+'"></span>').join("");
el("syncDialog").addEventListener("close",()=>{if(!el("storefront").hidden&&!el("storefront").inert) el("syncToggle").focus({preventScroll:true});});
mountTearFooter(el("arcspanFooter"));
const refreshGallery=mountGallery(el("departmentGuide"));
const refreshDropdowns=mountDropdowns(el("storefront"));
const refreshFeatures=mountReveal(el("productHighlights"));
mountFeatureCards(el("productHighlights"));
const closeSearch=mountCommandSearch(items.values(),browseQuery);
mountSmoothCaret();
mountTooltips(el("storefront"));
mountCodeDisplay(codeInput,el("emailCodeDisplay"));
const resetShoppingChat=mountShoppingChat({items,current,categories,money,facts});
sync.init().catch(error=>{
  ready=true;
  authNotice=error.message;
  sync.fail(error);
});
if("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(()=>{});
