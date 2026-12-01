// All distances describe the architectural model, not measured research data.
(() => {
  const ids = ['start','work','submission','interview','results','classification','request','lever','meeting','court','end'];
  const finale = ids.length-1;
  const flights = 14;
  // A square landing turns each flight through 90 degrees in plan.
  const length=6.4, halfWidth=.78, stride=length*Math.SQRT1_2;
  const drop=1.12, steps=8, flight=1.28, inner=5.4, outer=inner+stride;
  const lane=floor=>floor%2 ? inner : outer;
  const flightStart=3.7;
  const clamp=n=>Math.min(1,Math.max(0,n));
  function levelAt(floor,distance) {
    const step=Math.ceil(steps*clamp((distance-flightStart)/flight)-1e-9);
    return -(floor+step/steps)*drop;
  }
  const crossingLength=Math.hypot(outer-.52,.58*stride);
  function distanceAt(position) {
    const anchor=i=>length*Math.round(i*(flights-1)/(finale-1));
    const chapter=Math.floor(position),fraction=position-chapter;
    if(position<finale-1) return anchor(chapter)+(anchor(chapter+1)-anchor(chapter))*fraction;
    const last=clamp(position-finale+1);
    return length*(flights-1+clamp(last/.34))+crossingLength*clamp((last-.34)/.28);
  }
  function pointAt(distance,side,soft=false) {
    const travel=Math.max(0,flights-Math.max(0,distance)/length);
    const floor=Math.floor(travel), f=travel-floor;
    const crossing=clamp((distance-flights*length)/crossingLength);
    const stair=steps*clamp((f*length-flightStart)/flight);
    const y=soft ? -(floor+stair/steps)*drop : levelAt(floor,f*length);
    return {x:side*((lane(floor)+(lane(floor+1)-lane(floor))*f)*(1-crossing)+.52*crossing),
      y,z:(travel-.58*crossing)*stride};
  }
  function pose(position,side) { return pointAt(distanceAt(position),side); }
  const submission=ids.indexOf('submission');
  const smooth=n=>{const t=clamp(n);return t*t*(3-2*t);};
  const lerp=(a,b,t)=>a+(b-a)*t;
  function submissionPose(position,gesture=0) {
    const distance=Math.abs(position-submission);
    const approach=smooth((.72-distance)/.47);
    const pickup=position>submission ? smooth((.29-distance)/.24) : 1;
    const placement=smooth(gesture/.22)*pickup;
    const release=smooth(gesture-1)*(position>submission?smooth((.055-distance)/.055):1);
    return {approach,placement,release};
  }
  // Each pass ends with a pen lift. The longer second lift is the thinking beat.
  const revisionPasses=[[.26,.40,.43],[.43,.55,.70],[.70,.82,.85],[.85,.97,1]];
  function submissionWriting(gesture){
    const completed=revisionPasses.reduce((sum,[start,end])=>sum+clamp((gesture-start)/(end-start)),0);
    const i=Math.min(3,Math.floor(completed));
    const progress=completed-i;
    const [start,end,next]=revisionPasses[i];
    const pause=clamp((gesture-end)/(next-end));
    // At an exact line boundary the ink stays put while the tip travels to the next margin.
    const previous=revisionPasses[i-1];
    const returning=previous && gesture<start ? 1-smooth((gesture-previous[1])/(start-previous[1])):0;
    const think=Math.sin(Math.PI*clamp((gesture-.55)/.15));
    const advance=progress+returning;
    return {completed,think,hold:smooth((gesture-.18)/.08)*(1-smooth((gesture-1)/.18)),
      x:-.105+.26*advance,y:-.055-.049*(i-returning)+.006*Math.sin(progress*14*Math.PI),
      lift:.055*Math.sin(Math.PI*returning)+.14*think+.025*smooth(pause)};
  }
  const lever=ids.indexOf('lever'), balanceFloor=station('lever');
  const balanceFloors=2, armLength=lane(balanceFloor)-1.5;
  const elevation=Math.asin(1/Math.sqrt(3));
  const tipped=elevation+Math.atan2(drop,stride);
  function panAt(side,angle) {
    // Both boarding surfaces share the landing plane. Keep the projected
    // tilt timing while moving the pans to the actual exit landings in depth.
    const floors=side*balanceFloors*Math.sin(angle)/Math.sin(tipped);
    return {x:side*armLength,y:(floors-balanceFloor)*drop,z:(balanceFloor-floors)*stride};
  }
  const balanceDistance=distanceAt(lever);
  function balancePose(load,hasFiles) {
    return {deposit:smooth(load/.46),angle:hasFiles ? tipped*smooth((load-.52)/.48) : 0};
  }
  // Alternating planted feet stay at world-space contact points. During swing
  // the foot follows a smooth arc between the two actual tread heights.
  function gait(distance,side,weight,elevation,sample=(d,soft)=>pointAt(d,side,soft),fatigue=0) {
    const path=sample(distance,true), cycle=length/4;
    function foot(offset) {
      const clock=distance/cycle+offset, phase=clock-Math.floor(clock);
      const stance=.50+(offset===0?.12:-.12)*fatigue;
      const plant=distance+(stance/2-phase)*cycle;
      const start=sample(plant,false),end=sample(plant+cycle,false);
      const swing=clamp((phase-stance)/(1-stance)),u=smooth(swing);
      const lift=Math.sin(Math.PI*swing)*(.17+Math.abs(end.y-start.y)*.42)*(1-(offset===0?.36:.12)*fatigue);
      const dx=lerp(start.x,end.x,u)-path.x, dz=lerp(start.z,end.z,u)-path.z;
      const dy=lerp(start.y,end.y,u)+lift-path.y;
      return {x:dx*weight,height:dy*weight,depth:dz*weight,y:(dy*Math.cos(elevation)-dz*Math.sin(elevation))*weight,lift:lift*weight};
    }
    const theta=distance/cycle*2*Math.PI;
    return {back:foot(.5),front:foot(0),swing:Math.sin(theta)*weight,
      bob:(1-Math.cos(theta*2))*.022*weight};
  }
  function station(id) {
    return Math.round(pose(ids.indexOf(id),1).z/stride);
  }

  function actorPath(position,side,angle=0) {
    let distance=distanceAt(position);
    if(side<0) distance=lerp(distance,distanceAt(submission),submissionPose(position).approach);
    // Reach the stair landing, then step across the projected rim of the pan.
    const offset=position-lever, around=Math.abs(offset);
    if(around<1) {
      const stairs=clamp((around-.32)/.68);
      distance=lerp(balanceDistance,distanceAt(lever+Math.sign(offset)),stairs);
    }
    const point=pointAt(distance,side,true);
    const boarding=clamp(1-around/.32);
    const pan=panAt(side,angle);
    return {x:lerp(point.x,pan.x,boarding),y:lerp(point.y,pan.y,boarding),
      z:lerp(point.z,pan.z,boarding)};
  }
  function departure(position,side,phase) {
    const landing=balanceDistance+side*balanceFloors*length;
    if(phase<1) {
      const start=panAt(side,tipped), end=pointAt(landing,side,true);
      const span=Math.abs(end.x-start.x), distance=phase*span;
      const sample=d=>({x:lerp(start.x,end.x,clamp(d/span)),y:end.y,z:end.z});
      return {point:sample(distance),distance,sample};
    }
    const meeting=distanceAt(lever+1);
    const distance=side<0
      ? lerp(landing,balanceDistance,clamp(phase-2))+distanceAt(position)-balanceDistance
      : lerp(landing,meeting,clamp((phase-1)/2));
    return {point:pointAt(distance,side,true),distance,
      sample:(d,soft)=>pointAt(d,side,soft)};
  }
  // One lap starts and finishes at the lower editing desk. All motion is
  // sampled from story position so reversing a transition retraces the route.
  function retryPose(laps) {
    const t=laps%1;
    const climb=clamp((t-.14)/.39), board=clamp((t-.53)/.12);
    const fall=smooth((t-.68)/.16), leave=clamp((t-.84)/.16);
    const angle=tipped*(1-smooth(climb)+fall);
    const landing=balanceDistance-balanceFloors*length;
    let distance=lerp(landing,balanceDistance,climb);
    let sample=d=>pointAt(d,-1,true);
    let riding=0, walking=climb>0 && climb<1;
    if(t>=.53) {
      const pan=panAt(-1,angle), rim=pointAt(fall===1?landing:balanceDistance,-1,true);
      const span=Math.abs(rim.x-pan.x), outward=t>=.84;
      riding=outward?1-leave:board;
      distance=(outward?leave:board)*span;
      sample=d=>({...pan,x:outward?lerp(pan.x,rim.x,clamp(d/span)):lerp(rim.x,pan.x,clamp(d/span))});
      walking=distance>0 && distance<span;
    }
    const edit=clamp(t/.09);
    const stroke=Math.sin(edit*Math.PI*4)*Math.sin(edit*Math.PI);
    const feed=1-smooth((t-.09)/.05)+smooth((t-.94)/.06);
    return {point:sample(distance),distance,sample,walking,riding,angle,feed,
      editing:t<.14 || t>.94,stroke,completed:1+Math.floor(laps)};
  }
  function blendYaw(a,b,t) {
    return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
  }
  function retryStride(laps) {
    const t=laps%1;
    const stride=(start,end)=>smooth((t-start)/.034)*smooth((end-t)/.034);
    const at=d=>retryPose(laps-t+clamp(d)).point;
    const a=at(Math.max(.141,Math.min(.526,t-.004)));
    const b=at(Math.max(.144,Math.min(.529,t+.004)));
    const stair=Math.atan2(b.x-a.x,b.z-a.z);
    let yaw=blendYaw(-Math.PI/2,stair,smooth((t-.08)/.09));
    yaw=blendYaw(yaw,Math.PI/2,smooth((t-.49)/.09));
    yaw=blendYaw(yaw,-Math.PI/2,smooth((t-.79)/.09));
    return {weight:stride(.14,.53)+stride(.53,.65)+stride(.84,1),yaw};
  }
  function acting(position,laps,load,phase,celebration) {
    const at=id=>smooth(1-Math.abs(position-ids.indexOf(id)));
    const arc=t=>(t<=0 || t>=1 ? 0 : Math.sin(Math.PI*t));
    const fatigue=at('lever')*smooth((laps-1)/2);
    const meet=smooth((phase-.48)/.14);
    return {align:at('start'),pride:at('work'),listen:at('interview'),inspect:at('results'),
      point:at('classification'),offer:at('request'),hesitate:at('court'),meet,fatigue,
      brace:at('lever')*(arc((load-.48)/.52)+arc(((laps%1)-.68)/.18)),
      jump:.30*arc((celebration-.25)/.49),
      bend:.13*arc(celebration/.25)+.095*arc((celebration-.74)/.26),
      flutter:.038*arc((celebration-.70)/.30)};
  }
  function facingAt(position,side,direction=1,angle=0) {
    // Local +Z is the nose. Use both ground-plane components, including the
    // turn across the balance platform and the final approach to the court.
    const before=actorPath(Math.max(0,position-.001),side,angle);
    const after=actorPath(Math.min(finale,position+.001),side,angle);
    const dx=after.x-before.x,dz=after.z-before.z;
    const atDesk=side<0 && Math.abs(position-submission)<.29;
    const resting=atDesk?Math.atan2(.84,.12):-side*Math.PI/2;
    if(Math.hypot(dx,dz)<1e-8) return resting;
    const yaw=Math.atan2(direction*dx,direction*dz);
    const turn=atDesk?smooth((.29-Math.abs(position-submission))/.04)
      :smooth((position-(finale-.44))/.06);
    return yaw+Math.atan2(Math.sin(resting-yaw),Math.cos(resting-yaw))*turn;
  }
  function create(canvas) {
    const T = window.THREE, kit = createCourtToolkit(T, canvas, {preset:'ashen'});
    kit.setEffects({fog:0, bloom:0, weather:false, dof:false, grain:0, bump:.004, mistLights:false});
    kit.seedGeometry(320);
    kit.lights.beaconOn=0;
    kit.lights.hemi.color.setHex(0xe4e6ec);
    kit.lights.hemi.intensity=1.65;
    kit.lights.moon.color.setHex(0xfff4dc);
    kit.lights.fill.color.setHex(0xbac5d5);
    kit.setBusy(true);
    Object.assign(kit.camera,{yaw:0,elev:elevation});
    Object.assign(kit.state,{viewH:9.8,fitW:10.4,fitTall:9.8});
    kit.state.renderer.setClearColor(0x030308);
    kit.state.mats.comp.uniforms.uLift.value.set(0,0,0);
    const composite=kit.state.mats.comp;
    composite.uniforms.uGrade.value.z=.08;
    // Shape the field of view in the existing compositing pass, ahead of dithering.
    const aperture=new T.Vector3(.5,.5,0);
    composite.uniforms.uAperture={value:aperture};
    composite.fragmentShader='uniform vec3 uAperture;\n'+composite.fragmentShader.replace(
      'c = filmic(c);',`vec2 offset=(vUv-uAperture.xy)/vec2(0.46,0.40);
      float radius=mix(2.35,0.72,sqrt(uAperture.z));
      float edge=smoothstep(radius*0.78,radius,length(offset));
      c *= 1.0-edge*uAperture.z;
      c = filmic(c);`);
    composite.needsUpdate=true;
    const {Soup,C} = kit;
    const stone=C(0xd7d5ce), shade=C(0xa4a5a4), dark=C(0x666c74), sheet=C(0xfaf8e9);
    const ink=C(0x29354c), signal=C(0x405791);
    function mesh(soup,parent=kit.scene) {
      const object=new T.Mesh(soup.build(),kit.materials.world);
      object.castShadow=object.receiveShadow=true;
      parent.add(object);
      return object;
    }
    let structure=new Soup();
    const paths=[];
    function box(w,h,d,x,y,z,color=stone) {
      structure.box(w,h,d,x,y,z,color);
    }
    function arch(x,y,z) {
      const radius=1.28, spring=1.48, thick=.32, depth=.56;
      for(const sign of [-1,1]) box(thick,spring,depth,x+sign*(radius+thick/2),y+spring/2,z,shade);
      // Wedge faces share their exact end points, including the vertical jambs.
      const point=(a,r,d)=>[x+r*Math.cos(a),y+spring+r*Math.sin(a),z+d];
      for(let i=0;i<16;i++) {
        const a=Math.PI*i/16,b=Math.PI*(i+1)/16;
        const ring=d=>[point(a,radius,d),point(a,radius+thick,d),point(b,radius+thick,d),point(b,radius,d)];
        const front=ring(depth/2),back=ring(-depth/2);
        structure.quad(...front,stone,8,.9);
        structure.quad(...back.slice().reverse(),shade,8,.9);
        for(const j of [1,3]) {
          const k=(j+1)%4;
          structure.quad(front[k],front[j],back[j],back[k],shade,8,.9);
        }
      }
    }
    function table(x,y,z,w=1.45) {
      box(w,.15,.83,x,y+.84,z,stone);
      for(const sign of [-1,1]) box(.13,.77,.7,x+sign*(w/2-.13),y+.385,z,dark);
    }
    const paving=C(0xb9aac7), west=C(0x6879a6), east=C(0x454f93), seam=C(0x23213b);
    function viaduct(i,side) {
      const x=side*lane(i),z=i*stride,y=-i*drop;
      const dx=side*(lane(i+1)-lane(i))/length,dz=Math.SQRT1_2;
      const point=(along,across,h)=>[x+dx*along+dz*across,h,z+dz*along-dx*across];
      const face=(a,b,c,d,color)=>structure.quad(a,b,c,d,color,8,.9);
      const width=halfWidth, start=flightStart;
      const bounds=[-width,width,start];
      for(let j=1;j<=steps;j++) bounds.push(start+flight*j/steps);
      bounds.push(length-width);
      // Sample the arch independently of tread boundaries for a curved soffit.
      for(let j=1;j<26;j++) bounds.push(width+(length-2*width)*j/26);
      bounds.sort((a,b)=>a-b);
      function underside(s) {
        const t=clamp((s-width)/(length-2*width));
        return y-5.1+3.15*Math.sqrt(Math.max(0,1-(2*t-1)**2));
      }
      for(let k=1;k<bounds.length;k++) {
        const a=bounds[k-1],b=bounds[k];
        if(b-a<1e-7) continue;
        const h=levelAt(i,(a+b)/2);
        const A=point(a,-width,h), B=point(b,-width,h), D=point(a,width,h), E=point(b,width,h);
        face(A,B,E,D,paving);
        const bottomA=point(a,-width,underside(a)),bottomB=point(b,-width,underside(b));
        const bottomD=point(a,width,underside(a)),bottomE=point(b,width,underside(b));
        face(B,A,bottomA,bottomB,dx>0?west:east);
        face(D,E,bottomE,bottomD,dx>0?east:west);
        face(bottomA,bottomD,bottomE,bottomB,east);
        if(a===-width) face(A,D,bottomD,bottomA,west);
        // A narrow ink strip along both exposed edges and each stair nosing.
        const pen=.028,offset=.008;
        for(const edge of [-width,width-pen]) {
          // The inside edge of the square landing opens into the previous run.
          if(b<=width && Math.sign(edge)===Math.sign(dx)) continue;
          face(point(a,edge,h+offset),point(b,edge,h+offset),point(b,edge+pen,h+offset),point(a,edge+pen,h+offset),seam);
        }
        const nextHeight=levelAt(i,b+.00001);
        if(nextHeight<h-.001) {
          face(E,B,point(b,-width,nextHeight),point(b,width,nextHeight),west);
          face(point(b-pen,-width,h+offset),point(b,-width,h+offset),point(b,width,h+offset),point(b-pen,width,h+offset),seam);
        }
        if(k===bounds.length-1) face(E,B,bottomB,bottomE,east);
      }
    }
    for(const side of [-1,1]) {
      structure=new Soup();
      for(let i=0;i<flights;i++) {
        viaduct(i,side);
        const x=side*lane(i),y=-i*drop,z=i*stride;
        if(i===station('submission') && side<0) {
          box(2.65,.24,1.72,x+.38,y-.105,z,paving);
          const desk=x+1.09;
          box(1.04,.09,.83,desk,y+.86,z+.12,C(0x596079));
          box(.99,.035,.8,desk,y+.9225,z+.12,C(0xacadc0));
          for(const leg of [-1,1]) box(.11,.82,.67,desk+leg*.39,y+.41,z+.12,dark);
        }
        if(side===-1 && i===balanceFloor+balanceFloors) {
          box(2.05,.24,1.44,x-.50,y-.134,z,paving);
        }
        if(['work','results','request'].map(station).includes(i) && (side<0 || i!==station('work'))) {
          // Both flights turn back from this corner. Put furniture in the
          // unused wedge beyond the turn, on a supported landing extension.
          const outward=side*Math.sign(lane(i)-lane(i+1));
          const tableX=x+outward*1.24;
          const workshop=i===station('work');
          box(workshop?3.6:2.22,.24,workshop?2.65:1.44,x+outward*(workshop?1.07:.65),y-.134,z,paving);
          table(tableX,y,z-.10,workshop?1.37:.64);
          if(!workshop && (side>0 || i!==station('results'))) box(.43,.05,.31,tableX,y+.94,z-.10,sheet);
        }
      }
      // A starting landing closes the bottom end of the last flight.
      box(2.4,.6,2.4,side*lane(flights),-flights*drop-.31,flights*stride);
      paths.push({side,object:mesh(structure)});
    }
    structure=new Soup();
    const front=-.35, back=-6;
    box(2*outer+3,.7,front-back+1.5,0,-.36,(front+back-1.5)/2,paving);
    box(4.6,.24,1.8,0,.12,back+.18,west);
    for(const sign of [-1,1]) {
      arch(sign*outer,0,-.9);
      table(sign*4.55,0,-5.12,2);
      table(sign*4.55,0,-3.40,2);
    }
    // Carved oak, linen piping and lapis velvet share the ink palette of the paths.
    const oak=C(0x29283e), moulding=C(0x595267), gilt=C(0xc7b997), ivory=C(0xe5dcc8);
    const velvet=C(0x233777), velvetLight=C(0x485fa1);
    const relief=(x,y,z,rx,ry,rz,color,tilt=0)=>
      structure.sph(1,x,y,z,color,{sc:[rx,ry,rz],r:[0,0,tilt],w:14,h:9});
    const pillarZ=back-.75;
    // Inlaid floor and edge mouldings lead from both aisles to the shared document.
    const floorTone=C(0xb5aa9c), inlay=C(0x615d70);
    box(2*outer+3,.035,6.65,0,-.015,-3.7,floorTone);
    for(const w of [6.65,6.83]){
      for(const sign of [-1,1]) box(.032,.012,5.96,sign*w,.009,-3.64,inlay);
      for(const z of [-.66,-6.62]) box(2*w,.012,.032,0,.009,z,inlay);
    }
    for(const sign of [-1,1]){
      for(const z of [-5.12,-3.40]){
        box(2.1,.12,.92,sign*4.55,.84,z,oak);
        box(2.0,.44,.10,sign*4.55,.59,z+.37,moulding);
        box(2.02,.038,.12,sign*4.55,.72,z+.38,gilt);
      }
    }
    for(const [z,y,c] of [[-.35,-.19,oak],[-.34,-.29,gilt],[-.35,-.41,moulding]])
      box(2*outer+2.98,.052,.17,0,y,z,c);

    for(const sign of [-1,1]){
      const x=sign*5.65;
      box(1.18,.38,1.18,x,.19,pillarZ,ivory);
      structure.cyl(.42,4.25,x,2.49,pillarZ,ivory,{n:32,rt:.86});
      for(let k=0;k<16;k++){
        const a=k*Math.PI/8;
        rod([x+.40*Math.cos(a),.54,pillarZ+.40*Math.sin(a)],
          [x+.345*Math.cos(a),4.47,pillarZ+.345*Math.sin(a)],.027,gilt);
      }
      for(const [y,r,h] of [[.42,.53,.12],[.55,.46,.12],[4.57,.45,.13],[4.72,.54,.20],[4.88,.65,.12]])
        structure.cyl(r,h,x,y,pillarZ,ivory,{n:24});
      for(const dx of [-.38,.38]) relief(x+dx,4.71,pillarZ+.33,.18,.14,.12,gilt);
      // A scalloped hem and gathering at the column give each curtain depth in profile.
      const cloth=(u,v)=>[sign*(.62+4.94*u),4.82+.44*u-v*(.55+1.04*Math.sin(Math.PI*u)+.59*u),
        pillarZ-.16+.14*Math.cos(11*Math.PI*u+.65*v)+v*.12];
      for(let k=0;k<40;k++){
        const a=k/40,b=(k+1)/40;
        for(let row=0;row<4;row++){
          const points=[cloth(a,row/4),cloth(b,row/4),cloth(b,(row+1)/4),cloth(a,(row+1)/4)];
          if(sign>0) points.reverse();
          structure.quad(...points,Math.cos((a+b)*5.5*Math.PI)>.25?velvetLight:velvet,8,.92);
        }
        rod(cloth(a,1),cloth(b,1),.025,gilt);
      }
      // Front rails frame the two figures without crossing their sightline.
      const railX=sign*4.7;
      box(2.6,.11,.20,railX,.65,-1.73,oak);
      for(let k=-3;k<=3;k++){
        const xx=railX+k*.36;
        structure.cyl(.07,.49,xx,.31,-1.73,moulding,{rt:.72});
        relief(xx,.31,-1.73,.10,.14,.10,moulding);
      }
      for(let k=0;k<6;k++) box(.46,.025,.33,sign*5.18+.021*(k%3),.935+.029*k,-5.07, k%2?ivory:shade);
    }
    // The judge's chair has an upholstered oval, a carved crest and a tiered dais.
    for(const [y,w,d] of [[.12,4.9,2.25],[.32,4.65,1.99],[.49,4.43,1.76]])
      box(w,.20,d,0,y,back+.15,oak);
    box(4.15,1.13,.65,0,1.10,back+.82,oak);
    box(4.38,.15,1.12,0,1.73,back+.69,moulding);
    for(const y of [.58,.69,1.55,1.66]) box(4.20,.04,.08,0,y,back+1.17,gilt);
    for(const sign of [-1,1]){
      for(let k=0;k<5;k++) box(.045,.72,.05,sign*(1.07+k*.19),1.11,back+1.17,moulding);
      for(let k=0;k<8;k++){
        const a=k*.20,xx=sign*.67*Math.sin(a),yy=.80+.41*(1-Math.cos(a));
        relief(xx,yy,back+1.18,.060,.13,.029,gilt,-sign*(.96-a));
      }
    }
    relief(0,2.05,back-.43,1.08,1.42,.19,gilt);
    relief(0,2.07,back-.28,.95,1.29,.16,velvet);
    for(let k=-5;k<=5;k++) {
      const a=k*.22;
      relief(.93*Math.sin(a),2.06+1.34*Math.cos(a),back-.34,.10,.19,.08,ivory,-a);
    }
    // The small balance repeats the hanging pans from the climb.
    const sx=-4.35,sz=back-.15;
    box(.88,.86,.74,sx,.43,sz,moulding);
    structure.cyl(.25,1.12,sx,1.41,sz,ivory,{rt:.55,n:16});
    relief(sx,2.12,sz,.16,.20,.15,ivory);
    rod([sx,1.65,sz],[sx+.44,2.42,sz],.075,ivory);
    rod([sx-.18,2.42,sz],[sx+1.06,2.42,sz],.032,gilt);
    for(const xx of [sx-.18,sx+1.06]){
      for(const dx of [-.15,.15]) rod([xx,2.42,sz],[xx+dx,2.00,sz],.015,gilt);
      structure.cyl(.10,.085,xx,1.98,sz,gilt,{rt:1.85,n:16});
    }
    const seats=[
      {role:'judge',x:0,z:back+.11,height:2.05,yaw:0},
      {role:'clerk',x:4.29,z:-5.90,height:.88,yaw:-.35},
      {role:'spectator',x:-4.33,z:-2.58,height:.78,yaw:2.16},
      {role:'clerk',x:-5.27,z:-2.55,height:.78,yaw:2.27},
      {role:'spectator',x:4.78,z:-2.55,height:.78,yaw:-2.23}
    ];
    for(const seat of seats){
      const {x,z,height,yaw}=seat;
      box(.82,.14,.70,x,height-.07,z,shade);
      for(const sign of [-1,1]) box(.13,height-.14,.53,x+sign*.30,(height-.14)/2,z,dark);
      box(.70,.62,.11,x-.26*Math.sin(yaw),height+.25,z-.26*Math.cos(yaw),shade);
    }
    structure.cyl(.23,.055,.83,1.84,back+.70,oak,{n:24});
    rod([.76,1.94,back+.60],[.94,1.94,back+.82],.112,moulding);
    rod([.85,1.94,back+.71],[1.42,1.87,back+.44],.044,gilt);
    for(const sign of [-1,1]) box(.34,.035,.43,4.29+sign*.175,.94,-5.12,sheet);
    const court=mesh(structure);
    const balance=balanceFloor;
    const by=-balance*drop,bz=balance*stride;
    const suspension=2.65, brass=C(0xa59370), rim=C(0xd9cdb4), steel=C(0x414859);
    function rod(a,b,r,color) {
      const delta=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      const height=delta.length(), q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
      structure.cyl(r,height,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,color,{q,n:10});
    }
    structure=new Soup();
    rod([-armLength,0,0],[armLength,0,0],.105,brass);
    const beam=mesh(structure);
    beam.position.set(0,by+suspension,bz);
    structure=new Soup();
    const base=by-6.5*drop;
    structure.cyl(.24,.58,0,by+suspension,bz-.13,brass,{n:16,r:[Math.PI/2,0,0]});
    structure.cone(.17,.47,0,by+suspension+.32,bz-.32,rim,{n:8});
    const pivot=mesh(structure);
    // In the fixed orthographic view the foot can soften in place, before
    // the court's dithering pass, without blurring either flight of stairs.
    const height=by+suspension-base;
    const supportMaterial=new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{span:{value:height},iron:{value:new T.Color(0x464859)},bronze:{value:new T.Color(0x95866c)}},
      vertexShader:`varying vec2 local;
        void main(){ local=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader:`varying vec2 local;
        uniform float span; uniform vec3 iron,bronze;
        void main(){
          float y=local.y+(span-1.0)*0.5;
          float depth=1.0-smoothstep(0.0,span*0.52,y);
          float feather=0.013+0.30*depth*depth;
          float shaft=abs(local.x)-mix(0.23,0.16,clamp(y/span,0.0,1.0));
          float foot=(length(vec2(local.x/0.76,(y-0.16)/0.34))-1.0)*0.34;
          float edge=min(max(shaft,-y),foot);
          float alpha=(1.0-smoothstep(-feather,feather,edge))*(1.0-0.69*depth);
          vec3 color=mix(iron,bronze,(1.0-smoothstep(-0.12,0.12,foot-shaft))*0.65);
          gl_FragColor=vec4(color*(0.84+0.22*smoothstep(-0.18,0.18,-local.x)),alpha);
        }`
    });
    const post=new T.Mesh(new T.PlaneGeometry(2.8,height+1),supportMaterial);
    post.position.set(0,base+(height-1)/2,bz-.35);
    kit.scene.add(post);
    const platforms=[-1,1].map(sign=>{
      structure=new Soup();
      structure.cyl(.55,.29,0,-.22,0,steel,{n:32,rt:1.8});
      structure.cyl(1.03,.11,0,-.067,0,brass,{n:32});
      structure.cyl(.94,.025,0,-.0125,0,shade,{n:32});
      for(let i=0;i<3;i++) {
        const a=Math.PI*(1.5+2*i/3);
        const anchor=[.97*Math.cos(a),.02,.97*Math.sin(a)];
        rod(anchor,[0,suspension,0],.027,rim);
        structure.sph(.065,...anchor,brass);
      }
      structure.sph(.13,0,suspension,0,rim);
      return {sign,plate:mesh(structure)};
    });
    const lower=pointAt(balanceDistance-balanceFloors*length,-1,true);
    structure=new Soup();
    table(0,-.915,0,.78);
    box(.69,.24,.61,0,.12,0,ink);
    box(.50,.035,.44,0,.256,0,shade);
    box(.63,.085,.13,0,.30,-.20,signal);
    const scanner=mesh(structure);
    scanner.position.set(lower.x-.96,lower.y+.98,lower.z-.12);
    structure=new Soup();
    box(.45,.018,.035,0,0,0,C(0xffbe68));
    const scanLine=mesh(structure);
    scanner.add(scanLine);
    structure=new Soup();
    box(.38,.025,.32,0,-.012,0,sheet);
    const receipts=[0,1,2,3,4].map((_,i)=>{
      const slip=mesh(structure);
      scanner.add(slip);
      slip.position.set(.015*i,.28+.028*i,.31+.06*i);
      slip.rotation.y=.07*i;
      return slip;
    });
    const resultLanding=pose(ids.indexOf('results'),-1);
    structure=new Soup();
    box(.58,.14,.52,0,.07,0,ink);
    box(.52,.025,.42,0,.15,0,shade);
    box(.46,.065,.06,0,.19,-.19,signal);
    const inlet=mesh(structure);
    inlet.position.set(resultLanding.x-1.24,resultLanding.y+.915,resultLanding.z-.10);
    const files=[0,1,2].map(i=>{
      structure=new Soup();
      box(.56,.10,.45,0,.05,0,sheet);
      box(.07,.105,.45,-.18,.05,0,[signal,shade,ink][i]);
      return mesh(structure);
    });
    // Bring the scale forward along the viewing ray, preserving its exact
    // screen-space contact with the landings and depth ordering on each pan.
    const foreground=new T.Vector3(0,Math.sin(elevation),Math.cos(elevation)).multiplyScalar(10);
    const scaleGroup=new T.Group();
    kit.scene.add(scaleGroup);
    scaleGroup.add(beam,pivot,post,...platforms.map(p=>p.plate),...files);
    scaleGroup.position.copy(foreground);
    // One assembly shares the scale's foreground transform, including the port mouths.
    const scaleProps=new T.Group();
    scaleGroup.add(scaleProps);
    structure=new Soup();
    box(.86,.55,.60,0,.24,0,steel);
    box(.63,.085,.055,0,.32,.31,ink);
    box(.06,.09,.40,-.43,.18,0,signal);
    const port=mesh(structure,scaleProps);
    port.position.set(0,by+1.15,bz+.17);
    structure=new Soup();
    box(.78,.10,.53,0,0,0,ink);
    box(.70,.06,.48,0,.075,0,sheet);
    box(.23,.045,.16,.18,.09,-.27,signal);
    const folder=mesh(structure,scaleProps);
    structure=new Soup();
    box(.80,.042,.54,0,0,.27,signal);
    box(.21,.01,.064,-.16,.026,.32,sheet);
    const lid=mesh(structure,folder);
    const folderEdge=new T.LineLoop(new T.BufferGeometry().setFromPoints([
      [-.40,.028,0],[.40,.028,0],[.40,.028,.54],[-.40,.028,.54]
    ].map(v=>new T.Vector3(...v))),new T.LineBasicMaterial({color:0xffedbd}));
    lid.add(folderEdge);
    lid.position.set(0,.13,-.27);
    structure=new Soup();
    box(.34,.64,.030,0,0,0,sheet);
    box(.34,.09,.034,0,.21,.003,signal);
    for(let j=0;j<3;j++)box(.21-.03*j,.018,.012,0,.055-j*.075,.020,ink);
    const report=mesh(structure,scaleProps);
    report.name='scale-result';
    const reportEdge=new T.LineLoop(new T.BufferGeometry().setFromPoints([
      [-.19,-.34,.023],[.19,-.34,.023],[.19,.34,.023],[-.19,.34,.023]
    ].map(v=>new T.Vector3(...v))),folderEdge.material);
    report.add(reportEdge);
    // A short folded sheet with one header row for each requested kind of record.
    structure=new Soup();
    box(.84,.54,.035,0,0,0,sheet);
    const requestSheet=mesh(structure,scaleGroup);
    requestSheet.name='confirmation-request';
    structure=new Soup();
    box(.84,.24,.032,0,-.12,0,shade);
    const flap=mesh(structure,requestSheet);
    flap.rotation.x=-.32;
    const requestMarks=[0,1,2].map(i=>{
      structure=new Soup();
      box(.05,.04,.014,-.32,.21-i*.074,.024,signal);
      box(.50-i*.08,.022,.014,-.01,.21-i*.074,.024,ink);
      return mesh(structure,requestSheet);
    });
    structure=new Soup();
    rod([.15,-.18,.045],[.28,.22,.055],.021,ink);
    rod([.25,.14,.054],[.28,.22,.055],.025,signal);
    const reviewPen=mesh(structure,report);
    const scaleAnchors={};
    const bounds=new T.Box3().setFromObject(court);
    for(const {object} of paths) bounds.expandByObject(object);
    const center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
    const overviewHeight=(size.y*Math.cos(kit.camera.elev)+size.z*Math.sin(kit.camera.elev))*1.08;

    const portrait=window.createCourtCharacter(T,'author',kit);
    const professor=window.createCourtCharacter(T,'evaluator',kit);
    const author=portrait.root,evaluator=professor.root;
    kit.scene.add(author,evaluator);
    const courtroomPeople=new T.Group();
    kit.scene.add(courtroomPeople);
    function seatCourt(){
      const still=gait(0,1,0,elevation), models=new Map();
      for(const seat of seats){
        let body=models.get(seat.role);
        if(!body){
          const model=window.createCourtCharacter(T,seat.role,kit);
          model.animate(still,0,null,0,0,1,true);
          body=model.root;
          models.set(seat.role,body);
        }
        const person=body.clone();
        person.position.set(seat.x,seat.height-.26,seat.z);
        person.rotation.y=seat.yaw;
        courtroomPeople.add(person);
      }
    }
    const shadowGeometry=new T.CircleGeometry(1,28);
    const shadowMaterial=new T.MeshBasicMaterial({color:0x252335,opacity:.23,transparent:true,depthWrite:false});
    const shadows=[author,evaluator].map(()=>{
      const shadow=new T.Mesh(shadowGeometry,shadowMaterial);
      shadow.rotation.x=-Math.PI/2;shadow.scale.set(.45,.24,1);
      kit.scene.add(shadow);
      return shadow;
    });
    const desk=pose(submission,-1),upAxis=new T.Vector3(0,1,0);
    const work=ids.indexOf('work'), workPoint=pose(work,-1);
    const outward=Math.sign(lane(station('work')+1)-lane(station('work')));
    const pageRest=new T.Vector3(workPoint.x+1.08*outward,workPoint.y+.963,workPoint.z+.12);
    const crew=['collaborator','notetaker'].map((role,i)=>{
      const person=window.createCourtCharacter(T,role,kit);
      person.root.position.set(workPoint.x+outward*(i?2.24:1.10),workPoint.y,workPoint.z+(i?.06:-.97));
      kit.scene.add(person.root);
      return person;
    });
    const quiet=gait(0,-1,0,elevation);
    const requestFloor=station('request'), requestDesk=pose(ids.indexOf('request'),1);
    const deskSide=Math.sign(lane(requestFloor)-lane(requestFloor+1));
    const stampRest=new T.Vector3(requestDesk.x+deskSide*1.03,requestDesk.y+.98,requestDesk.z-.12);
    // A single silhouette with a low underside, painted in the same world pass as the stairs.
    const cloudFace=new T.Shape();
    cloudFace.moveTo(-.61,-.08);
    cloudFace.bezierCurveTo(-.80,.06,-.62,.30,-.41,.26);
    cloudFace.bezierCurveTo(-.31,.54,.10,.52,.19,.30);
    cloudFace.bezierCurveTo(.42,.43,.64,.29,.64,.15);
    cloudFace.bezierCurveTo(.84,.03,.69,-.13,.49,-.13);
    cloudFace.bezierCurveTo(.21,-.19,-.44,-.18,-.61,-.08);
    const cloud=new T.Group();
    kit.scene.add(cloud);
    const mass=new T.Mesh(new T.ExtrudeGeometry(cloudFace,{depth:.09,bevelEnabled:false,curveSegments:10}),
      [new T.MeshBasicMaterial({color:0x909ab8}),new T.MeshBasicMaterial({color:0x495575})]);
    cloud.add(mass);
    const drizzle=new T.Group();
    cloud.add(drizzle);
    const dropShape=new T.Shape();
    dropShape.moveTo(0,.07);
    dropShape.quadraticCurveTo(-.08,-.08,0,-.07);
    dropShape.quadraticCurveTo(.065,-.065,0,.07);
    const dropMesh=new T.ShapeGeometry(dropShape);
    const rainInk=new T.MeshBasicMaterial({color:0xadc0e4,side:T.DoubleSide});
    const drops=[-.43,-.14,.16].map(x=>{
      const drop=new T.Mesh(dropMesh,rainInk);
      drop.position.set(x,-.24,.11);drizzle.add(drop);return drop;
    });
    const zigzag=new T.Shape();
    zigzag.moveTo(.36,-.12);zigzag.lineTo(.23,-.38);zigzag.lineTo(.34,-.36);
    zigzag.lineTo(.27,-.60);zigzag.lineTo(.53,-.29);zigzag.lineTo(.42,-.31);
    zigzag.lineTo(.51,-.12);zigzag.closePath();
    const bolt=new T.Mesh(new T.ShapeGeometry(zigzag),new T.MeshBasicMaterial({color:0xf1d397,side:T.DoubleSide}));
    bolt.position.z=.12;cloud.add(bolt);
    const manuscript=new Soup();
    manuscript.box(.46,.53,.075,0,0,0,sheet);
    manuscript.box(.065,.53,.08,-.18,0,0,signal);
    // These marks belong to the carried bundle; every handoff uses this mesh.
    manuscript.box(.079,.088,.025,.242,.092,0,signal);
    for(const z of [-.019,-.003,.018]) manuscript.box(.004,.50,.003,.231,0,z,shade);
    manuscript.tri([.113,.264,.039],[.228,.151,.039],[.228,.264,.054],C(0xcac9bf),8,.9);
    manuscript.quad([.105,.264,.041],[.11,.264,.041],[.228,.146,.041],[.228,.14,.041],shade,8,.9);
    const paper=mesh(manuscript);
    // A single excerpt slip represents the author's account opened in the panel.
    structure=new Soup();
    box(.28,.38,.012,.43,-.06,.012,stone);
    for(let row=0;row<3;row++)box(.18-row*.025,.009,.006,.43,.04-row*.04,.022,ink);
    const readingSlip=mesh(structure,paper);
    structure=new Soup();
    box(.17,.12,.009,.12,-.16,.06,signal);
    box(.11,.012,.012,.12,-.15,.068,sheet);
    const resultTab=mesh(structure,paper);
    const pageShade=new T.Mesh(new T.PlaneGeometry(.38,.13),new T.MeshBasicMaterial({
      color:0x384569,transparent:true,depthWrite:false,opacity:0}));
    pageShade.position.set(0,.16,.055);paper.add(pageShade);
    structure=new Soup();
    box(.415,.50,.008,.206,0,.002,sheet);
    for(let row=0;row<7;row++) box(.25-.035*(row%3),.009,.003,.18,.15-row*.043,-.004,shade);
    const coverLeaf=mesh(structure,paper);
    coverLeaf.position.set(-.207,0,.036);
    // The evaluator's reverse shot crops to the receiving cuff and the same index tab.
    structure=new Soup();
    rod([.01,.02,0],[.39,.12,-.13],.095,signal);
    rod([-.035,.01,.01],[.065,.034,-.015],.077,ivory);
    relief(-.09,0,.022,.083,.047,.061,ivory);
    const receivingHand=mesh(structure);
    const revisions=[.26,.16,.12].map((width,index)=>{
      structure=new Soup();
      for(let row=0;row<4;row++) box(width-(row%2)*.035,.011,.004,.005,.07-row*.055,.041,ink);
      for(let mark=0;mark<index;mark++) box(.068,.01,.004,.09,-mark*.08,.045,signal);
      return mesh(structure,paper);
    });
    structure=new Soup();
    rod([0,0,0],[.15,.027,.23],.016,ink);
    rod([.035,.006,.052],[.15,.027,.23],.019,signal);
    structure.sph(.018,0,0,0,ink);
    const pencil=mesh(structure,paper);
    const notes=[0,1,2].map(i=>{
      structure=new Soup();
      box(.18,.009,.003,.09,0,0,ink);
      const line=mesh(structure,paper);
      line.position.set(-.06,.075-.052*i,.047);
      return line;
    });
    const inkLines=revisionPasses.map((_,row)=>{
      structure=new Soup();
      for(let j=0;j<7;j++){
        const width=j%3===1?.022:.034;
        box(width,.010,.004,.037*j+width/2,.004*Math.sin(j*2),0,ink);
      }
      const line=mesh(structure,paper);
      line.position.set(-.105,-.055-row*.049,.047);
      return line;
    });
    let subjectBounds=null;
    // Keep the rendered camera and its velocity when a cue changes mid-shot.
    // Filtering log height makes zoom speed proportional to the current framing.
    const cameraPose=new T.Vector4(), cameraVelocity=new T.Vector4();
    const cameraTarget=new T.Vector4(), cameraError=new T.Vector4(), cameraImpulse=new T.Vector4();
    function followCamera(x,y,z,height,dt){
      cameraTarget.set(x,y,z,Math.log(height));
      if(dt===null){
        cameraPose.copy(cameraTarget);
        cameraVelocity.set(0,0,0,0);
        return false;
      }
      const rate=14, decay=Math.exp(-rate*dt);
      cameraError.subVectors(cameraPose,cameraTarget);
      cameraImpulse.copy(cameraVelocity).addScaledVector(cameraError,rate);
      cameraVelocity.addScaledVector(cameraImpulse,-rate*dt).multiplyScalar(decay);
      cameraPose.copy(cameraTarget).addScaledVector(cameraError,decay).addScaledVector(cameraImpulse,dt*decay);
      const pixel=height/Math.max(1,canvas.clientHeight);
      const atRest=(v,limit)=>Math.hypot(v.x,v.y,v.z)<pixel*limit && Math.abs(v.w)<limit/canvas.clientHeight;
      cameraError.subVectors(cameraPose,cameraTarget);
      if(!atRest(cameraError,.15) || !atRest(cameraVelocity,1.5)) return true;
      cameraPose.copy(cameraTarget);cameraVelocity.set(0,0,0,0);
      return false;
    }
    function draw(position,side,covered,column=1,load=0,selected=[true,false,false],direction=1,departurePhase=0,ending=0,gesture=0,linkReveal=0,recheck=0,deskFocus=0,laps=0,celebration=0,centerDocument=false,workTime=0,knotAmount=0,cameraDt=null,introShot=null,scaleBeat=null,reducedMotion=false,meetingQuestion=null) {
      const inScale=scaleBeat!==null;
      const beat=scaleBeat??0;
      resultTab.visible=inScale && beat>=.72;
      const hasRequest=selected.some(Boolean);
      const approachRequest=hasRequest && !introShot && position>lever-.8 && position<lever;
      const framing=approachRequest?smooth((position-lever+.8)/.33):0;
      const review=inScale?smooth((laps-3.78)/.22):0;
      const collect=smooth((beat-5.2)/.3);
      if(inScale){
        departurePhase=smooth((beat-2.60)/.40)+2*smooth((beat-5.5)/.5);
        load=clamp(beat/2);
      }
      const distance=distanceAt(position);
      const phase=clamp(position-finale+1), joined=phase>=.62;
      // Match the two existing landings in a shared reading shot. The route
      // coordinates and the position used to enter court stay unchanged.
      const spread=smooth(1-Math.abs(position-ids.indexOf('meeting'))/.68);
      const inset=spread*(pose(ids.indexOf('meeting'),1).x-.92);
      const active=side<0?-1:1;
      const {approach,placement,release}=submissionPose(position,gesture);
      const close=approach>.001;
      const loopShot=inScale?0:smooth((departurePhase-.35)/.65)*(1-smooth(departurePhase-2))*smooth(1-Math.abs(position-lever));
      const visibleLane=loopShot>=.5 || approach>=.5 || deskFocus>=.5 ? -1 : active;
      const visit=smooth(1-Math.abs(position-lever));
      const board=visit*(1-clamp(departurePhase));
      const rigFocus=board*smooth(linkReveal);
      const cause=board*(1-smooth(linkReveal));
      for(const path of paths) path.object.visible=inScale || !!introShot || phase>=.74 || rigFocus>.25 || path.side===visibleLane;
      author.visible=paper.visible=inScale || joined || active===-1 || close || loopShot>.01 || deskFocus>.01 || cause>.5;
      evaluator.visible=(inScale || joined || active===1) && approach<.5 && deskFocus<.5;
      if(approachRequest || spread>0){
        author.visible=evaluator.visible=paper.visible=true;
        for(const path of paths)path.object.visible=true;
      }
      court.visible=phase>.26;
      courtroomPeople.visible=ending>.025;
      if(courtroomPeople.visible && !courtroomPeople.children.length) seatCourt();
      const act=acting(position,laps,load,phase,celebration);
      act.bend+=.045*approach*(1-placement);
      const atWork=smooth(1-Math.abs(position-work)/.40);
      const groupShot=atWork*smooth(-side);
      const onTable=smooth(workTime/.16)*(1-smooth(celebration/.24))*atWork;
      const gestureAt=(a,b)=>Math.sin(Math.PI*clamp((workTime-a)/(b-a)));
      const firstVoice=gestureAt(.04,.40),answer=gestureAt(.32,.66);
      const writing=smooth((workTime-.56)/.09)*onTable;
      crew.forEach((person,i)=>{
        person.root.visible=active===-1 && Math.abs(position-work)<1.05;
        if(!person.root.visible) return;
        const dx=workPoint.x+.44*outward-person.root.position.x;
        const dz=workPoint.z+.30-person.root.position.z;
        person.animate(quiet,Math.atan2(dx,dz),null,0,0,0,false,
          {speak:i?answer:firstVoice,nod:i?firstVoice:answer,glance:(i?-.19:.21)*writing});
      });
      act.nod=firstVoice*.75;
      act.glance=atWork*(firstVoice*.46-answer*.30)*outward;
      const revision=submissionWriting(gesture);
      const penHold=Math.max(writing,revision.hold);
      act.writing=Math.max(writing,revision.hold*(1-revision.think));
      act.glance+=revision.think*.57;
      act.nod-=revision.think*.72;
      const resultArrival=smooth((position-ids.indexOf('results')+.16)/.16);
      const firstResult=resultArrival*(1-smooth(recheck/.42))*act.inspect;
      act.nod+=.54*firstResult;
      const age=characterAge(position,departurePhase);
      // Arrive before extending the hand. This pose has no viewpoint component.
      const authorDistance=lerp(distance,distanceAt(submission),approach);
      const settle=smooth(Math.min(1,Math.abs(position-Math.round(position))*8))*(1-smooth((phase-.52)/.1));
      const retry=position===lever && departurePhase===1 ? retryPose(laps) : null;
      // The opening mentions past checks. Only the enacted rewrite at the lower desk starts the cloud.
      const worry=inScale?smooth(beat-1)*(1-collect):smooth((departurePhase-.78)/.22)*(1-smooth(position-lever));
      const pressure=worry*smooth(laps/2);
      act.worry=pressure;
      act.knot=knotAmount;
      pageShade.visible=pressure>.01;pageShade.material.opacity=.17*pressure;
      const loaded=balancePose(load,true); // The original manuscript travels even without extra evidence.
      const deposit=loaded.deposit, angle=retry?.angle ?? (inScale?tipped*(.68*smooth(beat-1)+.32*smooth((beat-2)/.6)):loaded.angle);
      const departing=load>0 && departurePhase>0 && position<=lever+1;
      function actorMotion(sign) {
        const path=retry && sign<0 ? retry : departing ? departure(position,sign,departurePhase) : null;
        const point=path?.point || actorPath(position,sign,angle);
        let d=path?.distance ?? (sign<0?authorDistance:distance);
        let footPath=path?.sample;
        const offset=position-lever;
        if(!path && Math.abs(offset)<1) {
          const gap=lane(balanceFloor), span=gap-armLength;
          if(Math.abs(offset)<=.32) {
            const forward=offset<=0?1:-1;
            d=forward*(1-Math.abs(offset)/.32)*span;
            footPath=s=>{
              const offset=clamp(s*forward/span)*span;
              return {x:sign*(gap-offset),y:point.y,z:point.z};
            };
          } else {
            d=lerp(balanceDistance,distanceAt(lever+Math.sign(offset)),(Math.abs(offset)-.32)/.68);
          }
        }
        let weight=settle*(sign<0?1-approach:1);
        let yaw=facingAt(position,sign,1,angle);
        if(!path && Math.abs(offset)<.32 && offset!==0) {
          yaw=sign*Math.sign(offset)*Math.PI/2;
        }
        if(path) {
          const t=departurePhase;
          const scanning=sign<0 && t>=1 && t<=2;
          const progress=position>lever ? position-lever : t%1;
          weight=scanning || (sign>0 && t>=1) ? 0 : smooth(Math.min(progress,1-progress)*8);
          const before=path.sample(d-.015,true),after=path.sample(d+.015,true);
          yaw=scanning ? -Math.PI/2 : Math.atan2(after.x-before.x,after.z-before.z);
        }
        if(sign<0 && firstResult>0) weight*=1-firstResult;
        if(retry && sign<0) {
          const stride=retryStride(laps);
          weight=stride.weight;
          yaw=stride.yaw;
        } else if(path && sign<0 && position===lever && departurePhase>=2) {
          const t=departurePhase-2;
          const a=path.sample(d-.015,true),b=path.sample(d+.015,true);
          yaw=blendYaw(-Math.PI/2,Math.atan2(b.x-a.x,b.z-a.z),smooth(t/.16));
        }
        const walk=gait(d,sign,weight,kit.camera.elev,footPath,sign<0?act.fatigue:0);
        return {point,yaw,walk};
      }
      const writer=actorMotion(-1), reviewer=actorMotion(1);
      // Keep each landing under its reader while its flight turns outward.
      // This leaves one clear edge per lane in the shared close-up.
      for(const {side:sign,object} of paths){
        const foot=sign<0?writer.point:reviewer.point;
        const yaw=sign*Math.PI*spread;
        const c=Math.cos(yaw),s=Math.sin(yaw);
        object.rotation.y=yaw;
        object.position.set(foot.x*(1-c)-foot.z*s-sign*inset,0,foot.z*(1-c)+foot.x*s);
      }
      const facing=smooth((phase-.51)/.11);
      const turnTowards=(yaw,target)=>yaw+Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw))*facing;
      const walk=writer.walk, pathTurn=turnTowards(writer.yaw,.78);
      const deskTurn=blendYaw(pathTurn,-Math.PI/2,deskFocus);
      const authorTurn=blendYaw(blendYaw(deskTurn,outward*2.05,atWork),Math.PI/2,spread);

      author.position.set(writer.point.x-.56*deskFocus+.72*outward*atWork+.25*approach,writer.point.y+act.jump,writer.point.z+.55*atWork);
      evaluator.position.set(reviewer.point.x+deskSide*.46*act.offer,reviewer.point.y,reviewer.point.z);
      author.position.x+=inset;
      evaluator.position.x-=inset;
      const scanFeed=retry?.feed ?? (smooth((departurePhase-.88)/.12)*(1-smooth((departurePhase-2)/.12)));
      author.position.x-=.32*scanFeed;
      const bookOffset=new T.Vector3(.065*(1-age),0,.45-.16*age).applyAxisAngle(upAxis,authorTurn);
      paper.position.set(lerp(author.position.x+bookOffset.x,desk.x+.84,placement),
        lerp(author.position.y+1.12-.60*age+walk.bob,desk.y+.985,placement)+.16*Math.sin(placement*Math.PI)+act.flutter-act.bend+.08*act.listen+.055*act.pride,
        lerp(author.position.z+bookOffset.z,desk.z+.12,placement));
      // The top of a face-up page points along local -Z. Aim it away from the writer.
      const pageYaw=Math.atan2(-(.84-.25),-.12);
      paper.rotation.set(-Math.PI/2*placement,blendYaw(authorTurn,pageYaw,placement),0,'YXZ');
      if(departing && scanFeed>0) {
        paper.position.lerp(new T.Vector3(scanner.position.x+.13,scanner.position.y+.30,scanner.position.z),scanFeed);
        paper.rotation.x=-Math.PI/2*scanFeed;
      }
      paper.position.lerp(new T.Vector3(inlet.position.x+.12,inlet.position.y+.23,inlet.position.z),deskFocus);
      paper.rotation.x=lerp(paper.rotation.x,-Math.PI/2,deskFocus);
      // A hinged top page exposes the original folded bundle below it.
      const receiving=release*smooth((side+1)/2);
      receivingHand.visible=receiving>.005;
      receivingHand.scale.setScalar(receiving);
      receivingHand.rotation.y=paper.rotation.y;
      receivingHand.position.set(.30+.13*(1-release),.075,.01).applyAxisAngle(upAxis,paper.rotation.y).add(paper.position);
      const opening=Math.max(act.offer*.8,act.meet,release*.68,revision.hold*.98);
      coverLeaf.rotation.y=-Math.max(opening,spread)*2.6;
      paper.position.lerp(new T.Vector3(0,(author.position.y+evaluator.position.y)/2+.65,
        (author.position.z+evaluator.position.z)/2+.08),act.meet);
      paper.rotation.x=lerp(paper.rotation.x,-1.03,act.meet);
      paper.rotation.y=lerp(paper.rotation.y,0,act.meet);
      paper.position.lerp(pageRest,onTable);
      paper.rotation.x=lerp(paper.rotation.x,-Math.PI/2,onTable);
      paper.rotation.y=blendYaw(paper.rotation.y,Math.atan2(-.36*outward,.43),onTable);
      if(spread>0){
        paper.position.x=lerp(paper.position.x,author.position.x+.65,spread);
        paper.position.y=lerp(paper.position.y,author.position.y+.92,spread);
        paper.position.z=lerp(paper.position.z,author.position.z+.22,spread);
        paper.rotation.x=lerp(paper.rotation.x,-.92,spread);
        paper.rotation.y=blendYaw(paper.rotation.y,0,spread);
      }
      readingSlip.visible=spread>.98 && !!meetingQuestion;
      const marks=position>work?3:clamp((workTime-.59)/.39)*3;
      notes.forEach((line,i)=>{
        line.visible=marks>i;
        line.scale.x=clamp(marks-i);
      });
      inkLines.forEach((line,i)=>{
        line.visible=revision.completed>i;
        line.scale.x=clamp(revision.completed-i);
      });
      pencil.visible=paper.visible && penHold>.015;
      pencil.scale.setScalar(penHold);
      const row=Math.min(2,Math.floor(marks));
      pencil.position.set(-.06+.18*(marks-row),.075-.052*row,.05);
      if(revision.hold>0) pencil.position.set(revision.x,revision.y,.050+revision.lift);
      if(inScale && retry?.editing && laps<3.78){
        pencil.visible=true;pencil.scale.setScalar(1);
        pencil.position.set(.03+retry.stroke*.09,.04,.065);
      }
      if(evaluator.visible){
        const hand=new T.Vector3(.21,0,.035).applyQuaternion(paper.quaternion).add(paper.position).sub(evaluator.position);
        const turn=inScale?blendYaw(-.45,-Math.PI/2,smooth(beat-4)):blendYaw(turnTowards(reviewer.yaw,-.78),deskSide*Math.PI/2,act.offer);
        professor.animate(reviewer.walk,blendYaw(turn,-Math.PI/2,spread),hand,0,0,age,false,
          {...act,hesitate:inScale?smooth(beat-.55)*(1-collect):act.hesitate,stampRest:stampRest.clone().sub(evaluator.position).applyAxisAngle(upAxis,-turn)});
      }
      const revisionsMade=Math.floor(laps)+(laps%1>=.085?1:0);
      revisions.forEach((item,i)=>item.visible=(deskFocus>.01 || departing) && i===Math.min(2,revisionsMade));
      if(author.visible) {
        const grip=new T.Vector3(lerp(lerp(.19,-.18,placement),-.19,act.meet),-.035,.02).applyQuaternion(paper.quaternion).add(paper.position).sub(author.position);
        if(penHold>0){
          const penGrip=pencil.position.clone().add(new T.Vector3(.041,.009,.069))
            .applyQuaternion(paper.quaternion).add(paper.position).sub(author.position);
          grip.lerp(penGrip,penHold);
        }
        if(retry) {
          grip.z+=retry.stroke*.115;
          grip.y+=Math.abs(retry.stroke)*.024;
        }
        const pixels=smooth((side+1)/2)*(1-smooth(phase/.62));
        portrait.animate(walk,authorTurn,grip,Math.max(release,deskFocus),pixels,age,false,act);
      }
      const rigVisible=visit>.001 || phase>=.74;
      scaleGroup.visible=rigVisible;
      const tip=panAt(1,angle);
      const axis=new T.Vector3(tip.x,tip.y-by,tip.z-bz);
      beam.scale.x=axis.length()/armLength;
      beam.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),axis.normalize());
      for(const {sign,plate} of platforms) {
        plate.visible=rigVisible;
        const p=panAt(sign,angle);
        plate.position.set(p.x,p.y,p.z);
      }
      scanner.visible=inScale || visibleLane===-1 || phase>=.74;
      scanLine.visible=departing && scanFeed>.02;
      scanLine.position.set(0,.33,lerp(-.15,.16,scanFeed));
      receipts.forEach((slip,i)=>slip.visible=!inScale && departurePhase>=1 && i<1+Math.floor(laps));
      [author,evaluator].forEach((actor,i)=>{
        const shadow=shadows[i];
        shadow.visible=actor.visible;
        const support=levelAt(Math.floor(Math.max(0,actor.position.z/stride)),
          (Math.max(0,actor.position.z/stride)%1)*length);
        shadow.position.copy(actor.position);
        shadow.position.y=lerp(support,actor.position.y,Math.max(visit,approach,departing?1:0))+.025;
      });
      let stack=0;
      files.forEach((file,i)=>{
        file.visible=!inScale && rigVisible && selected[i] && load>0;
        if(!selected[i]) return;
        file.position.copy(platforms[0].plate.position);
        file.position.x-=.43;
        file.position.y+=stack*.105+(1-deposit)*1.15;
        file.position.z+=.20;
        file.scale.setScalar(smooth(load/.12));
        stack++;
      });
      const riding=retry?.riding ?? (departing ? 1-clamp(departurePhase) : clamp(1-Math.abs(position-lever)/.32));
      if(riding>0) {
        // Resolve foreground depth before the leading shoe reaches the rim.
        // Moving along the orthographic viewing ray preserves foot placement.
        const deckDepth=smooth(riding/.24);
        for(const shadow of (retry?[shadows[0]]:shadows)) shadow.position.addScaledVector(foreground,deckDepth);
        for(const object of (retry?[author,paper]:[author,evaluator,paper])) object.position.addScaledVector(foreground,deckDepth*1.12);
      }
      requestSheet.visible=hasRequest && (inScale || approachRequest) && collect<1;
      if(requestSheet.visible){
        const progress=inScale || reducedMotion?1:smooth((position-lever+.44)/.39);
        const start=platforms[1].plate.position.clone().add(new T.Vector3(-.45,.90,.39));
        const end=platforms[0].plate.position.clone().add(new T.Vector3(.52,.19,.56));
        requestSheet.position.copy(start).lerp(end,progress);
        requestSheet.position.y+=.80*Math.sin(Math.PI*progress);
        requestSheet.rotation.set(lerp(-.18,-1.05,progress),0,lerp(.08,-.12,progress));
        requestSheet.scale.setScalar(1-collect);
        requestMarks.forEach((mark,i)=>mark.visible=selected[i]);
      }
      scaleProps.visible=inScale;
      if(inScale){
        const left=platforms[0].plate.position,right=platforms[1].plate.position;
        folder.position.copy(left).add(new T.Vector3(-.47,.17,.42));
        folder.position.lerp(author.position.clone().sub(foreground).add(new T.Vector3(-.23,.70,.20)),collect);
        folder.scale.setScalar(1-.28*collect);
        folderEdge.visible=beat>=2 && beat<=5;
        port.visible=beat>.015;
        port.scale.setScalar(smooth(beat/.16)*(1-collect));
        const grip=paper.position.clone();
        const start=new T.Vector3(left.x+.51,left.y+.71,left.z+.20);
        const intake=port.position.clone().add(new T.Vector3(0,.32,.35));
        // Feed, receive, revise at the side slot, then feed the same sheet again.
        const boarding=retry?.riding??0;
        const feed=beat<1?smooth(beat/.55)*(1-smooth((beat-.72)/.28)):0;
        const point=start.clone().lerp(intake,feed);
        point.y+=.27*Math.sin(Math.PI*feed);
        point.add(foreground);
        const carried=smooth((beat-2.54)/.12)*(1-boarding);
        paper.position.copy(point).lerp(grip,carried);
        paper.rotation.x=lerp(-.62,paper.rotation.x,carried);
        paper.rotation.y=lerp(0,paper.rotation.y,carried);
        revisions[0].visible=beat>=1 && !collect;
        const receive=smooth((beat-.5)/.47);
        report.visible=receive>.005 && collect<1;
        report.position.copy(intake).lerp(new T.Vector3(right.x-.41,right.y+.87,right.z+.22),receive);
        report.rotation.x=-.48;report.scale.setScalar(receive*(1-collect));
        // Sample the existing lap, including when it is retraced or paused.
        const lap=laps>=4?1:laps%1;
        const insert=smooth((lap-.48)/.14);
        const withdraw=smooth((lap-.74)/.18);
        const recheck=insert*(1-withdraw)*(1-collect);
        const staticIntake=reducedMotion && beat===4;
        const intakeWorld=intake.clone().add(foreground);
        paper.position.lerp(intakeWorld,staticIntake?1:recheck);
        const reviewPage=new T.Vector3(right.x+.34,right.y+.91,right.z+.34).add(foreground);
        paper.position.lerp(reviewPage,review*(1-collect));
        paper.rotation.x=lerp(paper.rotation.x,-.45,review*(1-collect));
        paper.rotation.y=lerp(paper.rotation.y,0,review*(1-collect));
        if(laps>0 && !staticIntake){
          const issue=smooth((lap-.64)/.17);
          // Withdraw the previous result before the same slip is issued again.
          if(lap>=.64)report.position.lerp(intake,1-issue);
          const visibility=lap<.64?1-smooth((lap-.48)/.16):issue;
          report.scale.multiplyScalar(visibility);
        }
        reviewPen.rotation.z=review*.52;
        reportEdge.visible=receive===1 && report.scale.x>.98 && report.position.x>right.x-.55;
        scaleAnchors.report=reportEdge.visible?report.position:null;
        scaleAnchors.paper=beat<.01?point.clone().sub(foreground):null;
        scaleAnchors.folder=folderEdge.visible?folder.position.clone().add(new T.Vector3(0,.13,0)):null;
      }else{
        scaleAnchors.paper=scaleAnchors.folder=scaleAnchors.report=null;
      }
      cloud.visible=worry>.005 && author.visible && (inScale || active<0 || loopShot>.5);
      if(cloud.visible){
        const earlier=retry?retryPose(Math.max(0,laps-.026)).point:
          departure(Math.max(lever,position-.035),-1,Math.max(0,departurePhase-.085)).point;
        cloud.position.copy(author.position);
        cloud.position.x+=.20+Math.max(-.48,Math.min(.48,earlier.x-writer.point.x));
        cloud.position.y+=2.57-.94*age-.16*pressure;
        cloud.position.z+=Math.max(-.26,Math.min(.26,earlier.z-writer.point.z));
        const size=worry*(.48+.53*pressure);
        cloud.scale.set(size,size*.85,size);
        cloud.rotation.x=-elevation;
        const rain=inScale?smooth((laps-.24)/.45):0;
        drizzle.visible=rain>0;
        drops.forEach((drop,i)=>{
          const fall=(laps*.85+i/3)%1;
          drop.position.y=-.21-.29*fall;
          drop.scale.setScalar(rain*(.72+.28*Math.sin(Math.PI*fall)));
        });
        const lightning=inScale?smooth((laps-2.75)/.35):0;
        bolt.visible=lightning>0;
        bolt.scale.setScalar(lightning);

      }
      scaleAnchors.cloud=inScale && beat>=2 && beat<=5 && cloud.visible?cloud.position.clone().sub(foreground):null;
      const perspective=(side+1)/2;
      const route={x:lerp(writer.point.x,reviewer.point.x,perspective),
        y:lerp(writer.point.y,reviewer.point.y,perspective),z:lerp(writer.point.z,reviewer.point.z,perspective)};
      const focus={x:lerp(route.x,desk.x+.32+.25*(side+1)/2,approach),
        y:lerp(route.y,desk.y+.37,approach),z:lerp(route.z,desk.z,approach)};
      // Both viewpoints see the chosen documents make contact before the
      // connecting arm is revealed. The camera follows the pan during tilt.
      const loadedPan=panAt(-1,angle);
      const evidenceFocus=cause*smooth(load/.24);
      focus.x=lerp(focus.x,loadedPan.x,evidenceFocus);
      focus.y=lerp(focus.y,loadedPan.y+.26,evidenceFocus);
      focus.z=lerp(focus.z,loadedPan.z,evidenceFocus);
      focus.x=lerp(focus.x,0,rigFocus);
      focus.y=lerp(focus.y,by+suspension*.48,rigFocus);
      focus.z=lerp(focus.z,bz,rigFocus);
      // Hold the two landings in one composition during the accelerated laps.
      const neutral=panAt(-1,0);
      focus.x=lerp(focus.x,(neutral.x+lower.x)/2-1.45,loopShot);
      focus.y=lerp(focus.y,(neutral.y+lower.y)/2+.40,loopShot);
      focus.z=lerp(focus.z,(neutral.z+lower.z)/2,loopShot);
      const closeUp=smooth((phase-.38)/.24), chamber=smooth(ending), reveal=smooth(ending-1);
      const aspect=canvas.clientWidth/canvas.clientHeight;
      const wide=column<1;
      const baseHeight=wide ? lerp(Math.max(7.8,7.2/(aspect*column)),Math.max(3.85,2.8/(aspect*column)),approach)
        : lerp(Math.max(9.8,10.4/aspect),Math.max(4.3,2.70/aspect),approach);
      const closeHeight=lerp(lerp(baseHeight,Math.max(4.7,4.4/aspect),cause),Math.max(20/(1-covered),(armLength*2+6)/aspect),rigFocus);
      const wideHeight=Math.max(overviewHeight/(1-covered),size.x*1.12/(aspect*column));
      const pairHeight=Math.max(3.0,2.65/aspect)/(1-covered);
      const chamberHeight=Math.max(10.9/(1-covered),13.6/aspect);
      const photoSpace=aspect<.95 ? deskFocus*(1-smooth(recheck-1)) : 0;
      const chamberShot=lerp(lerp(closeHeight,pairHeight,closeUp),chamberHeight,chamber);
      const overviewShot=chamberShot*(wideHeight/chamberShot)**reveal;
      const panProgress=Math.abs(wideHeight-chamberShot)<.001?reveal:(overviewShot-chamberShot)/(wideHeight-chamberShot);
      const overviewPan=(from,to)=>lerp(from,to,panProgress);
      const regularHeight=lerp(overviewShot,Math.max(2.75,2.1/aspect)*(1+.30*photoSpace),deskFocus);
      const height=lerp(lerp(regularHeight,Math.max(4.85,4.0/aspect),groupShot),Math.max(11/(1-covered),8/aspect),loopShot);
      // Keep the encounter and the complete map above the live caption cards.
      const clearance=height*covered*.5/Math.cos(kit.camera.elev);
      const laneOffset=centerDocument?0:wide ? side*(1-column)*(1-board)*(1-approach)*height*aspect/2
        : side*closeHeight*aspect*.2*(1-approach)*(1-rigFocus);
      focus.x=lerp(focus.x,inlet.position.x+.42,deskFocus);
      focus.y=lerp(focus.y,inlet.position.y-.11,deskFocus);
      focus.z=lerp(focus.z,inlet.position.z,deskFocus);
      focus.y+=height*.20*photoSpace/Math.cos(kit.camera.elev);
      focus.x+=height*aspect*.13*photoSpace;
      focus.x=lerp(focus.x,workPoint.x+1.30*outward,groupShot);
      focus.y=lerp(focus.y,workPoint.y+.48,groupShot);
      focus.z=lerp(focus.z,workPoint.z-.12,groupShot);
      const cameraX=lerp(focus.x-laneOffset*(1-deskFocus)*(1-loopShot)*(1-groupShot),0,closeUp);
      let x=overviewPan(cameraX,center.x);
      let y=overviewPan(lerp(focus.y+.35,.82+1.85*chamber,closeUp),center.y)-clearance;
      let z=overviewPan(lerp(focus.z,-3.45,chamber),center.z);
      let shotHeight=height;
      if(approachRequest){
        const both=Math.max((armLength*2+3.8)/(aspect*.88),12/(1-covered));
        x=lerp(x,0,framing);
        z=lerp(z,bz,framing);
        y=lerp(y,by+1.15-both*covered*.40/Math.cos(elevation),framing);
        shotHeight=lerp(shotHeight,both,framing);
      }
      if(inScale){
        const wideShot=smooth(beat-4);
        const span=armLength*2+3.8;
        const tiltRoom=12.0+10.2*Math.sin(angle)/Math.sin(tipped);
        const both=Math.max(span/(aspect*.88),tiltRoom/(1-covered));
        shotHeight=lerp(both,both*1.16,wideShot);
        // Follow the receiving pan through the tilt, then widen for the next pass.
        const near=smooth(beat-1)*(1-smooth((beat-3)/.65));
        const framing=Math.max(near,review*(1-collect));
        const subject=panAt(1,angle);
        const detailHeight=Math.max(5.9,4.8/aspect);
        x=lerp(0,subject.x-.12,framing);
        z=lerp(bz,subject.z,framing);
        shotHeight=lerp(shotHeight,detailHeight,framing);
        y=lerp(by+1.15,subject.y+.95,framing)-shotHeight*covered*.40/Math.cos(elevation);
      }
      if(spread>0){
        const detail=Math.max(4.8,3.5/aspect);
        const horizontalRoom=canvas.clientWidth>=900 && aspect>=1.2;
        x=lerp(x,(author.position.x+evaluator.position.x)/2+(horizontalRoom?detail*aspect*.17:0),spread);
        y=lerp(y,author.position.y+.95-(horizontalRoom?0:detail*covered*.48)/Math.cos(elevation),spread);
        z=lerp(z,author.position.z,spread);
        shotHeight=lerp(shotHeight,detail,spread);
      }
      if(introShot?.cover){
        shotHeight=Math.max(15.8,19/aspect);
        y=2.67+shotHeight*.16/Math.cos(elevation);
      } else if(introShot){
        const {from,to,t}=introShot;
        const progress=smooth(t);
        x=lerp(from.x,to.x,smooth(Math.min(1,t*1.35)));
        y=lerp(from.y,to.y,progress);
        z=lerp(from.z,to.z,progress);
        shotHeight=Math.exp(lerp(from.w,to.w,progress)+.7*Math.sin(Math.PI*t)**2);
      }
      const cameraMoving=followCamera(x,y,z,shotHeight,cameraDt);
      const viewHeight=Math.exp(cameraPose.w);
      Object.assign(kit.camera,{x:cameraPose.x,y:cameraPose.y,z:cameraPose.z});
      Object.assign(kit.state,{viewH:viewHeight,fitW:0,fitTall:0});
      canvas.style.opacity=joined?'1':String(lerp(.15+.85*Math.abs(side),1,Math.max(approach,deskFocus,spread)));
      const targetX=lerp(route.x,0,closeUp);
      const targetY=route.y+.75;
      aperture.set(.5+(targetX-kit.camera.x)/(viewHeight*aspect),
        .5+((targetY-kit.camera.y)*Math.cos(elevation)-(route.z-kit.camera.z)*Math.sin(elevation))/viewHeight,
        perception(position,departurePhase,ending)*(1-spread));
      // Keep term explanations clear of the active figure, including its cloud.
      const subject=active<0 || !evaluator.visible?author:evaluator;
      const feet=subject.position;
      const px=canvas.clientHeight/viewHeight;
      const cx=canvas.clientWidth/2+(feet.x-kit.camera.x)*px;
      const bottom=canvas.clientHeight/2-((feet.y-kit.camera.y)*Math.cos(elevation)-(feet.z-kit.camera.z)*Math.sin(elevation))*px;
      subjectBounds={left:cx-.70*px,right:cx+.90*px,top:bottom-(cloud.visible?2.75:2.05)*px,bottom:bottom+.15*px};
      kit.render(2);
      return cameraMoving;
    }
    function scaleAnchor(key){
      const p=scaleAnchors[key];
      if(!p)return null;
      const px=canvas.clientHeight/Math.exp(cameraPose.w);
      return {width:px*(key==='folder'?.84:.58),height:px*.52,x:canvas.clientWidth/2+(p.x-cameraPose.x)*px,
        y:canvas.clientHeight/2-((p.y-cameraPose.y)*Math.cos(elevation)-(p.z-cameraPose.z)*Math.sin(elevation))*px};
    }
    return {draw,scaleAnchor,cameraShot:()=>cameraPose.clone(),subjectBounds:()=>subjectBounds,resize:()=>kit.resize(canvas.clientWidth,canvas.clientHeight,Math.min(devicePixelRatio,1.5)),dispose:()=>{portrait.dispose();professor.dispose();crew.forEach(member=>member.dispose());kit.dispose();}};
  }
  const stops=ids.flatMap((id,i)=>(id==='submission'||id==='classification')?[i,i,i]:id==='results'?[i,i,i]:id==='lever'?[i,i,i,i,i,i,i]:id==='end'?[i,i,i]:[i]);
  function characterAge(position,departurePhase){
    return .5*Math.max(smooth(departurePhase/2),smooth(position-lever))
      +.5*smooth(position-lever-1);
  }
  function perception(position,departurePhase,ending){
    return characterAge(position,departurePhase)*(1-smooth(ending));
  }
  function frameAt(step) {
    const i=Math.floor(step), f=step-i;
    const to=stops[Math.min(i+1,stops.length-1)];
    const finishing=ids[stops[i]]==='work' && ids[to]==='submission';
    const celebration=finishing?clamp(f/.24):0;
    const arriving=ids[to]==='work' && ids[stops[i]]==='start';
    const workTime=arriving?clamp((f-.43)/.57):finishing?1:0;
    const route=lerp(stops[i],to,arriving?clamp(f/.43):finishing?clamp((f-.24)/.76):f);
    const local=step-stops.indexOf(ids.indexOf('classification'));
    const results=ids.indexOf('results'), beat=step-stops.indexOf(results);
    const balanceBeat=step-stops.indexOf(lever);
    const fast=clamp(balanceBeat-4);
    // The last three laps share one transition, with shorter intervals each time.
    const laps=clamp(balanceBeat-3)+Math.min(1,fast/.45)+clamp((fast-.45)/.32)+clamp((fast-.77)/.23);
    return {route,laps,celebration,workTime,recheck:clamp(beat),deskFocus:smooth(beat)*smooth(2-beat),gesture:Math.min(2,Math.max(0,step-stops.indexOf(submission))),ending:Math.max(0,step-stops.indexOf(finale)),assembly:clamp(local),blur:clamp(local-1),
      linkReveal:clamp(step-stops.indexOf(lever)-1),
      departurePhase:clamp(balanceBeat-2)+2*clamp(balanceBeat-5),
      load:clamp(step-stops.indexOf(lever))};
  }
  const api={create,acting,retryStride,pose,ids,stops,frameAt,perception,submissionWriting,submissionPose,characterAge,balancePose,departure,retryPose,distanceAt,gait,actorPath,facingAt};
  if(typeof module!=='undefined') module.exports=api;
  else window.DualModel=api;
})();
