// The words remain in place as the assembled lettering loses focus.
window.createWordSheet=function(canvas,text) {
  const W=canvas.width,H=canvas.height,ink=canvas.getContext('2d');
  const family='system-ui, sans-serif',sourceSize=30,targetSize=20;
  // Keep short particles with the next word so a single syllable never has to fill a stroke.
  const words=text.trim().match(/(?:\S{1,2}\s+)?\S+/gu) || [];
  const mix=(a,b,t)=>a+(b-a)*t;
  const targets=[];
  const apex=277,top=54,bottom=366,spread=194,stroke=49,rows=11,iCenter=575;
  for(let row=0;row<rows;row++) {
    const f=row/(rows-1),y=mix(top,bottom,f);
    const left=apex-spread*f,right=apex+spread*f;
    targets.push({x:left,y,w:stroke});
    if(row>0) targets.push({x:right,y,w:stroke});
    if(row===6) {
      const span=right-left-stroke, count=3;
      for(let j=0;j<count;j++) targets.push({x:left+stroke/2+(j+.5)*span/count,y,w:span/count-4});
    }
    targets.push({x:iCenter,y,w:67});
  }
  function layout() {
    ink.font=sourceSize+'px '+family;
    const space=ink.measureText(' ').width;
    let x=44,y=0;
    const fragments=words.map(word=>{
      const width=ink.measureText(word).width;
      if(x+width>W-44) {x=44;y+=49;}
      const f={word,x:x+width/2,y,width};
      x+=width+space;
      return f;
    });
    for(const f of fragments) f.y+=(H-y)/2;
    return fragments;
  }
  let fragments=layout();
  function paint(assembly,blur) {
    const t=assembly*assembly*(3-2*assembly);
    ink.clearRect(0,0,W,H);
    ink.textAlign='center';ink.textBaseline='middle';
    ink.fillStyle='#f3eef6';
    ink.font=mix(sourceSize,targetSize,t)+'px '+family;
    // Each target holds a whole horizontal word. No solid letter is drawn here.
    for(let i=0;i<Math.max(fragments.length,targets.length);i++) {
      const f=fragments[i%fragments.length],dest=targets[i%targets.length];
      ink.save();
      ink.globalAlpha=i>=fragments.length?t:i>=targets.length?1-t:1;
      ink.translate(mix(f.x,dest.x,t),mix(f.y,dest.y,t));
      ink.scale(mix(1,Math.min(1.08,dest.w/(f.width*targetSize/sourceSize)),t),1);
      ink.fillText(f.word,0,0);
      ink.restore();
    }
    // Blur the same transparent word layer in proportion to its displayed size.
    const radius=8*blur*canvas.clientWidth/W;
    canvas.style.filter=radius ? 'blur('+radius+'px)' : 'none';
  }
  return {paint,refresh(){fragments=layout();}};
};
