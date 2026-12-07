type CatalogItem = { id: string | number; name: string; group: string; brand?: string };

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

export function mountCommandSearch(products: Iterable<CatalogItem>, browse: (query: string) => void) {
  const dialog = byId<HTMLDialogElement>("commandSearch");
  const field = byId<HTMLInputElement>("commandQuery");
  const list = byId("commandResults");
  const open = byId<HTMLInputElement>("searchInput");
  if (!dialog || !field || !list || !open) return;
  const catalog = [...products];
  if (/Mac|iPhone|iPad/.test(navigator.platform)) byId("commandShortcut")!.textContent="⌘ K";
  let rows: HTMLButtonElement[] = [];
  let activeIndex = 0;

  function select(index: number) {
    activeIndex = index;
    rows.forEach((row, i) => row.setAttribute("aria-selected", String(index === i)));
    field!.setAttribute("aria-activedescendant", rows[index]?.id ?? "");
    rows[index]?.scrollIntoView({ block: "nearest" });
  }

  function render() {
    const query = field!.value.trim().toLowerCase();
    const terms = query.split(/\s+/).filter(Boolean);
    const matches = catalog.filter(item =>
      terms.every(term => [item.name, item.brand, item.group].join(" ").toLowerCase().includes(term))
    ).slice(0, 7);
    rows = matches.map((item, i) => {
      const row = document.createElement("button");
      const kind = document.createElement("small");
      row.type = "button";
      row.id = "command-option-" + i;
      row.tabIndex = -1;
      row.dataset.product = String(item.id);
      row.setAttribute("role", "option");
      kind.textContent = item.group;
      row.append(item.name, kind);
      row.addEventListener("click", () => dialog!.close());
      return row;
    });
    const browseAll = document.createElement("button");
    browseAll.type = "button";
    browseAll.id = "command-browse-results";
    browseAll.tabIndex = -1;
    browseAll.setAttribute("role", "option");
    browseAll.textContent = field!.value.trim() ? "Search all results for “" + field!.value.trim() + "”" : "Browse the catalog";
    browseAll.addEventListener("click", () => { dialog!.close(); browse(field!.value.trim()); });
    rows.push(browseAll);
    list!.replaceChildren(...rows);
    select(0);
  }

  function show() {
    if (document.querySelector("dialog[open]") || byId("storefront")?.inert) return;
    field!.value = open!.value;
    const origin = byId("searchForm")?.getBoundingClientRect();
    if (origin) {
      const width = Math.min(420, innerWidth - 24, Math.max(300, origin.width + 44));
      const left = Math.min(innerWidth - width - 12, Math.max(12, origin.left));
      dialog!.style.setProperty("--search-width", width + "px");
      dialog!.style.setProperty("--search-left", left + "px");
      dialog!.style.setProperty("--search-top", Math.min(Math.max(12, origin.top), Math.max(12, innerHeight - 350)) + "px");
    }
    dialog!.showModal();
    render();
    field!.focus();
    if (origin?.width && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const destination = dialog!.getBoundingClientRect();
      const scale = Math.min(1, origin.width / destination.width);
      dialog!.animate([
        {transform: `scaleX(${scale})`, clipPath:"inset(0 0 calc(100% - 48px) 0 round 9px)"},
        {transform:"none", clipPath:"inset(0 round 9px)"}
      ], {duration:270,easing:"cubic-bezier(.22,.75,.24,1)"});
    }
  }
  open.addEventListener("click", show);
  document.addEventListener("keydown", event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k" && !byId("storefront")?.inert) {
      event.preventDefault();
      if (dialog.open) dialog.close();
      else if (!document.querySelector("dialog[open]")) show();
    }
  });
  field.addEventListener("input", () => {
    open.value=field.value;
    open.dispatchEvent(new Event("input",{bubbles:true}));
    render();
  });
  field.addEventListener("keydown", event => {
    if (event.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      select((activeIndex + (event.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length);
    }
    if (event.key === "Enter") {
      event.preventDefault();
      rows[activeIndex]?.click();
    }
  });
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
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
