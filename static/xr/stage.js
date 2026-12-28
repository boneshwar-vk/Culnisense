// The pan and everything that happens in it, in units of the pan's radius (rim = 1, y is up, +z is towards the cook).
// The shapes come from Blender (kitchen.glb); the surfaces, the gravy, splashes and steam are made here.
import * as THREE from 'three';

// Two vessels, in units of their own rim: the kadhai comes from Blender, the saucepan for tea is turned here.
const KADHAI = [[0.05, 0], [0.1, 0.41], [0.2, 0.673], [0.3, 0.817], [0.4, 0.902], [0.434, 0.921], [0.56, 1]];       // height, inner radius
const SAUCEPAN = [[0.05, 0], [0.055, 0.84], [0.09, 0.92], [0.16, 0.965], [1.0, 0.965], [1.07, 1]];
let WALL = KADHAI; export let RIM = 0.56;
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp;
function table(v, a, b) {
  if (v <= WALL[0][a]) return WALL[0][b];
  for (let i = 1; i < WALL.length; i++) if (v <= WALL[i][a]) return lerp(WALL[i - 1][b], WALL[i][b], (v - WALL[i - 1][a]) / (WALL[i][a] - WALL[i - 1][a]));
  return WALL[WALL.length - 1][b];
}
const wide = y => table(y, 0, 1), floor = r => table(r, 1, 0);
const COL = { water: 0x8fa7ab, brew: 0x3b1605, milky: 0x9c7348, chai: 0xa67c50, butter: 0xf0a21e, mush: 0x8a1c06, puree: 0xb93c0a, gravy: 0x9a2a05 };

function canvas(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); return c; }
function glowTexture(inner, outer) {
  const t = new THREE.CanvasTexture(canvas(128, 128, g => {
    const r = g.createRadialGradient(64, 64, 2, 64, 64, 63); r.addColorStop(0, inner); r.addColorStop(1, outer); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  })); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Hammer marks: every pixel sinks towards the nearest of a grid of shaken points. It tiles.
function hammered(size = 384, cells = 16) {
  const pts = Array.from({ length: cells * cells }, () => [Math.random() * 0.7 + 0.15, Math.random() * 0.7 + 0.15]), h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size * cells, v = y / size * cells, cx = Math.floor(u), cy = Math.floor(v); let best = 9;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const p = pts[((cy + j + cells) % cells) * cells + (cx + i + cells) % cells], dx = cx + i + p[0] - u, dy = cy + j + p[1] - v; best = Math.min(best, dx * dx + dy * dy);
    }
    h[y * size + x] = best;
  }
  const t = new THREE.CanvasTexture(canvas(size, size, g => {
    const d = g.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const at = (a, b) => h[((b + size) % size) * size + (a + size) % size], nx = (at(x - 1, y) - at(x + 1, y)) * 7, ny = (at(x, y - 1) - at(x, y + 1)) * 7, l = Math.hypot(nx, ny, 1), i = (y * size + x) * 4;
      d.data[i] = (nx / l * 0.5 + 0.5) * 255; d.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; d.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
  }));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export function createStage(gltf, dish) {
  const tea = dish === 'tea'; if (tea) { WALL = SAUCEPAN; RIM = 1.07; }
  const group = new THREE.Group(), geo = {};
  gltf.scene.traverse(o => { if (o.isMesh) geo[o.name] = o.geometry; });
  const std = (color, roughness = 0.5, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...more });
  const mats = {
    copper: std(0xd4743a, 0.3, { metalness: 1, normalMap: hammered(), normalScale: new THREE.Vector2(0.2, 0.2), side: THREE.DoubleSide }),
    brass: std(0xd9a441, 0.28, { metalness: 1 }), steel: std(0xd3d6da, 0.22, { metalness: 1, side: THREE.DoubleSide }),
    butter: std(0xffd75e, 0.35), paneer: std(0xf6ead0, 0.65), onion: std(0xf0dfe4, 0.4), cashew: std(0xe5c48a, 0.5), red: std(0xc21d0c, 0.18), green: std(0x3f7f22, 0.5),
    garlic: std(0xf1e8d4, 0.45), ginger: std(0xcaa066, 0.7), chilli: std(0x9c100a, 0.3), leaf: std(0x3c8a28, 0.55, { side: THREE.DoubleSide }), wood: std(0xa56b3a, 0.6),
    milk: std(0xfff6e6, 0.2), glass: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false })
  };
  { // the marks are laid out from the middle of the pan outwards, so there is no seam
    const p = geo.pan.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z) || 1e-4, s = (r + p.getY(i) * 0.8) / r * 0.85; uv[i * 2] = x * s; uv[i * 2 + 1] = z * s; }
    geo.pan.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }

  // ---- the pan ----
  const pan = new THREE.Group(); group.add(pan);
  if (tea) {
    const turned = new THREE.LatheGeometry([[0, 0], [0.88, 0], [0.97, 0.05], [1, 0.14], [1, 1.02], [1.04, 1.05], [1.04, 1.07], [0.985, 1.06], [0.965, 1], [0.965, 0.16], [0.92, 0.08], [0.84, 0.05], [0, 0.05]].map(p => new THREE.Vector2(...p)), 72);
    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 1.45, 6, 16), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.45 })); handle.rotation.z = Math.PI / 2; handle.scale.z = 1.4; handle.position.set(-1.85, 0.93, 0); pan.add(new THREE.Mesh(turned, new THREE.MeshStandardMaterial({ color: 0xb9bec4, metalness: 1, roughness: 0.3, envMapIntensity: 0.4, side: THREE.DoubleSide })), handle);
  } else pan.add(new THREE.Mesh(geo.pan, mats.copper), new THREE.Mesh(geo.pan__brass, mats.brass));
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: glowTexture('rgba(0,0,0,.75)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2; shade.position.y = 0.004; pan.add(shade);

  // ---- what is liquid in it: waves, oil and streaks of cream that a stir winds up, all in the shader ----
  const U = { uT: { value: 0 }, uAmp: { value: 0.004 }, uTurn: { value: 0 }, uCream: { value: 0 }, uMix: { value: 0 }, uOil: { value: 0 } };
  function wet(material) {
    material.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = 'uniform float uT,uAmp;varying vec2 vP;\n' + s.vertexShader
        .replace('#include <beginnormal_vertex>', `vec3 objectNormal=vec3(normal);vP=position.xz;
          vec2 q=position.xz*7.;float dx=cos(q.x+uT*2.6)*.6+cos(q.x*1.7-q.y+uT*3.4)*.7,dz=cos(q.y*1.2-uT*2.2)*.6-cos(q.x*1.7-q.y+uT*3.4)*.4;
          objectNormal=normalize(objectNormal+vec3(-dx,0.,-dz)*uAmp*14.);`)
        .replace('#include <begin_vertex>', 'vec3 transformed=position;transformed.y+=uAmp*(sin(q.x+uT*2.6)+sin(q.x*1.7-q.y+uT*3.4)+sin(q.y*1.2-uT*2.2));');
      s.fragmentShader = `uniform float uT,uTurn,uCream,uMix,uOil;varying vec2 vP;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}\n` + s.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float r=length(vP),a=uTurn*.9+min(abs(uTurn),4.)*sign(uTurn)*(1.-r)+r*2.;mat2 m=mat2(cos(a),-sin(a),sin(a),cos(a));vec2 w=m*vP;
          float n=noise(w*6.)*.6+noise(w*15.)*.4;diffuseColor.rgb*=.82+.36*n;
          float arm=abs(fract((atan(w.y,w.x)/6.2832)*2.+r*1.6)-.5),line=smoothstep(.12,.03,arm)*smoothstep(.8,.55,r)*smoothstep(.04,.16,r);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.90,.74),uCream*line*(1.-uMix*.65));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.62,.32),uCream*uMix*.07);
          float oil=smoothstep(.62,.72,noise(w*9.+3.))*smoothstep(.45,.95,r);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.45,.05),oil*uOil);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.08,oil*uOil);');
    };
    return material;
  }
  const discGeo = new THREE.RingGeometry(0.001, 1, 56, 18); discGeo.rotateX(-Math.PI / 2);
  const liquid = new THREE.Mesh(discGeo, wet(std(COL.butter, 0.3, { envMapIntensity: 0.55 }))); liquid.visible = false; group.add(liquid);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), wet(std(COL.mush, 0.2))); orb.visible = false; group.add(orb);
  const now = { y: 0.055, r: 0.02, amp: 0.002, cream: 0, mix: 0, oil: 0, orb: 0, onion: 0, smoke: 0, steam: 0, foam: 0, see: 1, cups: 0, col: new THREE.Color(COL.butter), orbCol: new THREE.Color(COL.mush) };
  const goal = { ...now, col: new THREE.Color(COL.butter), orbCol: new THREE.Color(COL.mush) };
  let turn = 0, speed = 0;                                    // how far, and how fast, the food has been stirred round

  // ---- pieces that fall in, land with a splash and then drift with the stirring ----
  const kinds = {
    butter: [geo.butter, mats.butter, 2, 1, 0.3], onion: [geo.onion, mats.onion, 16, 1, 0.1], cashew: [geo.cashew, mats.cashew, 9, 0.9, 0.2],
    garlic: [geo.garlic, mats.garlic, 5, 0.42, 0.2], tomato: [geo.tomato__red, mats.red, 11, 0.5, 0.35], paneer: [geo.paneer, mats.paneer, 12, 1, 0.45], leaf: [geo.leaf, mats.leaf, 12, 1, 0], speck: [new THREE.IcosahedronGeometry(0.03, 0).scale(1, 0.4, 0.6), std(0x1c0a04, 0.8), 46, 1, 0.1], pod: [new THREE.CapsuleGeometry(0.03, 0.07, 4, 8).rotateZ(1.5708), std(0x7f9a4e, 0.6), 2, 1, 0.2], bay: [geo.leaf, std(0x6f7a3c, 0.6, { side: THREE.DoubleSide }), 1, 2.1, 0], flake: [new THREE.IcosahedronGeometry(0.018, 0).scale(1, 0.3, 0.7), std(0x55632a, 0.8), 34, 1, 0], grain: [new THREE.BoxGeometry(0.022, 0.022, 0.022), std(0xffffff, 0.3), 40, 1, 0.6]
  };
  const dummy = new THREE.Object3D(), pools = {};
  for (const [k, [g, m, n, size, sink]] of Object.entries(kinds)) {
    const mesh = new THREE.InstancedMesh(g, m, n); mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(mesh);
    if (!g.boundingBox) g.computeBoundingBox();
    pools[k] = { mesh, size, sink, half: (g.boundingBox.max.y - g.boundingBox.min.y) / 2, flat: 1, flatGoal: 1, gone: 1, goneGoal: 1, list: [] };
    mesh.count = 0;
  }
  function pieces(kind, { from = null, now: atOnce = false, count = kinds[kind][2] } = {}) {
    const p = pools[kind]; p.goneGoal = p.gone = 1; p.flat = p.flatGoal = 1; p.list = [];
    for (let i = 0; i < count; i++) {
      let a, r, tries = 0;                                    // somewhere in the pan, not on top of another piece
      do { a = Math.random() * 6.283; r = Math.sqrt(Math.random()) * (kind === 'butter' ? 0.05 : 0.68); } while (++tries < 30 && p.list.some(o => Math.hypot(o.r * Math.cos(o.a) - r * Math.cos(a), o.r * Math.sin(o.a) - r * Math.sin(a)) < 0.22));
      const f = from || { x: 0, y: 1.6, z: 0 };
      p.list.push({ a, r, y: f.y + Math.random() * 0.15, x0: f.x, z0: f.z, y0: f.y, v: 0, t: atOnce ? 1 : -i * 0.045, down: atOnce, rx: Math.random() * 6, ry: Math.random() * 6, spin: 3 + Math.random() * 5, tilt: (Math.random() - 0.5) * 0.4 });
    }
    p.mesh.count = count;
  }

  // ---- drops, powder and steam ----
  const N = 260, drops = Array.from({ length: N }, () => ({ life: 0 })), dropMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), std(0xffffff, 0.3), N);
  dropMesh.frustumCulled = false; dropMesh.setColorAt(0, new THREE.Color(1, 1, 1)); group.add(dropMesh); let nextDrop = 0;
  const tint = new THREE.Color();
  function drop(x, y, z, vx, vy, vz, size, color, life = 1.2) { const i = nextDrop++ % N; Object.assign(drops[i], { x, y, z, vx, vy, vz, size, life }); dropMesh.setColorAt(i, tint.set(color)); dropMesh.instanceColor.needsUpdate = true; }
  function splash(x, z, color, much = 9) {
    for (let i = 0; i < much; i++) { const a = Math.random() * 6.283, v = 0.35 + Math.random() * 0.8; drop(x, now.y + 0.03, z, Math.cos(a) * v, 1.3 + Math.random() * 1.5, Math.sin(a) * v, 0.010 + Math.random() * 0.016, color); }
    ripple(x, z);
  }
  const rings = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffdba0, transparent: true, opacity: 0, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.userData.t = 9; group.add(m); return m; }); let nextRing = 0;
  function ripple(x, z) { const m = rings[nextRing++ % rings.length]; m.position.set(x, now.y + 0.02, z); m.userData.t = 0; }
  const puff = glowTexture('rgba(255,255,255,.55)', 'rgba(255,255,255,0)');
  const steam = Array.from({ length: 16 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0, depthWrite: false })); s.userData = { k: i / 16, x: (Math.random() - 0.5) * 0.9, z: (Math.random() - 0.5) * 0.9, w: Math.random() * 6 }; group.add(s); return s; });
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6, 0, 6.2832, 0, 1.5708), std(0xffffff, 0.12), 22); bubbles.frustumCulled = false; group.add(bubbles);
  const bub = Array.from({ length: 22 }, () => ({ k: Math.random(), a: 0, r: 0, s: 0.5 + Math.random() }));
  let boil = 0;

  // ---- froth on rising milk, and two glasses of tea at the end ----
  const foam = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), std(0xe2b98c, 0.35), 150); foam.frustumCulled = false; foam.visible = false; group.add(foam);
  const froths = Array.from({ length: 150 }, () => ({ a: Math.random() * 6.283, r: Math.sqrt(Math.random()) * 0.93, s: 0.035 + Math.random() * 0.06, w: Math.random() * 6 }));
  function froth(t) { froths.forEach((f, i) => { const s = f.s * now.foam * (1 + 0.25 * Math.sin(t * 3 + f.w)) * (0.7 + 0.5 * f.r); dummy.position.set(Math.cos(f.a) * f.r * now.r, now.y + s * 0.2, Math.sin(f.a) * f.r * now.r); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(Math.max(s, 0.0001)); dummy.updateMatrix(); foam.setMatrixAt(i, dummy.matrix); }); foam.instanceMatrix.needsUpdate = true; }
  const cups = tea ? [[1.55, 0.55], [2.15, 0.15]].map(([x, z]) => {
    const c = new THREE.Group(), glass = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.25, 0], [0.33, 0.9], [0.31, 0.9], [0.235, 0.05], [0, 0.05]].map(p => new THREE.Vector2(...p)), 32), mats.glass), drink = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.235, 0.68, 32), std(COL.chai, 0.2)); drink.position.y = 0.4; c.add(drink, glass); c.position.set(x, 0, z); c.visible = false; group.add(c); return c; }) : [];

  function reset() {
    Object.assign(goal, { y: 0.055, r: 0.02, amp: 0.002, cream: 0, mix: 0, oil: 0, orb: 0, onion: 0, smoke: 0, steam: 0, foam: 0, see: 1, cups: 0 }); goal.col.set(COL.butter); goal.orbCol.set(COL.mush);
    snap(); boil = turn = speed = 0; Object.values(pools).forEach(p => { p.list = []; p.mesh.count = 0; });
  }
  function snap() { for (const k in goal) if (k === 'col' || k === 'orbCol') now[k].copy(goal[k]); else now[k] = goal[k]; Object.values(pools).forEach(p => { p.gone = p.goneGoal; p.flat = p.flatGoal; }); }
  const level = (y, r = wide(y) * 0.985) => { goal.y = y; goal.r = r; };

  // What each moment of the recipe leaves in the pan. at: where the ingredient was let go. quick: no falling, for going back.
  function happen(what, { at = null, quick = false } = {}) {
    const o = { from: at, now: quick };
    ({
      oil: () => { level(0.054, 0.38); goal.col.set(0xc98a14); goal.amp = 0.002; }, cardamom: () => pieces('pod', o), bay: () => pieces('bay', o), sweet: () => {}, methi: () => pieces('flake', o),
      butter: () => { pieces('butter', { ...o, count: 1 }); pools.butter.goneGoal = 0; level(0.058, 0.44); goal.col.set(COL.butter); goal.amp = 0.003; goal.steam = 0.25; },
      onion: () => { pieces('onion', o); boil = 0.35; }, cashew: () => pieces('cashew', o),
      fried: () => { goal.onion = 1; goal.steam = 0.5; },
      paste: () => pieces('garlic', o), tomato: () => { pieces('tomato', o); goal.steam = 0.7; }, salt: () => {},
      soft: () => { pools.tomato.flatGoal = 0.35; pools.garlic.goneGoal = 0; level(0.17); goal.col.set(COL.mush); goal.amp = 0.006; boil = 1; },
      lift: () => { for (const k of ['onion', 'cashew', 'garlic', 'tomato', 'butter', 'pod']) pools[k].goneGoal = 0; goal.y = 0.055; goal.r = 0.02; goal.orb = 0.42; goal.orbCol.set(COL.puree); boil = 0; goal.steam = 0; },
      powder: () => { goal.col.set(0xd9560f); }, garam: () => {},
      gravy: () => { goal.orb = 0; level(0.31); goal.col.set(COL.puree); goal.amp = 0.007; goal.steam = 0.6; },
      thick: () => { level(0.36); goal.col.set(COL.gravy); goal.oil = 1; boil = 1; goal.steam = 1; },
      paneer: () => { pieces('paneer', o); level(0.4); boil = 0.3; }, cream: () => { goal.cream = 1; }, mixed: () => { goal.mix = 1; },
      water: () => { level(0.42); goal.col.set(COL.water); goal.amp = 0.003; goal.see = 0.55; boil = 0; }, boil: () => { goal.amp = 0.014; boil = 1; goal.steam = 1; },
      leaves: () => { pieces('speck', o); goal.col.set(COL.brew); goal.see = 0.94; }, sugar: () => { pieces('grain', o); pools.grain.goneGoal = 0; }, brew: () => { goal.col.set(COL.brew); },
      milk: () => { level(0.56); goal.col.set(COL.milky); goal.see = 1; boil = 0.35; goal.amp = 0.004; pools.speck.goneGoal = 0; }, rise: () => { level(0.99); goal.foam = 1; boil = 1; goal.amp = 0.012; goal.steam = 1; },
      fall: () => { level(0.55); goal.foam = 0.25; boil = 0.4; goal.amp = 0.004; }, chai: () => { goal.col.set(COL.chai); goal.foam = 0; boil = 0; goal.amp = 0.002; }, glasses: () => { goal.cups = 1; level(0.24); goal.steam = 0.6; },
      serve: () => { pieces('leaf', o); boil = 0; goal.amp = 0.002; }
    })[what]?.();
    if (quick) snap();
  }

  let last = 0;
  function update(dt, t) {
    U.uT.value = t; for (const k of ['y', 'r', 'amp', 'cream', 'mix', 'oil', 'orb', 'onion', 'smoke', 'steam', 'foam', 'see', 'cups']) now[k] = damp(now[k], goal[k], k === 'orb' ? 2.6 : 1.7, dt);
    now.col.lerp(goal.col, 1 - Math.exp(-dt * 1.4)); now.orbCol.lerp(goal.orbCol, 1 - Math.exp(-dt * 0.9));
    speed = damp(speed, 0, 1.6, dt); turn += speed * dt;
    U.uAmp.value = now.amp + Math.min(0.008, Math.abs(speed) * 0.002); U.uTurn.value = turn; U.uCream.value = now.cream; U.uMix.value = now.mix; U.uOil.value = now.oil;
    liquid.visible = now.r > 0.04; liquid.position.y = now.y; liquid.scale.set(now.r, 1, now.r); liquid.material.color.copy(now.col); liquid.material.transparent = now.see < 0.99; liquid.material.opacity = now.see;
    foam.visible = now.foam > 0.02 && liquid.visible; if (foam.visible) froth(t); cups.forEach((c, i) => { c.visible = now.cups > 0.02; c.scale.setScalar(clamp(now.cups * 1.3 - i * 0.25, 0.001, 1)); });
    orb.visible = now.orb > 0.01; orb.scale.setScalar(Math.max(0.001, now.orb)); orb.material.color.copy(now.orbCol);
    mats.onion.color.setRGB(lerp(0.94, 0.85, now.onion), lerp(0.87, 0.48, now.onion), lerp(0.89, 0.14, now.onion), THREE.SRGBColorSpace);
    mats.cashew.color.setRGB(lerp(0.9, 0.8, now.onion), lerp(0.77, 0.52, now.onion), lerp(0.54, 0.24, now.onion), THREE.SRGBColorSpace);

    for (const [k, p] of Object.entries(pools)) {
      if (!p.mesh.count) continue;
      p.gone = damp(p.gone, p.goneGoal, k === 'butter' ? 1.1 : 2.4, dt); p.flat = damp(p.flat, p.flatGoal, 0.9, dt);
      p.list.forEach((o, i) => {
        o.t += dt * 1.7;
        const x1 = Math.cos(o.a) * o.r, z1 = Math.sin(o.a) * o.r, bed = floor(o.r) + p.half * p.size * p.flat, rest = Math.max(bed, liquid.visible && o.r < now.r ? now.y + p.half * p.size * (1 - p.sink * 2) + 0.004 : 0);
        let x = x1, y = rest, z = z1, near = clamp(o.t, 0, 1);
        if (!o.down) {
          x = lerp(o.x0, x1, near); z = lerp(o.z0, z1, near); y = lerp(o.y0, rest, near * near);
          if (near >= 1) { o.down = true; o.hit = 0; splash(x1, z1, now.col, k === 'leaf' ? 0 : 7); landed(k); }
        } else {
          o.hit = (o.hit ?? 9) + dt; y += Math.exp(-o.hit * 5) * Math.sin(o.hit * 22) * 0.03;
          o.a += speed * dt * (1.15 - o.r * 0.6); if (speed > 0.4 && o.r > 0.6) o.r -= dt * 0.03;
          y += Math.sin(t * 1.8 + i * 2) * 0.004 * (liquid.visible ? 1 : 0);
        }
        dummy.position.set(x, y, z);
        const air = o.down ? 0 : 1 - near; dummy.rotation.set(o.tilt + air * o.spin, o.ry - o.a + air * o.spin, o.tilt * 0.6 + air * 2);
        const s = p.size * Math.max(0.0001, p.gone) * (o.t < 0 ? 0.0001 : 1); dummy.scale.set(s * (2 - p.flat) ** 0.5, s * p.flat, s * (2 - p.flat) ** 0.5); dummy.updateMatrix(); p.mesh.setMatrixAt(i, dummy.matrix);
      });
      p.mesh.instanceMatrix.needsUpdate = true;
      if (p.gone < 0.01 && !p.goneGoal) p.mesh.count = 0;
    }
    drops.forEach((d, i) => {
      if (d.life > 0) { d.life -= dt; d.vy -= 7 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; const r = Math.hypot(d.x, d.z); if (d.vy < 0 && d.y < (r < 1 ? Math.max(now.y, floor(r)) : 0)) d.life = 0; }
      dummy.position.set(d.x || 0, d.y || 0, d.z || 0); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(d.life > 0 ? d.size : 0.00001); dummy.updateMatrix(); dropMesh.setMatrixAt(i, dummy.matrix);
    });
    dropMesh.instanceMatrix.needsUpdate = true;
    rings.forEach(m => { const u = m.userData.t += dt; m.scale.setScalar(0.04 + u * 0.55); m.material.opacity = Math.max(0, 0.5 - u * 0.7); m.visible = m.material.opacity > 0; });
    const dark = now.smoke > 0.05;
    steam.forEach(s => {
      const u = s.userData; u.k = (u.k + dt * 0.24) % 1; const much = Math.max(now.steam * 0.32, now.smoke * 0.8);
      s.position.set(u.x * (0.6 + u.k) + Math.sin(t + u.w) * 0.09, RIM - 0.06 + u.k * 1.5, u.z * (0.6 + u.k)); s.scale.setScalar(0.3 + u.k * 0.75); s.material.opacity = much * Math.sin(u.k * Math.PI); s.material.color.set(dark ? 0x3a3330 : 0xffffff); s.visible = s.material.opacity > 0.01;
    });
    bubbles.material.color.copy(now.col).lerp(tint.set(0xffc58a), 0.25);
    bub.forEach((b, i) => {
      b.k += dt * (0.8 + b.s); if (b.k > 1) { b.k = 0; b.a = Math.random() * 6.283; b.r = Math.sqrt(Math.random()) * 0.85; }
      const s = i / 22 < boil && liquid.visible ? Math.sin(b.k * Math.PI) * 0.045 * b.s : 0.00001; dummy.position.set(Math.cos(b.a) * b.r * now.r, now.y, Math.sin(b.a) * b.r * now.r); dummy.rotation.set(0, 0, 0); dummy.scale.set(s, s * 0.8, s); dummy.updateMatrix(); bubbles.setMatrixAt(i, dummy.matrix);
    });
    bubbles.instanceMatrix.needsUpdate = true; last = t;
  }

  // ---- the ingredients as they float: small groups that xr.js moves about ----
  const bowlGeo = new THREE.LatheGeometry([[0, 0], [0.07, 0], [0.13, 0.05], [0.16, 0.13], [0.15, 0.13], [0.12, 0.055], [0, 0.02]].map(p => new THREE.Vector2(...p)), 32);
  const heapGeo = new THREE.SphereGeometry(0.145, 24, 8, 0, 6.2832, 0, 1.5708);
  const mesh = (g, m, x = 0, y = 0, z = 0, s = 1, rx = 0, ry = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.set(rx, ry, 0); return o; };
  const bowl = color => [mesh(bowlGeo, mats.steel, 0, -0.08), (() => { const h = mesh(heapGeo, std(color, 0.85), 0, 0.03); h.scale.y = 0.45; return h; })()];
  const make = {
    butter: () => [mesh(geo.butter, mats.butter)], butter2: () => [mesh(geo.butter, mats.butter)],
    onion: () => [0, 1, 2, 3, 4].map(i => mesh(geo.onion, mats.onion, Math.cos(i * 1.26) * 0.11, (i % 2) * 0.06, Math.sin(i * 1.26) * 0.11, 1, 0.6, i)),
    cashew: () => [0, 1, 2, 3].map(i => mesh(geo.cashew, mats.cashew, Math.cos(i * 1.57) * 0.1, (i % 2) * 0.05, Math.sin(i * 1.57) * 0.1, 1, 0.4, i * 1.4)),
    paste: () => [mesh(geo.ginger, mats.ginger, -0.09, 0, 0, 0.8), mesh(geo.garlic, mats.garlic, 0.12, 0.01, 0.03, 0.9)],
    tomato: () => [mesh(geo.tomato__red, mats.red), mesh(geo.tomato__green, mats.green), mesh(geo.tomato__red, mats.red, 0.22, -0.07, 0.1, 0.7), mesh(geo.tomato__green, mats.green, 0.22, -0.07, 0.1, 0.7)],
    salt: () => bowl(0xffffff), powder: () => [...bowl(0xb3150a), mesh(geo.chilli, mats.chilli, 0.2, 0, 0, 0.6)], garam: () => bowl(0x5a3418), gravy: () => [],
    paneer: () => [mesh(geo.paneer, mats.paneer, -0.1, 0, 0.03, 1, 0.1, 0.4), mesh(geo.paneer, mats.paneer, 0.1, -0.02, 0.05, 1, 0, 1), mesh(geo.paneer, mats.paneer, 0, 0.13, -0.02, 1, 0.2, 0.1)],
    water: () => [mesh(geo.jug__glass, mats.glass), mesh(geo.jug__milk, std(0xa9c4cc, 0.08, { transparent: true, opacity: 0.6 }))], milk: () => [mesh(geo.jug__glass, mats.glass), mesh(geo.jug__milk, mats.milk)], leaves: () => bowl(0x2a1006), sugar: () => bowl(0xfaf7f0),
    oil: () => [mesh(geo.jug__glass, mats.glass), mesh(geo.jug__milk, std(0xe0a526, 0.08, { transparent: true, opacity: 0.8 }))], sweet: () => bowl(0xfaf7f0), methi: () => bowl(0x55632a), bay: () => [mesh(geo.leaf, std(0x6f7a3c, 0.6, { side: THREE.DoubleSide }), 0, 0, 0, 2.4, 0.5)],
    cardamom: () => [0, 1].map(i => mesh(new THREE.CapsuleGeometry(0.045, 0.11, 6, 12), std(0x7f9a4e, 0.6), i * 0.13 - 0.06, 0, i * 0.05, 1, 0.6, i * 1.2)),
    cream: () => [mesh(geo.jug__glass, mats.glass), mesh(geo.jug__milk, mats.milk)]
  };
  function ingredient(name) { const g = new THREE.Group(); const parts = make[name](); if (parts.length) g.add(...parts); return g; }
  const spoon = new THREE.Mesh(geo.spoon, mats.wood.clone()); spoon.material.transparent = true; spoon.visible = false; group.add(spoon);
  let landed = () => {};

  reset();
  return { group, shade, pan, orb, spoon, mats, reset, happen, update, ingredient, splash, drop, goal, get level() { return now.y; }, get color() { return now.col; },
    stir: v => { speed = clamp(damp(speed, v, 6, 0.016), -5, 5); }, onLand: f => { landed = f; },
    beside(on) { cups.forEach((c, i) => { c.position.set((on ? -1 : 1) * [1.55, 2.15][i], 0, on ? 0.85 - i * 0.3 : [0.55, 0.15][i]); }); }        // beside a real pan the glasses go to the far side
  };
}
