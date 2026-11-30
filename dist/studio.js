(() => {
  'use strict';
  const S = window.CourtStudioSettings, scene = window.CourtStudioScene, F = window.CourtStudioFonts;
  const storageKey = 'baby-court.studio.v1', frame = document.getElementById('article-frame');
  let config = S.defaults(), activeScene = S.scenes[0][0], activeView = 'scene', inspector = 'scene', selected = null, selectedObject = 'desk', picking = false;
  const history = [], future = []; let saveTimer, toastTimer, storageAvailable = true, saveError = null, inlineEditing = false, unsaved=false;
  let inventory={frames:[],layers:[]},activeFrameSelector='',layerQuery='',layerScope='frame',insertRequest=0;
  const inserts=new Map(),previewWindows=new Set();
  try { const stored = localStorage.getItem(storageKey); if (stored) config = S.normalize(JSON.parse(stored)); } catch { storageAvailable = false; }
  const $ = id => document.getElementById(id);
  function toast(message) { $('toast').textContent = message; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4000); }
  function historyButtons() { $('undo').disabled=!history.length;$('redo').disabled=!future.length; }
  function remember() { const value = JSON.stringify(config); if (history.at(-1) !== value) history.push(value); while(history.length>1&&(history.length>60||history.reduce((sum,item)=>sum+item.length,0)>20000000))history.shift();future.length=0;historyButtons(); }
  function undo() { if(!history.length)return;future.push(JSON.stringify(config));config=S.normalize(JSON.parse(history.pop()));historyButtons();apply();renderProperties();if(selected)send('select',{selector:selected.selector}); }
  function redo() { if(!future.length)return;history.push(JSON.stringify(config));config=S.normalize(JSON.parse(future.pop()));historyButtons();apply();renderProperties();if(selected)send('select',{selector:selected.selector}); }
  function send(type, data = {}) { frame.contentWindow?.postMessage({ source: 'court-studio', type, ...data }, '*'); }
  function broadcast(type,data={}) { for(const preview of previewWindows){if(preview.closed){previewWindows.delete(preview);continue;}preview.postMessage({source:'court-studio',type,...data},'*');} }
  function sendFonts() { const data={fonts:F.list()};send('fonts',data);broadcast('fonts',data); }
  function save() {
    unsaved=true;clearTimeout(saveTimer); $('save-state').textContent = '저장 중…';
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(storageKey, JSON.stringify(config)); storageAvailable = true; saveError = null;unsaved=false; }
      catch { storageAvailable = false; saveError = '자동 저장을 사용할 수 없습니다. 설정을 내보내 보관하세요.'; }
      $('save-state').textContent = storageAvailable ? '브라우저에 저장됨' : '저장 불가 · 내보내기 필요';
    }, 180);
  }
  function applyCaption() {
    const c=config.scenes[activeScene].caption, el=document.querySelector('.viewport-caption');
    Object.assign(el.style,{color:c.color,left:`${c.left}px`,bottom:`${c.bottom}px`});
    Object.assign($('viewport-title').style,{fontFamily:c.titleFont,fontSize:`clamp(22px,4vw,${c.titleSize}px)`,letterSpacing:`${c.tracking}em`});
    Object.assign($('viewport-description').style,{fontFamily:c.bodyFont,fontSize:`${c.bodySize}px`,lineHeight:c.lineHeight,letterSpacing:`${c.tracking}em`});
    $('viewport-title').textContent=c.titleText;$('viewport-description').textContent=c.bodyText;$('viewport-title').hidden=!c.titleVisible;$('viewport-description').hidden=!c.bodyVisible;
  }
  function apply() { if(selected?.isAdded&&!addedNode())selected=null;scene.apply(activeScene, config.scenes[activeScene]); applyCaption(); send('settings', { settings: config });broadcast('settings',{settings:config});save(); }
  function change(mutator, redraw = false) { remember(); mutator(); apply(); if (redraw) renderProperties(); }
  function articleScope() { return $('article-source').value==='story.html'?'story':'legacy'; }
  function elementKey(selector=selected?.selector) { return `${articleScope()}|${selector}`; }
  function addedNode(selector=selected?.selector) { const id=S.nodeId(selector);return id?config.nodes[articleScope()].find(node=>node.id===id):null; }
  function elementProps(selector=selected?.selector,create=false) { const node=addedNode(selector);if(node)return node.props;const key=elementKey(selector);if(create)config.elements[key]||={};return config.elements[key]||{}; }
  function elementValue(key) { return elementProps()[key] ?? selected?.computed[key]; }
  function patchElement(selector,props,record=true) { if(!S.selector(selector))return;if(record)remember();Object.assign(elementProps(selector,true),S.elementStyle(props));apply(); }
  function elementChange(key,value,redraw=false) { patchElement(selected.selector,{[key]:value});if(redraw)renderProperties(); }
  function node(tag, className, text) { const el = document.createElement(tag); if (className) el.className = className; if (text !== undefined) el.textContent = text; return el; }
  function section(title, description) { const el = node('section', 'property-section'); el.append(node('h2', '', title)); if (description) el.append(node('p', '', description)); $('properties').append(el); return el; }
  function range(parent, key, title, value, set, step = 1, unit = '') {
    const root = node('div', 'control'), label = node('label', '', title), row = node('div', 'control-row');
    const slider = node('input'), number = node('input'); const id = `control-${key}`;
    slider.type = 'range'; number.type = 'number'; slider.id = id; label.htmlFor = id;
    for (const input of [slider, number]) { input.min = S.ranges[key][0]; input.max = S.ranges[key][1]; input.step = step; input.value = Number(value).toFixed(step < .1 ? 3 : step < 1 ? 1 : 0); input.setAttribute('aria-label', `${title}${input === number ? ' 숫자 입력' : ''}${unit ? ` (${unit})` : ''}`); }
    const update = event => {
      if (event.target.value === '') return;
      const raw = Number(event.target.value); if (!Number.isFinite(raw)) return;
      const val = Math.min(S.ranges[key][1], Math.max(S.ranges[key][0], raw)); slider.value = val; number.value = val; set(val);
    };
    slider.addEventListener('input', update); number.addEventListener('change', update);
    row.append(slider, number); root.append(label, row); parent.append(root);
    if (unit) label.append(node('span', '', unit));
  }
  function color(parent, key, title, value, set) {
    const root = node('div', 'control'), label = node('label', '', title), row = node('div', 'control-row'), input = node('input'), code = node('input');
    input.type = 'color'; input.value = hex(value); input.id = `color-${key}`; label.htmlFor = input.id;
    code.type = 'text'; code.value = input.value; code.maxLength = 7; code.setAttribute('aria-label', `${title} HEX`);
    input.addEventListener('input', () => { code.value = input.value; set(input.value); });
    code.addEventListener('change', () => { if (/^#[0-9a-f]{6}$/i.test(code.value)) { input.value = code.value; set(code.value); } else { code.value = input.value; toast('#과 6자리 HEX 색상값을 입력해 주세요.'); } });
    row.append(input, code); root.append(label, row); parent.append(root);
  }
  function hex(value) {
    if (/^#[0-9a-f]{6}$/i.test(value || '')) return value;
    const channels = String(value || '').match(/[\d.]+/g); if (!channels || channels.length < 3) return '#ffffff';
    return '#' + channels.slice(0,3).map(v => Math.min(255,Math.round(Number(v))).toString(16).padStart(2,'0')).join('');
  }
  function select(parent, key, title, options, value, set) {
    const root = node('div', 'control'), label = node('label', '', title), input = node('select'); input.id = `select-${key}`; label.htmlFor = input.id;
    for (const [v,t] of options) { const option = node('option','',t); option.value = v; input.append(option); }
    if (![...input.options].some(o=>o.value===String(value))) { const option=node('option','','현재 글꼴');option.value=value;input.append(option); }
    input.value = value; input.addEventListener('change',()=>set(input.value)); root.append(label,input); parent.append(root); return input;
  }
  function font(parent,key,title,value,set) {
    let customInput;
    const options=Object.entries(S.fonts).map(([id,v])=>[v,{serif:'명조 · Noto Serif KR',sans:'고딕 · 시스템 글꼴',mono:'고정폭 · 시스템 글꼴'}[id]]);
    options.push(...F.list().map(record=>[F.family(record),record.name]));
    const dropdown=select(parent,key,title,options,value,v=>{if(customInput)customInput.value=v;set(v);});
    const choose=button(parent,'내 폰트에서 선택…',()=>openFonts(title,dropdown.value,v=>{set(v);renderProperties();}));choose.className='font-choose';
    const manual=node('details','font-manual');manual.append(node('summary','','글꼴 이름 직접 입력'));parent.append(manual);
    const root=node('div','control'), label=node('label','','직접 글꼴 지정'), input=node('input');input.type='text';input.value=value;input.id=`font-${key}`;label.htmlFor=input.id;
    customInput=input;
    input.addEventListener('change',()=>{ if(input.value.trim() && input.value.length<180 && /^[\p{L}\p{N}\s,'".\-_]+$/u.test(input.value)){if(![...dropdown.options].some(o=>o.value===input.value)){const option=node('option','','직접 지정');option.value=input.value;dropdown.append(option);}dropdown.value=input.value;set(input.value);}else toast('글꼴 이름을 확인해 주세요.'); });root.append(label,input);manual.append(root,node('p','hint','이름을 직접 입력할 때는 기기에 설치된 글꼴을 사용합니다.'));
  }
  let localFonts=[], fontSelection=null, fontSetter=null, fontBusy=false, fontRequest=0;
  const fontDialog=$('font-dialog');
  function fontStatus(message) { $('font-status').textContent=message; }
  function fontBusyState(busy) {
    fontBusy=busy;$('font-upload').disabled=busy;$('font-local').disabled=busy||typeof window.queryLocalFonts!=='function'||!window.isSecureContext;
    $('font-apply').disabled=busy||!fontSelection;$('font-list').setAttribute('aria-busy',String(busy));
  }
  function renderFontList() {
    const query=$('font-search').value.trim().toLocaleLowerCase(), saved=F.list(), ids=new Set(saved.map(record=>record.id));
    const entries=[...saved.map(record=>({record,name:record.name,source:record.source})),...localFonts.filter(font=>!saved.some(record=>record.source==='local'&&record.local===(font.postscriptName||font.fullName))).map(font=>{const name=font.fullName||font.family;return {local:font,name:font.style&&!name.toLocaleLowerCase().includes(font.style.toLocaleLowerCase())?`${name} · ${font.style}`:name,source:'local'};})];
    const matches=entries.filter(entry=>`${entry.name} ${entry.local?.family||''}`.toLocaleLowerCase().includes(query));
    const list=$('font-list');list.replaceChildren();
    if(!matches.length) { list.append(node('p','font-empty',query?'찾는 폰트가 없어요. 다른 이름으로 검색하거나 파일을 추가해 주세요.':'설치된 폰트를 찾아보거나, 갖고 있는 폰트 파일을 추가해 주세요.'));return; }
    // Keep a large system library responsive; narrowing the search reveals any font.
    for(const entry of matches.slice(0,150)) {
      const row=node('button','font-option');row.type='button';row.setAttribute('aria-pressed',String(!!fontSelection&&(entry.record?.id===fontSelection.id||!!entry.local&&(entry.local.postscriptName||entry.local.fullName)===fontSelection.local)));
      row.append(node('span','font-option-name',entry.name),node('span','font-option-source',entry.source==='file'?'추가한 파일':entry.record&&ids.has(entry.record.id)?'설치 폰트 · 보관됨':'설치된 폰트'));
      row.addEventListener('click',()=>pickFont(entry));list.append(row);
    }
    if(matches.length>150)list.append(node('p','font-empty',`${matches.length}개 중 150개를 표시하고 있어요. 이름을 검색하면 더 빠르게 찾을 수 있어요.`));
  }
  async function pickFont(entry) {
    if(fontBusy)return;
    const request=++fontRequest;fontBusyState(true);fontStatus('폰트 미리보기를 불러오는 중…');
    try {
      const record=entry.record||await F.fromLocal(entry.local), result=await F.addMany([record]);
      sendFonts();
      if(request!==fontRequest||!fontDialog.open)return;
      fontSelection=record;$('font-preview-text').style.fontFamily=F.family(record);$('font-preview-name').textContent=record.name;
      fontStatus(result.saved?(record.source==='local'?'설치된 폰트예요. 다른 컴퓨터에서는 같은 폰트가 설치돼 있어야 해요.':'폰트를 브라우저에 보관했어요. 적용할 준비가 됐어요.'):'현재 창에서는 사용할 수 있어요. 저장 공간을 사용할 수 없으니 설정 내보내기로 보관해 주세요.');
      renderFontList();
    }catch(error){fontStatus(error.message);}finally{fontBusyState(false);}
  }
  function openFonts(title,value,set) {
    fontRequest++;fontSetter=set;fontSelection=F.list().find(record=>F.family(record)===value)||null;
    $('font-target-label').textContent=`${title}에 적용할 글꼴을 골라 주세요.`;$('font-search').value='';
    $('font-preview-text').style.fontFamily=value;$('font-preview-name').textContent=fontSelection?.name||'폰트를 고르면 여기에서 미리 볼 수 있어요.';
    fontStatus('');renderFontList();fontBusyState(fontBusy);fontDialog.showModal();$('font-search').focus();
  }
  if(typeof window.queryLocalFonts!=='function'||!window.isSecureContext)$('font-local-hint').textContent='이 브라우저에서는 폰트 파일을 추가해 주세요. 설치된 폰트 목록은 Chrome·Edge의 HTTPS 또는 localhost에서 지원해요.';
  $('font-close').addEventListener('click',()=>fontDialog.close());
  fontDialog.addEventListener('close',()=>{fontRequest++;fontSetter=null;renderProperties();});
  $('font-search').addEventListener('input',renderFontList);
  $('font-sample').addEventListener('input',()=>{$('font-preview-text').textContent=$('font-sample').value||'가나다 Aa 0123';});
  $('font-apply').addEventListener('click',()=>{if(!fontSelection||fontBusy||!fontSetter)return;fontSetter(F.family(fontSelection));fontDialog.close();toast('글꼴을 적용했습니다.');});
  $('font-local').addEventListener('click',async()=>{
    fontBusyState(true);fontStatus('설치된 폰트 접근을 허용하면 목록이 표시돼요.');
    try {
      const found=await window.queryLocalFonts();await F.ready;
      localFonts=found;renderFontList();fontStatus(`${found.length}개 폰트를 찾았어요. 이름을 검색하고 미리 본 뒤 적용하세요.`);
    }catch(error){fontStatus(error.name==='NotAllowedError'?'폰트 접근이 허용되지 않았어요. 브라우저의 사이트 권한에서 허용하거나 폰트 파일을 추가해 주세요.':'설치된 폰트 목록을 열지 못했어요. 폰트 파일을 추가해 주세요.');}
    finally{fontBusyState(false);}
  });
  $('font-upload').addEventListener('click',()=>$('font-files').click());
  async function addFontFiles(files) {
    if(fontBusy)return;
    fontBusyState(true);fontStatus('폰트 파일을 불러오는 중…');await F.ready;
    let added=0, last=null, saved=true;const errors=[];
    try {
      for(const file of files) {
        try { const record=await F.fromFile(file), result=await F.addMany([record]);last=record;added++;saved&&=result.saved; }
        catch(error){errors.push(error.message);}
      }
      sendFonts();$('font-search').value='';
      if(last){fontSelection=last;$('font-preview-text').style.fontFamily=F.family(last);$('font-preview-name').textContent=last.name;}
      renderFontList();
      fontStatus([added?`${added}개 폰트를 추가했어요. 골라서 적용하세요.`:'',!saved?'현재 창에서는 사용할 수 있어요. 저장하려면 설정을 내보내 주세요.':'',...errors].filter(Boolean).join(' '));
    }finally{fontBusyState(false);$('font-files').value='';}
  }
  $('font-files').addEventListener('change',event=>addFontFiles([...event.target.files]));
  let dragDepth=0;
  fontDialog.addEventListener('dragenter',event=>{if(![...event.dataTransfer.types].includes('Files'))return;event.preventDefault();dragDepth++;$('font-drop').classList.add('dragging');});
  fontDialog.addEventListener('dragover',event=>{if([...event.dataTransfer.types].includes('Files')){event.preventDefault();event.dataTransfer.dropEffect=fontBusy?'none':'copy';}});
  fontDialog.addEventListener('dragleave',()=>{if(--dragDepth<=0){dragDepth=0;$('font-drop').classList.remove('dragging');}});
  fontDialog.addEventListener('drop',event=>{event.preventDefault();dragDepth=0;$('font-drop').classList.remove('dragging');if(event.dataTransfer.files.length)addFontFiles([...event.dataTransfer.files]);});
  function toggle(parent,key,title,value,set) { const label=node('label','toggle-label'), input=node('input');input.type='checkbox';input.checked=value;input.id=`toggle-${key}`;input.addEventListener('change',()=>set(input.checked));label.append(input,document.createTextNode(title));parent.append(label); }
  function button(parent,title,action) { const el=node('button','',title);el.type='button';el.addEventListener('click',action);parent.append(el);return el; }
  function textControl(parent,key,title,value,set) {
    const root=node('div','control'),label=node('label','',title),input=node('textarea');input.id=`text-${key}`;input.value=value||'';input.rows=4;input.maxLength=20000;label.htmlFor=input.id;
    const commit=()=>{if(input.value!==value){value=input.value;set(value);}};
    input.addEventListener('change',commit);input.addEventListener('keydown',event=>{if(event.key==='Enter'&&(event.metaKey||event.ctrlKey)){event.preventDefault();commit();}});
    root.append(label,input);const actions=node('div','section-actions');button(actions,'문구 적용',commit);root.append(actions);parent.append(root);return input;
  }
  function numeric(parent,key,title,value,set) {
    const root=node('div','compact-control'),label=node('label','',title),input=node('input');input.type='number';input.id=`number-${key}`;input.min=S.ranges[key][0];input.max=S.ranges[key][1];input.step=1;input.value=Math.round(Number(value)||0);label.htmlFor=input.id;
    input.addEventListener('change',()=>{if(input.value==='')return;const value=Number(input.value);if(!Number.isFinite(value))return;const clean=Math.min(S.ranges[key][1],Math.max(S.ranges[key][0],value));input.value=clean;set(clean);});root.append(label,input);parent.append(root);
  }
  function nodeDefaults(kind) {
    const g=config.global,base={layoutMode:'free',offsetX:32,offsetY:32,width:280,height:0,rotation:0,zIndex:3};
    if(kind==='text')Object.assign(base,{text:'여기에 문구를 입력하세요.',fontSize:28,fontFamily:g.bodyFont,color:g.ink,lineHeight:1.6});
    if(kind==='line')Object.assign(base,{width:240,height:2,backgroundColor:g.ink});
    if(kind==='rect')Object.assign(base,{width:160,height:120,backgroundColor:g.accent});
    if(kind==='image')Object.assign(base,{width:320,height:220,objectFit:'contain'});
    if(kind==='frame')Object.assign(base,{layoutMode:'flow',offsetX:0,offsetY:0,width:0,height:420,zIndex:0,backgroundColor:g.surface,borderColor:g.line,borderWidth:1});
    return base;
  }
  const newId=()=>crypto.randomUUID().replaceAll('-','');
  function requestInsert(kind,extra={}) {
    if(config.nodes[articleScope()].length>=150){toast('한 기사에는 추가 요소를 150개까지 보관할 수 있습니다.');return;}
    if(activeView!=='article')setView('article');setPicking(true);const request=++insertRequest;inserts.set(request,{kind,extra,scope:articleScope()});send('insert-context',{kind,request,frameSelector:activeFrameSelector});
  }
  function finishInsert(data) {
    const request=inserts.get(data.request);if(!request||request.scope!==articleScope())return;inserts.delete(data.request);
    const record={id:newId(),kind:request.kind,parent:data.parent,props:nodeDefaults(request.kind),...request.extra};if(data.after)record.after=data.after;
    if(record.kind==='frame')record.label=`빈 프레임 ${config.nodes[articleScope()].filter(n=>n.kind==='frame').length+1}`;
    const proposed=JSON.parse(JSON.stringify(config.nodes[articleScope()]));
    if(record.kind!=='frame'){
      const siblings=proposed.filter(node=>node.parent===data.parent).length,columns=data.parentWidth>=640?2:1,cell=Math.max(64,((data.parentWidth||640)-32*(columns+1))/columns);
      record.props.offsetX=32+(siblings%columns)*(cell+32);record.props.offsetY=32+Math.floor(siblings/columns)*160;
      if(record.props.width)record.props.width=Math.min(record.props.width,cell);
      const parent=proposed.find(node=>node.id===S.nodeId(data.parent)),needed=record.props.offsetY+(record.props.height||100)+32;
      if(parent?.kind==='frame'&&!parent.props.clipContent&&parent.props.height>0&&needed>parent.props.height)parent.props.height=needed;
    }
    const clean=S.normalizeNodes([...proposed,record]);
    if(!clean.some(node=>node.id===record.id)){toast('요소를 추가하지 못했습니다. 이미지 크기 또는 프레임을 확인해 주세요.');return;}
    change(()=>{config.nodes[articleScope()]=clean;});send('select',{selector:`#studio-node-${record.id}`,scroll:true});
  }
  function removeElement(selector=selected?.selector) {
    if(!selector||selector==='body')return;const record=addedNode(selector);
    if(record){
      const ids=new Set([record.id]);let changed=true;while(changed){changed=false;for(const node of config.nodes[articleScope()])if(ids.has(S.nodeId(node.parent))&&!ids.has(node.id)){ids.add(node.id);changed=true;}}
      change(()=>{const nodes=config.nodes[articleScope()];for(const node of nodes){let after=node.after,seen=new Set();while(ids.has(S.nodeId(after))&&!seen.has(after)){seen.add(after);after=nodes.find(candidate=>candidate.id===S.nodeId(after))?.after;}if(node.after!==after){if(after)node.after=after;else delete node.after;}}config.nodes[articleScope()]=nodes.filter(node=>!ids.has(node.id));for(const id of ids)delete config.elements[elementKey(`#studio-node-${id}`)];selected=null;},true);
    }else{patchElement(selector,{removed:true});if(selected?.selector===selector){selected.removed=true;selected.hidden=true;}renderProperties();}
    toast('요소를 삭제했습니다. 실행 취소로 되돌릴 수 있습니다.');
  }
  function duplicateElement(selector=selected?.selector) {
    const record=addedNode(selector);
    if(record){
      const source=config.nodes[articleScope()],ids=new Set([record.id]);let changed=true;while(changed){changed=false;for(const node of source)if(ids.has(S.nodeId(node.parent))&&!ids.has(node.id)){ids.add(node.id);changed=true;}}
      if(source.length+ids.size>150){toast('요소 수가 150개를 넘습니다.');return;}
      const remap=new Map([...ids].map(id=>[id,newId()])),copies=source.filter(node=>ids.has(node.id)).map(node=>{const copy=JSON.parse(JSON.stringify(node));copy.id=remap.get(node.id);const parent=remap.get(S.nodeId(node.parent));if(parent)copy.parent=`#studio-node-${parent}`;const after=remap.get(S.nodeId(node.after));if(after)copy.after=`#studio-node-${after}`;if(node.id===record.id){if(copy.kind==='frame'&&copy.props.layoutMode!=='free')copy.after=selector;else{copy.props.offsetX=(copy.props.offsetX||0)+24;copy.props.offsetY=(copy.props.offsetY||0)+24;}if(copy.label)copy.label+=' 복사';}return copy;});
      const clean=S.normalizeNodes([...source,...copies]);if(clean.length!==source.length+copies.length){toast('이미지 용량 한도를 확인해 주세요.');return;}
      change(()=>config.nodes[articleScope()]=clean);send('select',{selector:`#studio-node-${remap.get(record.id)}`,scroll:true});return;
    }
    if(selected?.canText){requestInsert('text',{props:{...nodeDefaults('text'),...S.elementStyle({...selected.computed,color:hex(selected.computed.color)}),text:elementProps().text??selected.text,layoutMode:'free',offsetX:32,offsetY:32}});return;}
    if(selected?.kind==='image'){send('copy-image',{selector});return;}
    toast('텍스트·이미지와 추가한 프레임을 복제할 수 있습니다.');
  }
  function updateFrameMenu(preserveMissing=false) {
    const select=$('active-frame');select.replaceChildren();
    if(!inventory.frames.some(frame=>frame.selector===activeFrameSelector)&&!(preserveMissing&&activeFrameSelector))activeFrameSelector=inventory.frames.find(frame=>frame.label==='표지 프레임')?.selector||inventory.frames[0]?.selector||'';
    for(const frame of inventory.frames){const option=node('option','',frame.label.slice(0,28));option.value=frame.selector;select.append(option);}
    if(preserveMissing&&activeFrameSelector&&!inventory.frames.some(frame=>frame.selector===activeFrameSelector)){const option=node('option','','선택한 프레임');option.value=activeFrameSelector;select.append(option);}select.value=activeFrameSelector;
  }
  function renderLayerRows() {
    const list=$('layer-list');if(!list)return;list.replaceChildren();const search=layerQuery.trim().toLocaleLowerCase();
    const layers=inventory.layers.filter(layer=>(layerScope==='all'||layer.selector===activeFrameSelector||layer.frameSelector===activeFrameSelector)&&`${layer.label} ${layer.tag}`.toLocaleLowerCase().includes(search));
    for(const layer of layers){
      const row=node('div','layer-row'),visible=node('button','layer-visibility',layer.hidden?'○':'●');visible.type='button';visible.title=layer.hidden?'다시 표시':'숨기기';visible.setAttribute('aria-label',`${layer.hidden?'다시 표시':'숨기기'}: ${layer.label}`);visible.setAttribute('aria-pressed',String(!layer.hidden));visible.disabled=layer.selector==='body';
      visible.addEventListener('click',()=>{patchElement(layer.selector,{hidden:!layer.hidden,removed:false});});
      const choose=node('button','layer-select');choose.type='button';choose.append(node('span','layer-name',layer.label||layer.tag),node('span','layer-meta',`${layer.kind==='frame'?'프레임':layer.isAdded?'추가한 요소':layer.tag}${layer.removed?' · 삭제됨':layer.hidden?' · 숨김':''}`));
      choose.addEventListener('click',()=>{setPicking(true);send('select',{selector:layer.selector,scroll:true});});if(selected?.selector===layer.selector)row.dataset.selected='true';row.append(visible,choose);list.append(row);
    }
    if(!layers.length)list.append(node('p','hint','표시할 레이어가 없습니다. 전체 프레임을 선택하거나 검색어를 바꿔 주세요.'));
    const count=$('layer-count');if(count)count.textContent=`${layers.length}개 요소 · 숨긴 요소도 여기에서 다시 표시할 수 있어요.`;
  }
  function renderLayers() {
    const add=section('프레임과 요소');const actions=node('div','section-actions');add.append(actions);for(const [kind,title]of [['text','텍스트'],['line','선'],['rect','도형'],['image','이미지'],['frame','빈 프레임']])button(actions,title,()=>kind==='image'?$('image-dialog').showModal():requestInsert(kind));
    toggle(add,'rules','기본 구분선 표시',config.global.showRules,v=>change(()=>config.global.showRules=v));
    const layer=section('레이어');select(layer,'layerScope','표시 범위',[['frame','현재 프레임'],['all','전체 프레임']],layerScope,v=>{layerScope=v;renderLayerRows();});
    const search=node('input','layer-search');search.type='search';search.placeholder='문구·이름 검색';search.value=layerQuery;search.setAttribute('aria-label','레이어 검색');search.addEventListener('input',()=>{layerQuery=search.value;renderLayerRows();});
    const count=node('p','hint');count.id='layer-count';const list=node('div','layer-list');list.id='layer-list';layer.append(search,count,list);renderLayerRows();
  }
  function renderProperties() {
    $('properties').replaceChildren(); document.querySelectorAll('[data-inspector]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.inspector===inspector)));
    if(inspector==='global') {
      const g=config.global;
      const colors=section('전체 색상'); for(const [key,title] of [['paper','배경'],['ink','본문'],['accent','강조'],['surface','종이 / 표면'],['muted','보조 글자'],['line','구분선']])color(colors,key,title,g[key],v=>change(()=>g[key]=v));
      const type=section('본문');font(type,'bodyFont','본문 글꼴',g.bodyFont,v=>change(()=>g.bodyFont=v));
      for(const [key,title,step,unit] of [['bodySize','글자 크기',1,'px'],['tracking','자간',.005,'em'],['lineHeight','행간',.05,'배']])range(type,key,title,g[key],v=>change(()=>g[key]=v),step,unit);
      const title=section('제목');font(title,'titleFont','제목 글꼴',g.titleFont,v=>change(()=>g.titleFont=v));range(title,'titleSize','제목 크기',g.titleSize,v=>change(()=>g.titleSize=v),1,'px');range(title,'titleTracking','제목 자간',g.titleTracking,v=>change(()=>g.titleTracking=v),.005,'em');
      const layout=section('읽기 간격');range(layout,'contentWidth','본문 최대 폭',g.contentWidth,v=>change(()=>g.contentWidth=v),10,'px');range(layout,'sectionSpace','장면 위아래 여백',g.sectionSpace,v=>change(()=>g.sectionSpace=v),2,'px');layout.append(node('p','hint','개별 요소에 설정한 속성이 전체 설정보다 우선합니다.'));
      const extras=section('요소와 구분선');toggle(extras,'globalRules','기본 구분선 표시',g.showRules,v=>change(()=>g.showRules=v));button(extras,'레이어에서 문구·이미지 관리',()=>setInspector('layers'));extras.append(node('p','hint','위쪽 도구에서 텍스트·선·도형·이미지·빈 프레임을 추가하세요.'));
    } else if(inspector==='layers') {
      renderLayers();
    } else if(inspector==='element') {
      if(!selected) { const empty=node('div','empty-selection','기사 화면에서 ‘요소 선택’을 켜고 제목·본문·버튼·배경을 클릭하세요.');button(empty,'요소 선택 시작',()=>{setView('article');setPicking(true);});$('properties').append(empty);return; }
      const info=section('선택한 요소');info.append(node('div','selected-label',`${selected.tag} · ${selected.label || '텍스트 없는 요소'}`),node('p','selected-path',selected.selector));
      if(selected.isAdded){const record=addedNode(),control=node('div','control'),label=node('label','','레이어 이름'),input=node('input');input.type='text';input.id='node-name';input.maxLength=100;input.value=record.label||'';input.placeholder='이름을 입력하세요';label.htmlFor=input.id;input.addEventListener('change',()=>{change(()=>record.label=input.value.slice(0,100));send('select',{selector:selected.selector});});control.append(label,input);info.append(control);}
      const actions=node('div','section-actions');info.append(actions);
      button(actions,'상위 요소 선택',()=>send('parent'));
      button(actions,'페이지 배경 선택',()=>send('select',{selector:'body'}));
      button(actions,'설정 초기화',()=>{change(()=>{const record=addedNode();if(record){const text=record.props.text;record.props=nodeDefaults(record.kind);if(text!==undefined)record.props.text=text;}else delete config.elements[elementKey()];},true);send('select',{selector:selected.selector});});
      const visibility=!(elementProps().hidden||elementProps().removed);toggle(info,'elementVisible','화면에 표시',visibility,v=>{patchElement(selected.selector,{hidden:!v,removed:false});renderProperties();});
      if(elementProps().removed)info.append(node('p','hint','삭제된 원본 요소입니다. ‘화면에 표시’를 켜면 복원합니다.'));
      const commands=node('div','section-actions');info.append(commands);
      const copy=button(commands,'복제',()=>duplicateElement());copy.disabled=!(selected.isAdded||selected.canText||selected.kind==='image');
      const remove=button(commands,'삭제',()=>removeElement());remove.className='danger';remove.disabled=!selected.deletable;
      if(selected.canText){
        const content=section('글귀 편집');textControl(content,'element','문구',elementProps().text??selected.text,v=>{if(v!==(elementProps().text??selected.text))elementChange('text',v);});
        button(content,'화면에서 직접 수정',()=>{setPicking(true);send('edit-text');});content.append(node('p','hint','화면에서 더블클릭해도 수정할 수 있어요. Ctrl/⌘+Enter로 완료, Esc로 취소합니다.'));
      }
      if(selected.kind==='line'){const line=section('선');color(line,'line-fill','선 색',elementValue('backgroundColor'),v=>elementChange('backgroundColor',v));line.append(node('p','hint','아래의 폭은 길이, 높이는 선 두께입니다. 회전으로 세로선이나 대각선을 만들 수 있어요.'));}
      const geometry=section('위치와 크기');
      select(geometry,'layoutMode','배치 방식',[['flow','문서 흐름 유지'],['free','프레임 안에서 자유 배치']],elementProps().layoutMode||'flow',v=>{const patch={layoutMode:v,offsetX:v==='free'?selected.computed.localX:0,offsetY:v==='free'?selected.computed.localY:0};if(v==='free')patch.width=selected.computed.width;patchElement(selected.selector,patch);renderProperties();});
      const dimensions=node('div','dimension-grid');geometry.append(dimensions);
      for(const [key,title]of [['offsetX','X 위치'],['offsetY','Y 위치'],['width','폭'],['height','높이']])numeric(dimensions,key,title,elementValue(key),v=>elementChange(key,v));
      geometry.append(node('p','hint','단위 px · 폭/높이 0은 자동. 파란 손잡이로 이동·크기를 조절하고, Shift를 누르면 비율을 유지합니다.'));
      range(geometry,'rotation','회전',elementValue('rotation')||0,v=>elementChange('rotation',v),1,'°');numeric(geometry,'zIndex','겹침 순서',elementValue('zIndex')||0,v=>elementChange('zIndex',v));
      toggle(geometry,'clipContent','프레임 밖 내용 자르기',!!elementValue('clipContent'),v=>elementChange('clipContent',v));
      const placement=node('div','section-actions');geometry.append(placement);button(placement,'배치 초기화',()=>{change(()=>{const props=elementProps(selected.selector,true);for(const key of ['offsetX','offsetY','width','height','rotation','zIndex','layoutMode'])delete props[key];if(addedNode())Object.assign(props,{layoutMode:addedNode().kind==='frame'?'flow':'free',offsetX:32,offsetY:32});},true);send('select',{selector:selected.selector});});
      if(selected.isAdded){
        const record=addedNode(),parents=inventory.frames.filter(frame=>{let id=S.nodeId(frame.selector),seen=new Set();while(id&&!seen.has(id)){if(id===record.id)return false;seen.add(id);id=S.nodeId(config.nodes[articleScope()].find(n=>n.id===id)?.parent);}return true;});
        const parentOptions=parents.map(frame=>[frame.selector,frame.label]);if(!parentOptions.some(([selector])=>selector===record.parent))parentOptions.unshift([record.parent,'기사 전체 · 독립 프레임']);
        select(geometry,'nodeParent','소속 프레임',parentOptions,record.parent,v=>change(()=>{record.parent=v;delete record.after;record.props.layoutMode='free';record.props.offsetX=32;record.props.offsetY=32;},true));
      }
      const type=section('글자');font(type,'fontFamily','글꼴',elementValue('fontFamily'),v=>elementChange('fontFamily',v));
      for(const [key,title,step,unit] of [['fontSize','글자 크기',1,'px'],['letterSpacing','자간',.005,'em'],['lineHeight','행간',.05,'배']])range(type,key,title,elementValue(key),v=>elementChange(key,v),step,unit);
      select(type,'weight','굵기',[300,400,500,600,700,800,900].map(n=>[String(n),String(n)]),String(elementValue('fontWeight')),v=>elementChange('fontWeight',Number(v)));
      select(type,'align','정렬',[['left','왼쪽'],['center','가운데'],['right','오른쪽'],['justify','양쪽']],elementValue('textAlign'),v=>elementChange('textAlign',v));
      const look=section('색상과 여백');color(look,'element-color','글자색',elementValue('color'),v=>elementChange('color',v));color(look,'element-bg','배경색',elementValue('backgroundColor'),v=>elementChange('backgroundColor',v));
      toggle(look,'transparentBackground','배경 색 없음',elementProps().transparentBackground??String(selected.computed.backgroundColor).endsWith(', 0)'),v=>{patchElement(selected.selector,{transparentBackground:v,...(!v?{backgroundColor:hex(elementValue('backgroundColor'))}:{})});});
      for(const [key,title,step,unit] of [['padding','안쪽 여백',1,'px'],['radius','모서리',1,'px'],['opacity','불투명도',.05,'']])range(look,key,title,elementValue(key),v=>elementChange(key,v),step,unit);
      const spacing=node('div','dimension-grid');look.append(spacing);for(const [key,title]of [['marginTop','위 여백'],['marginRight','오른쪽 여백'],['marginBottom','아래 여백'],['marginLeft','왼쪽 여백']])numeric(spacing,key,title,elementValue(key)||0,v=>elementChange(key,v));
      const borders=section('선과 장식');color(borders,'border','선 색',elementValue('borderColor'),v=>elementChange('borderColor',v));range(borders,'borderWidth','선 두께',elementValue('borderWidth')||0,v=>{patchElement(selected.selector,{borderWidth:v,borderTopWidth:v,borderRightWidth:v,borderBottomWidth:v,borderLeftWidth:v});},1,'px');
      select(borders,'borderStyle','선 모양',[['solid','실선'],['dashed','대시'],['dotted','점선']],elementValue('borderStyle')||'solid',v=>elementChange('borderStyle',v));
      const sides=node('div','border-sides');borders.append(sides);for(const [side,title]of [['Top','위쪽'],['Right','오른쪽'],['Bottom','아래쪽'],['Left','왼쪽']])toggle(sides,`side-${side}`,title,(elementValue(`border${side}Width`)||0)>0,v=>elementChange(`border${side}Width`,v?1:0));
      toggle(borders,'decorations','장식 기호 숨기기',!!elementValue('hideDecorations'),v=>elementChange('hideDecorations',v));button(borders,'이 요소의 선 모두 지우기',()=>{patchElement(selected.selector,{borderWidth:0,borderTopWidth:0,borderRightWidth:0,borderBottomWidth:0,borderLeftWidth:0});renderProperties();});
      if(selected.kind==='image'){const image=section('이미지');select(image,'objectFit','프레임에 맞추기',[['contain','전체 보이기'],['cover','꽉 채우기'],['fill','프레임 크기에 맞추기']],elementValue('objectFit')||'contain',v=>elementChange('objectFit',v));}
    } else {
      const state=config.scenes[activeScene], cam=state.camera;
      const camera=section('카메라','드래그로 잡은 시점도 여기에 반영됩니다.');
      for(const [key,title,step,unit] of [['yaw','좌우 회전',1,'°'],['pitch','위아래 각도',1,'°'],['distance','거리',.1,''],['fov','화각',1,'°'],['targetX','바라보는 위치 X',.1,''],['targetY','바라보는 위치 Y',.1,''],['targetZ','바라보는 위치 Z',.1,'']])range(camera,key,title,cam[key],v=>change(()=>cam[key]=v),step,unit);
      const space=section('공간');for(const [key,title] of [['background','배경 / 벽'],['surface','가구'],['paper','원고 / 기록'],['accent','짙은 표면']])color(space,`scene-${key}`,title,state[key],v=>change(()=>state[key]=v));range(space,'exposure','밝기',state.exposure,v=>change(()=>state.exposure=v),.05);
      toggle(space,'grid','바닥 격자',state.grid,v=>change(()=>state.grid=v));toggle(space,'shadows','그림자',state.shadows,v=>change(()=>state.shadows=v));
      button(space,'모든 장면에 공간 설정 적용',()=>change(()=>{for(const [id]of S.scenes)for(const key of ['background','surface','paper','accent','exposure','grid','shadows'])config.scenes[id][key]=state[key];}));
      const object=section('오브젝트','뷰포트에서 모형을 클릭하거나 아래에서 선택하세요.');
      const names={desk:'작성자의 책상',manuscript:'원고',report:'검사 결과지 모형',records:'과정 기록 모형',podium:'판사석',benches:'방청석',floor:'바닥',wall:'법정 벽'};
      select(object,'object','편집할 오브젝트',S.objects.map(id=>[id,names[id]]),selectedObject,id=>{selectedObject=id;scene.select(id);renderProperties();});
      const props=state.objects[selectedObject] || {};
      const set=(key,v)=>change(()=>{state.objects[selectedObject] ||= {};state.objects[selectedObject][key]=v;});
      toggle(object,'visible','화면에 표시',props.visible!==false,v=>set('visible',v));
      for(const [key,title] of [['x','이동 X'],['y','이동 Y'],['z','이동 Z'],['rx','회전 X'],['ry','회전 Y'],['rz','회전 Z'],['sx','크기 X'],['sy','크기 Y'],['sz','크기 Z']])range(object,key,title,props[key]??(key.startsWith('s')?1:0),v=>set(key,v),key.startsWith('r')?1:.1,key.startsWith('r')?'°':'');
      color(object,'material','표면 색상',props.color||(['manuscript','report','records'].includes(selectedObject)?state.paper:['wall','floor'].includes(selectedObject)?state.background:state.surface),v=>set('color',v));range(object,'roughness','표면 거칠기',props.roughness??.8,v=>set('roughness',v),.05);
      button(object,'이 오브젝트 초기화',()=>change(()=>{delete state.objects[selectedObject];},true));
      const caption=section('장면 자막'), c=state.caption;
      toggle(caption,'captionTitleVisible','제목 문구 표시',c.titleVisible,v=>change(()=>c.titleVisible=v));textControl(caption,'captionTitle','제목 문구',c.titleText,v=>change(()=>c.titleText=v));
      toggle(caption,'captionBodyVisible','설명 문구 표시',c.bodyVisible,v=>change(()=>c.bodyVisible=v));textControl(caption,'captionBody','설명 문구',c.bodyText,v=>change(()=>c.bodyText=v));
      font(caption,'captionTitleFont','제목 글꼴',c.titleFont,v=>change(()=>c.titleFont=v));
      font(caption,'captionBodyFont','설명 글꼴',c.bodyFont,v=>change(()=>c.bodyFont=v));
      color(caption,'caption-color','글자색',c.color,v=>change(()=>c.color=v));
      for(const [key,title,step,unit] of [['titleSize','제목 크기',1,'px'],['bodySize','설명 크기',1,'px'],['tracking','자간',.005,'em'],['lineHeight','설명 행간',.05,'배'],['left','왼쪽 여백',1,'px'],['bottom','아래 여백',1,'px']])range(caption,key,title,c[key],v=>change(()=>c[key]=v),step,unit);
    }
  }
  function setInspector(value) { inspector=value;renderProperties();document.querySelector('.inspector').scrollTop=0; }
  function setPicking(value) { picking=value;$('pick').setAttribute('aria-pressed',String(value));$('pick').textContent=value?'선택 중 · Esc 종료':'요소 선택';send('pick',{enabled:value}); }
  function setView(value) {
    activeView=value;$('scene-view').hidden=value!=='scene';$('article-view').hidden=value!=='article';$('article-tools').hidden=value!=='article';$('layout-tools').hidden=value!=='article';$('scene-indicator').hidden=value==='article';
    document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===value)));
    if(value==='scene'){setInspector('scene');scene.draw();}else if(inspector==='scene')setInspector('global');
    $('context-note').textContent=value==='scene'?'책상과 기록의 관계를 살펴보는 공간 시안입니다. 실제 증빙 문서가 아닙니다.':'드래그 이동 · 손잡이로 크기 조절 · 더블클릭 문구 수정 · Delete 삭제 · Ctrl/⌘+Z 실행 취소';
  }
  function navigateScene(id) {
    activeScene=id;const index=S.scenes.findIndex(s=>s[0]===id), meta=S.scenes[index], number=String(index+1).padStart(2,'0');
    document.querySelectorAll('[data-scene]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scene===id)));
    $('scene-indicator').textContent=`${number} / ${meta[1]}`;$('viewport-number').textContent=`장면 ${number}`;$('viewport-title').textContent=meta[1];$('viewport-description').textContent=meta[2];
    scene.select(null);scene.apply(id,config.scenes[id]);applyCaption();if(inspector==='scene')renderProperties();
    const targets=$('article-source').value==='story.html'?S.scenes.map(s=>s[0]):['cover','journal','journal','evidence-room','burden','ending'];
    send('navigate',{id:targets[index]});
  }
  S.scenes.forEach(([id,title],index)=>{const b=node('button','scene-button');b.dataset.scene=id;b.setAttribute('aria-pressed',String(index===0));b.append(node('span','number',String(index+1).padStart(2,'0')),node('strong','',title));b.addEventListener('click',()=>navigateScene(id));$('scene-list').append(b);});
  document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
  document.querySelectorAll('[data-inspector]').forEach(b=>b.addEventListener('click',()=>{ if(b.dataset.inspector!=='scene'&&activeView==='scene')setView('article');if(b.dataset.inspector==='scene'&&activeView==='article')setView('scene');setInspector(b.dataset.inspector); }));
  document.querySelectorAll('[data-camera-view]').forEach(b=>b.addEventListener('click',()=>{remember();scene.view(b.dataset.cameraView);}));
  $('camera-reset').addEventListener('click',()=>change(()=>{config.scenes[activeScene].camera=S.defaults().scenes[activeScene].camera;},true));
  $('pick').addEventListener('click',()=>{setPicking(!picking);if(picking)setInspector('element');});
  $('preview-width').addEventListener('change',()=>{frame.style.width=$('preview-width').value;});
  $('article-source').addEventListener('change',()=>{const value=$('article-source').value;if(!['story.html','preview.html'].includes(value))return;selected=null;inventory={frames:[],layers:[]};activeFrameSelector='';frame.src=value;$('open-preview').href=value;setPicking(false);renderProperties();});
  $('active-frame').addEventListener('change',()=>{activeFrameSelector=$('active-frame').value;setPicking(true);send('select',{selector:activeFrameSelector,scroll:true});});
  $('show-layers').addEventListener('click',()=>setInspector('layers'));
  $('open-preview').addEventListener('click',event=>{event.preventDefault();const preview=window.open(`${$('article-source').value}?studioPreview=1`,'_blank');if(preview)previewWindows.add(preview);else toast('미리보기 창을 열지 못했습니다. 브라우저에서 팝업을 허용해 주세요.');});
  document.querySelectorAll('[data-add]').forEach(button=>button.addEventListener('click',()=>button.dataset.add==='image'?$('image-dialog').showModal():requestInsert(button.dataset.add)));
  $('add-logo').addEventListener('click',()=>{$('image-dialog').close();requestInsert('image',{src:'assets/logo.svg',label:'로고',props:{...nodeDefaults('image'),backgroundColor:config.global.ink,padding:16}});});
  $('add-concept').addEventListener('click',()=>{$('image-dialog').close();requestInsert('image',{src:'assets/conceptimg.png',label:'법정 컨셉 이미지'});});
  $('add-image-file').addEventListener('click',()=>$('image-file').click());
  $('image-file').addEventListener('change',async event=>{
    const file=event.target.files[0];if(!file)return;
    try{
      if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)||file.size>2*1024*1024)throw new Error('PNG·JPG·WebP·GIF 이미지 중 2MB 이하 파일을 선택해 주세요.');
      const src=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('이미지 파일을 읽지 못했습니다.'));reader.readAsDataURL(file);});
      if(!S.imageSource(src))throw new Error('지원하지 않는 이미지 파일입니다.');const image=new Image();image.src=src;await image.decode();
      $('image-dialog').close();requestInsert('image',{src,label:file.name.slice(0,100)});
    }catch(error){toast(error.message==='The source image cannot be decoded.'?'이미지를 열지 못했습니다. 다른 파일을 선택해 주세요.':error.message);}finally{event.target.value='';}
  });
  frame.addEventListener('load',()=>{send('hello');sendFonts();send('settings',{settings:config});send('pick',{enabled:picking});});
  window.addEventListener('message',event=>{
    if(event.data?.source!=='court-preview')return;
    if(event.source!==frame.contentWindow){if(!previewWindows.has(event.source))return;if(event.data.type==='ready'){event.source.postMessage({source:'court-studio',type:'settings',settings:config},'*');event.source.postMessage({source:'court-studio',type:'fonts',fonts:F.list()},'*');}return;}
    if(event.data.type==='ready'){sendFonts();send('settings',{settings:config});send('pick',{enabled:picking});}
    if(event.data.scope&&event.data.scope!==articleScope())return;
    if(event.data.type==='selected'&&S.selector(event.data.selector)){selected=event.data;activeFrameSelector=selected.frameSelector||activeFrameSelector;updateFrameMenu(true);setInspector('element');}
    if(event.data.type==='inventory'){inventory={frames:event.data.frames||[],layers:event.data.layers||[]};updateFrameMenu();if(inspector==='layers')renderLayerRows();}
    if(event.data.type==='insert-context')finishInsert(event.data);
    if(event.data.type==='copy-image'&&S.imageSource(event.data.src))requestInsert('image',{src:event.data.src,label:event.data.label,...(event.data.src==='assets/logo.svg'?{props:{...nodeDefaults('image'),backgroundColor:config.global.ink,padding:16}}:{})});
    if(event.data.type==='text-edit'&&S.selector(event.data.selector)){patchElement(event.data.selector,{text:event.data.text});send('select',{selector:event.data.selector});}
    if(event.data.type==='editing')inlineEditing=!!event.data.active;
    if(event.data.type==='undo')undo();
    if(event.data.type==='redo')redo();
    if(event.data.type==='remove')removeElement(event.data.selector);
    if(event.data.type==='duplicate')duplicateElement(event.data.selector);
    if(event.data.type==='transform'){
      const data=event.data;if(!S.selector(data.selector))return;
      if(data.phase==='start')remember();
      if(data.phase==='update'){const props=S.elementStyle(data.props);Object.assign(elementProps(data.selector,true),props);if(selected?.selector===data.selector){Object.assign(selected.computed,props);for(const [key,value]of Object.entries(props)){const input=$(`number-${key}`);if(input)input.value=value;}}save();}
      if(data.phase==='end'){save();broadcast('settings',{settings:config});}
      if(data.phase==='cancel')undo();
    }
    if(event.data.type==='pick-ended')setPicking(false);
    if(event.data.type==='error')toast(event.data.message);
  });
  $('undo').addEventListener('click',undo);$('redo').addEventListener('click',redo);
  document.addEventListener('keydown',event=>{
    if(/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)||event.target.isContentEditable||inlineEditing||document.querySelector('dialog[open]'))return;
    if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='z'){event.preventDefault();event.shiftKey?redo():undo();}
    else if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='y'){event.preventDefault();redo();}
    else if(activeView==='article'&&picking&&selected&&(event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='d'){event.preventDefault();duplicateElement();}
    else if(activeView==='article'&&picking&&selected&&['Delete','Backspace'].includes(event.key)){event.preventDefault();removeElement();}
  });
  $('export').addEventListener('click',async()=>{await F.ready;try{const data=JSON.stringify({...S.normalize(config),fontFiles:F.pack()},null,2),url=URL.createObjectURL(new Blob([data],{type:'application/json'})),link=node('a');link.href=url;link.download=`baby-court-settings-${new Date().toISOString().slice(0,10)}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('설정과 추가한 폰트를 JSON 파일로 내보냈습니다.');}catch{toast('설정을 내보내지 못했습니다. 다시 시도해 주세요.');}});
  $('import').addEventListener('click',()=>$('import-file').click());
  $('import-file').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{if(file.size>96_000_000)throw new Error('폰트와 이미지를 포함한 설정 파일은 96MB 이하로 선택해 주세요.');const raw=JSON.parse(await file.text()),incoming=S.normalize(raw);await F.ready;const fonts=await F.unpack(raw.fontFiles),result=await F.addMany(fonts);remember();config=incoming;selected=null;sendFonts();apply();renderProperties();toast(result.saved?'설정과 폰트를 불러왔습니다.':'설정을 불러왔습니다. 폰트 자동 저장이 불가능하니 내보낸 파일을 보관해 주세요.');}catch(error){toast(error instanceof SyntaxError?'JSON 파일을 읽을 수 없습니다.':error.message);}finally{event.target.value='';}});
  $('reset').addEventListener('click',()=>$('reset-dialog').showModal());
  $('reset-dialog').addEventListener('close',()=>{if($('reset-dialog').returnValue==='reset')change(()=>{config=S.defaults();},true);});
  const available=scene.init({onGestureStart:remember,onSelect:id=>{selectedObject=id;setInspector('scene');$('select-object').closest('section').scrollIntoView({block:'start'});},onCamera:cam=>{for(const [key,value]of Object.entries(cam)){const el=$(`control-${key}`);if(el){el.value=value;el.parentElement.querySelector('[type=number]').value=Number(value.toFixed(2));}}save();}});
  navigateScene(activeScene);renderProperties();apply();setView('article');setPicking(true);setInspector('layers');
  F.ready.then(result=>{sendFonts();renderProperties();if(result.failed)toast('일부 보관 폰트를 열지 못했습니다. 폰트 파일을 다시 추가해 주세요.');});
  if(!available)toast('3D를 사용할 수 없습니다. 기사 화면과 숫자 설정은 사용할 수 있습니다.');
  if(!storageAvailable||saveError)toast('자동 저장을 사용할 수 없으면 설정 내보내기로 보관하세요.');
  window.addEventListener('pagehide',()=>{if(!unsaved)return;try{localStorage.setItem(storageKey,JSON.stringify(config));}catch{}});
})();
