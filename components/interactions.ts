type CatalogItem = { id: string | number; name: string; group: string; brand?: string };

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

export function mountCommandSearch(products: Iterable<CatalogItem>, browse: (query: string) => void) {
  const field=byId<HTMLInputElement>("searchInput")!;
  const form=byId<HTMLFormElement>("searchForm")!;
  const panel=byId("searchDropdown")!;
  const list=byId("commandResults")!;
  const empty=byId("searchEmpty")!;
  const catalog=[...products];
  const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
  const departments:Record<string,string>={laptop:"Laptops",bag:"Bags",shoe:"Shoes",headphone:"Headphones",monitor:"Monitors"};
  if (/Mac|iPhone|iPad/.test(navigator.platform)) byId("commandShortcut")!.textContent="⌘ K";
  let rows: HTMLButtonElement[]=[];
  let activeIndex=0;

  function activate(index: number, reveal=false) {
    activeIndex=index;
    rows.forEach((row,i)=>row.setAttribute("aria-selected",String(index===i)));
    const row=rows[index];
    field.setAttribute("aria-activedescendant",row.id);
    if(reveal) {
      const viewport=list.getBoundingClientRect(), bounds=row.getBoundingClientRect();
      if(bounds.top<viewport.top) list.scrollTop+=bounds.top-viewport.top;
      if(bounds.bottom>viewport.bottom) list.scrollTop+=bounds.bottom-viewport.bottom;
    }
  }

  function close() {
    panel.hidden=true;
    field.setAttribute("aria-expanded","false");
    field.removeAttribute("aria-activedescendant");
  }

  function option(title: string, detail: string, index: number, product?: CatalogItem) {
    const row=document.createElement("button");
    row.type="button";
    row.id="command-option-"+index;
    row.tabIndex=-1;
    row.setAttribute("role","option");
    const text=document.createElement("span");
    text.className="search-option-copy";
    const label=document.createElement("strong");
    label.textContent=title;
    text.append(label);
    if(detail) {
      const meta=document.createElement("small");
      meta.textContent=detail;
      text.append(meta);
    }
    const check=document.createElement("span");
    check.className="search-option-check";
    check.setAttribute("aria-hidden","true");
    check.textContent=product?"✓":"↗";
    row.append(text,check);
    if(product) row.dataset.product=String(product.id);
    row.addEventListener("pointermove",event=>{
      if(event.pointerType==="mouse"&&(event.movementX||event.movementY)&&index!==activeIndex) activate(index);
    });
    row.addEventListener("mousedown",event=>event.preventDefault());
    row.addEventListener("pointerdown",event=>{
      if(reducedMotion.matches) return;
      const box=row.getBoundingClientRect();
      const ripple=document.createElement("span");
      ripple.className="search-option-ripple";
      ripple.setAttribute("aria-hidden","true");
      const size=Math.hypot(box.width,box.height)*2;
      Object.assign(ripple.style,{
        width:size+"px",height:size+"px",left:(event.clientX-box.left)+"px",top:(event.clientY-box.top)+"px"
      });
      row.append(ripple);
      const animation=ripple.animate([{transform:"translate(-50%,-50%) scale(.04)",opacity:.75},
        {transform:"translate(-50%,-50%) scale(1)",opacity:0}],{duration:520,easing:"cubic-bezier(.2,0,0,1)"});
      animation.onfinish=()=>ripple.remove();
    });
    row.addEventListener("click",()=>{
      close();
      if(!product) browse(field.value.trim());
    });
    return row;
  }

  function show() {
    if (byId("storefront")?.inert || document.querySelector("dialog[open]")) return;
    const terms=field.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches=catalog.filter(item=>{
      const text=[item.name,item.brand,item.group,departments[item.group]].join(" ").toLowerCase();
      return terms.every(term=>text.includes(term));
    }).slice(0,7);
    rows=matches.map((item,index)=>option(item.name,[departments[item.group],item.brand].filter(Boolean).join(" · "),index,item));
    rows.push(option(terms.length?"Search all results for “"+field.value.trim()+"”":"Browse the catalog","",rows.length));
    empty.hidden=matches.length>0;
    list.replaceChildren(...rows);
    list.scrollTop=0;
    if(panel.hidden && !reducedMotion.matches) panel.animate([
      {opacity:0,transform:"translateY(-5px) scaleY(.94)"},{opacity:1,transform:"none"}
    ],{duration:260,easing:"cubic-bezier(.2,.8,.2,1)"});
    panel.hidden=false;
    field.setAttribute("aria-expanded","true");
    activate(0);
  }

  field.addEventListener("focus",show);
  field.addEventListener("click",()=>{if(panel.hidden)show();});
  field.addEventListener("input",event=>{if(!(event instanceof InputEvent && event.isComposing)) show();});
  field.addEventListener("compositionend",show);
  form.addEventListener("submit",close);
  form.addEventListener("focusout",event=>{if(!form.contains(event.relatedTarget as Node|null)) close();});
  document.addEventListener("pointerdown",event=>{if(!form.contains(event.target as Node))close();});
  document.addEventListener("keydown",event=>{
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase()==="k" && !byId("storefront")?.inert && !document.querySelector("dialog[open]")) {
      event.preventDefault();
      if(document.activeElement===field&&!panel.hidden) {close();return;}
      field.scrollIntoView({block:"nearest",behavior:"instant"});
      field.focus({preventScroll:true});
      if(panel.hidden) show();
    }
  });
  field.addEventListener("keydown",event=>{
    if(event.isComposing) return;
    const key=event.key;
    if(key==="Escape"&&!panel.hidden) {
      event.preventDefault();
      close();
    } else if(key==="ArrowUp"||key==="ArrowDown") {
      event.preventDefault();
      if(panel.hidden) {show();return;}
      activate((activeIndex+(key==="ArrowDown"?1:-1)+rows.length)%rows.length,true);
    } else if(key==="Enter"&&!panel.hidden) {
      event.preventDefault();
      rows[activeIndex]?.click();
    }
  });
  return close;
}

export function mountReveal(section: HTMLElement) {
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      entry.target.classList.add("feature-in-view");
      observer.unobserve(entry.target);
    }
  }, { threshold: .22 });
  return () => {
    observer.disconnect();
    for (const [index, card] of [...section.children].entries()) {
      const element = card as HTMLElement;
      element.style.setProperty("--reveal-index", String(index));
      observer.observe(element);
    }
  };
}

export function mountTooltips(scope: HTMLElement) {
  const tooltip = byId("interactionTooltip");
  if (!tooltip) return;
  let trigger: HTMLElement | null = null;
  const show = (target: HTMLElement) => {
    if(trigger&&trigger!==target) trigger.removeAttribute("aria-describedby");
    trigger = target;
    tooltip.textContent = target.dataset.tooltip ?? "";
    tooltip.hidden = false;
    target.setAttribute("aria-describedby",tooltip.id);
    const bounds = target.getBoundingClientRect();
    const width = tooltip.offsetWidth;
    const left = Math.max(8, Math.min(innerWidth-width-8, bounds.left+(bounds.width-width)/2));
    tooltip.style.left = left + "px";
    tooltip.style.setProperty("--tip-x", Math.max(8,Math.min(width-8,bounds.left+bounds.width/2-left))+"px");
    tooltip.style.top = (bounds.top > 60 ? bounds.top-tooltip.offsetHeight-9 : bounds.bottom+9) + "px";
    tooltip.dataset.below = String(bounds.top <= 60);
  };
  const hide = () => {
    trigger?.removeAttribute("aria-describedby");
    tooltip.hidden = true;
    trigger = null;
  };
  scope.addEventListener("pointerover", event => {
    if (event.pointerType === "touch") return;
    const target = (event.target as HTMLElement).closest<HTMLElement>("[data-tooltip]");
    if (target && target !== trigger) show(target);
  });
  scope.addEventListener("pointerout", event => {
    if (trigger && !trigger.contains(event.relatedTarget as Node | null)) hide();
  });
  scope.addEventListener("focusin", event => {
    const target = (event.target as HTMLElement).closest<HTMLElement>("[data-tooltip]");
    if (target) show(target);
  });
  scope.addEventListener("focusout", hide);
  scope.addEventListener("keydown", event => { if (event.key === "Escape") hide(); });
  window.addEventListener("scroll",hide,{capture:true,passive:true});
  window.addEventListener("resize",hide);
}

export function mountFeatureCards(section: HTMLElement) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  section.addEventListener("click", event => {
    const button = (event.target as Element).closest<HTMLButtonElement>(".feature-select");
    const active = button?.closest<HTMLElement>(".feature");
    if (!active || !button || button.getAttribute("aria-pressed")==="true") return;
    const cards = [...section.querySelectorAll<HTMLElement>(".feature")];
    const bounds = new Map(cards.map(card => [card, card.getBoundingClientRect()]));
    for (const card of cards) {
      card.getAnimations().filter(animation => animation.id==="feature-swap").forEach(animation => animation.cancel());
      card.querySelector(".feature-select")?.setAttribute("aria-pressed", String(card===active));
      const specs = card.querySelector<HTMLElement>(".feature-specs");
      if (specs) specs.hidden=card!==active;
    }
    const small = cards.filter(card => card!==active)
      .sort((a,b)=>Number(a.dataset.featureIndex)-Number(b.dataset.featureIndex));
    section.append(active,...small);
    button.focus({preventScroll:true});
    if (reducedMotion.matches) return;
    for (const card of cards) {
      const before = bounds.get(card)!;
      const after = card.getBoundingClientRect();
      const animation = card.animate([
        {transform:`translate(${before.left-after.left}px,${before.top-after.top}px) scale(${before.width/after.width},${before.height/after.height})`},
        {transform:"none"}
      ], {duration:380,easing:"cubic-bezier(.22,.77,.24,1)"});
      animation.id="feature-swap";
    }
  });
}
