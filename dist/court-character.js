// Articulated character study. Local +Z is the face, +Y is up and the soles sit at Y=0.
window.createCourtCharacter=function(T,role,kit) {
  const teammate=role==='collaborator' || role==='notetaker';
  const student=role==='author' || role==='spectator' || teammate, root=new T.Group(),rig=new T.Group();
  root.add(rig);
  const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const up=v(0,1,0),materials=new Map();
  const skin='#fff0d8',darkHair=role==='collaborator'?'#564951':'#36354c',cream=role==='collaborator'?'#8494bd':role==='notetaker'?'#b3a49c':'#f6e8d2',pants='#35364c',blue='#435a94';
  const ink=new T.MeshBasicMaterial({color:'#171c33',side:T.BackSide});
  // Extrude in view space to keep the nib width even on stretched sleeves.
  ink.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
      `vec4 mvPosition=modelViewMatrix*vec4(transformed,1.);
       mvPosition.xyz+=normalize(normalMatrix*normal)*.015;
       gl_Position=projectionMatrix*mvPosition;`);
  };
  function material(color) {
    if(!materials.has(color)){
      const m=new T.MeshBasicMaterial({color,side:T.DoubleSide});
      m.onBeforeCompile=shader=>{
        shader.vertexShader='varying float celLight;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          `#include <begin_vertex>
           celLight=dot(normalize(normalMatrix*normal),vec3(-.52,.72,.45));`);
        shader.fragmentShader='varying float celLight;\n'+shader.fragmentShader.replace('#include <color_fragment>',
          `#include <color_fragment>
           diffuseColor.rgb*=mix(vec3(.77,.77,.84),vec3(1.),smoothstep(-.31,-.25,celLight));`);
      };
      materials.set(color,m);
    }
    return materials.get(color);
  }
  function mesh(parent,geometry,color,outlined=true) {
    const m=new T.Mesh(geometry,material(color));
    m.castShadow=true;parent.add(m);
    if(outlined) m.add(new T.Mesh(geometry,ink));
    return m;
  }
  const sphere=new T.SphereGeometry(1,28,20);
  function oval(parent,x,y,z,rx,ry,rz,color,outlined=true) {
    const m=mesh(parent,sphere,color,outlined);
    m.position.set(x,y,z);m.scale.set(rx,ry,rz);return m;
  }
  function group(parent,x=0,y=0,z=0) {
    const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
  }
  function tube(parent,points,r,color) {
    const curve=new T.CatmullRomCurve3(points.map(p=>v(...p)));
    return mesh(parent,new T.TubeGeometry(curve,Math.max(8,points.length*4),r,7,false),color,false);
  }
  // Closed elliptical cross sections allow tailored hems, cuffs and curved cheekbones.
  function shell(parent,rings,color,fold=0) {
    const pos=[],idx=[],n=36;
    rings.forEach(([y,rx,rz,centerZ=0],j)=>{
      for(let i=0;i<n;i++){
        const a=2*Math.PI*i/n,k=1+fold*(Math.cos(7*a+.45*j)+.45*Math.sin(3*a));
        pos.push(rx*k*Math.sin(a),y,centerZ+rz*k*Math.cos(a));
        if(j){const lo=(j-1)*n+i,next=(j-1)*n+(i+1)%n;
          idx.push(lo,next,lo+n,next,next+n,lo+n);}
      }
    });
    const last=(rings.length-1)*n;
    for(let i=1;i<n-1;i++) idx.push(0,i+1,i,last,last+i,last+i+1);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();
    return mesh(parent,geo,color);
  }
  function panel(parent,points,color) {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
    const idx=[];
    for(let i=1;i<points.length-1;i++) idx.push(0,i,i+1);
    geo.setIndex(idx);geo.computeVertexNormals();return mesh(parent,geo,color);
  }
  const torso=group(rig),head=group(torso,0,1.63,0);
  head.scale.setScalar(1.12);
  oval(torso,0,1.39,0,.084,.111,.081,skin);
  oval(head,0,0,.015,.239,.245,.219,skin);
  // Only the two ink dots sit on the blank cream face of the model sheet.
  for(const side of [-1,1]){
    oval(head,side*.108,.007,.211,.012,.017,.008,'#191d30',false);
  }
  // A swept hairline follows the forehead and drops behind the ears into the nape.
  function capPoint(a,t,offset=0) {
    const fringe=1.96-.69*Math.cos(a)+.55*Math.sin(a-.20)*Math.max(0,Math.cos(a*.5)**2);
    const p=.012+t*fringe;
    return [(.281+offset)*Math.sin(p)*Math.sin(a),.028+(.284+offset)*Math.cos(p),
      -.012+(.253+offset)*Math.sin(p)*Math.cos(a)];
  }
  const hairPos=[],hairIdx=[];
  for(let j=0;j<=18;j++)for(let i=0;i<=52;i++){
    hairPos.push(...capPoint(i*Math.PI/26,j/18));
    if(i&&j){const k=j*53+i;hairIdx.push(k-54,k,k-53,k-54,k-1,k);}
  }
  const cap=new T.BufferGeometry();cap.setAttribute('position',new T.Float32BufferAttribute(hairPos,3));
  cap.setIndex(hairIdx);cap.computeVertexNormals();mesh(head,cap,darkHair);
  const fringe=[];
  for(let i=0;i<=52;i++) fringe.push(capPoint(i*Math.PI/26,1,.001));
  tube(head,fringe,.006,'#20243a');
  if(student && !teammate){
    oval(head,0,-.13,-.26,.14,.126,.121,darkHair);
  }else{
    for(let i=0;i<9;i++){
      const a=i*.64-2.55,p=capPoint(a,.84);
      const curl=oval(head,...p,.085,.064,.068,darkHair,false);
      curl.rotation.z=.32*Math.sin(a);
    }
  }
  const garmentStart=torso.children.length;
  shell(torso,[[.65,.255,.167],[.675,.272,.182],[.81,.25,.167],[1.0,.222,.155],
    [1.2,.25,.17],[1.31,.253,.154],[1.37,.166,.117],[1.39,.109,.098]],student?cream:blue,.004);
  for(const s of [-1,1]){
    if(student){
      panel(torso,[[s*.096,1.38,.08],[s*.193,1.31,.114],[s*.141,1.19,.163],
        [s*.164,1.18,.15],[s*.051,1.027,.177]],'#f7ead2');
      tube(torso,[[s*.187,1.308,.124],[s*.135,1.195,.171],[s*.157,1.18,.164],
        [s*.051,1.027,.182]],.0055,'#303042');
      tube(torso,[[s*.064,1.31,.143],[s*.061,1.226,.175],[s*.066,1.172,.173]],.007,'#b09e86');
      tube(torso,[[s*.214,.868,.093],[s*.184,.825,.136],[s*.154,.792,.15]],.008,'#bba990');
    }else{
      panel(torso,[[0,1.345,.116],[s*.105,1.384,.073],[s*.145,1.315,.123],[s*.082,1.256,.157]],'#f5e6ce');
      tube(torso,[[s*.143,1.33,.127],[s*.077,1.245,.159],[0,1.185,.176]],.013,'#27395f');
    }
  }
  if(student){
    const hood=oval(torso,0,1.284,-.101,.249,.132,.181,cream);
    hood.rotation.x=-.38;
    tube(torso,[[0,.683,.184],[.007,.865,.172],[.009,1.08,.162],[.014,1.232,.174]],.004,'#ad9c86');
  }else{
    shell(torso,[[.651,.258,.172],[.663,.268,.179],[.707,.264,.179]],'#2e4679');
  }
  // Keep the tailored jacket's world size, anchored at the shrinking shoulders.
  const jacket=group(torso,0,1.31,0);
  for(const part of torso.children.slice(garmentStart,-1)){
    jacket.add(part);part.position.y-=1.31;
  }
  function segment(r1,r2,color,fold) {
    return shell(rig,[[0,r1*.88,r1*.79],[.10,r1,r1*.92],[.48,(r1+r2)*.52,(r1+r2)*.47],
      [.93,r2,r2*.89],[1,r2*.93,r2*.84]],color,fold);
  }
  function between(part,a,b) {
    const d=v().subVectors(b,a);
    part.position.copy(a);part.scale.y=d.length();part.quaternion.setFromUnitVectors(up,d.normalize());
  }
  function joint(a,b,len1,len2,pole) {
    const axis=v().subVectors(b,a),d=Math.max(.001,axis.length());axis.divideScalar(d);
    const along=Math.min(len1,Math.max(0,(d*d+len1*len1-len2*len2)/(2*d)));
    pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    return a.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,len1*len1-along*along)));
  }
  const limbs=[-1,1].map(s=>{
    const foot=group(rig),hand=group(rig);
    oval(foot,0,.044,.052,.098,.044,.176,student?'#c0b6a4':'#272734');
    oval(foot,0,.076,.036,.095,.070,.154,student?'#f0e4d1':'#403b46');
    if(student) for(const z of [.044,.083]) tube(foot,[[-.046,.129,z],[0,.137,z+.009],[.048,.126,z]],.005,'#b5a997');
    oval(hand,0,0,0,.057,.065,.059,skin);
    const kneeFold=oval(rig,0,0,0,.101,.092,.095,pants);
    const elbowFold=oval(rig,0,0,0,.094,.083,.085,student?cream:'#f1e3ce');
    return {s,foot,hand,kneeFold,elbowFold,thigh:segment(.121,.114,pants,.02),shin:segment(.114,.128,pants,.024),
      upper:segment(.121,.112,student?cream:'#f1e3ce',.018),sleeve:segment(.113,.098,student?cream:'#f1e3ce',.023)};
  });
  let threadKnot;
  if(role==='author'){
    threadKnot=group(rig);
    tube(threadKnot,[[-.25,.04,0],[-.12,.03,0],[-.04,.10,.02],[.09,.04,0],
      [-.04,-.08,.03],[-.10,.03,.06],[.06,.09,.04],[.12,-.03,.02],
      [-.02,-.04,.07],[.01,.055,.08],[.14,.02,.04],[.22,.04,0]],.014,blue);
  }
  let folio,stamp,pen;
  if(!student){
    folio=group(rig,0,1.0,.227);
    folio.rotation.x=-.23;
    for(const [z,w,h,d,color] of [[0,.39,.29,.044,'#af896d'],[.025,.37,.273,.025,'#eddfc8'],[.045,.39,.29,.012,'#cfac87']]){
      const cover=mesh(folio,new T.BoxGeometry(w,h,d),color);cover.position.z=z;
    }
    tube(folio,[[-.13,.075,.058],[-.13,.165,.058]],.012,blue);
  }
  if(role==='evaluator'){
    pen=group(rig);
    tube(pen,[[0,0,0],[.038,.07,.05],[.09,.16,.09]],.014,blue);
    stamp=group(rig);
    mesh(stamp,new T.BoxGeometry(.32,.085,.24),'#33405e');
    oval(stamp,0,.16,0,.075,.15,.075,'#a67c53');
    oval(stamp,0,.28,0,.13,.065,.10,'#caa479');
  }
  if(role==='judge'){
    folio.visible=false;
    shell(torso,[[.42,.34,.21],[.75,.31,.20],[1.30,.28,.18],[1.37,.15,.12]],'#333449',.016);
    panel(torso,[[-.13,1.33,.16],[.13,1.33,.16],[.11,1.08,.20],[-.11,1.08,.20]],cream);
    oval(head,0,.16,-.025,.292,.185,.246,'#e6decd');
    for(let i=0;i<13;i++){
      const a=(i-6)*.34;
      oval(head,.27*Math.sin(a),.14-.12*Math.abs(Math.sin(a)),.21*Math.cos(a),
        .084,.088,.077,'#d4ccbf');
    }
  }
  // Sample the author's current pose when the viewpoint calls for a mosaic.
  const capture=role==='author'?createPixelView(T,kit,root,rig):null;
  function animate(motion,yaw,grip=null,release=0,pixels=0,age=0,seated=false,acting={}){
    const {align=0,pride=0,listen=0,inspect=0,point=0,offer=0,hesitate=0,meet=0,
      fatigue=0,brace=0,bend=0}=acting;
    const dip=student ? bend+.085*brace+.045*fatigue : .035*brace;
    const size=1-.36*age, bodyHeight=1-.18*age;
    rig.scale.setScalar(size);
    rig.rotation.y=yaw;
    torso.scale.set(1+.09*age,bodyHeight,1+.10*age);
    jacket.scale.set(1/(size*torso.scale.x),1/(size*bodyHeight),1/(size*torso.scale.z));
    head.scale.set(1.12+.49*age,(1.12+.52*age)/bodyHeight,1.12+.48*age);
    const lift=stamp ? Math.min(1,age*2) : 0;
    if(folio){
      folio.visible=role!=='judge';
      folio.scale.setScalar((1-align)/size);
      folio.position.set(-.26*lift/size,1-.33*age,.227-.08*lift);
      folio.rotation.x=-.23-.70*offer;
      folio.rotation.y=-1.12*lift+.26*(pride+inspect);
      folio.position.y+=.11*(pride+point)-.09*meet;
    }
    if(stamp){
      stamp.scale.setScalar((1-align)/size);
      stamp.position.set(.20*(1-lift)/size,.73-.18*age-.16*(offer+meet),.20+.13*lift);
      if(acting.stampRest) stamp.position.lerp(acting.stampRest.clone().divideScalar(size),offer);
      stamp.rotation.z=0;
      const considering=Math.max(offer,hesitate,listen);
      pen.visible=considering>.015;
      stamp.visible=!pen.visible || offer>.9;
      if(pen.visible){
        const tip=v(.08,.03,.083+.12*listen+.15*(1-considering)).applyEuler(folio.rotation).multiplyScalar(1/size);
        pen.position.copy(folio.position).add(tip);
        pen.scale.setScalar(1/size);
      }
    }
    const reach=student && grip?Math.max(0,Math.min(1,(grip.x*Math.sin(yaw)-.21)/.34))*(1-release):0;
    torso.position.set(.042*reach,motion.bob-.13*age-dip,-.012*reach);
    torso.rotation.x=reach*.105+(student?.09:.035)*age+.14*inspect+.08*hesitate+.20*dip+(student?.12*fatigue:0);
    torso.rotation.z=motion.swing*.024+(student?fatigue*(.045+.045*motion.swing):0);
    torso.rotation.y=motion.swing*.055;
    head.rotation.y=-motion.swing*.04+.24*listen-.14*inspect+.14*point;
    head.rotation.x=motion.bob*.65+(grip ? .045 : 0)+reach*.09+.17*align+.17*inspect+.14*meet-.12*pride+.14*fatigue;
    head.rotation.x+=(acting.nod || 0)*.19+(acting.writing || 0)*.23;
    head.rotation.y+=acting.glance || 0;
    torso.rotation.x+=.13*(acting.writing || 0);
    torso.updateMatrix();
    const toLocal=p=>p.applyAxisAngle(up,-yaw);
    const tension=acting.knot || 0;
    if(threadKnot){
      threadKnot.visible=tension>.01;
      threadKnot.position.set(0,1.05,.35);
      threadKnot.scale.set(1-.19*tension,.96-.27*tension,1);
    }
    for(const leg of limbs){
      const {s}=leg,f=s<0?motion.front:motion.back;
      const ankle=toLocal(v(f.x,f.height,f.depth)).divideScalar(size).add(v(s*.124,.112,s*.025));
      if(seated) ankle.z+=.30;
      const hip=v(s*.121,.731*bodyHeight-.13*age+motion.bob-dip,0),knee=joint(hip,ankle,.316*(1-.31*age),.315*(1-.31*age),v(0,0,1));
      leg.kneeFold.position.copy(knee);
      between(leg.thigh,hip,knee);between(leg.shin,knee,ankle);
      leg.foot.position.copy(ankle).y-=.112;
      leg.foot.rotation.x=-f.lift*.95;
      const shoulder=v(s*.206,1.297,-.015).applyMatrix4(torso.matrix);
      let palm=v(s*.287,.86+motion.bob,.043+s*motion.swing*.16);
      if(student && grip){
        const hold=toLocal(grip.clone()).divideScalar(size);
        if(s===1) palm=hold.lerp(v(.265,.90,.115),release);
        else {
          hold.x-=.38/size;
          palm.lerp(hold,Math.min(1,age*2+pride+listen+align+offer));
          palm.lerp(v(-.19,1.31,.44),point);
        }
      }else if(!student){
        palm=v(s*.183/size,folio.position.y+s*.044,.235);
        if(stamp) palm.lerp(v(stamp.position.x+s*.115/size,stamp.position.y+.13/size,stamp.position.z),s>0?1:lift);
      }
      if(!student && !seated){
        palm.lerp(v(s*.27,.86,.085),align);
        if(s<0) palm.lerp(v(-.17,1.03,.32),listen);
        if(s>0){
          palm.lerp(v(.28,1.02,.42),offer);
          if(grip && meet) palm.lerp(toLocal(grip.clone()).divideScalar(size),meet);
        } else palm.y+=.13*(pride+inspect);
      }
      if(pen?.visible && s>0) palm.copy(pen.position).add(v(.04,.08,.05).divideScalar(size));
      if(teammate && s===1) palm.lerp(v(.19,1.22,.42),acting.speak || 0);
      if(seated){
        if(role==='spectator' && s<0) palm=v(-.16,1.38,.24);
        if(role==='clerk') palm=v(s*.22,1.06,.36);
        if(role==='judge') palm=v(s*.30,.97,.32);
      }
      if(threadKnot && tension) palm.lerp(v(s*.205,1.08,.35),Math.min(1,tension*2));
      const elbow=joint(shoulder,palm,.273,.279,v(s*.75,-.68,-.58));
      leg.elbowFold.position.copy(elbow);
      between(leg.upper,shoulder,elbow);between(leg.sleeve,elbow,palm);
      leg.sleeve.scale.x=leg.sleeve.scale.z=1/size;
      leg.sleeve.scale.y+=age*.066;
      if(role==='author'){
        const shaded=material(acting.worry>.02?'#e3dcca':cream);
        leg.upper.material=shaded;
      }
      leg.hand.position.copy(palm);
    }
    capture?.update(pixels);
  }
  return {root,animate,dispose(){capture?.dispose();}};
};

function createPixelView(T,kit,root,rig){
  const renderer=kit.state.renderer,stage=new T.Scene();
  stage.add(new T.HemisphereLight(0xfff1d7,0x6d7390,1.7));
  const key=new T.DirectionalLight(0xfff3df,2.1);key.position.set(-3,5,3);stage.add(key);
  const span=2.65,height=.98,elev=kit.camera.elev;
  const camera=new T.OrthographicCamera(-span/2,span/2,span/2,-span/2,.1,20);
  camera.position.set(0,height+5*Math.sin(elev),5*Math.cos(elev));camera.lookAt(0,height,0);
  const target=new T.WebGLRenderTarget(16,16,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  const image=new T.Sprite(new T.SpriteMaterial({map:target.texture,alphaTest:.25}));
  image.position.y=height;image.scale.set(span,span,1);root.add(image);image.visible=false;
  const clear=new T.Color();
  return {update(amount){
    image.visible=amount>.025;
    if(!image.visible){rig.visible=true;return;}
    const resolution=Math.round(112*Math.pow(8/112,amount));
    if(target.width!==resolution)target.setSize(resolution,resolution);
    const previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
    renderer.getClearColor(clear);
    stage.add(rig);rig.visible=true;
    try {
      renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();renderer.render(stage,camera);
    } finally {
      root.add(rig);rig.visible=false;renderer.setRenderTarget(previous);renderer.setClearColor(clear,alpha);
    }
  },dispose(){target.dispose();}};
}
