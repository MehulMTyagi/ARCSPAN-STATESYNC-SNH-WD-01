const searchableFields = [
  [/\b(price|cost|how much|budget)\b/i, /^Demo price$/],
  [/\b(battery|playback)\b/i, /battery|playback/i],
  [/\b(weight|weigh|lightest|heavy)\b/i, /weight/i],
  [/\b(memory|ram)\b/i, /memory/i],
  [/\b(storage|ssd)\b/i, /storage/i],
  [/\b(graphics|gpu)\b/i, /graphics/i],
  [/\b(processor|cpu)\b/i, /processor/i],
  [/\b(ports?|usb|hdmi|wired|wireless|bluetooth)\b/i, /ports|connectivity|wireless/i],
  [/\b(capacity|litres?|liters?)\b/i, /capacity/i],
  [/\b(fit|size|shoe size|laptop sleeve)\b/i, /fit|size scale|available sizes/i],
  [/\b(material|fabric)\b/i, /material|upper/i],
  [/\b(display|screen|resolution|refresh)\b/i, /display|resolution|refresh/i]
];
const groupWords = {
  laptop:/\b(laptops?|computers?|notebooks?)\b/i, bag:/\b(bags?|backpacks?|totes?)\b/i,
  shoe:/\b(shoes?|sneakers?)\b/i, headphone:/\b(headphones?|headsets?)\b/i, monitor:/\b(monitors?|displays?)\b/i
};
const broadNames = new Set(["thinkpad","travel","laptop","series","sony","asus","pack"]);
const simplify = value => value.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();

export function catalogReply(text,{items,current,categories,money,facts}) {
  if(/\b(checkout|payment|shipping|delivery|returns|refund|inventory|stock)\b/i.test(text)) {
    return {text:"Arcspan uses a demo checkout. The catalog lists demo prices and published specifications. Live stock, payment, delivery and returns aren’t available here.",picks:[]};
  }
  const normalized=simplify(text), queryTokens=new Set(normalized.split(" "));
  const wanted=searchableFields.filter(([phrase])=>phrase.test(text)).map(([,label])=>label);
  const score = p => {
    const name=simplify(p.name);
    if ((" "+normalized+" ").includes(" "+name+" ")) return 100+name.length;
    const matches=[...new Set(name.split(" "))].filter(word=>word.length>=4 && queryTokens.has(word));
    return matches.some(word=>!broadNames.has(word)) || matches.length>=2 ? matches.length : 0;
  };
  const products=[...items.values()];
  const named=products.map(p=>({p,score:score(p)})).filter(item=>item.score>0).sort((a,b)=>b.score-a.score);
  const categoriesAsked=Object.keys(groupWords).filter(key=>groupWords[key].test(text));
  const active=current();
  const budgetText=text.match(/\b(?:under|below|up to|budget of)\s*(?:₹|inr\s*)?([\d,]+)\s*(k\b)?/i);
  const budget=budgetText ? Number(budgetText[1].replaceAll(",",""))*(budgetText[2]?1000:1):null;
  if(named[0] || wanted.length && active && !categoriesAsked.length && !budget) {
    const product=named[0]?.p || active;
    const entries=[["Demo price",money(product.price)],...facts(product)];
    if(product.sizes?.length) entries.push(["Available sizes",(product.sizeSystem||"")+" "+product.sizes.join(", ")]);
    const details=wanted.length ? entries.filter(([key])=>wanted.some(pattern=>pattern.test(key))) : entries.slice(0,4);
    return {text:product.name+"\n"+(details.length?details.map(([key,value])=>key+": "+value).join("\n"):
      "That detail isn’t listed in the demo catalog."),picks:[product]};
  }
  if(categoriesAsked.length||budget) {
    const gaming=/\bgaming\b/i.test(text);
    const candidates=products.filter(p=>(!categoriesAsked.length||categoriesAsked.includes(p.group))&&(!budget||p.price<=budget)&&
      (!gaming||p.group!=="laptop"||p.use==="Gaming & creative"));
    const picks=candidates.sort((a,b)=>a.price-b.price).slice(0,3);
    return {text:picks.length?"From the demo catalog:\n"+picks.map(p=>p.name+" · "+money(p.price)).join("\n"):
      "There are no "+(categoriesAsked.length===1?categories[categoriesAsked[0]].toLowerCase():"products")+" in the catalog matching that request.",picks};
  }
  return {text:"Ask about a product by name, its price or specs, or try “Laptops under ₹70,000.”",picks:[]};
}

export function mountShoppingChat(catalog) {
  const panel=document.getElementById("shopChat"), toggle=document.getElementById("shopChatToggle");
  const menu=document.getElementById("shopChatMenu");
  const close=document.getElementById("shopChatClose"), input=document.getElementById("shopChatInput");
  const log=document.getElementById("shopChatLog"), mode=document.getElementById("shopChatMode");
  const dock=toggle.closest(".chat-dock");
  const quickForm=document.getElementById("quickChatForm"), quickInput=document.getElementById("quickChatInput");
  const touchFirst=matchMedia("(pointer: coarse)");
  const viewport=window.visualViewport;
  let closeTimer;
  mode.textContent="Catalog assistant";
  mode.hidden=false;
  function fitViewport() {
    if(panel.hidden) return;
    const height=viewport?.height??window.innerHeight;
    const bottom=height+(viewport?.offsetTop??0);
    const atEnd=log.scrollHeight-log.scrollTop-log.clientHeight<24;
    panel.style.setProperty("--chat-visible-height",height+"px");
    panel.style.setProperty("--chat-keyboard-inset",Math.max(0,window.innerHeight-bottom)+"px");
    panel.classList.toggle("chat-compact",height<440);
    if(atEnd) log.scrollTop=log.scrollHeight;
  }
  viewport?.addEventListener("resize",fitViewport);
  viewport?.addEventListener("scroll",fitViewport);
  window.addEventListener("resize",fitViewport);
  function message(text,role,picks=[]) {
    const bubble=document.createElement("div");
    bubble.className="shopChatMessage"+(role==="You"?" shopChatUser":"");
    const label=document.createElement("strong"), body=document.createElement("p");
    label.textContent=role;
    body.textContent=text;
    bubble.append(label,body);
    if(picks.length) {
      const actions=document.createElement("div");
      actions.className="shopChatActions";
      for(const p of picks) {
        const button=document.createElement("button");
        button.type="button";
        button.dataset.product=p.id;
        button.textContent="View "+p.name;
        button.addEventListener("click",()=>setOpen(false));
        actions.append(button);
      }
      bubble.append(actions);
    }
    log.append(bubble);
    log.scrollTop=log.scrollHeight;
  }
  function setOpen(open) {
    setMenu(false);
    panel.hidden=!open;
    panel.inert=!open;
    toggle.hidden=open;
    toggle.setAttribute("aria-expanded",String(open));
    if(!open) { toggle.focus({preventScroll:true});return; }
    fitViewport();
    if(!log.childElementCount) message("Ask me about products, prices, or specs in the Arcspan catalog.","Arcspan");
    (touchFirst.matches?close:input).focus({preventScroll:true});
  }
  function setMenu(open) {
    clearTimeout(closeTimer);
    menu.hidden=!open;
  }
  dock.addEventListener("pointerenter",event=>{
    if(event.pointerType==="mouse" && panel.hidden && !document.getElementById("storefront").inert) setMenu(true);
  });
  dock.addEventListener("pointerleave",event=>{
    if(event.pointerType==="mouse" && !menu.contains(document.activeElement)) {
      closeTimer=setTimeout(()=>setMenu(false),140);
    }
  });
  dock.addEventListener("focusout",event=>{
    if(!dock.contains(event.relatedTarget)&&!dock.matches(":hover")) setMenu(false);
  });
  function openFromDock() {
    if(quickInput.value.trim()) {
      input.value=quickInput.value;
      quickInput.value="";
    }
    setOpen(true);
  }
  toggle.addEventListener("click",openFromDock);
  document.getElementById("shopChatOpen").addEventListener("click",openFromDock);
  quickForm.addEventListener("submit",event=>{
    event.preventDefault();
    const text=quickInput.value.trim();
    if(!text) return;
    quickInput.value="";
    setOpen(true);
    send(text);
  });
  dock.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&!menu.hidden) {
      event.preventDefault();
      setMenu(false);
      toggle.focus({preventScroll:true});
    }
  });
  document.addEventListener("pointerdown",event=>{
    if(!menu.hidden&&!menu.contains(event.target)&&!toggle.contains(event.target)) setMenu(false);
  });
  close.addEventListener("click",()=>setOpen(false));
  panel.addEventListener("keydown",event=>{if(event.key==="Escape"){event.preventDefault();setOpen(false);}});
  panel.querySelectorAll("[data-ask]").forEach(button=>button.addEventListener("click",()=>{
    input.value=button.dataset.ask;
    input.focus();
    input.dispatchEvent(new Event("input",{bubbles:true}));
  }));
  function send(text) {
    message(text,"You");
    const reply=catalogReply(text,catalog);
    message(reply.text,"Arcspan",reply.picks);
    input.focus();
  }
  document.getElementById("shopChatForm").addEventListener("submit",event=>{
    event.preventDefault();
    const text=input.value.trim();
    if(!text) return;
    input.value="";
    send(text);
  });
  return ()=>{
    quickInput.value="";
    setMenu(false);
  };
}
