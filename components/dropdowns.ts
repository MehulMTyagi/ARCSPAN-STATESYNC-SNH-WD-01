type Dropdown = { sync: () => void };

export function mountDropdowns(root: HTMLElement) {
  const installed = new WeakMap<HTMLSelectElement, Dropdown>();
  let serial = 0;

  function enhance(select: HTMLSelectElement) {
    const field = select.closest("label");
    const name = field?.firstChild?.textContent?.trim();
    if (!name || typeof HTMLElement.prototype.showPopover !== "function") return;

    const wrapper = document.createElement("span");
    const face = document.createElement("button");
    const value = document.createElement("span");
    const panel = document.createElement("div");
    const list = document.createElement("div");
    const arrow = document.createElement("span");
    wrapper.className = "morph-select";
    face.className = "morph-select-face";
    face.type = "button";
    face.setAttribute("aria-label", name);
    face.setAttribute("aria-haspopup", "listbox");
    face.setAttribute("aria-expanded", "false");
    value.className = "morph-select-value";
    arrow.className = "morph-select-arrow";
    arrow.setAttribute("aria-hidden", "true");
    panel.id = "shop-dropdown-" + ++serial;
    face.setAttribute("aria-controls",panel.id);
    value.id = panel.id + "-value";
    face.setAttribute("aria-describedby",value.id);
    panel.className = "morph-select-panel";
    panel.setAttribute("popover","auto");
    list.className = "morph-select-list";
    list.setAttribute("role","listbox");
    list.setAttribute("aria-label",name);
    if (select.multiple) list.setAttribute("aria-multiselectable","true");

    function sync() {
      const labels = Array.from(select.selectedOptions, option => option.text);
      const selected = labels.length > 1 ? labels.length + " selected" : labels[0] || "Any";
      if (value.textContent!==selected) value.textContent=selected;
      face.disabled=select.disabled || !select.options.length;
    }

    function place() {
      const box=face.getBoundingClientRect();
      const width=Math.min(innerWidth-24,Math.max(box.width,184));
      const below=innerHeight-box.bottom-20;
      const above=box.top-20;
      const openAbove=below<210&&above>below;
      panel.style.width=width+"px";
      panel.style.left=Math.max(12, Math.min(box.left,innerWidth-width-12))+"px";
      list.style.maxHeight=Math.max(60,Math.min(240,openAbove?above:below)-12)+"px";
      panel.style.top=openAbove?"auto":box.bottom+9+"px";
      panel.style.bottom=openAbove?innerHeight-box.top+9+"px":"auto";
      panel.classList.toggle("opens-up",openAbove);
    }

    function renderChoices() {
      const buttons=Array.from(select.options, option=>{
        const choice=document.createElement("button");
        choice.type="button";
        choice.textContent=option.text;
        choice.disabled=option.disabled;
        choice.setAttribute("role","option");
        choice.setAttribute("aria-selected",String(option.selected));
        choice.addEventListener("click",()=>{
          if (select.multiple) {
            option.selected=!option.selected;
            choice.setAttribute("aria-selected",String(option.selected));
          } else {
            select.selectedIndex=option.index;
            panel.hidePopover();
            face.focus({preventScroll:true});
          }
          sync();
          select.dispatchEvent(new Event("input",{bubbles:true}));
          select.dispatchEvent(new Event("change",{bubbles:true}));
        });
        return choice;
      });
      list.replaceChildren(...buttons);
    }

    face.addEventListener("click",()=>{
      if (panel.matches(":popover-open")) {
        panel.hidePopover();
        return;
      }
      renderChoices();
      place();
      panel.showPopover();
      const preferred=list.querySelector<HTMLButtonElement>('[aria-selected="true"]:not(:disabled), button:not(:disabled)');
      const selected=list.querySelector<HTMLButtonElement>('[aria-selected="true"]:not(:disabled)');
      (selected || preferred)?.focus({preventScroll:true});
      selected?.scrollIntoView({block:"nearest"});
    });
    face.addEventListener("keydown", event=>{
      if (event.key!=="ArrowDown"&&event.key!=="ArrowUp") return;
      event.preventDefault();
      face.click();
    });
    panel.addEventListener("toggle",()=>face.setAttribute("aria-expanded",String(panel.matches(":popover-open"))));
    panel.addEventListener("keydown",event=>{
      if (event.key==="Escape") {
        event.preventDefault();
        event.stopPropagation();
        panel.hidePopover();
        face.focus({preventScroll:true});
        return;
      }
      const choices=[...list.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
      const index=choices.findIndex(choice=>choice===document.activeElement);
      const key=event.key;
      let next = index;
      if (key==="ArrowDown"||key==="ArrowUp") next=(index+(key==="ArrowDown"?1:-1)+choices.length)%choices.length;
      else if (key==="Home") next=0;
      else if (key==="End") next=choices.length-1;
      else if (key.length===1&&key!==" "&&!event.altKey&&!event.ctrlKey&&!event.metaKey) {
        const others=[...choices.slice(index+1),...choices.slice(0,index+1)];
        next=choices.indexOf(others.find(choice=>choice.textContent?.trim().toLowerCase().startsWith(key.toLowerCase()))!);
      } else return;
      if (next<0) return;
      event.preventDefault();
      choices[next]?.focus();
    });
    select.addEventListener("change",sync);
    select.hidden=true;
    face.append(value,arrow);
    panel.append(list);
    wrapper.append(face,panel);
    select.after(wrapper);
    installed.set(select,{sync});
    sync();
  }

  window.addEventListener("resize",()=>{
    for (const panel of root.querySelectorAll<HTMLElement>(".morph-select-panel:popover-open")) panel.hidePopover();
  });
  return (scope=root)=>{
    for (const select of scope.querySelectorAll("select")) {
      const ui=installed.get(select);
      if(ui) ui.sync();
      else enhance(select);
    }
  };
}
