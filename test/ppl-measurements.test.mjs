import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const data=JSON.parse(readFileSync(new URL('../src/ppl-measurements.json',import.meta.url)));
test('each recorded prediction scores the next token in the unchanged source text',()=>{
  for(const doc of data.docs){
    let end=doc.tokens[0].start, total=0;
    assert.equal(doc.text.slice(0,end),'I');
    for(const token of doc.tokens){
      assert.equal(token.start,end);
      assert.ok(token.end>token.start);
      end=token.end;
      assert.ok(Math.abs(Math.log(token.p)+token.nll)<1e-10);
      assert.equal(new Set(token.top.map(([id])=>id)).size,3);
      assert.ok(token.top.reduce((sum,c)=>sum+c[2],0)<1);
      const candidate=token.top.find(c=>c[0]===token.id);
      if(candidate) assert.ok(Math.abs(candidate[2]-token.p)<1e-12);
      else assert.ok(token.p<=token.top[2][2]);
      total+=token.nll;
    }
    assert.equal(end,doc.text.length);
    assert.equal(doc.count,doc.tokens.length);
    assert.ok(Math.abs(Math.exp(total/doc.count)-doc.ppl)<1e-9);
    assert.equal(doc.groups.length,5);
    for(const start of doc.groups.slice(1)) assert.ok(doc.tokens.some(t=>t.start===start));
  }
});
test('the comparison set has balanced length bands and separate historical denominators',()=>{
  for(const kind of ['human','ai']){
    const group=data.distribution.filter(d=>d.source===kind);
    for(const low of [100,150]){
      assert.equal(group.filter(d=>d.count+1>=low && d.count+1<low+50).length,6);
    }
    assert.ok(group.every(d=>Math.abs(Math.exp(d.meanNll)-d.ppl)<1e-9));
  }
  assert.deepEqual(data.historicalAudit,[{positive:390,total:637},{positive:75,total:637}]);
});
