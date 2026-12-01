// Anchors refer to the original manuscript, even when a paragraph spans several stops.
function createReadingTools(pause,resume,subjectBounds){
  const terms={
    falsePositive:['오탐 / 위양성','탐지 대상이 아닌데도 해당한다고 잘못 분류하는 경우예요. AI 글 탐지에서는 사람이 쓴 글을 AI 작성물로 판단하는 경우가 여기에 해당해요.'],
    rate:['오탐률','사람이 쓴 글 전체 가운데 검사기가 AI 작성물로 잘못 분류한 글의 비율이에요.'],
    share:['AI 작성 비율','Turnitin이 검사하는 본문 가운데 AI 작성으로 분류한 부분의 비중이에요. 작성자가 부정행위를 했을 확률과는 달라요.'],
    bias:['자동화 편향','자동화된 시스템의 제안에 지나치게 기대어 다른 정보나 오류 가능성을 충분히 검토하지 않는 경향이에요.'],
    process:['작성 과정','초안을 쓰고 자료를 선택하고 수정한 과정이에요. AI의 도움을 받은 부분과 그 뒤에 직접 검토한 내용도 포함해요.']
  };
  const anchors={8:['작성 과정','process'],10:['탐지기가 틀릴 수 있다는 사실','falsePositive'],12:['그 결과를 받아들일 가능성','bias']};
  const data=JSON.parse(document.querySelector('#reference-data').textContent);
  const dialog=document.querySelector('.reading-dialog'),body=dialog.querySelector('.reading-content');
  const title=dialog.querySelector('h2'),close=dialog.querySelector('.reading-close');
  let origin=null;
  function button(text,action){
    const b=document.createElement('button');b.type='button';b.textContent=text;b.addEventListener('click',action);return b;
  }
  function paragraph(text){
    const p=document.createElement('p');p.textContent=text;body.append(p);
  }
  function place(){
    if(!dialog.open || dialog.dataset.mode!=='term') return;
    const r=origin.getBoundingClientRect(),gap=10,w=dialog.offsetWidth,h=dialog.offsetHeight;
    let left=Math.max(gap,Math.min(innerWidth-w-gap,r.left));
    let top=Math.max(gap,Math.min(innerHeight-h-gap,r.top>=h+gap?r.top-h-gap:r.bottom+gap));
    const figure=subjectBounds();
    if(figure && left<figure.right && left+w>figure.left && top<figure.bottom && top+h>figure.top){
      if(figure.right+2*gap+w<=innerWidth) left=figure.right+gap;
      else if(figure.left>=2*gap+w) left=figure.left-w-gap;
      else if(figure.top-h-gap>60) top=figure.top-h-gap;
    }
    dialog.style.left=left+'px';dialog.style.top=top+'px';
  }
  function open(mode,name,trigger){
    if(!dialog.open){origin=trigger;pause();}
    dialog.dataset.mode=mode;dialog.removeAttribute('style');title.textContent=name;
    body.replaceChildren();
    if(!dialog.open) dialog.showModal();
    close.focus({preventScroll:true});
  }
  function detail(trigger,items){
    open('detail','문서 검사 사례',trigger);
    for(const item of items){
      const number=document.createElement('strong');number.className='detail-number';
      number.textContent=item.value+item.unit;body.append(number);
      paragraph(item.label+' · '+item.description);
      paragraph(item.verification.conditions);
    }
    const cite=document.createElement('cite');cite.textContent=items[0].verification.source;body.append(cite);
  }
  function record(trigger,item,sourceLink=false){
    open('detail',item.title,trigger);
    if(item.value){
      const value=document.createElement('strong');
      value.className='detail-number';value.textContent=item.value;body.append(value);
    }
    paragraph(item.excerpt);
    const cite=document.createElement('cite');cite.textContent=item.note;body.append(cite);
    if(sourceLink && item.url){
      const a=document.createElement('a');a.href=item.url;a.textContent='기사 읽기';
      a.target='_blank';a.rel='noopener noreferrer';cite.append(' · ',a);
    }
  }
  function appendRevisionPair(leaf,pair){
    const columns=document.createElement('div');
    columns.className='revision-pair';
    for(const [label,version] of [['수정 전',pair.before],['수정 후',pair.after]]){
      const column=document.createElement('div'),heading=document.createElement('h4');
      heading.textContent=label;
      const passage=document.createElement('p');
      for(const part of version.segments){
        if(part.changed){
          const mark=document.createElement('mark');
          mark.textContent=part.text;passage.append(mark);
        }else passage.append(part.text);
      }
      column.append(heading,passage);
      if(version.result){
        const result=document.createElement('p');
        result.textContent='이 판본의 검사 결과 · '+version.result;column.append(result);
      }
      columns.append(column);
    }
    leaf.append(columns);
    if(pair.authorReason){
      const reason=document.createElement('p');
      reason.textContent='작성자가 밝힌 수정 이유 · '+pair.authorReason;leaf.append(reason);
    }
  }
  function meetingQuestion(trigger,key){
    const item=meetingQuestions[key];
    if(key==='revision' && manuscriptRevisionPair){
      open('detail',item.title,trigger);
      appendRevisionPair(body,manuscriptRevisionPair);
      paragraph('두 판본은 표현의 변화를 보여준다. 아이디어를 처음 낸 사람까지 알기는 어렵다.');
    }else record(trigger,item);
  }
  function folder(trigger,read,requested=[],initialKey=null){
    open('detail','작업 과정 서류철',trigger);
    const book=document.createElement('div'),index=document.createElement('div'),leaves=document.createElement('div');
    book.className='record-book';index.className='book-index';leaves.className='book-leaves';
    index.setAttribute('role','tablist');index.setAttribute('aria-label','자료 색인');
    book.append(index,leaves);body.append(book);
    const keys=[...new Set([...requested,'draft','history','usage','calendar'])];
    let current=-1;
    function select(i){
      if(i===current)return;
      book.dataset.direction=i<current?'back':'forward';
      current=i;read.add(keys[i]);
      keys.forEach((key,j)=>{
        const tab=index.children[j],leaf=leaves.children[j],active=i===j;
        tab.tabIndex=active?0:-1;
        tab.setAttribute('aria-selected',String(active));
        tab.classList.toggle('is-read',read.has(key));
        leaf.hidden=!active;
      });
    }
    keys.forEach((key,i)=>{
      const item=scaleRecords[key],tab=button(item.label,()=>select(i));
      tab.id='book-tab-'+key;tab.setAttribute('role','tab');
      const leaf=document.createElement('section');
      leaf.id='book-leaf-'+key;leaf.className='book-leaf';leaf.tabIndex=0;
      leaf.setAttribute('role','tabpanel');leaf.setAttribute('aria-labelledby',tab.id);
      tab.setAttribute('aria-controls',leaf.id);
      const heading=document.createElement('h3');
      heading.textContent=item.title.split(' · ').at(-1);leaf.append(heading);
      const pair=key==='history' && manuscriptRevisionPair;
      if(pair){
        heading.textContent='같은 대목에서 바뀐 표현';
        appendRevisionPair(leaf,pair);
        index.append(tab);leaves.append(leaf);return;
      }
      if(requested.includes(key)){
        const task=document.createElement('p');
        task.textContent='요청에 따른 작업 · '+requestTasks[key];leaf.append(task);
      }
      if(item.value){
        const value=document.createElement('strong');value.className='detail-number';
        value.textContent=item.value;leaf.append(value);
      }
      const copy=document.createElement('p'),note=document.createElement('cite');
      if(key!=='research'){
        copy.textContent=(item.paragraph?'작성자의 설명 · ':'')+item.excerpt;
        leaf.append(copy);
      }
      note.textContent=item.note;leaf.append(note);
      index.append(tab);leaves.append(leaf);
    });
    index.addEventListener('keydown',e=>{
      const destinations={ArrowRight:(current+1)%keys.length,ArrowLeft:(current+keys.length-1)%keys.length,Home:0,End:keys.length-1};
      if(!(e.key in destinations))return;
      e.preventDefault();select(destinations[e.key]);index.children[current].focus();
    });
    select(Math.max(0,keys.indexOf(initialKey)));
  }
  function term(key,trigger){
    open('term',terms[key][0],trigger);paragraph(terms[key][1]);
    if(key==='falsePositive'||key==='rate'){
      body.append(button('오탐이 생기는 과정 보기',()=>{
        open('detail','어떻게 사람의 글이 AI로 분류될까?',origin);
        showPplReader(body);
      }));
    }
    place();
  }
  function inline(label,action,hint){
    const b=button(label,e=>{e.stopPropagation();action(e.currentTarget);});
    b.className='term-link';b.setAttribute('aria-haspopup','dialog');
    b.setAttribute('aria-label',label+' · '+hint);
    return b;
  }
  function link(key,label){
    return inline(label,trigger=>term(key,trigger),terms[key][0]+' 설명');
  }
  function mark(node,phrase,control){
    const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
    for(let text=walker.nextNode();text;text=walker.nextNode()){
      const at=text.data.indexOf(phrase);
      if(at<0) continue;
      const word=text.splitText(at);word.splitText(phrase.length);
      word.replaceWith(control);return;
    }
  }
  function decorate(node,number,source,start,end){
    const pair=anchors[number];
    if(pair){
      const [phrase,key]=pair,at=source.indexOf(phrase);
      if(at>=start && at+phrase.length<=end) mark(node,phrase,link(key,phrase));
    }
    if(number===11){
      const charter=data.filter(r=>r.id.startsWith('charter-'));
      for(const [phrase,items] of [['94% AI 생성',data.filter(r=>r.id==='constitution-score')],['93%',charter],['확률 0%',charter]]){
        if(node.textContent.includes(phrase)) mark(node,phrase,inline(phrase,b=>detail(b,items),'검사 사례 보기'));
      }
    }
  }
  close.onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{
    body.replaceChildren();
    origin?.focus({preventScroll:true});origin=null;resume();
  });
  window.addEventListener('resize',place);
  return {decorate,mark,link,record,folder,meetingQuestion,isOpen:()=>dialog.open};
}
