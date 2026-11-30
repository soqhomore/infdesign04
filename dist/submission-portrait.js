// Draw the portrait separately from the manuscript so only the author loses detail.
window.createCourtCharacter = function (T,role) {
  const art=document.createElement('canvas');
  const res=256, width=2.25, height=2.05;
  art.width=art.height=res;
  const ctx=art.getContext('2d');
  const resolutions=[256,96,48,24,12,8];
  const layers=resolutions.map(size=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    const context=canvas.getContext('2d');
    context.imageSmoothingQuality='high';
    const texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;
    texture.magFilter=T.NearestFilter;
    texture.minFilter=T.LinearFilter;
    texture.generateMipmaps=false;
    return {size,context,texture};
  });
  const material=new T.SpriteMaterial({map:layers[0].texture,transparent:true,depthWrite:false});
  const sprite=new T.Sprite(material);
  // The soles end at row 249 in the 256px sheet. Anchor that row to the tread.
  const sole=249;
  sprite.center.set(.5,(res-sole)/res);
  sprite.scale.set(width,height,1);
  const outline='#202339',hair='#34364c',cream='#fff0d9';
  function shape(color,path,line=2.4) {
    const contour=new Path2D(path);
    ctx.fillStyle=color;ctx.fill(contour);
    ctx.lineJoin='round';ctx.strokeStyle=outline;ctx.lineWidth=line;ctx.stroke(contour);
  }
  function oval(x,y,rx,ry,color,line=2) {
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,2*Math.PI);
    ctx.fillStyle=color;ctx.fill();
    if(line){ctx.strokeStyle=outline;ctx.lineWidth=line;ctx.stroke();}
  }
  function stroke(color,weight,points) {
    ctx.strokeStyle=color;ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=weight;
    ctx.beginPath();ctx.moveTo(...points[0]);
    for(const p of points.slice(1)) ctx.lineTo(...p);
    ctx.stroke();
  }
  let cache='';
  function paint(dx,dy,detail,motion,heading) {
    const facing=heading<0?-1:1;
    const turnWidth=.79+.21*Math.abs(heading);
    const sway=motion.swing*2, rise=motion.bob*res/height;
    const layer=layers[Math.round(detail*(layers.length-1))];
    const hand=[Math.round(128+dx/width*res*facing/turnWidth-sway),Math.round(sole-dy/height*res+rise)];
    const key=[...hand,layer.size,facing,turnWidth, ...[motion.front,motion.back].flatMap(f=>[f.x,f.y]),sway,rise]
      .map(n=>Math.round(n*80)).join(',');
    if(key===cache) return;
    cache=key;
    ctx.clearRect(0,0,res,res);
    const student=role==='author';
    ctx.save();
    ctx.translate(128,0);
    ctx.scale(facing*turnWidth,1);
    ctx.translate(-128,0);
    function leg(hip,restX,foot,near) {
      const ankleX=restX+foot.x*res/width*facing/turnWidth;
      const ankleY=239-foot.y*res/height;
      const kneeX=(hip+ankleX)/2+3+foot.lift*48;
      const kneeY=(159+ankleY)/2;
      const hem=ankleY-5, thigh=near?13:12;
      shape(near?'#393b53':'#292d43',
        `M ${hip-thigh} ${157-rise} L ${hip+thigh} ${157-rise} Q ${kneeX+13} ${kneeY} ${ankleX+11} ${hem} L ${ankleX-13} ${hem} Q ${kneeX-9} ${kneeY} ${hip-thigh} ${157-rise} Z`);
      ctx.save();
      ctx.translate(ankleX,ankleY);
      ctx.rotate(-foot.lift*.9);
      shape(student?(near?cream:'#d1c6bc'):(near?hair:'#292c42'),
        'M-11 -5 Q-3 -8 7 -5 L14 -1 Q22 1 22 7 L20 10 L-13 10 Q-16 5 -11 -5Z');
      if(student){
        stroke(outline,1.5,[[-12,6],[20,6]]);
        stroke(outline,1.6,[[9,-3],[5,0]]);
      }
      ctx.restore();
    }
    leg(139,143,motion.back,false);
    leg(113,105,motion.front,true);
    ctx.translate(sway,-rise);
    // The far sleeve swings behind the coat; the near arm carries the prop.
    if(student) {
      const wrist=[142-motion.swing*14,151+Math.abs(motion.swing)*2];
      stroke(outline,16,[[136,94],[146-motion.swing*6,123],wrist]);
      stroke('#d7c8b8',12,[[136,94],[146-motion.swing*6,123],wrist]);
      oval(wrist[0],wrist[1]+3,5,6,'#e8cdb1');
    }
    shape(cream,'M117 72 L137 67 L136 88 L145 95 L124 107 L111 91Z');
    if(student){
      shape('#ffefd9','M104 88 Q111 83 121 85 L132 94 L138 84 Q151 90 154 108 L164 171 L148 177 L141 148 L141 170 L113 170 L108 177 L83 181 Q86 161 93 134 L96 105Z');
      shape('#dfd0c2','M95 129 Q96 151 88 171 L101 166 L109 139Z',.6);
      shape('#536899','M83 181 L107 171 L104 184 Q94 186 83 181Z',1.7);
      shape(cream,'M101 110 Q83 100 93 87 Q102 76 117 79 L129 89 Q113 84 101 110Z');
      shape('#fffbef','M110 91 L123 87 L136 96 L138 126 L127 103 L120 110Z',1.8);
      stroke(outline,1.5,[[139,98],[143,120],[147,159]]);
    }else{
      shape(cream,'M106 86 L122 82 L138 87 Q153 87 161 104 L167 144 L153 151 L99 149 L88 141 L91 111Z');
      shape('#44578c','M106 88 L118 86 L132 104 L141 87 L152 93 Q147 109 153 121 L157 169 Q129 176 96 170 L98 122 Q110 110 106 88Z');
      stroke('#26365d',3,[[116,90],[132,110],[143,91]]);
      stroke('#28395c',2,[[97,164],[123,167],[155,164]]);
      shape('#fffbef','M117 84 L128 90 L132 101 L119 94 L115 98 L111 88Z',1.6);
      shape('#fffbef','M128 90 L138 83 L143 89 L139 99Z',1.6);
      ctx.save();
      ctx.translate(-motion.swing*2,rise*.35);
      ctx.rotate(motion.swing*.014);
      shape('#e6cdaa','M119 123 L143 126 L162 115 L167 147 L143 158 L118 151Z');
      shape('#f8e8d0','M144 126 L165 115 L169 147 L144 158Z',1.7);
      stroke('#576480',2,[[151,132],[161,128]]);
      stroke('#576480',2,[[152,137],[160,134]]);
      stroke(outline,4,[[95,120],[108,96]]);
      stroke('#566897',2,[[95,119],[107,97]]);
      oval(99,117,6,8,cream);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(-sway*.55,rise*.32);
    shape(cream,'M99 50 Q97 24 119 21 Q145 17 152 41 Q158 61 149 69 Q143 77 128 78 Q108 76 102 66Z');
    if(student){
      oval(91,70,13,12,hair);
      shape(hair,'M99 67 Q90 59 95 43 Q101 23 118 19 Q132 15 143 22 Q136 43 124 51 Q117 57 108 61 L108 70Z');
    }else{
      shape(hair,'M100 70 Q89 67 94 58 Q84 51 92 41 Q88 31 100 28 Q103 17 115 21 Q125 11 136 19 Q150 16 152 29 Q157 33 152 44 Q145 39 143 32 Q138 40 128 37 Q124 49 113 49 Q112 61 102 62Z');
    }
    oval(147,49,1.65,2.1,outline,0);
    ctx.restore();
    if(student){
      const elbow=[101+(hand[0]-112)*.34,Math.min(158,Math.max(126,hand[1]+6))];
      const cuff=[hand[0]-8,hand[1]+1];
      stroke(outline,24,[[105,105],elbow,cuff]);
      stroke(cream,19,[[105,105],elbow,cuff]);
      oval(hand[0],hand[1],7,5.5,cream);
    }
    ctx.restore();
    layer.context.clearRect(0,0,layer.size,layer.size);
    layer.context.drawImage(art,0,0,layer.size,layer.size);
    layer.texture.needsUpdate=true;
    material.map=layer.texture;
  }
  return {sprite,paint,dispose(){
    for(const layer of layers) layer.texture.dispose();
    material.dispose();
  }};
};
