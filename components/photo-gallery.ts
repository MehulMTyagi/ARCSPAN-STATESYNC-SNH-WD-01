
export function mountGallery(guide: HTMLElement) {
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries) {
      if(!entry.isIntersecting) continue;
      entry.target.classList.add("gallery-enter");
      observer.unobserve(entry.target);
    }
  },{threshold:.24});

  let gesture: {card:HTMLElement; id:number; x:number; y:number; moved:boolean}|null=null;
  let suppressClick=false;
  guide.addEventListener("pointerdown",event=>{
    suppressClick=false;
    if(event.button!==0||event.pointerType!=="mouse"||reduced.matches) return;
    const card=(event.target as Element).closest<HTMLElement>(".gallery-photo");
    if(card) gesture={card,id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
  });
  guide.addEventListener("pointermove",event=>{
    if(!gesture||event.pointerId!==gesture.id) return;
    const {card,id,x,y}=gesture;
    const dx=event.clientX-x, dy=event.clientY-y;
    if(!gesture.moved) {
      if(Math.hypot(dx,dy)<7) return;
      gesture.moved=true;
      card.setPointerCapture(id);
      card.classList.add("gallery-dragging");
    }
    card.style.setProperty("--drag-x",Math.max(-54,Math.min(54,dx*.32))+"px");
    card.style.setProperty("--drag-y",Math.max(-36,Math.min(36,dy*.32))+"px");
  });
  function finish(event: PointerEvent) {
    if(!gesture||event.pointerId!==gesture.id) return;
    const {card,moved}=gesture;
    gesture=null;
    suppressClick=moved;
    card.classList.remove("gallery-dragging");
    card.style.removeProperty("--drag-x");
    card.style.removeProperty("--drag-y");
  }
  window.addEventListener("pointerup",finish);
  window.addEventListener("pointercancel",finish);
  guide.addEventListener("click",event=>{
    if(!suppressClick||event.detail===0) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick=false;
  },true);
  return ()=>{
    observer.disconnect();
    const track=guide.querySelector(".gallery-track");
    if(track&&!reduced.matches) observer.observe(track);
  };
}
