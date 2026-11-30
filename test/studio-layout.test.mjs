import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../dist/studio-settings.js';

test('text, visibility, decoration, and free placement edits survive a settings round trip', () => {
  const config=S.defaults();
  config.global.showRules=false;
  config.elements['story|body > main:nth-of-type(1) > section:nth-of-type(1) > h2:nth-of-type(1)']={text:'첫 줄\n두 번째 줄 <script>literal</script>',hidden:true,removed:false,hideDecorations:true,transparentBackground:true,layoutMode:'free',offsetX:-40,offsetY:120,width:320,height:0,rotation:15,zIndex:7,borderBottomWidth:0};
  config.scenes.submission.caption.titleText='새 제목';config.scenes.submission.caption.bodyVisible=false;
  assert.deepEqual(S.normalize(JSON.parse(JSON.stringify(config))),config);
});

test('nested added frames are preserved independently for each article', () => {
  const config=S.defaults();
  config.nodes.story=[
    {id:'text-a',kind:'text',parent:'#studio-node-frame-a',props:{text:'원고',offsetX:24,offsetY:40}},
    {id:'frame-a',kind:'frame',parent:'body > main:nth-of-type(1)',after:'body > main:nth-of-type(1) > section:nth-of-type(1)',props:{height:400,layoutMode:'flow'}},
    {id:'line-a',kind:'line',parent:'#studio-node-frame-a',props:{width:200,height:2,backgroundColor:'#173fc4'}}
  ];
  config.nodes.legacy=[{id:'text-a',kind:'text',parent:'body',props:{text:'다른 기사'}}];
  const result=S.normalize(JSON.parse(JSON.stringify(config)));
  assert.deepEqual(result.nodes,config.nodes);
});

test('import drops cyclic, missing, invalid, and non-frame parents without discarding sound nodes', () => {
  const config=S.defaults();
  config.nodes.story=[
    {id:'good',kind:'text',parent:'body',props:{text:'유지'}},
    {id:'good',kind:'text',parent:'body',props:{text:'덮어쓰지 않음'}},
    {id:'a',kind:'frame',parent:'#studio-node-b'},
    {id:'b',kind:'frame',parent:'#studio-node-a'},
    {id:'child',kind:'text',parent:'#studio-node-a'},
    {id:'orphan',kind:'text',parent:'#studio-node-missing'},
    {id:'bad-parent',kind:'text',parent:'#studio-node-good'},
    {kind:'text',parent:'body'},
    {id:'script',kind:'script',parent:'body'},
    {id:'unsafe',kind:'text',parent:'body,script'}
  ];
  const result=S.normalize(config);
  assert.deepEqual(result.nodes.story,[{id:'good',kind:'text',parent:'body',props:{text:'유지'}}]);
});

test('image sources cannot execute HTML, traverse paths, or load arbitrary remote resources', () => {
  for(const source of ['javascript:alert(1)','data:text/html;base64,PHNjcmlwdD4=','data:image/svg+xml;base64,PHN2Zz4=','https://example.com/image.png','research/images/../../private.png'])assert.equal(S.imageSource(source),false);
  for(const source of ['assets/logo.svg','assets/conceptimg.png','research/images/97984-disaster-girl.jpg','data:image/png;base64,AAAA'])assert.equal(S.imageSource(source),true);
  assert.equal(S.imageSource('data:image/png;base64,'+'A'.repeat(3000000)),false);
});

test('layout controls clamp unsafe numbers while preserving an empty phrase or invisible element', () => {
  const out=S.elementStyle({text:'',opacity:0,width:Infinity,height:-5,offsetX:-90000,rotation:400,zIndex:20000,borderWidth:200,removed:true,position:'fixed',backgroundImage:'url(https://example.com)',onerror:'alert(1)',layoutMode:'invalid'});
  assert.deepEqual(out,{text:'',opacity:0,height:0,offsetX:-6000,rotation:180,zIndex:1000,borderWidth:40,removed:true});
});
