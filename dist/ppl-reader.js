// Only recorded model outputs are replayed here. Moving the boundary never changes a measurement.
function showPplReader(body){
  const data=JSON.parse(document.querySelector('#ppl-data').textContent);
  const {docs,distribution}=data;
  const scale=Math.ceil(Math.max(...docs.flatMap(d=>d.tokens.map(t=>t.nll))));
  const axis=Math.ceil(Math.max(...distribution.map(d=>d.ppl),...docs.map(d=>d.ppl))/10)*10;
  let version=0, compareUnlocked=false, aggregateUnlocked=false;
  body.innerHTML=`<section class="ppl-lab">
    <p>Surprisal은 앞말을 본 모델이 실제로 이어진 표현을 얼마나 예상하기 어려웠는지 나타냅니다. 읽는 위치를 옮겨 보세요. 그 표현에 매긴 확률이 높을수록 surprisal은 작아집니다.</p>
    <article class="ppl-paper">
      <div class="ppl-meta"><strong data-origin></strong><span data-section></span></div>
      <p lang="en" class="ppl-passage"><span data-before></span><mark></mark><span data-after></span></p>
    </article>
    <label class="ppl-line" for="token-position">읽는 위치 <output data-position for="token-position"></output></label>
    <input type="range" id="token-position" min="1" value="1">
    <div class="ppl-line"><h3>다음 토큰 예측</h3><small>모델 확률</small></div>
    <div data-candidates></div>
    <p class="ppl-observed" data-actual></p>
    <figure><figcaption class="ppl-line">토큰별 surprisal <small data-scale></small></figcaption><p class="ppl-note">왼쪽부터 글에 나온 순서예요. 막대가 높을수록 모델이 예상하기 어려웠던 토큰이에요.</p><div class="ppl-bars" aria-hidden="true"></div></figure>
    <div data-compare hidden><div class="ppl-tabs" role="group" aria-label="비교할 글"><button>원문</button><button>GPT-4 수정본</button></div>
    <p class="ppl-note" data-pair></p>
    <details><summary>대응 구절 함께 읽기</summary><small>사람이 쓴 원문</small><p lang="en" data-original></p>
    <small>GPT-4 수정본</small><p lang="en" data-edited></p></details></div>
    <section data-aggregate hidden>
      <h3>문서 전체의 퍼플렉서티</h3><div class="ppl-result"><strong data-score></strong> PPL</div>
      <p data-equation></p><p>이 값이 작을수록 모델이 실제 표현을 더 잘 예상했습니다.</p>
      <label class="ppl-line" for="ppl-boundary">설명용 분류 기준 <output for="ppl-boundary" data-cut></output></label>
      <input id="ppl-boundary" type="range" min="1" step="1" value="40">
      <p data-verdict aria-live="polite"></p>
      <details class="ppl-distribution"><summary>다른 글에서도 겹칠까?</summary>
        <p>같은 수업의 영어 초록입니다. 가로 위치는 문서 PPL, 테두리는 기준 이하의 AI 쪽 판정입니다.</p>
        <p>● 사람 작성　◆ AI 생성</p><div data-plot role="img"></div><div class="ppl-line"><small>0</small><small data-axis></small></div><p data-counts></p>
        <details><summary>초록별 측정값</summary><table><thead><tr><th>원자료 행¹</th><th>출처</th><th>PPL</th><th>분류</th></tr></thead><tbody></tbody></table><small>¹ 각 자료 파일에서 1부터 센 순서</small></details>
      </details>
      <details><summary>연구에서 관찰된 오탐률</summary>
        <p><strong>원문 61.3% · 수정본 11.6%</strong></p>
        <p>비원어민이 쓴 TOEFL 에세이 91편과 GPT-4가 다듬은 같은 글을 검사기 7종으로 판정한 집단 평균입니다. 위 슬라이더와는 별개로 연구팀이 보고한 결과입니다.</p>
        <cite>Liang 외, Patterns (2023), 그림 1</cite>
        <p class="ppl-note" data-audit></p>
      </details>
    </section>
    <details><summary>자료와 계산 조건</summary><p data-method></p>
      <p>모델은 영어 본문만 받았습니다. 공백을 포함하는 조각이나 단어의 일부도 한 토큰이 됩니다. 첫 토큰은 문맥으로만 쓰고, 시작·끝 토큰 및 패딩은 추가하지 않았습니다. 최대 문맥은 1,024토큰, 긴 문서의 창 이동 폭은 512토큰이며 각 대상 토큰을 한 번만 셉니다.</p>
      <p>이 체험은 PPL 하나에 임의의 경계를 둔 설명용 모형입니다. 상용 검사기의 판정 규칙이나 부정행위 확률을 나타내지 않습니다.</p>
      <p>원문은 공개 TOEFL 자료의 첫 글이며 수정 요청에 담긴 원문 전체를 대조했습니다. 두 문서를 다섯 의미 구간으로 대응시켰습니다. 수정본에서는 비용과 위생에 관한 두 문장이 하나로 합쳐집니다.</p>
      <p>분포는 별도의 CS224N 초록 자료입니다. 사람 글에서 제목을 분리한 뒤 두 집단에서 100–149 및 150–199토큰 구간별로 파일 순서상 첫 6편씩 골랐습니다. 표본 선택에 PPL은 사용하지 않았습니다.</p>
      <cite data-source></cite>
    </details></section>`;
  const find=s=>body.querySelector(s);
  const field=name=>find('[data-'+name+']');
  const text=(name,value)=>{field(name).textContent=value;};
  const cursor=find('#token-position'),cut=find('#ppl-boundary');
  const tabs=[...find('.ppl-tabs').children];
  const names=['집에서 요리하기','비용과 위생','성취감','가족 식사','관계'];
  const percent=p=>new Intl.NumberFormat('ko',{maximumSignificantDigits:3,style:'percent'}).format(p);
  const origin=()=>version?'사람 작성 · GPT-4 수정':'사람 작성 · 원문';
  const groupAt=(d,t)=>d.groups.filter(start=>start<=t.start).length-1;
  const groupNote=['선호를 밝히는 도입','수정본에서는 두 문장이 한 문장으로 이어집니다.','요리를 마쳤을 때의 감정','가족 식사에서 나누는 대화','가족 관계에 관한 맺음말'];
  cut.max=axis;
  function renderPrediction(){
    const d=docs[version],i=Number(cursor.value)-1,t=d.tokens[i],g=groupAt(d,t);
    const sectionEnd=d.groups[g+1]??d.text.length;
    text('origin',origin());text('section',names[g]);
    text('before',d.text.slice(d.groups[g],t.start));
    find('mark').textContent=d.text.slice(t.start,t.end);
    text('after',d.text.slice(t.end,sectionEnd));
    text('position',(i+1)+' / '+d.count);
    cursor.setAttribute('aria-valuetext',(i+1)+'번째 토큰 '+d.text.slice(t.start,t.end));
    const candidates=field('candidates');candidates.replaceChildren();
    function row(label,p){
      const line=document.createElement('div'),word=document.createElement('span'),prob=document.createElement('span');
      word.textContent=label;prob.textContent=percent(p);
      line.style.setProperty('--prob',p*100+'%');line.append(word,prob);candidates.append(line);
    }
    for(const [,token,p] of t.top) row(token,p);
    row('나머지 전체',1-t.top.reduce((sum,c)=>sum+c[2],0));
    text('actual','실제 '+d.text.slice(t.start,t.end).replaceAll(' ','␠')+'　'+percent(t.p)+' · surprisal '+t.nll.toFixed(2)+' nat');
    text('scale','0–'+scale+' nat');
    const bars=find('.ppl-bars');
    [...bars.children].forEach((bar,j)=>bar.classList.toggle('unread',j>i));
    compareUnlocked ||= g>0;
    aggregateUnlocked ||= i===d.count-1;
    field('compare').hidden=!compareUnlocked;field('aggregate').hidden=!aggregateUnlocked;
    tabs.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===version)));
    text('pair','같은 대목 · '+groupNote[g]);
    docs.forEach((source,n)=>text(n?'edited':'original',
      source.text.slice(source.groups[g],source.groups[g+1]??source.text.length).trim()));
    if(aggregateUnlocked) classify();
  }
  function setupDocument(i){
    const d=docs[version];cursor.max=d.count;cursor.value=i+1;
    const bars=find('.ppl-bars');bars.replaceChildren();
    for(const t of d.tokens){
      const b=document.createElement('i');b.style.height=(t.nll/scale*100)+'%';bars.append(b);
    }
    renderPrediction();
  }
  tabs.forEach((button,n)=>button.onclick=()=>{
    if(n===version)return;
    const old=docs[version],idx=Number(cursor.value)-1,g=groupAt(old,old.tokens[idx]);
    version=n;
    const d=docs[n],indices=d.tokens.map((t,i)=>groupAt(d,t)===g?i:-1).filter(i=>i>=0);
    const oldGroup=old.tokens.filter(t=>groupAt(old,t)===g);
    const fraction=oldGroup.indexOf(old.tokens[idx])/Math.max(1,oldGroup.length-1);
    setupDocument(indices[Math.round(fraction*(indices.length-1))]);
  });
  const plot=field('plot'),boundary=document.createElement('i');boundary.className='ppl-rule';plot.append(boundary);
  const lanes=[];
  const dots=[...distribution].sort((a,b)=>a.ppl-b.ppl).map(d=>{
    let lane=lanes.findIndex(previous=>d.ppl-previous>axis*.052);
    if(lane<0)lane=lanes.length;
    lanes[lane]=d.ppl;
    const dot=document.createElement('i');dot.className='ppl-dot '+d.source;
    dot.style.left=d.ppl/axis*100+'%';dot.style.bottom=(8+lane*14)+'px';
    plot.append(dot);return {dot,d};
  });
  plot.style.height=(lanes.length*14+12)+'px';
  text('axis',axis+' PPL');
  function classify(){
    const d=docs[version],threshold=Number(cut.value),ai=d.ppl<=threshold;
    text('cut',threshold+' PPL');text('score',d.ppl.toFixed(2));
    text('equation',d.count+'개 토큰의 평균 surprisal '+d.meanNll.toFixed(3)+' nat → exp(평균) = '+d.ppl.toFixed(2));
    text('verdict',origin()+'　→　'+(ai?'AI 쪽':'사람 쪽')+' 분류. '+(!version&&ai?'사람이 쓴 원문이 이 기준 이하에 들어와 오탐이 발생합니다.':'기준 이하이면 AI 쪽으로 분류합니다.'));
    boundary.style.left=threshold/axis*100+'%';
    let humanAi=0,generatedAi=0;
    const tbody=find('tbody');tbody.replaceChildren();
    for(const {dot,d:sample} of dots){
      const flagged=sample.ppl<=threshold,human=sample.source==='human';
      dot.classList.toggle('flag',flagged);
      if(flagged){if(human)humanAi++;else generatedAi++;}
      const tr=tbody.insertRow();
      for(const val of [sample.row+1,human?'사람':'AI',sample.ppl.toFixed(2),flagged?'AI 쪽':'사람 쪽'])tr.insertCell().textContent=val;
    }
    const counts='AI 쪽으로 분류된 초록은 사람 글 12편 중 '+humanAi+'편, AI 글 12편 중 '+generatedAi+'편입니다.';
    text('counts',counts);plot.setAttribute('aria-label',counts);
  }
  text('method',data.model+' · FP32 ONNX · GPT-2 byte-level BPE. Surprisal은 실제 토큰의 조건부 확률에 −ln을 취한 값입니다. 자연로그로 계산한 단위가 nat입니다. 후보 확률은 전체 어휘에 대한 softmax 값이며 ␠는 공백, 0x 표기는 글자 하나를 완성하지 못한 바이트 조각입니다.');
  text('source','연구 자료 · Weixin-Liang/ChatGPT-Detector-Bias @ '+data.studyRevision.slice(0,10)+'　모델·토크나이저 @ '+data.modelRevision.slice(0,10));
  const [a,b]=data.historicalAudit;
  text('audit','출판본 수치를 사용했습니다. arXiv v3는 61.22%와 11.77%를 보고합니다. 공개 점수에 0.5 초과 기준을 적용하면 각각 '+a.positive+'/'+a.total+'와 '+b.positive+'/'+b.total+'입니다.');
  cursor.oninput=renderPrediction;cut.oninput=classify;
  setupDocument(0);
}
