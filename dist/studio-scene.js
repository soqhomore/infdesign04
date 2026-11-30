(() => {
  'use strict';
  const canvas = document.getElementById('scene-canvas'), viewport = document.getElementById('viewport');
  let renderer, scene, camera, grid, keyLight, selectionBox, activeSettings, activeId;
  const groups = {}, materials = new Map();
  let onCamera = () => {}, onSelect = () => {}, selectedId = null;
  const T = window.THREE;
  function material(color, roughness = .8) { return new T.MeshStandardMaterial({ color, roughness, metalness: .03 }); }
  function box(parent, size, pos, mat, rotation = 0) {
    const mesh = new T.Mesh(new T.BoxGeometry(...size), mat);
    mesh.position.set(...pos); mesh.rotation.y = rotation;
    mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  }
  function group(id) { const g = new T.Group(); g.name = id; scene.add(g); groups[id] = g; return g; }
  function build() {
    const stone = material('#c4beb1'), dark = material('#423c39'), paper = material('#fffdf4'), floorMat = material('#d8d5ce'), wallMat = material('#d5d1c8');
    const desk = group('desk');
    box(desk, [4.7, .22, 2.4], [0, 1.8, 1], stone);
    for (const x of [-2, 2]) box(desk, [.18, 1.7, 1.9], [x, .85, 1], stone);
    box(desk, [4, .9, .12], [0, 1.2, .13], stone);
    const manuscript = group('manuscript');
    for (let i = 0; i < 6; i++) box(manuscript, [1.08, .018, 1.5], [-.85 + i * .009, 1.94 + i * .019, .9], paper, -.13 + i * .009);
    // Abstract lines identify paper geometry without fabricating research evidence.
    for (let i = 0; i < 9; i++) box(manuscript, [.64 - (i % 3) * .07, .005, .012], [-.83, 2.052, .44 + i * .105], material('#c9c5bb'), -.12);
    const report = group('report');
    box(report, [1.05, .025, 1.48], [.8, 1.96, .9], paper, .13);
    box(report, [.55, .01, .23], [.82, 1.98, .58], dark, .13);
    for (let i = 0; i < 4; i++) box(report, [.6, .01, .018], [.78, 1.981, .95 + i * .1], material('#c9c5bb'), .13);
    const records = group('records');
    for (let i = 0; i < 4; i++) {
      const sheet = box(records, [1, .025, 1.3], [-2.4 + i * 1.6, .4 + i * .13, 3.55], paper, -.08 + i * .07);
      sheet.userData.isRecord = true;
    }
    const podium = group('podium');
    box(podium, [7.2, .3, 2.7], [0, .15, -4.25], stone);
    box(podium, [5.8, 1.65, .45], [0, 1.1, -3.5], dark);
    box(podium, [6.1, .18, 1.3], [0, 2, -3.9], stone);
    for (const x of [-1.8, 0, 1.8]) {
      box(podium, [.9, 1.35, .14], [x, 2.5, -4.6], stone);
      box(podium, [.9, .15, .85], [x, 1.95, -4.3], stone);
    }
    const benches = group('benches');
    for (const side of [-1, 1]) for (let row = 0; row < 3; row++) {
      const x = side * 4.2, z = 1.4 + row * 2;
      box(benches, [2.2, .16, .7], [x, .9, z], stone);
      box(benches, [2.2, .85, .13], [x, 1.25, z + .35], stone);
      for (const dx of [-.8, .8]) box(benches, [.13, .85, .6], [x + dx, .43, z], dark);
    }
    box(group('floor'), [16, .15, 18], [0, -.13, 0], floorMat);
    const wall = group('wall');
    box(wall, [16, 6.6, .22], [0, 3.2, -6], wallMat);
    for (let i = -6; i <= 6; i += 1.5) box(wall, [.035, 5.8, .06], [i, 3, -5.85], stone);
    box(wall, [1.6, 1.6, .06], [0, 4.6, -5.82], dark);
    grid = new T.GridHelper(16, 32, '#a5a59d', '#c6c6be'); grid.position.y = -.045; scene.add(grid);
    for (const [id, g] of Object.entries(groups)) {
      const mats = new Set();
      g.traverse(child => { if (child.isMesh) { child.material = child.material.clone(); child.material.userData.baseColor = child.material.color.clone(); mats.add(child.material); } });
      materials.set(id, mats);
    }
    selectionBox = new T.BoxHelper(groups.desk, '#3158d5'); selectionBox.visible = false; scene.add(selectionBox);
  }
  function draw() {
    if (!renderer || !activeSettings) return;
    const rect = viewport.getBoundingClientRect();
    const width = Math.max(1, rect.width), height = Math.max(1, rect.height);
    if (canvas.width !== Math.floor(width * renderer.getPixelRatio()) || canvas.height !== Math.floor(height * renderer.getPixelRatio())) renderer.setSize(width, height, false);
    camera.aspect = width / height; camera.updateProjectionMatrix();
    if (selectedId) selectionBox.setFromObject(groups[selectedId]);
    renderer.render(scene, camera);
  }
  function syncCamera() {
    if (!camera || !activeSettings) return;
    const c = activeSettings.camera;
    const yaw = T.MathUtils.degToRad(c.yaw), pitch = T.MathUtils.degToRad(c.pitch);
    camera.position.set(c.targetX + c.distance * Math.sin(yaw) * Math.cos(pitch), c.targetY + c.distance * Math.sin(pitch), c.targetZ + c.distance * Math.cos(yaw) * Math.cos(pitch));
    camera.fov = c.fov; camera.lookAt(c.targetX, c.targetY, c.targetZ); draw();
  }
  function apply(id, settings) {
    activeId = id; activeSettings = settings;
    if (!renderer) return;
    scene.background = new T.Color(settings.background);
    renderer.toneMappingExposure = settings.exposure;
    keyLight.castShadow = settings.shadows; renderer.shadowMap.enabled = settings.shadows;
    renderer.shadowMap.needsUpdate = true;
    grid.visible = settings.grid;
    for (const [key, g] of Object.entries(groups)) {
      const p = settings.objects[key] || {};
      g.position.set(p.x || 0, p.y || 0, p.z || 0);
      g.rotation.set(...['rx', 'ry', 'rz'].map(axis => T.MathUtils.degToRad(p[axis] || 0)));
      g.scale.set(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1); g.visible = p.visible !== false;
      for (const mat of materials.get(key)) {
        let color = settings.surface;
        if (['report', 'manuscript', 'records'].includes(key)) color = settings.paper;
        if (key === 'floor' || key === 'wall') color = settings.background;
        const base = mat.userData.baseColor;
        if (base.r < .15 && base.g < .15 && base.b < .15) color = settings.accent;
        mat.color.set(p.color || color); mat.roughness = p.roughness ?? .8;
      }
    }
    syncCamera();
  }
  function select(id) {
    selectedId = groups[id] ? id : null;
    if (selectionBox) { selectionBox.visible = !!selectedId; if (selectedId) selectionBox.setFromObject(groups[id]); }
    draw();
  }
  function changeCamera(patch) {
    if (!activeSettings) return;
    const ranges = window.CourtStudioSettings.ranges;
    for (const [key, value] of Object.entries(patch)) activeSettings.camera[key] = Math.min(ranges[key][1], Math.max(ranges[key][0], value));
    syncCamera(); onCamera(activeSettings.camera);
  }
  function pan(dx, dy) {
    const c = activeSettings.camera, angle = T.MathUtils.degToRad(c.yaw), scale = c.distance * .0016;
    changeCamera({ targetX: c.targetX - dx * scale * Math.cos(angle), targetZ: c.targetZ + dx * scale * Math.sin(angle), targetY: c.targetY + dy * scale });
  }
  function init(callbacks) {
    onCamera = callbacks.onCamera; onSelect = callbacks.onSelect;
    try {
      if (!T) throw new Error('Three.js unavailable');
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping;
      scene = new T.Scene(); camera = new T.PerspectiveCamera(42, 1, .1, 150);
      scene.add(new T.HemisphereLight('#ffffff', '#8c8b80', 2.1));
      keyLight = new T.DirectionalLight('#fff6df', 3.4); keyLight.position.set(-5, 11, 6); keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048); Object.assign(keyLight.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: .1, far: 35 }); keyLight.shadow.bias = -.0005;
      scene.add(keyLight); build();
      new ResizeObserver(() => draw()).observe(viewport);
      canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); document.getElementById('webgl-fallback').hidden = false; });
      canvas.addEventListener('webglcontextrestored', () => { document.getElementById('webgl-fallback').hidden = true; apply(activeId, activeSettings); });
      let drag = null; const pointers = new Map(); let pinch = null;
      viewport.addEventListener('contextmenu', e => e.preventDefault());
      viewport.addEventListener('pointerdown', e => { viewport.focus(); viewport.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); drag = { x: e.clientX, y: e.clientY, moved: 0, pan: e.button === 2 || e.shiftKey, id: e.pointerId }; callbacks.onGestureStart(); if (pointers.size === 2) { const [a,b] = [...pointers.values()]; pinch = Math.hypot(a[0]-b[0],a[1]-b[1]); } });
      viewport.addEventListener('pointermove', e => {
        if (!pointers.has(e.pointerId) || !activeSettings) return;
        pointers.set(e.pointerId, [e.clientX, e.clientY]);
        if (pointers.size === 2) { const [a,b] = [...pointers.values()], distance = Math.hypot(a[0]-b[0],a[1]-b[1]); if (pinch) changeCamera({ distance: activeSettings.camera.distance * pinch / Math.max(1,distance) }); pinch = distance; if (drag) drag.moved = 10; return; }
        if (!drag) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx)+Math.abs(dy);
        if (drag.pan) pan(dx,dy); else changeCamera({ yaw: ((activeSettings.camera.yaw - dx * .35 + 540) % 360) - 180, pitch: activeSettings.camera.pitch + dy * .25 });
        drag.x = e.clientX; drag.y = e.clientY;
      });
      const finish = e => {
        if (e.type === 'pointerup' && drag && drag.moved < 5 && !drag.pan && renderer && activeSettings) {
          const rect = canvas.getBoundingClientRect(), pointer = new T.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1), ray = new T.Raycaster();
          ray.setFromCamera(pointer,camera);
          const hits = ray.intersectObjects(Object.values(groups),true).filter(hit => hit.object.visible && hit.object.parent.visible);
          if (hits.length) { let obj = hits[0].object; while (obj.parent && !window.CourtStudioSettings.objects.includes(obj.name)) obj=obj.parent; if (groups[obj.name]) { select(obj.name); onSelect(obj.name); } }
        }
        pointers.delete(e.pointerId); pinch = null; drag = null;
      };
      viewport.addEventListener('pointerup',finish); viewport.addEventListener('pointercancel',finish);
      viewport.addEventListener('wheel', e => { e.preventDefault(); callbacks.onGestureStart(); changeCamera({ distance: activeSettings.camera.distance * Math.exp(e.deltaY * .001) }); },{passive:false});
      viewport.addEventListener('keydown', e => {
        if (!activeSettings || !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','_'].includes(e.key)) return;
        e.preventDefault(); callbacks.onGestureStart(); const c=activeSettings.camera;
        if (e.shiftKey && e.key.startsWith('Arrow')) pan(e.key==='ArrowRight'?20:e.key==='ArrowLeft'?-20:0,e.key==='ArrowDown'?20:e.key==='ArrowUp'?-20:0);
        else if (e.key.startsWith('Arrow')) changeCamera({ yaw:c.yaw+(e.key==='ArrowRight'?5:e.key==='ArrowLeft'?-5:0),pitch:c.pitch+(e.key==='ArrowUp'?5:e.key==='ArrowDown'?-5:0) });
        else changeCamera({distance:c.distance*(e.key==='-'||e.key==='_'?1.08:.92)});
      });
      return true;
    } catch (error) { document.getElementById('webgl-fallback').hidden = false; return false; }
  }
  window.CourtStudioScene = { init, apply, select, draw, view: name => { const poses={front:{yaw:0,pitch:15},top:{yaw:0,pitch:85},side:{yaw:90,pitch:15},iso:{yaw:35,pitch:35}}; if(poses[name])changeCamera(poses[name]); } };
})();
