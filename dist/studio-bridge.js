(() => {
  'use strict';
  const standalone=window.parent===window, host=standalone?window.opener:window.parent;
  if (!window.CourtStudioSettings || !host || standalone&&new URLSearchParams(location.search).get('studioPreview')!=='1') return;
  const S = window.CourtStudioSettings, scope = document.body.dataset.studioDocument || 'legacy';
  const sheet = document.createElement('style'), editorStyle = document.createElement('style');
  document.head.append(sheet, editorStyle);
  editorStyle.textContent = `
    court-surface{display:block;position:absolute;inset:0;pointer-events:none;z-index:2}
    [data-studio-node]{box-sizing:border-box;pointer-events:auto}
    [data-studio-hidden]{display:none!important}
    [data-studio-no-decoration]::before,[data-studio-no-decoration]::after{display:none!important}
    html.studio-no-rules body *:not([data-studio-node]):not(court-editor):not(court-box):not(court-grip):not(court-handle){border-color:transparent!important}
    html.studio-picking body{cursor:default}
    html.studio-picking [data-studio-node]{cursor:move;touch-action:none}
    [data-studio-editing]{outline:2px solid #173fc4!important;outline-offset:5px;cursor:text!important;white-space:pre-wrap!important;user-select:text!important}
    court-editor{position:fixed;inset:0;pointer-events:none;z-index:2147483646;font:11px/1.4 -apple-system,BlinkMacSystemFont,sans-serif;color:#fff;letter-spacing:0}
    court-box{display:block;position:absolute;outline:1px solid #173fc4;pointer-events:none}
    court-grip{display:block;position:absolute;left:-1px;top:-26px;max-width:min(230px,70vw);height:24px;padding:5px 9px;background:#173fc4;color:white;cursor:grab;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:auto;user-select:none;touch-action:none}
    court-handle{display:block;position:absolute;width:10px;height:10px;background:#fff;border:1px solid #173fc4;pointer-events:auto;touch-action:none;box-sizing:border-box}
    court-handle[data-direction=nw]{left:-5px;top:-5px;cursor:nwse-resize}court-handle[data-direction=ne]{right:-5px;top:-5px;cursor:nesw-resize}
    court-handle[data-direction=sw]{left:-5px;bottom:-5px;cursor:nesw-resize}court-handle[data-direction=se]{right:-5px;bottom:-5px;cursor:nwse-resize}
    court-handle[data-direction=n]{left:calc(50% - 5px);top:-5px;cursor:ns-resize}court-handle[data-direction=s]{left:calc(50% - 5px);bottom:-5px;cursor:ns-resize}
    court-handle[data-direction=w]{left:-5px;top:calc(50% - 5px);cursor:ew-resize}court-handle[data-direction=e]{right:-5px;top:calc(50% - 5px);cursor:ew-resize}
    court-frame{display:block;position:relative;width:calc(100% - 40px);max-width:1440px;margin:32px auto;min-height:40px}
    @media print{court-editor{display:none!important}}
  `;
  const overlay = document.createElement('court-editor'), outline = document.createElement('court-box'), grip = document.createElement('court-grip');
  overlay.setAttribute('aria-hidden', 'true'); overlay.append(outline); outline.append(grip); overlay.hidden = true; document.body.append(overlay);
  for (const direction of ['nw','n','ne','e','se','s','sw','w']) { const handle = document.createElement('court-handle'); handle.dataset.direction = direction; outline.append(handle); }
  let picking = false, current = null, config = S.defaults(), editing = null, gesture = null, inventoryTimer;
  const originals = new Map(), contents = new Map(), added = new Map(), surfaces = new Map(), fontFaces = new Map();
  const send = (type, data = {}) => host.postMessage({ source: 'court-preview', type, scope, ...data }, '*');
  const round = n => Math.round(n * 10) / 10;
  const query = selector => S.selector(selector) ? document.querySelector(selector) : null;
  const recordFor = el => el?.dataset.studioNode ? config.nodes[scope].find(node => node.id === el.dataset.studioNode) : null;
  const propsFor = el => recordFor(el)?.props || config.elements[`${scope}|${path(el)}`] || {};
  function path(el) {
    if (el?.dataset.studioNode) return `#studio-node-${el.dataset.studioNode}`;
    if (el === document.body || !el) return 'body';
    const parts = [];
    while (el && el !== document.body) {
      const tag = el.localName, siblings = [...el.parentElement.children].filter(child => child.localName === tag);
      parts.unshift(`${tag}:nth-of-type(${siblings.indexOf(el) + 1})`); el = el.parentElement;
    }
    return 'body > ' + parts.join(' > ');
  }
  function rememberStyle(el) { if (!originals.has(el)) originals.set(el, el.getAttribute('style')); }
  function positionParent(el) {
    if(el===document.body)return document.body;
    let parent = el.parentElement;
    if (parent?.localName === 'court-surface') return parent.parentElement;
    while (parent && getComputedStyle(parent).display === 'contents') parent = parent.parentElement;
    return parent || document.body;
  }
  function ensurePositioned(el) { if (getComputedStyle(el).position === 'static') { if (!el.dataset.studioNode) rememberStyle(el); el.style.position = 'relative'; } }
  function frameElements() { return [...document.querySelectorAll('main, main > section, main > court-frame, .story-header, .site-header, .story-footer, .site-footer, [data-studio-kind="frame"]')]; }
  function owningFrame(el) {
    const frames = new Set(frameElements());
    for (let node = el; node && node !== document.body; node = node.parentElement) if (frames.has(node)) return node;
    return document.querySelector('main') || document.body;
  }
  function canText(el) { return recordFor(el)?.kind === 'text' || /^(h[1-6]|p|span|a|button|summary|figcaption|label|li|strong|em|small)$/.test(el.localName) && !el.querySelector('img,svg,canvas,video,input,button,section,div,p,ul,ol'); }
  function label(el) {
    const record = recordFor(el); if (record) return record.label || (record.kind === 'text' ? el.textContent.trim().slice(0, 40) : { line:'선', rect:'사각형', image:'이미지', frame:'빈 프레임' }[record.kind]) || '텍스트';
    if (el === document.body) return '페이지 배경';
    if (el.matches('.story-header,.site-header')) return '상단 헤더';
    if (el.matches('.story-footer,.site-footer')) return '하단 푸터';
    if (el.matches('.wordmark')) return '로고';
    if (el.id === 'sources') return '출처와 기록';
    if (el.localName === 'main') return '기사 전체';
    if (el.id === 'cover') return '표지 프레임';
    if (el.localName === 'img') return el.alt || '이미지';
    const title = el.querySelector(':scope > .scene-heading h2, :scope > h2');
    return (title?.textContent || el.textContent || el.id || el.localName).trim().slice(0, 70);
  }
  function metadata(el) {
    const style = getComputedStyle(el), rect = el.getBoundingClientRect(), parent = positionParent(el), parentRect = parent.getBoundingClientRect(), props = propsFor(el), node = recordFor(el);
    return { selector:path(el), tag:el.localName, label:label(el), text:canText(el) ? (props.text ?? el.innerText ?? el.textContent).slice(0,20000) : '', canText:canText(el), isAdded:!!node, kind:node?.kind || (frameElements().includes(el) ? 'frame' : el.localName === 'img' ? 'image' : 'element'), frameSelector:path(owningFrame(el)), parentSelector:node?.parent || path(parent), deletable:el !== document.body, hidden:!!(props.hidden || props.removed), removed:!!props.removed, computed:{color:style.color,backgroundColor:style.backgroundColor,fontFamily:style.fontFamily,fontSize:parseFloat(style.fontSize)||18,letterSpacing:parseFloat(style.letterSpacing)/(parseFloat(style.fontSize)||18)||0,lineHeight:parseFloat(style.lineHeight)/(parseFloat(style.fontSize)||18)||1.8,padding:parseFloat(style.paddingTop)||0,radius:parseFloat(style.borderTopLeftRadius)||0,opacity:Number(style.opacity),fontWeight:Number(style.fontWeight)||400,textAlign:style.textAlign,width:round(el.offsetWidth||rect.width),height:round(el.offsetHeight||rect.height),offsetX:props.offsetX||0,offsetY:props.offsetY||0,rotation:props.rotation||0,zIndex:Number(style.zIndex)||0,layoutMode:props.layoutMode||'flow',localX:round(rect.left-parentRect.left+parent.scrollLeft-parent.clientLeft),localY:round(rect.top-parentRect.top+parent.scrollTop-parent.clientTop),borderWidth:Math.max(...['Top','Right','Bottom','Left'].map(side=>parseFloat(style[`border${side}Width`])||0)),borderColor:style.borderTopColor,borderStyle:['solid','dashed','dotted'].includes(style.borderTopStyle)?style.borderTopStyle:'solid',borderTopWidth:parseFloat(style.borderTopWidth)||0,borderRightWidth:parseFloat(style.borderRightWidth)||0,borderBottomWidth:parseFloat(style.borderBottomWidth)||0,borderLeftWidth:parseFloat(style.borderLeftWidth)||0,marginTop:parseFloat(style.marginTop)||0,marginRight:parseFloat(style.marginRight)||0,marginBottom:parseFloat(style.marginBottom)||0,marginLeft:parseFloat(style.marginLeft)||0,objectFit:style.objectFit||'contain',clipContent:props.clipContent||false,hideDecorations:props.hideDecorations||false} };
  }
  function drawSelection() {
    if (!picking || !current?.isConnected || editing || getComputedStyle(current).display === 'none') { overlay.hidden = true; return; }
    const rect = current.getBoundingClientRect();
    if (!rect.width && !rect.height) { overlay.hidden = true; return; }
    overlay.hidden = false; Object.assign(outline.style,{left:`${rect.left}px`,top:`${rect.top}px`,width:`${rect.width}px`,height:`${rect.height}px`});
    grip.textContent = `${label(current).slice(0,26)} · 이동`;
    grip.style.top = rect.top < 30 ? '1px' : '-26px';
  }
  function select(el, scroll = false) {
    if (!el || el.closest('court-editor,court-surface') && !el.dataset.studioNode) return;
    current = el; if (scroll && !propsFor(el).hidden && !propsFor(el).removed) el.scrollIntoView({block:'center',behavior:'instant'});
    send('selected',metadata(el)); drawSelection();
  }
  function inventory() {
    clearTimeout(inventoryTimer);
    inventoryTimer = setTimeout(() => {
      const frames = frameElements(), frameSet = new Set(frames);
      const candidates = [document.body,...document.querySelectorAll('main,section,header,footer,nav,aside,figure,img,figcaption,h1,h2,h3,h4,p,blockquote,details,summary,hr,button,a,span,[data-studio-node]')];
      const layers = candidates.filter(el => !el.closest('court-editor') && (!el.closest('[data-studio-node]') || el.dataset.studioNode) && (!el.hidden || propsFor(el).hidden || propsFor(el).removed) && (!['span','a'].includes(el.localName) || canText(el))).slice(0,700).map(el => {
        const props = propsFor(el), record = recordFor(el); return {selector:path(el),label:label(el),tag:el.localName,kind:record?.kind || (frameSet.has(el)?'frame':el.localName==='img'?'image':'element'),hidden:!!(props.hidden||props.removed),removed:!!props.removed,frameSelector:path(owningFrame(el)),isAdded:!!record};
      });
      send('inventory',{frames:frames.map(el=>({selector:path(el),label:label(el),isAdded:!!recordFor(el)})),layers});
    },45);
  }
  async function applyFonts(fonts) {
    if (!Array.isArray(fonts) || fonts.length > 200) return;
    for (const record of fonts) {
      if (!record || !/^CourtFont_[a-f0-9]{32}$/.test(record.id) || fontFaces.has(record.id)) continue;
      const source = record.source === 'file' && record.data instanceof ArrayBuffer && record.data.byteLength <= 20*1024*1024 ? record.data : record.source === 'local' && typeof record.local === 'string' && record.local.length <= 200 ? `local(${JSON.stringify(record.local)})` : null;
      if (!source) continue;
      const face = new FontFace(record.id,source); fontFaces.set(record.id,face);
      try { await face.load(); document.fonts.add(face); } catch { fontFaces.delete(record.id); send('error',{message:`${record.name || '추가한 폰트'}: 기사 미리보기에서 폰트를 불러오지 못했습니다.`}); }
    }
    drawSelection();
  }
  function applyProps(el, props) {
    if (!el.dataset.studioNode) rememberStyle(el);
    el.toggleAttribute('data-studio-hidden',!!(props.hidden||props.removed)); el.toggleAttribute('data-studio-no-decoration',!!props.hideDecorations);
    for (const [key,value] of Object.entries(props)) {
      if (['text','hidden','removed','layoutMode','offsetX','offsetY','width','height','rotation','clipContent','hideDecorations','transparentBackground'].includes(key)) continue;
      const property = key === 'radius' ? 'borderRadius' : key;
      const unit = ['fontSize','padding','radius','borderWidth','borderTopWidth','borderRightWidth','borderBottomWidth','borderLeftWidth','marginTop','marginRight','marginBottom','marginLeft'].includes(key)?'px':key==='letterSpacing'?'em':'';
      el.style[property] = String(value)+unit;
    }
    if (props.borderWidth !== undefined || ['Top','Right','Bottom','Left'].some(side=>props[`border${side}Width`]!==undefined)) el.style.borderStyle=props.borderStyle||'solid';
    if (props.layoutMode === 'free') { ensurePositioned(positionParent(el)); Object.assign(el.style,{position:'absolute',left:'0px',top:'0px',margin:'0'}); }
    if ('offsetX' in props || 'offsetY' in props) el.style.translate=`${props.offsetX||0}px ${props.offsetY||0}px`;
    if ('rotation' in props) el.style.rotate=`${props.rotation}deg`;
    if (('offsetX' in props||'offsetY' in props||'rotation' in props||'width' in props)&&getComputedStyle(el).display==='inline')el.style.display='inline-block';
    if ('zIndex' in props&&getComputedStyle(el).position==='static')el.style.position='relative';
    if ('width' in props) { el.style.width=props.width?`${props.width}px`:''; if(props.width)el.style.maxWidth='none'; }
    if ('height' in props) el.style.height=props.height?`${props.height}px`:'';
    if ('clipContent' in props) el.style.overflow=props.clipContent?'hidden':'visible';
    if (props.transparentBackground) el.style.backgroundColor='transparent';
    if(recordFor(el)?.kind==='line'){
      const color=props.backgroundColor||config.global.ink,size=Math.max(2,props.height||2);el.style.backgroundImage='';el.style.backgroundSize='';
      if(!props.transparentBackground&&props.borderStyle==='dashed'){el.style.backgroundColor='transparent';el.style.backgroundImage=`repeating-linear-gradient(to right,${color} 0 ${size*4}px,transparent ${size*4}px ${size*7}px)`;}
      if(!props.transparentBackground&&props.borderStyle==='dotted'){el.style.backgroundColor='transparent';el.style.backgroundImage=`radial-gradient(circle,${color} 48%,transparent 54%)`;el.style.backgroundSize=`${size*2}px ${size}px`;}
    }
    if (typeof props.text === 'string' && canText(el)) {
      if (!el.dataset.studioNode && !contents.has(el)) contents.set(el,[...el.childNodes]);
      if (!editing || editing.el!==el) { if(el.textContent!==props.text)el.replaceChildren(document.createTextNode(props.text)); }
      el.style.whiteSpace='pre-wrap';
    }
  }
  function surfaceFor(parent) {
    ensurePositioned(parent);
    let surface=surfaces.get(parent);
    if(!surface||!surface.isConnected){surface=document.createElement('court-surface');parent.append(surface);surfaces.set(parent,surface);}
    return surface;
  }
  function renderNodes() {
    const records=config.nodes[scope],ids=new Set(records.map(node=>node.id));
    for(const [id,el] of added)if(!ids.has(id)){if(current===el)current=null;el.remove();added.delete(id);}
    for(const record of records){
      let el=added.get(record.id);
      if(!el){el=document.createElement(record.kind==='frame'?'court-frame':'court-element');el.id=`studio-node-${record.id}`;el.dataset.studioNode=record.id;el.dataset.studioKind=record.kind;added.set(record.id,el);}
      el.removeAttribute('style');
      Object.assign(el.style,{display:'block',position:'absolute',left:'0px',top:'0px',width:'280px',minHeight:'1px',color:config.global.ink,zIndex:'3',pointerEvents:'auto'});
      if(record.kind==='text'){el.style.whiteSpace='pre-wrap';el.style.font=`24px/1.6 ${config.global.bodyFont}`;}
      if(record.kind==='line')Object.assign(el.style,{width:'240px',height:'2px',backgroundColor:config.global.ink});
      if(record.kind==='rect')Object.assign(el.style,{width:'160px',height:'120px',backgroundColor:config.global.accent});
      if(record.kind==='frame')Object.assign(el.style,{position:'relative',left:'',top:'',width:'calc(100% - 40px)',height:'420px',margin:'32px auto',backgroundColor:config.global.surface,border:`1px solid ${config.global.line}`,zIndex:'0'});
      if(record.kind==='image'){
        let img=el.querySelector('img');if(!img){img=document.createElement('img');img.alt=record.label||'추가한 이미지';el.replaceChildren(img);}
        if(img.getAttribute('src')!==record.src)img.src=record.src;
        Object.assign(img.style,{display:'block',width:'100%',height:'100%',objectFit:record.props.objectFit||'contain',pointerEvents:'none'});
        el.style.height='200px';
      }
    }
    // Resolve parent frames before their children, independent of serialized array order.
    const pending=[...records];
    for(let pass=0;pending.length&&pass<=records.length*2;pass++)for(let i=pending.length-1;i>=0;i--){
      const record=pending[i],el=added.get(record.id),parent=query(record.parent);
      if(!parent?.isConnected||parent.closest('court-editor')||el===parent)continue;
      if(record.props.layoutMode==='flow'||record.kind==='frame'&&record.props.layoutMode!=='free'){
        const anchor=query(record.after);
        if(S.nodeId(record.after)&&!anchor?.isConnected&&pass<records.length)continue;
        el.style.position='relative';el.style.left='';el.style.top='';
        if(anchor?.parentElement===parent)anchor.after(el);else if(el.parentElement!==parent)parent.append(el);
      }else{const surface=surfaceFor(parent);if(el.parentElement!==surface)surface.append(el);}
      applyProps(el,record.props);pending.splice(i,1);
    }
  }
  function apply(raw) {
    config=S.normalize(raw);const g=config.global;
    const vars={'--paper':g.paper,'--ink':g.ink,'--accent':g.accent,'--accent-ink':g.accent,'--white':g.surface,'--muted':g.muted,'--line':g.line,'--serif':g.titleFont,'--story-body':g.bodyFont,'--story-size':`${g.bodySize}px`,'--story-leading':g.lineHeight,'--story-tracking':`${g.tracking}em`,'--story-title':`${g.titleSize}px`,'--story-title-tracking':`${g.titleTracking}em`,'--story-width':`${g.contentWidth}px`,'--story-space':`${g.sectionSpace}px`};
    for(const [key,value]of Object.entries(vars))document.documentElement.style.setProperty(key,value);
    document.documentElement.style.fontSize=`${g.bodySize}px`;document.documentElement.classList.toggle('studio-no-rules',!g.showRules);
    sheet.textContent=`body{background:var(--paper);color:var(--ink);font-family:var(--story-body)}.prose>p,.doubt-prose>p,.ending p{font-family:var(--story-body);font-size:var(--story-size);line-height:var(--story-leading);letter-spacing:var(--story-tracking)}h1,h2,h3{font-family:var(--serif);letter-spacing:var(--story-title-tracking)}.chapter h2{font-size:clamp(26px,5vw,var(--story-title))}.prose{max-width:min(100%,var(--story-width))}body:not([data-studio-document]) main>section:not(.cover){padding-top:var(--story-space);padding-bottom:var(--story-space)}body:not([data-studio-document]) main h2{font-size:clamp(26px,5vw,var(--story-title));letter-spacing:var(--story-title-tracking)}@media(min-width:701px){body:not([data-studio-document]) .journal{max-width:calc(var(--story-width) + 340px);grid-template-columns:180px minmax(0,1fr);gap:60px}}`;
    for(const [el,style]of originals){if(style===null)el.removeAttribute('style');else el.setAttribute('style',style);el.removeAttribute('data-studio-hidden');el.removeAttribute('data-studio-no-decoration');}
    for(const [el,nodes]of contents)if(typeof config.elements[`${scope}|${path(el)}`]?.text!=='string'){el.replaceChildren(...nodes);contents.delete(el);}
    renderNodes();
    for(const [key,props]of Object.entries(config.elements)){const [target,selector]=key.split('|');if(target!==scope)continue;const el=query(selector);if(el)applyProps(el,props);}
    for(const [parent,surface]of surfaces){if(surface.isConnected&&surface.childElementCount)ensurePositioned(parent);else{surface.remove();surfaces.delete(parent);}}
    drawSelection();inventory();
  }
  function beginEditing() {
    if(!current||!canText(current)||propsFor(current).hidden||propsFor(current).removed)return;
    if(editing)return;
    const el=current;editing={el,text:el.innerText??el.textContent,nodes:[...el.childNodes]};
    el.contentEditable='plaintext-only';el.setAttribute('data-studio-editing','');el.focus();overlay.hidden=true;
    const range=document.createRange();range.selectNodeContents(el);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
    send('editing',{active:true});
  }
  function finishEditing(cancel=false) {
    if(!editing)return;const {el,text,nodes}=editing,updated=(el.innerText??el.textContent).slice(0,20000);editing=null;
    el.removeAttribute('contenteditable');el.removeAttribute('data-studio-editing');el.replaceChildren(...nodes);
    if(!cancel&&updated!==text){send('text-edit',{selector:path(el),text:updated});}
    send('editing',{active:false});drawSelection();
  }
  function startGesture(event,el,direction='move') {
    if(!picking||!el||editing||event.button!==0||el===document.body)return;
    event.preventDefault();const props=propsFor(el),style=getComputedStyle(el);
    gesture={el,direction,pointer:event.pointerId,startX:event.clientX,startY:event.clientY,props:{...props},x:props.offsetX||0,y:props.offsetY||0,width:el.offsetWidth,height:el.offsetHeight,started:false,capture:event.target};
    try{event.target.setPointerCapture(event.pointerId);}catch{}
  }
  function updateGesture(event) {
    if(!gesture||event.pointerId!==gesture.pointer)return;const g=gesture,dx=event.clientX-g.startX,dy=event.clientY-g.startY;
    if(!g.started&&Math.hypot(dx,dy)<3)return;
    if(!g.started){g.started=true;send('transform',{phase:'start',selector:path(g.el)});}
    const props={offsetX:round(g.x+dx),offsetY:round(g.y+dy)};
    if(g.direction!=='move'){
      const horizontal=/[ew]/.test(g.direction),vertical=/[ns]/.test(g.direction),west=g.direction.includes('w'),north=g.direction.includes('n');
      let width=horizontal?Math.max(2,g.width+(west?-dx:dx)):g.width,height=vertical?Math.max(2,g.height+(north?-dy:dy)):g.height;
      if(event.shiftKey&&horizontal&&vertical)height=width*g.height/Math.max(1,g.width);
      props.width=round(Math.min(6000,width));props.height=round(Math.min(6000,height));props.offsetX=round(g.x+(west?g.width-width:0));props.offsetY=round(g.y+(north?g.height-height:0));
    }
    const clean=S.elementStyle(props);const node=recordFor(g.el);if(node)Object.assign(node.props,clean);else{const key=`${scope}|${path(g.el)}`;config.elements[key]||={};Object.assign(config.elements[key],clean);}
    applyProps(g.el,{...g.props,...clean});send('transform',{phase:'update',selector:path(g.el),props:clean});drawSelection();
  }
  function finishGesture(event,cancel=false) {
    if(!gesture||event&&event.pointerId!==gesture.pointer)return;const g=gesture;gesture=null;
    try{g.capture.releasePointerCapture(g.pointer);}catch{}
    if(g.started){if(cancel)send('transform',{phase:'cancel',selector:path(g.el)});else send('transform',{phase:'end',selector:path(g.el)});select(g.el);inventory();}
  }
  window.addEventListener('message',event=>{
    if(event.source!==host||event.data?.source!=='court-studio')return;const data=event.data;
    if(data.type==='fonts')applyFonts(data.fonts);
    if(data.type==='settings'){try{apply(data.settings);}catch(error){send('error',{message:'미리보기 설정을 적용하지 못했습니다. '+error.message});}}
    if(data.type==='pick'){picking=!standalone&&!!data.enabled;document.documentElement.classList.toggle('studio-picking',picking);if(!picking)finishEditing();drawSelection();}
    if(data.type==='navigate')document.getElementById(data.id)?.scrollIntoView({behavior:'instant'});
    if(data.type==='select')select(query(data.selector),!!data.scroll);
    if(data.type==='parent'&&current){let el=current.parentElement;if(el?.localName==='court-surface')el=el.parentElement;select(el===document.documentElement?document.body:el);}
    if(data.type==='edit-text')beginEditing();
    if(data.type==='copy-image'){const el=query(data.selector),image=el?.localName==='img'?el:el?.querySelector('img');const src=image?.getAttribute('src');if(S.imageSource(src))send('copy-image',{src,label:image.alt||'이미지 복사'});}
    if(data.type==='inventory')inventory();
    if(data.type==='insert-context'){
      let anchor=data.frameSelector?query(data.frameSelector):current?owningFrame(current):document.getElementById('cover');
      anchor ||= document.querySelector('main > section,main')||document.body;
      if(data.kind==='frame')send('insert-context',{request:data.request,kind:data.kind,parent:path(anchor.parentElement===document.documentElement?document.body:anchor.parentElement),after:path(anchor)});
      else send('insert-context',{request:data.request,kind:data.kind,parent:path(anchor),parentWidth:anchor.clientWidth,parentHeight:anchor.clientHeight});
    }
    if(data.type==='hello'){send('ready');inventory();}
  });
  document.addEventListener('pointerdown',event=>{
    if(!picking||editing)return;
    const handle=event.target.closest?.('court-handle'),dragGrip=event.target.closest?.('court-grip');
    if(handle||dragGrip){startGesture(event,current,handle?.dataset.direction||'move');return;}
    if(!(event.target instanceof HTMLElement)||event.target.closest('court-editor')||['HTML','SCRIPT','STYLE'].includes(event.target.tagName))return;
    const el=event.target.closest('[data-studio-node]')||event.target;select(el);startGesture(event,el);
  },true);
  document.addEventListener('pointermove',updateGesture,true);
  document.addEventListener('pointerup',event=>finishGesture(event),true);
  document.addEventListener('pointercancel',event=>finishGesture(event,true),true);
  document.addEventListener('click',event=>{if(standalone){const link=event.target.closest?.('a[href]'),href=link?.getAttribute('href');if(href==='studio.html'&&!host.closed){event.preventDefault();host.focus();}else if(['story.html','preview.html'].includes(href)&&!host.closed){event.preventDefault();location.href=href+'?studioPreview=1';}return;}if(!picking||editing?.el.contains(event.target))return;if(event.target.closest?.('court-editor'))return;event.preventDefault();event.stopImmediatePropagation();if(!(event.target instanceof HTMLElement))return;const el=event.target.closest('[data-studio-node]')||event.target;if(!['HTML','SCRIPT','STYLE'].includes(el.tagName))select(el);},true);
  document.addEventListener('dblclick',event=>{if(!picking)return;event.preventDefault();if(!editing)beginEditing();},true);
  document.addEventListener('blur',event=>{if(editing?.el===event.target)finishEditing();},true);
  document.addEventListener('paste',event=>{
    if(!editing)return;event.preventDefault();const text=event.clipboardData.getData('text/plain'),selection=window.getSelection();if(!selection.rangeCount)return;
    const range=selection.getRangeAt(0);range.deleteContents();const node=document.createTextNode(text);range.insertNode(node);range.setStartAfter(node);range.collapse(true);selection.removeAllRanges();selection.addRange(range);
  });
  document.addEventListener('keydown',event=>{
    if(gesture&&event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();finishGesture(null,true);return;}
    if(editing){if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();finishEditing(true);}else if(event.key==='Enter'&&(event.metaKey||event.ctrlKey)){event.preventDefault();finishEditing();}return;}
    if(!picking||/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName))return;
    if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='z'){event.preventDefault();send(event.shiftKey?'redo':'undo');return;}
    if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='y'){event.preventDefault();send('redo');return;}
    if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='d'&&current){event.preventDefault();send('duplicate',{selector:path(current)});return;}
    if(['Delete','Backspace'].includes(event.key)&&current&&current!==document.body){event.preventDefault();send('remove',{selector:path(current)});return;}
    if(event.key==='Escape'){picking=false;document.documentElement.classList.remove('studio-picking');drawSelection();send('pick-ended');return;}
    if(current&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){
      event.preventDefault();const props=propsFor(current),step=event.shiftKey?10:1,patch={offsetX:(props.offsetX||0)+({ArrowLeft:-step,ArrowRight:step}[event.key]||0),offsetY:(props.offsetY||0)+({ArrowUp:-step,ArrowDown:step}[event.key]||0)};
      send('transform',{phase:'start',selector:path(current)});send('transform',{phase:'update',selector:path(current),props:patch});const record=recordFor(current);if(record)Object.assign(record.props,patch);else{const key=`${scope}|${path(current)}`;config.elements[key]||={};Object.assign(config.elements[key],patch);}applyProps(current,{...props,...patch});send('transform',{phase:'end',selector:path(current)});select(current);
    }
  });
  addEventListener('scroll',drawSelection,{passive:true});addEventListener('resize',drawSelection);if('ResizeObserver'in window)new ResizeObserver(drawSelection).observe(document.body);
  send('ready');inventory();
})();
