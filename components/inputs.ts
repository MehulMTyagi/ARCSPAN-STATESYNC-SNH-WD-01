/** Caret measuring approach adapted from Skiper UI, https://skiper-ui.com/v1/skiper106. */
export function mountSmoothCaret() {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas").getContext("2d");
  if (!canvas) return;
  const animation = document.createElement("span");
  animation.className = "smooth-caret";
  animation.setAttribute("aria-hidden","true");
  animation.hidden = true;
  let current: HTMLInputElement | null = null;
  let composing = false;

  function reset() {
    current?.classList.remove("has-smooth-caret");
    animation.hidden = true;
  }

  function paint() {
    if (!current?.isConnected || reduce.matches || composing || current.selectionStart === null ||
        current.selectionStart !== current.selectionEnd || getComputedStyle(current).direction !== "ltr") {
      reset();
      return;
    }
    const style = getComputedStyle(current);
    canvas!.font = style.font || [style.fontWeight,style.fontSize,style.fontFamily].join(" ");
    const rect = current.getBoundingClientRect();
    const left = rect.left + parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth);
    const right = rect.right-parseFloat(style.paddingRight)-parseFloat(style.borderRightWidth);
    const text = current.type === "password" ? "•".repeat(current.selectionStart) : current.value.slice(0,current.selectionStart);
    const x = left + canvas!.measureText(text).width + ((parseFloat(style.letterSpacing)||0) * text.length) - current.scrollLeft;
    if (x < left-1 || x > right+1 || !current.getClientRects().length) {
      reset();
      return;
    }
    const height = parseFloat(style.fontSize);
    const root = current.closest("dialog") ?? document.getElementById("switchyard-shell") ?? document.body;
    if (animation.parentElement !== root) root.append(animation);
    if (animation.hidden) {
      animation.style.transition = "none";
      requestAnimationFrame(() => animation.style.removeProperty("transition"));
    }
    animation.style.setProperty("--caret-x", Math.min(x,right)+"px");
    animation.style.setProperty("--caret-y", rect.top+(rect.height-height)/2+"px");
    animation.style.height = height+"px";
    animation.style.backgroundColor = style.color;
    animation.hidden = false;
    current.classList.add("has-smooth-caret");
  }

  document.addEventListener("focusin", event => {
    const el = event.target;
    if (!(el instanceof HTMLInputElement) || el.autocomplete === "one-time-code" || !["text","password","search","tel","url"].includes(el.type)) return;
    current = el;
    paint();
  });
  document.addEventListener("focusout", () => { reset(); current=null; composing=false; });
  document.addEventListener("compositionstart", () => { composing=true; paint(); });
  document.addEventListener("compositionend", () => { composing=false; paint(); });
  for (const event of ["input","selectionchange","keyup","pointerup"]) document.addEventListener(event,paint);
  document.addEventListener("scroll",paint,true);
  window.addEventListener("resize",paint);
  reduce.addEventListener("change",paint);
}

export function mountCodeDisplay(input: HTMLInputElement, display: HTMLElement) {
  const boxes = [...display.children];
  const render = () => {
    input.value = input.value.replace(/[^0-9]/g,"").slice(0,6);
    for (const [i, box] of boxes.entries()) {
      const value = input.value[i] ?? "";
      if (box.textContent !== value) {
        box.textContent = value;
        if (value && !matchMedia("(prefers-reduced-motion: reduce)").matches) box.animate(
          [{opacity:0,transform:"translateY(100%)"},{opacity:1,transform:"translateY(0)"}],
          {duration:240,easing:"cubic-bezier(.2,.75,.25,1)"});
      }
      box.toggleAttribute("data-active",i === Math.min(input.value.length,5));
    }
  };
  input.addEventListener("input",render);
  render();
}

/** Disperse only the visible email glyphs. The input value remains available to the form. */
export async function vanishEmail(input: HTMLInputElement) {
  if (!input.value || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", {willReadFrequently:true});
  const bounds = input.getBoundingClientRect();
  if (!context || bounds.width < 1 || bounds.height < 1) return;
  const style = getComputedStyle(input);
  canvas.width = Math.ceil(bounds.width);
  canvas.height = Math.ceil(bounds.height);
  canvas.className = "email-particles";
  canvas.setAttribute("aria-hidden","true");
  context.font = style.font || [style.fontWeight,style.fontSize,style.fontFamily].join(" ");
  context.textBaseline = "middle";
  context.fillStyle = style.color;
  context.fillText(input.value, (parseFloat(style.paddingLeft)||0)-input.scrollLeft, canvas.height/2);
  const {data} = context.getImageData(0,0,canvas.width,canvas.height);
  const dots = [];
  for(let y=0;y<canvas.height;y+=2) {
    for(let x=0;x<canvas.width;x+=2) {
      if(data[(y*canvas.width+x)*4+3]>90) {
        dots.push({x,y,dx:15+Math.random()*36,dy:(Math.random()-.5)*50});
      }
    }
  }
  if(!dots.length) return;
  input.after(canvas);
  input.classList.add("email-vanishing");
  const duration=610;
  const started = performance.now();
  await new Promise<void>(resolve=>{
    function draw(now: number) {
      const step=Math.min(1,(now-started)/duration);
      context!.clearRect(0,0,canvas.width,canvas.height);
      for(const dot of dots) {
        const progress=Math.min(1,Math.max(0,step*1.6-dot.x/canvas.width*.6));
        context!.globalAlpha=1-progress;
        context!.fillRect(dot.x+dot.dx*progress,dot.y+dot.dy*progress,1.5,1.5);
      }
      if(step<1) frame=requestAnimationFrame(draw);
      else finish();
    }
    function finish() {
      clearTimeout(deadline);
      cancelAnimationFrame(frame);
      resolve();
    }
    const deadline=window.setTimeout(finish,duration+65);
    let frame=requestAnimationFrame(draw);
  });
  canvas.remove();
  input.classList.remove("email-vanishing");
}
