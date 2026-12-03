(function(){const mv=document.getElementById("restaurantModel"), frame=document.querySelector(".model-frame");if(mv&&frame){
  mv.addEventListener("load",function(){frame.classList.add("loaded")});
  var spaceSec=document.getElementById("space");
  if(spaceSec&&"IntersectionObserver"in window){
    frame.classList.add("kv-3d-wait");
    var io3d=new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        if(!en.isIntersecting)return;
        io3d.disconnect();
        frame.classList.remove("kv-3d-wait");
        frame.classList.add("kv-3d-in","hinted");

      });
    },{threshold:0.22});
    io3d.observe(spaceSec);
  }
  var rBtn=document.getElementById("mvReset"),ziBtn=document.getElementById("mvZoomIn"),zoBtn=document.getElementById("mvZoomOut"),auBtn=document.getElementById("mvAuto");
  var hsCard=document.getElementById("hsCard"),hsTitle=document.getElementById("hsTitle"),hsDesc=document.getElementById("hsDesc"),hsMeta=document.getElementById("hsMeta"),hsCta=document.getElementById("hsCta"),hsClose=document.getElementById("hsClose"),hsListPop=document.getElementById("hsListPop");
  const hotspots=Array.from(hsListPop.querySelectorAll(".hs-pill"));
  let rotationRequested=!matchMedia("(prefers-reduced-motion: reduce)").matches;
  let opener = null;
  let returnFrame = 0;
  let returning = false;
  function alignTurntable() {
    cancelAnimationFrame(returnFrame);
    const start = mv.turntableRotation || 0;
    const turn = 2 * Math.PI;
    const distance = Math.round(start / turn) * turn - start;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const started = performance.now();
    returning = !reduced && Math.abs(distance) > .002;
    function step(time) {
      const progress = returning ? Math.min(1, (time - started) / 650) : 1;
      mv.resetTurntableRotation?.(start + distance * (1 - (1 - progress) ** 3));
      if (progress < 1) returnFrame = requestAnimationFrame(step);
      else { returning = false; updateRotation(); }
    }
    step(started);
  }
  function updateRotation() {
    mv.toggleAttribute("auto-rotate", rotationRequested && !returning && !hsCard.classList.contains("open"));
    auBtn.textContent=rotationRequested ? "Ⅱ Dừng xoay" : "⟳ Tiếp tục xoay";
    auBtn.classList.toggle("on", rotationRequested);
    auBtn.setAttribute("aria-pressed", String(rotationRequested));
  }
  function resetView(restoreFocus) {
    clearHotspots();
    hsCard.classList.remove("open");
    mv.cameraTarget = "auto auto auto";
    mv.cameraOrbit = "35deg 66deg 108%";
    mv.fieldOfView = "auto";
    alignTurntable();
    if (restoreFocus && opener) opener.focus();
    opener = null;
    updateRotation();
  }
  function clearHotspots(){hotspots.forEach(btn=>btn.classList.remove("active"))}
  function focusHotspot(btn){
    opener=btn;
    clearHotspots();
    btn.classList.add("active");
    alignTurntable();
    if(hsTitle)hsTitle.textContent=btn.dataset.title||"";
    if(hsDesc)hsDesc.textContent=btn.dataset.desc||"";
    if(hsMeta)hsMeta.textContent=btn.dataset.meta||"";
    if(hsCta)hsCta.href=btn.dataset.zoneId?("dat-ban.html?zone="+encodeURIComponent(btn.dataset.zoneId)):"dat-ban.html";
    if(hsCard)hsCard.classList.add("open");
    try{updateRotation();mv.cameraOrbit=btn.dataset.orbit||"35deg 66deg 72%";mv.cameraTarget=btn.dataset.target||"auto auto auto"}catch(e){}
  }
  hotspots.forEach(btn=>btn.addEventListener("click",()=>focusHotspot(btn)));
  let tap=null;
  mv.addEventListener("pointerdown",e=>{
    if(!e.isPrimary || e.button!==0){tap=null;return}
    tap={id:e.pointerId,x:e.clientX,y:e.clientY};
  },true);
  mv.addEventListener("pointermove",e=>{
    if(tap && Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>7)tap=null;
  },true);
  mv.addEventListener("pointercancel",()=>{tap=null},true);
  mv.addEventListener("pointerup",e=>{
    if(tap && tap.id===e.pointerId && Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=7){
      rotationRequested=!rotationRequested;updateRotation();
    }
    tap=null;
  },true);
  hsClose.addEventListener("click",()=>resetView(true));
  document.addEventListener("keydown",e=>{if(e.key==="Escape" && hsCard.classList.contains("open")) resetView(true)});
  rBtn.addEventListener("click",()=>resetView(false));
  if(ziBtn)ziBtn.addEventListener("click",function(){try{mv.zoom(1.5)}catch(e){mv.fieldOfView="30deg"}});
  if(zoBtn)zoBtn.addEventListener("click",function(){try{mv.zoom(-1.5)}catch(e){mv.fieldOfView="55deg"}});
  auBtn.addEventListener("click",()=>{rotationRequested=!rotationRequested;updateRotation()});
  updateRotation();
}
})();
