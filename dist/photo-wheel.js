function createPhotoWheel(panel) {
  const wheel=panel.querySelector('.photo-wheel');
  const slides=[...wheel.children], count=slides.length;
  const status=panel.querySelector('[aria-live]');
  const [prev,next]=panel.querySelectorAll('.photo-controls button');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let target=0, position=0, frame=0, pointer=null, startY=0;
  let wheelTime=-Infinity, wheelDelta=0, wheelUsed=false;
  const index=()=>((target%count)+count)%count;
  function paint() {
    slides.forEach((slide,i)=>{
      const angle=(i-position)*2*Math.PI/count;
      const depth=(1+Math.cos(angle))/2;
      slide.style.transform='translateY('+Math.sin(angle)*67+'%) scale('+(.48+.52*depth)+') rotateX('+(-Math.sin(angle)*35)+'deg)';
      slide.style.opacity=String(.13+.87*depth**2);
      slide.style.zIndex=String(Math.round(depth*100));
      slide.setAttribute('aria-hidden',String(i!==index()));
    });

  }
  function move(delta) {
    cancelAnimationFrame(frame);
    target+=delta;
    status.textContent=(index()+1)+' / '+count;
    const from=position,start=performance.now();
    function animate(now) {
      const t=reduced.matches?1:Math.min(1,(now-start)/340);
      position=target+(from-target)*(1-t)**3;
      paint();
      if(t<1) frame=requestAnimationFrame(animate);
    }
    animate(start);
  }
  prev.onclick=()=>move(-1);
  next.onclick=()=>move(1);
  panel.addEventListener('keydown',e=>{
    if(e.key!=='ArrowUp' && e.key!=='ArrowDown') return;
    e.preventDefault();
    move(e.key==='ArrowUp'?-1:1);
  });
  wheel.addEventListener('wheel',e=>{
    if(e.ctrlKey || Math.abs(e.deltaX)>Math.abs(e.deltaY)) return;
    e.preventDefault();
    if(e.timeStamp-wheelTime>150){wheelDelta=0;wheelUsed=false;}
    wheelTime=e.timeStamp;
    wheelDelta+=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?wheel.clientHeight:1);
    if(!wheelUsed && Math.abs(wheelDelta)>=20){move(Math.sign(wheelDelta));wheelUsed=true;}
  },{passive:false});
  wheel.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0) return;
    pointer=e.pointerId;startY=e.clientY;
    wheel.setPointerCapture(pointer);
  };
  wheel.onpointerup=e=>{
    if(pointer!==e.pointerId) return;
    const dy=e.clientY-startY;
    if(Math.abs(dy)>22) move(-Math.sign(dy));
    pointer=null;
  };
  wheel.onlostpointercapture=()=>{pointer=null;};
  function settle(){cancelAnimationFrame(frame);position=target;status.textContent=(index()+1)+' / '+count;paint();}
  return {
    show(visible){if(panel.hidden===visible){panel.hidden=!visible;target=0;settle();}},
    reset(){target=0;settle();}
  };
}
