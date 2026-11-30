// The article controls the reading beat. A source figure has no navigation of its own.
window.createSceneStats=function(layer){
  const figures=[...layer.querySelectorAll('figure')];
  let active=[],exitTimer;
  function select(scene,excerpt,view){
    const previous=active;
    active=figures.filter(f=>f.dataset.sceneId===scene && excerpt.includes(f.dataset.anchor));
    if(previous.length && !active.length){
      clearTimeout(exitTimer);
      for(const figure of previous) figure.classList.add('leaving');
      exitTimer=setTimeout(()=>previous.forEach(f=>f.classList.remove('leaving')),140);
    }
    for(const figure of figures){
      if(active.length) figure.classList.remove('leaving');
      const show=active.includes(figure);
      figure.classList.toggle('current',show);
      figure.inert=!show;
      figure.tabIndex=show?0:-1;
    }
    if(active.length){
      const side=active[0].dataset.side;
      layer.dataset.side=view==='author'?side:(side==='right'?'left':'right');
      layer.classList.toggle('paired',active.length>1);
    }
  }
  function layout(reader){
    layer.style.setProperty('--caption-top',reader.top+'px');
    if(!active.length) return reader.top;
    return Math.min(reader.top,layer.getBoundingClientRect().top);
  }
  return {select,layout};
};
