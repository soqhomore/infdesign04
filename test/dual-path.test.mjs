import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import model from '../dist/dual-model.js';

const read = path => readFileSync(new URL(path,import.meta.url),'utf8');
const scenes=JSON.parse(read('../src/dual-path-scenes.json'));

test('every manuscript paragraph appears once and unchanged in the mapped scene',()=>{
  const paragraphs=read('../docs/editorial/manuscript-2026-11-30.md').split('*입증하면 된다는데*')[1].trim().split(/\n\n/);
  const html=read('../dist/dual-path.html');
  assert.deepEqual(scenes.map(s=>s.id),model.ids);
  assert.deepEqual(scenes.flatMap(s=>s.paragraphs).sort((a,b)=>a-b),paragraphs.map((_,i)=>i+1));
  for(const scene of scenes){
    const section=html.split('id="'+scene.id+'" data-scene')[1].split('</section>')[0];
    for(const n of scene.paragraphs) assert.ok(section.includes(paragraphs[n-1].replace(/^> /,'')));
  }
});

test('paths climb separately until the final approach and meet before the overview',()=>{
  const last=model.ids.length-1;
  for(let i=0;i<=1000;i++){
    const t=i/100, a=model.pose(t,-1), e=model.pose(t,1);
    assert.equal(a.y,e.y);
    assert.equal(a.x,-e.x);
    assert.equal(a.z,e.z);
    if(t<=last-1) assert.ok(e.x>=3.1-1e-9);
    if(i) {
      const previous=model.pose((i-1)/100,-1);
      assert.ok(a.y>=previous.y-1e-9);
      assert.ok(a.z<=previous.z+1e-9);
    }
  }
  assert.deepEqual(model.pose(last-.25,1),model.pose(last,1));
  assert.equal(model.pose(last,1).x,.52);
});

test('classification and deposit each have a reversible stop at the same landing',()=>{
  for(const [id,key] of [['classification','assembly'],['lever','load']]){
    const scene=model.ids.indexOf(id),start=model.stops.indexOf(scene);
    for(const p of [0,.25,1,.25,0]) {
      const state=model.frameAt(start+p);
      assert.equal(state.route,scene);
      assert.equal(state[key],p);
    }
  }
});

test('the loaded plate tilts only after contact and stays level without files',()=>{
  assert.deepEqual(model.balancePose(0,true),{deposit:0,angle:0});
  assert.deepEqual(model.balancePose(.5,true),{deposit:1,angle:0});
  assert.ok(model.balancePose(.8,true).angle>0);
  assert.equal(model.balancePose(1,false).angle,0);
});

test('words settle into readable AI before any blur starts, in both directions',()=>{
  const start=model.stops.indexOf(model.ids.indexOf('classification'));
  for(const offset of [0,.5,1,1.5,2,1.5,1,.5,0]){
    const {assembly,blur,route}=model.frameAt(start+offset);
    assert.equal(route,model.ids.indexOf('classification'));
    assert.equal(assembly,Math.min(1,offset));
    assert.equal(blur,Math.max(0,offset-1));
  }
});

test('walking plants one foot while the other swings and settles at reading stops',()=>{
  const d=model.distanceAt(.5), elevation=Math.asin(1/Math.sqrt(3));
  for(const sign of [-1,1]) {
    const first=model.gait(d+.1,sign,1,elevation);
    const second=model.gait(d+.2,sign,1,elevation);
    const lateralTravel=.1*sign*-Math.SQRT1_2;
    assert.ok(Math.abs(second.front.x-first.front.x+lateralTravel)<1e-8);
    assert.equal(first.front.lift,0);
    assert.ok(second.back.lift>0);
    const rest=model.gait(d,sign,0,elevation);
    assert.ok(!rest.front.x && !rest.back.y && !rest.swing && !rest.bob);
  }
});

test('each rig faces its displacement in X and Z on both switchback routes',()=>{
  for(const side of [-1,1]) for(const direction of [-1,1]){
    for(const t of [.3,.8,3.25,4.6,6.72,7.31,9.47]){
      const a=model.actorPath(t-.0001,side),b=model.actorPath(t+.0001,side);
      const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
      const yaw=model.facingAt(t,side,direction);
      assert.ok(direction*(Math.sin(yaw)*dx+Math.cos(yaw)*dz)/length>.998);
    }
  }
});

test('loaded plates dock on opposite floors and both routes reconnect without a jump',()=>{
  const lever=model.ids.indexOf('lever'), by=model.pose(lever,-1).y;
  const near=(a,b)=>assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<1e-5);
  for(const side of [-1,1]){
    const path=(phase,position=lever)=>model.departure(position,side,phase).point;
    near(path(0),model.actorPath(lever,side,model.balancePose(1,true).angle));
    near(path(1-1e-8),path(1));
    const floorHeight=(model.pose(lever+1,side).y-by)/2;
    assert.ok(Math.abs(side*(path(1).y-by)-2*floorHeight)<1e-8);
    near(path(.35),{...path(.35),y:path(1).y});
    if(side<0){
      near(path(1),path(2));
      assert.ok(path(3).y>path(2).y);
    }else{
      assert.ok(path(2).y>=path(1).y);
      near(path(3),model.pose(lever+1,side));
    }
    near(path(3,lever+1),model.pose(lever+1,side));
  }

});

test('the pans project onto the existing stair landings at boarding and exit',()=>{
  const lever=model.ids.indexOf('lever'), elevation=Math.asin(1/Math.sqrt(3));
  const screenY=p=>p.y*Math.cos(elevation)-p.z*Math.sin(elevation);
  for(const side of [-1,1]){
    const entry=model.pose(lever,side), exit=model.departure(lever,side,1).point;
    for(const t of [0,.25,.5,.75,1]){
      const foot=model.actorPath(lever-.32+.32*t,side,0);
      assert.ok(Math.abs(foot.y-entry.y)<1e-8 && Math.abs(foot.z-entry.z)<1e-8);
    }
    for(const [load,landing] of [[0,entry],[1,exit]]){
      const pan=model.actorPath(lever,side,model.balancePose(load,true).angle);
      assert.ok(Math.abs(screenY(pan)-screenY(landing))<1e-8);
      assert.ok(Math.abs(pan.x-landing.x)<=1.51);
    }
  }
});

test('character proportions and the court reveal follow reversible story stops',()=>{
  const lever=model.ids.indexOf('lever'), end=model.stops.indexOf(model.ids.indexOf('end'));
  for(const [position,phase,age] of [[lever,0,0],[lever,2,.5],[lever+1,3,.5],[lever+2,3,1],[lever,0,0]]){
    assert.equal(model.characterAge(position,phase),age);
  }
  for(const stage of [0,1,2,1,0]){
    assert.equal(model.frameAt(end+stage).ending,stage);
    assert.equal(model.frameAt(end+stage).route,model.ids.indexOf('end'));
  }
});

test('submission keeps the sheet in contact until the hand releases, in either direction',()=>{
  const scene=model.ids.indexOf('submission'),start=model.stops.indexOf(scene);
  for(const [offset,placement,release] of [[0,0,0],[.11,.5,0],[.5,1,0],[1,1,0],[1.5,1,.5],[2,1,1],[1,1,0],[0,0,0]]){
    const frame=model.frameAt(start+offset);
    assert.equal(frame.route,scene);
    const pose=model.submissionPose(scene,frame.gesture);
    assert.equal(pose.approach,1);
    assert.ok(Math.abs(pose.placement-placement)<1e-10);
    assert.equal(pose.release,release);
  }
});

test('the lever connection is revealed after the plate settles and before departure',()=>{
  const start=model.stops.indexOf(model.ids.indexOf('lever'));
  for(const offset of [0,.5,1,1.5,2,3,2,1,0]){
    const frame=model.frameAt(start+offset);
    if(frame.linkReveal>0) assert.equal(frame.load,1);
    if(frame.departurePhase>0) assert.equal(frame.linkReveal,1);
  }
});

test('field of view narrows with age and returns on the courtroom reveal',()=>{
  const lever=model.ids.indexOf('lever'), end=model.ids.indexOf('end');
  const intensity=(scene,phase=0,ending=0)=>model.perception(scene,phase,ending);
  assert.equal(intensity(lever),0);
  assert.equal(intensity(lever,2),.5);
  assert.equal(intensity(end,3),1);
  assert.equal(intensity(end,3,.5),.5);
  assert.equal(intensity(end,3,1),0);
  assert.equal(intensity(end,3,2),0);
});

test('photo precedes classification and manuscript retries happen at the scale',()=>{
  const results=model.ids.indexOf('results'), first=model.stops.indexOf(results);
  assert.deepEqual(model.stops.slice(first,first+4),[results,results,results,results+1]);
  const start=model.stops.indexOf(model.ids.indexOf('lever'));
  for(const [beat,laps] of [[3,0],[4,1],[4.45,2],[4.77,3],[5,4],[4,1],[3,0]]){
    const frame=model.frameAt(start+beat);
    assert.ok(Math.abs(frame.laps-laps)<1e-10);
    assert.equal(frame.departurePhase,1);
  }
});

test('each retry rises two floors by stairs, boards level, then docks at the editing desk',()=>{
  const lever=model.ids.indexOf('lever');
  const desk=model.departure(lever,-1,1).point, neutral=model.actorPath(lever,-1,0);
  const near=(a,b)=>assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<1e-6);
  for(let lap=0;lap<4;lap++){
    const pose=t=>model.retryPose(lap+t);
    near(pose(0).point,desk);
    near(pose(.66).point,neutral);
    assert.equal(pose(.66).angle,0);
    assert.ok(pose(.72).point.y<neutral.y);
    assert.ok(pose(.33).point.y>desk.y);
    near(pose(1-1e-9).point,desk);
    assert.equal(pose(1).completed,lap+2);
  }
});

test('the completion hop takes off and lands at the writing desk',()=>{
  const work=model.ids.indexOf('work'), step=model.stops.indexOf(work);
  const sample=t=>{
    const frame=model.frameAt(step+t*.24);
    assert.equal(frame.route,work);
    return model.acting(frame.route,0,0,0,frame.celebration);
  };
  assert.ok(sample(.125).bend>.1);
  assert.ok(sample(.5).jump>.29);
  assert.ok(sample(.86).bend>.08);
  assert.equal(sample(0).jump,0);
  assert.equal(sample(1).jump,0);
});

test('retry feet settle before the plate moves and fatigue builds during fast laps',()=>{
  for(const t of [0,.09,.665,.75,.82,1]) assert.equal(model.retryStride(t).weight,0);
  assert.ok(model.retryStride(.34).weight>.99);
  const lever=model.ids.indexOf('lever');
  assert.equal(model.acting(lever,1,1,0,0).fatigue,0);
  assert.equal(model.acting(lever,3,1,0,0).fatigue,1);
  for(const edge of [.14,.53,.65,.84,1]){
    const a=model.retryStride(edge-.00001).yaw,b=model.retryStride(edge+.00001).yaw;
    assert.ok(Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)))<.01);
  }
});

test('team discussion and note-taking share a stationary landing before the completion hop',()=>{
  const work=model.ids.indexOf('work'), end=model.stops.indexOf(work);
  const frames=[.43,.55,.77,1].map(f=>model.frameAt(end-1+f));
  assert.ok(frames.every(frame=>Math.abs(frame.route-work)<1e-8));
  assert.ok(frames[1].workTime<frames[2].workTime);
  assert.equal(frames.at(-1).workTime,1);
  assert.equal(model.frameAt(end+.1).workTime,1);
  assert.equal(model.frameAt(model.stops.indexOf(work+1)).workTime,0);
});

test('submission pauses with the nib lifted and resumes on the same page',()=>{
  const sample=model.submissionWriting;
  assert.equal(sample(.26).completed,0);
  assert.equal(sample(.625).completed,2);
  assert.ok(sample(.625).lift>.13);
  assert.ok(sample(.76).completed>2);
  assert.equal(sample(1).completed,4);
  assert.equal(sample(2).hold,0);
});
