(() => {
  const scenes=[...document.querySelectorAll('[data-scene]')], views=[...document.querySelectorAll('[data-view]')];
  const canvas=document.querySelector('canvas'), prev=document.querySelector('#prev'), next=document.querySelector('#next');
  const counter=document.querySelector('#counter'), experience=document.querySelector('#experience');
  const reader=document.querySelector('.reader'), restart=document.querySelector('#restart');
  const viewNames={author:'작성자',evaluator:'평가자'};
  const landscape=matchMedia("(min-width:900px) and (min-aspect-ratio:6/5)");
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const state={index:0,step:0,page:0,view:'author'};
  const {stops,frameAt}=DualModel;
  const paragraphs=scenes.map(scene=>[...scene.querySelectorAll('[data-paragraph]')]);
  const originals=paragraphs.map(group=>group.map(p=>p.textContent));
  const sentences=typeof Intl.Segmenter==='function'
    ? new Intl.Segmenter('ko',{granularity:'sentence'}) : null;
  let pages=[];
  const sheet=document.querySelector('.word-sheet'), evidence=document.querySelector('.evidence');
  const choices=[...evidence.querySelectorAll('input')];
  const photoWheel=createPhotoWheel(document.querySelector('.photo-result'));
  const material=document.querySelector('.service-material');
  const service=createServiceMaterial(material,reader,landscape);
  const recap=document.querySelector('.report-recap');
  recap.textContent=service.recap;
  const leverIndex=DualModel.ids.indexOf('lever'),firstScale=stops.indexOf(leverIndex);
  const actions=document.querySelector('.scale-actions');
  const controls=[...actions.querySelectorAll('button')];
  const readRecords=new Set();
  function placeScaleControls(){
    if(actions.hidden || !model)return;
    for(const button of controls){
      const p=model.scaleAnchor(button.dataset.scaleAction);
      button.hidden=!p;
      if(!p)continue;
      button.style.left=p.x+'px';button.style.top=p.y+'px';
      button.style.width=Math.max(44,p.width)+'px';
      button.style.height=Math.max(44,p.height)+'px';
    }
  }
  function showScale(page){
    actions.hidden=page.index!==leverIndex;
    if(actions.hidden)return;
    const beat=page.step-firstScale;
    for(const b of controls){
      b.hidden=b.dataset.scaleAction==='paper'?beat!==0:beat<2 || beat>5;
    }
    placeScaleControls();
  }
  actions.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if(!b || reading.isOpen())return;
    switch(b.dataset.scaleAction){
      case 'paper': go(1);next.focus({preventScroll:true});break;
      case 'folder': reading.folder(b,readRecords);break;
      case 'cloud': reading.record(b,scaleRecords.cloud);break;
    }
  });
  let pausedAt=0;
  const reading=createReadingTools(()=>{
    pausedAt=performance.now();
    cancelAnimationFrame(frame);frame=0;
  },()=>{
    const elapsed=performance.now()-pausedAt;
    travel.start+=elapsed;angle.start+=elapsed;thread.start+=elapsed;
    transition();
  },()=>model?.subjectBounds());
  reading.mark(recap,'AI 탐지 결과',reading.link('share','AI 탐지 결과'));
  photoWheel.reset();
  const words=createWordSheet(sheet,document.querySelector('#classification [data-paragraph="14"]').textContent);
  let model, frame=0, position=0, side=-1, hidden=document.hidden;
  let flying=false;
  function draw(cameraDt=null,opening=null) {
    const card=reader.getBoundingClientRect();
    const wide=landscape.matches;
    material.style.setProperty('--reading-top',card.top+'px');
    const covered=1-card.top/canvas.clientHeight;
    const {route,assembly,blur,load,departurePhase,ending,gesture,linkReveal,recheck,deskFocus,laps,celebration,workTime}=frameAt(opening?.cover || opening?.t<.48 ? stops.length-2 : position);
    const classificationIndex=DualModel.ids.indexOf('classification');
    const textOpacity=Math.min(assembly,Math.max(0,1-Math.abs(route-classificationIndex)));
    const classification=textOpacity>0 && material.hidden;
    const column=wide || classification ? .52 : 1;
    const cameraMoving=model?.draw(route,side,Math.max(.05,Math.min(.6,covered)),column,load,choices.map(c=>c.checked),position!==travel.to && travel.to<travel.from?-1:1,departurePhase,ending,gesture,linkReveal,recheck,deskFocus,laps,celebration,wide && !material.hidden,workTime,knotAmount,cameraDt,opening,route===leverIndex?position-firstScale:null);
    placeScaleControls();
    sheet.hidden=!classification;
    if(classification) {
      const w=canvas.clientWidth,top=64,bottom=card.top;
      const space=w*(1-column);
      const width=Math.max(1,Math.min(640,space*.97,(bottom-top)*1.55));
      sheet.style.width=width+'px';
      sheet.style.left=(w/2-side*(w-space)/2)+'px';
      sheet.style.opacity=String(textOpacity);
      sheet.style.top=(top+bottom)/2+'px';
      const evaluator=state.view==='evaluator';
      words.paint(evaluator?assembly:0,evaluator?blur:0);
    }
    return cameraMoving;
  }
  function fallback() {
    cancelAnimationFrame(frame);
    frame=0;
    experience.classList.remove('transitioning');
    model?.dispose();
    model=null;
    document.body.classList.add('no-graphics');
  }
  const travel={from:0,to:0,start:0,duration:1};
  const thread={from:0,to:0,start:0,duration:1};
  let knotAmount=0, tangled=false;
  const angle={from:-1,to:-1,start:0,duration:1};
  function sample(track,now) {
    const t=Math.min(1,Math.max(0,(now-track.start)/track.duration));
    return t===1 ? track.to : track.from+(track.to-track.from)*(track.linear?t:t*t*(3-2*t));
  }
  function retarget(track,to,duration,now) {
    if(track.to!==to) Object.assign(track,{from:sample(track,now),to,start:now,duration});
  }
  function transition(instant=false) {
    if(flying) return;
    cancelAnimationFrame(frame);
    if(experience.hidden || hidden || reading.isOpen()) return;
    const now=performance.now(),target=state.view==='author'?-1:1;
    const routeFrom=frameAt(sample(travel,now)).route;
    const distance=Math.abs(DualModel.distanceAt(stops[state.step])-DualModel.distanceAt(routeFrom));
    let duration=Math.max(950,Math.min(5400,distance/2.9*1000));
    if(state.step===stops.length-1 || travel.to===stops.length-1) duration=4200;
    else if(scenes[state.index].id==='submission') duration=Math.max(2800,duration);
    else if(stops[state.step]===stops[travel.to] && travel.to!==state.step) duration=scenes[state.index].id==='lever' ? 3200 : 2000;
    const leverIndex=DualModel.ids.indexOf('lever');
    const sameLever=state.index===leverIndex && stops[travel.to]===leverIndex;
    const beat=Math.max(state.step,travel.to)-stops.indexOf(leverIndex);
    if(sameLever) duration=[950,1600,1200,2100,5500,9400,3000][beat];
    const arrivingWork=scenes[state.index].id==='work' && stops[travel.to]===DualModel.ids.indexOf('start');
    const submit=DualModel.ids.indexOf('submission'),submitStart=stops.indexOf(submit);
    const writingPage=state.index===submit && stops[travel.to]===submit && Math.max(state.step,travel.to)===submitStart+1;
    if(writingPage) duration=6500;
    if(arrivingWork) duration=6800;
    if(travel.to!==state.step){
      retarget(travel,state.step,duration,now);
      travel.linear=arrivingWork || writingPage || sameLever;
    }
    retarget(angle,target,780,now);
    retarget(thread,tangled?1:0,480,now);
    if(instant || motion.matches) {
      travel.from=travel.to;
      angle.from=angle.to;thread.from=thread.to;
    }
    experience.classList.toggle('transitioning',position!==travel.to || side!==angle.to);
    let previousTime=now;
    function paint(time) {
      knotAmount=sample(thread,time);
      position=sample(travel,time);
      side=sample(angle,time);
      const pose=frameAt(position);
      const readingAtDesk=(scenes[state.index].id==='work' && pose.workTime>0) ||
        (state.index===submit && state.step===submitStart+1 && pose.route===submit && pose.gesture>=.22);
      // Once the camera holds both landings, let the words accompany the repeated checks.
      const beat=pages[state.page]?.beat;
      const readingAtScale=pose.route===leverIndex && pose.departurePhase===1 &&
        ((beat===3 && pose.laps>=.84 && pose.laps<=1) ||
         (beat===4 && pose.laps>=1.65 && pose.laps<=4));
      experience.classList.toggle('transitioning',(position!==travel.to && !readingAtDesk && !readingAtScale) || side!==angle.to);
      const dt=Math.max(0,Math.min(.1,(time-previousTime)/1000));
      previousTime=time;
      const cameraMoving=draw(instant || motion.matches?null:dt);
      frame=(cameraMoving || position!==travel.to || side!==angle.to || knotAmount!==thread.to) ? requestAnimationFrame(paint) : 0;
    }
    frame=requestAnimationFrame(paint);
  }
  function captionStrength(step) {
    const {route,departurePhase,ending}=frameAt(step);
    return DualModel.perception(route,departurePhase,ending);
  }
  function setCaption(node,source,card,strength) {
    const copy=source.slice(card.start,card.end);
    node.textContent=copy;
    const decorate=()=>reading.decorate(node,Number(node.dataset.paragraph),source,card.start,card.end);
    if(!strength){decorate();return;}
    const fragment=document.createDocumentFragment();
    let offset=card.start, plain='';
    for(const glyph of copy){
      // Source position keeps the same glyph treatment on return and after resizing.
      const seed=Math.imul(offset+Number(node.dataset.paragraph)*257,0x9e3779b1)>>>0;
      offset+=glyph.length;
      if(!/[가-힣]/u.test(glyph) || (seed>>>16)/65536>=strength*.72){
        plain+=glyph;
        continue;
      }
      fragment.append(plain);
      plain='';
      const letter=document.createElement('span');
      letter.className='fracture f'+((seed>>>8)%4);
      letter.textContent=glyph;
      fragment.append(letter);
    }
    fragment.append(plain);
    node.replaceChildren(fragment);
    decorate();
  }
  // Whole student accounts and the first-person passages within shared narration.
  const studentParagraphs=new Set([1,2,3,5,7,9,10,12,13,21,23]);
  const studentPassages={
    8:['나 역시',null],
    16:['나도 연구를',null],
    18:['AI를 사용했는지','이 질문들이'],
    20:['적어도 나는',null]
  };
  function veilStudentVoice(node,source,card){
    const number=Number(node.dataset.paragraph);
    const passage=studentPassages[number];
    if(!studentParagraphs.has(number) && !passage) return;
    const start=passage?Math.max(card.start,source.indexOf(passage[0])):card.start;
    const end=passage?.[1]?Math.min(card.end,source.indexOf(passage[1])):card.end;
    if(start>=end) return;
    const before=source.slice(card.start,start),after=source.slice(end,card.end);
    const veil=document.createElement('span');
    veil.className='student-voice';
    veil.textContent=source.slice(start,end);
    veil.setAttribute('aria-hidden','true');
    const label=document.createElement('span');
    label.className='sr-only';
    label.textContent='학생의 목소리가 흐려집니다.';
    node.replaceChildren(before,veil,label,after);
    reading.decorate(node,number,source,end,card.end);
    reading.decorate(node,number,source,card.start,start);
  }
  // Measure the actual typeset captions, including quote borders and mobile line wrapping.
  function paginate() {
    const old=pages[state.page];
    const anchor=old?.captions[0];
    const result=[];
    const probe=reader.cloneNode(false);
    probe.removeAttribute('tabindex');
    probe.setAttribute('aria-hidden','true');
    probe.inert=true;
    probe.style.visibility='hidden';
    reader.after(probe);
    const section=document.createElement('section');
    probe.append(section);
    for(const [index,group] of paragraphs.entries()) {
      const first=stops.indexOf(index), last=stops.lastIndexOf(index);
      const peak=Math.max(...stops.slice(first,last+1).map((_,i)=>captionStrength(first+i)));
      const chapter=[];
      let captions=[], count=0;
      function finish() {
        if(captions.length) chapter.push({index,captions});
        captions=[];
        count=0;
      }
      function append(n,start,end) {
        const candidate=captions.map(card=>({...card}));
        const tail=candidate.at(-1);
        if(tail?.n===n) tail.end=end;
        else candidate.push({n,start,end});
        section.replaceChildren(...candidate.map(card=>{
          const node=group[card.n].cloneNode(false);
          node.hidden=false;
          setCaption(node,originals[index][card.n],card,peak);
          return node;
        }));
        if(probe.scrollHeight>probe.clientHeight) return false;
        captions=candidate;
        return true;
      }
      for(const [n,source] of originals[index].entries()) {
        const number=Number(group[n].dataset.paragraph);
        // Give each evidence type its own reading beat. Keep questions ahead of the evidence picker.
        if([5,6,7,8,11,14,15,18,9].includes(number) || scenes[index].id==='end' || service.anchors.some(a=>a.paragraph===Number(group[n].dataset.paragraph))) finish();
        const segments=sentences ? Array.from(sentences.segment(source),s=>s.segment)
          : source.match(/.+?(?:[.!?]+[”’"]*(?:\s+|$)|$)/gu);
        const pieces=[];
        for(const segment of segments){
          if(pieces.length && /^\s*\[\d+\]\s*$/.test(segment)) pieces[pieces.length-1]+=segment;
          else pieces.push(segment);
        }
        let offset=0;
        for(const piece of pieces) {
          const end=offset+piece.length;
          // Keep the two tools' readings of the same charter on one beat when they fit.
          if(number===11 && piece.startsWith('국민교육헌장에는')) finish();
          if(count===(scenes[index].id==='lever'?1:number===11?3:2)) finish();
          if(!append(n,offset,end)) {
            finish();
            if(!append(n,offset,end)) {
              // Even a single sentence can exceed the available height in landscape.
              let chunk=offset;
              for(const token of piece.match(/\S+\s*|\s+/gu)) {
                const next=chunk+token.length;
                if(!append(n,chunk,next)) {
                  finish();
                  if(!append(n,chunk,next)) {
                    for(const glyph of token) {
                      if(!append(n,chunk,chunk+glyph.length)) {
                        finish();
                        append(n,chunk,chunk+glyph.length);
                      }
                      chunk+=glyph.length;
                    }
                  }
                }
                chunk=next;
              }
            }
          }
          offset=end;
          count++;
        }
      }
      finish();
      if(scenes[index].id==='results') {
        const reflection=chapter.findIndex(page=>group[page.captions[0].n].dataset.paragraph==='12');
        result.push(...chapter.slice(0,reflection).map(page=>({...page,step:first})),
          {index,captions:[],step:first+1,beat:1},
          ...chapter.slice(reflection).map(page=>({...page,step:last})));
        continue;
      }
      if(scenes[index].id==='lever') {
        // Preserve every caption, leaving the middle beats available for object handling.
        const exit=chapter.pop();
        chapter.forEach((page,i)=>result.push({...page,step:first+Math.min(2,i)}));
        for(let i=chapter.length;i<3;i++)result.push({index,captions:[],step:first+i});
        for(let i=3;i<6;i++)result.push({index,captions:[],step:first+i,beat:i-1});
        result.push({...exit,index,step:last});
        continue;
      }
      if(scenes[index].id==='classification' || scenes[index].id==='end'){
        chapter.forEach(page=>result.push({...page,step:first+page.captions[0].n}));
        continue;
      }
      if(scenes[index].id==='request') chapter.push({index,captions:[],evidence:true});
      while(chapter.length<last-first+1) chapter.push({...chapter.at(-1)});
      chapter.forEach((page,i)=>{
        page.step=first+Math.round(i*(last-first)/Math.max(1,chapter.length-1));
        result.push(page);
      });
    }
    probe.remove();
    pages=result.flatMap(page=>{
      page.material=service.mark(page,paragraphs[page.index],originals[page.index]);
      return page.material==='report-asterisk'
        ? [page,{index:page.index,step:page.step,captions:[],recap:true}] : [page];
    });
    const matches=pages.filter(page=>page.index===state.index && page.recap===old?.recap && (anchor
      ? page.captions.some(c=>c.n===anchor.n && c.start<=anchor.start && anchor.start<c.end)
      : page.evidence===old?.evidence));
    const current=matches.find(page=>page.step===state.step) || matches[0] || result[0];
    Object.assign(state,{page:pages.indexOf(current),step:current.step,index:current.index});
    update();
  }
  function update() {
    experience.dataset.view=state.view;
    scenes.forEach((section,i)=>section.hidden=i!==state.index);
    const page=pages[state.page];
    paragraphs[state.index].forEach((p,n)=>{
      const card=page.captions.find(c=>c.n===n);
      p.hidden=!card;
      if(card){
        const source=originals[state.index][n];
        setCaption(p,source,card,captionStrength(state.step));
        if(state.view==='evaluator') veilStudentVoice(p,source,card);
      }
    });
    const beat=page.beat || 0;

    const caption=document.querySelector('.recheck-caption');
    const lines=state.view==='author'
      ? ['', '내가 넣어 본 사진에는 96% FAKE가 찍혔다. 사진에서 저런 결과가 나오는데, 내 글에 찍힌 숫자는 얼마나 믿을 수 있을까. 그래도 내 글은 한 번 더 확인해 보기로 했다.', '학술적인 표현이라서 높게 나왔나. 이 말을 좀 더 쉽게 써 보자.', '쉬운 말로 바꿨더니 이번엔 너무 포괄적이란다. 또 높다.', '고치고, 올라가고, 다시 내려오고. 이제는 결과를 보기도 전에 고칠 말부터 찾는다.']
      : ['', '작성자가 보관한 사진 검사 화면에는 96% FAKE가 찍혀 있다. 글을 검사했던 도구와는 다른 판정이다.', '학술적인 표현을 쓴 원고에 높은 판정이 찍혔다.', '쉬운 말로 바꾼 원고에도 높은 판정이 찍혔다.', '저울이 내려갈 때마다 아래층 검사대에 결과지가 한 장씩 쌓였다.'];
    caption.hidden=!beat;
    caption.querySelector('p').textContent=lines[beat];
    caption.querySelector('small').hidden=beat!==2;
    const excerpt=page.captions.map(c=>originals[state.index][c.n].slice(c.start,c.end)).join(' ');
    tangled=excerpt.includes('막막');
    service.show(page.material);
    recap.hidden=!page.recap;
    const line=caption.querySelector('p');
    photoWheel.show(beat===1);
    if(beat===2){
      const phrase=state.view==='author'?'높게 나왔나':'높은 판정';
      reading.mark(line,phrase,reading.link('falsePositive',phrase));
    }
    const overview=state.index===scenes.length-1;
    const last=state.page===pages.length-1;
    for(const b of views) {
      b.disabled=overview && !last;
      const name=viewNames[b.dataset.view];
      b.textContent=last?name+'로 처음부터':name;
      if(last) b.removeAttribute('aria-pressed');
      else b.setAttribute('aria-pressed',String(overview || b.dataset.view===state.view));
    }
    evidence.hidden=!page.evidence;
    const id=scenes[state.index].id, following=pages[state.page+1];
    next.textContent=id==='lever'?'다음 →':beat===2 ? '고쳐서 다시 올라가기' : beat===3 ? '다시 반복하기' : id==='classification' && following?.index!==state.index ? '작성 과정 확인'
      : id==='lever' && following?.index===state.index && page.step===stops.indexOf(state.index) && following.step!==page.step && choices.some(c=>c.checked) ? '자료 놓기' : '다음 →';
    showScale(page);
    prev.disabled=state.page===0;
    next.disabled=last;
    counter.textContent=(state.page+1)+' / '+pages.length;
    canvas.setAttribute('aria-label',scenes[state.index].querySelector('h2').textContent+' · '+(overview?['두 아기의 만남','아기 판사와 서기, 방청객','법정과 두 경로 전체'][page.step-stops.indexOf(state.index)]:(state.view==='author'?'작성자':'평가자')+' 경로'));
  }
  function visibleCaptions(){
    return [...reader.querySelectorAll('[data-paragraph],.recheck-caption,.report-recap')]
      .filter(node=>!node.closest('[hidden]'));
  }
  function go(delta) {
    const i=Math.max(0,Math.min(pages.length-1,state.page+delta));
    if(state.page===i) return;
    const previous=new Map(visibleCaptions().map(node=>[node,node.textContent]));
    Object.assign(state,{page:i,step:pages[i].step,index:pages[i].index});
    update();
    for(const node of visibleCaptions()){
      if(node.textContent===previous.get(node))continue;
      for(const animation of node.getAnimations())animation.cancel();
      if(!motion.matches)node.animate([
        {opacity:.5,transform:'translateY(6px)'},
        {opacity:1,transform:'translateY(0)'}
      ],{duration:260,easing:'cubic-bezier(.2,.7,.3,1)'});
    }
    reader.scrollTop=0;
    transition();
  }
  document.fonts.ready.then(()=>{words.refresh();if(!experience.hidden) { paginate(); transition(true); }});

  function startAgain(view) {
    readRecords.clear();
    photoWheel.reset();
    Object.assign(state,{view,page:0,step:pages[0].step,index:pages[0].index});
    for(const choice of choices) choice.checked=choice.defaultChecked;
    document.querySelector('nav details').open=false;
    reader.scrollTop=0;
    update();
    transition(true);
    views.find(button=>button.dataset.view===view).focus();
  }
  restart.onclick=()=>{
    if(flying)return;
    cancelAnimationFrame(frame);frame=0;
    const storyShot=model?.cameraShot();
    experience.hidden=true;
    draw(null,{cover:true});
    const courtShot=model?.cameraShot();
    fly(courtShot,storyShot,true,()=>{
      draw(null,{cover:true});
      cover.hidden=false;
      canvas.setAttribute('aria-label','아기들의 법정');
      cover.querySelector('[data-start="'+state.view+'"]').focus({preventScroll:true});
    });
  };
  prev.onclick=()=>go(-1);
  next.onclick=()=>go(1);
  views.forEach(b=>b.onclick=()=>{
    if(state.page===pages.length-1) return startAgain(b.dataset.view);
    if(b.dataset.view===state.view) return;
    state.view=b.dataset.view;
    update();
    transition();
  });
  document.addEventListener('keydown',e=>{
    if(flying || reading.isOpen() || experience.hidden || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if(!window.getSelection()?.isCollapsed || document.querySelector('details[open]') ||
       e.target.closest?.('input,textarea,select,[contenteditable="true"],details')) return;
    if(!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    go(e.key==='ArrowLeft'?-1:1);
  });
  const cover=document.querySelector('.cover');
  try {
    model=DualModel.create(canvas);
    model.resize();
    draw(null,{cover:true});
  } catch(error) {
    console.warn('두 경로 WebGL',error);
    fallback();
  }
  document.querySelector('.begin-views').addEventListener('click',event=>{
    const choice=event.target.closest('[data-start]');
    if(!choice || flying) return;
    const from=model?.cameraShot();
    readRecords.clear();
    photoWheel.reset();
    for(const c of choices)c.checked=c.defaultChecked;
    document.querySelector('nav details').open=false;
    reader.scrollTop=0;
    pages=[];
    Object.assign(state,{view:choice.dataset.start,index:0,page:0,step:0});
    position=knotAmount=0;tangled=false;
    travel.from=travel.to=thread.from=thread.to=0;
    angle.from=angle.to=side=state.view==='author'?-1:1;
    cover.hidden=true;
    experience.hidden=false;
    experience.inert=true;
    experience.style.visibility='hidden';
    paginate();
    draw();
    const to=model?.cameraShot();
    function arrive(){
      flying=false;
      experience.inert=false;
      experience.style.visibility='';
      draw();
      views.find(b=>b.dataset.view===state.view).focus();
    }
    fly(from,to,false,arrive);
  });
  function fly(from,to,returning,arrive){
    if(!model || motion.matches)return arrive();
    flying=true;
    const start=performance.now();
    const distance=Math.hypot(from.x-to.x,from.y-to.y,from.z-to.z);
    const duration=returning?Math.min(1850,550+distance*22):1850;
    function move(now){
      const progress=Math.min(1,(now-start)/duration);
      if(progress>=1 || motion.matches || !model){
        flying=false;
        return arrive();
      }
      draw(null,{from,to,t:returning?1-progress:progress});
      requestAnimationFrame(move);
    }
    move(start);
  }
  new ResizeObserver(()=>{
    if(!canvas.clientWidth || !canvas.clientHeight) return;
    model?.resize();
    if(flying && experience.hidden)return;
    if(!cover.hidden) draw(null,{cover:true});
    else if(!reading.isOpen()){paginate();transition(true);}
  }).observe(canvas);
  new ResizeObserver(()=>{if(!material.hidden && !experience.hidden && !frame && !reading.isOpen()) transition();}).observe(reader);
  motion.addEventListener('change',()=>transition(true));
  canvas.addEventListener('webglcontextlost',fallback,{once:true});
  document.addEventListener('visibilitychange',()=>{hidden=document.hidden;transition(true);});
  window.addEventListener('pagehide',e=>{if(!e.persisted) fallback();},{once:true});
})();
