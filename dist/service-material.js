// Offline editorial exhibits. Only the display fields are embedded in the built article.
function createServiceMaterial(layer,reader,wide){
  const records=JSON.parse(document.querySelector('#service-data').textContent);
  const star=records.find(r=>r.id==='report-asterisk');
  const pair=records.filter(r=>r.id.startsWith('guide-'));
  let active='';
  function node(tag,cls,copy){
    const el=document.createElement(tag);
    if(cls) el.className=cls;
    if(copy!==undefined) el.textContent=copy;
    return el;
  }
  function button(copy,handler){
    const b=node('button','',copy);
    b.type='button';
    b.onclick=handler;
    return b;
  }
  function wing(side,...children){
    const block=node('div','service-wing '+side);
    block.append(...children);
    return block;
  }
  function renderCycle(record){
    const t=record.displayText, tabs=node('div','service-steps'), note=node('p','step-note');
    note.setAttribute('aria-live','polite');
    const buttons=t.steps.map((name,i)=>button(name,()=>select(i)));
    function select(i){
      buttons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
      note.textContent=t.notes[i];
      layer.dataset.stage=['detect','rewrite','recheck'][i];
    }
    tabs.append(...buttons);
    const left=wing(record.side,node('span','evidence-label',t.brand),node('strong','tool-name',t.tools[0]),node('p','',t.roles[0]),tabs,note);
    const right=wing('right',node('strong','tool-name',t.tools[1]),node('p','',t.roles[1]),
      node('p','editorial',t.editorial));
    layer.append(left,right);
    select(0);
  }
  function renderGuides(){
    const reading=node('p','guide-question editorial');
    reading.setAttribute('aria-live','polite');
    const buttons=[];
    function select(index){
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
      reading.textContent=pair[index].displayText.reading;
    }
    for(const [i,record] of pair.entries()){
      const copy=record.displayText;
      const b=button(copy.question,()=>select(i));
      buttons.push(b);
      layer.append(wing(record.side,node('span','evidence-label',copy.label),b,node('p','guide-summary',copy.summary)));
    }
    layer.append(reading);
    select(0);
  }
  function renderStar(){
    const t=star.displayText;
    const detail=node('p','star-detail',t.summary);
    detail.id='report-symbol-meaning';detail.hidden=true;
    const toggle=button('',()=>{
      detail.hidden=!detail.hidden;
      toggle.setAttribute('aria-expanded',String(!detail.hidden));
    });
    toggle.setAttribute('aria-controls',detail.id);
    toggle.setAttribute('aria-expanded','false');
    toggle.append(node('strong','',t.symbol),node('span','',t.question));
    layer.append(wing(star.side,node('span','evidence-label','Turnitin 보고서'),toggle,detail,node('p','editorial',t.editorial)));
  }
  function relocate(){
    if(wide.matches) reader.after(layer);
    else reader.append(layer);
  }
  relocate();
  wide.addEventListener('change',relocate);
  return {
    anchors:records.map(r=>r.sceneAnchor),
    mark(page,group,originals){
      const record=records.find(({sceneAnchor:a})=>page.captions.some(c=>{
        if(Number(group[c.n].dataset.paragraph)!==a.paragraph) return false;
        const offset=originals[c.n].indexOf(a.phrase);
        return c.start<=offset && offset<c.end;
      }));
      return record?.id;
    },
    show(id){
      if((id||'')===active) return;
      active=id||'';
      layer.replaceChildren();
      layer.hidden=!active;
      layer.dataset.kind=active;
      if(active==='rewrite-cycle') renderCycle(records.find(r=>r.id===active));
      else if(active===star.id) renderStar();
      else if(active) renderGuides();
    },
    recap:star.displayText.summary
  };
}
