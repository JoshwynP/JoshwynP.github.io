// Draws the chip behind the page and moves the camera. The page stays ordinary HTML: labels, links
// and panels all work without this, and it finds them by their data attributes.
import * as THREE from 'three';
import { makeBoard, growth, boardColour, type Target } from './board';
import { makeDie, shared } from './die';
import { blockAt, blocks, DIE, type Side } from './floorplan';
import { makePackage, studio, Z } from './package';

const stage = document.querySelector<HTMLElement>('[data-stage]')!, canvas = stage.querySelector('canvas')!, slot = stage.querySelector<HTMLElement>('[data-chip]')!;
const names = [...stage.querySelectorAll<HTMLElement>('[data-block]')], toggles = [...stage.querySelectorAll<HTMLButtonElement>('[data-area]')];
const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)'), wideView = matchMedia('(min-width: 1080px) and (min-aspect-ratio: 11/10)');
const indexOf = (id: string) => blocks.findIndex((b) => b.id === id);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setClearColor(boardColour, 1);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
scene.environment = studio(renderer);
scene.environmentIntensity = 0.9;
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
scene.add(sun, sun.target);
const chip = makePackage(), die = makeDie();
chip.add(die.group);
scene.add(chip);
let board: THREE.Group | undefined;
const at = { x: 0, y: 0, size: 1 };
let W = 1, H = 1, tall = 1;

// ---- Fitting the page -------------------------------------------------------------------------
function measure() {
  W = root.clientWidth; H = innerHeight; tall = Math.max(stage.offsetHeight, H);
  const o = stage.getBoundingClientRect(), box = slot.getBoundingClientRect(), wide = wideView.matches;
  at.size = box.width; at.x = box.left - o.left + box.width / 2; at.y = box.top - o.top + box.height / 2;
  chip.scale.setScalar(at.size);
  chip.position.set(at.x, -at.y, 0);
  die.group.scale.setScalar(DIE / 100);
  die.group.position.set(-DIE / 2, DIE / 2, Z.die);
  const targets: Target[] = [];
  if (wide) for (const el of names) {
    const r = el.getBoundingClientRect(), side = el.dataset.side as Side, l = r.left - o.left, t = r.top - o.top, block = indexOf(el.dataset.block!);
    if (side === 'left') targets.push({ block, side, from: [l + r.width, t + r.height], to: [l, t + r.height] });
    else if (side === 'right') targets.push({ block, side, from: [l, t + r.height], to: [l + r.width, t + r.height] });
    else if (side === 'bottom') targets.push({ block, side, from: [l, t], to: [l + r.width, t] });
    else targets.push({ block, side, from: [l + r.width / 2, t + r.height], to: [l + r.width / 2, t + r.height] });
  }
  if (board) { scene.remove(board); board.traverse((m) => (m as THREE.Mesh).geometry?.dispose()); }
  board = makeBoard({ chip: at, targets, width: W, height: tall, wide });
  scene.add(board);
  size();
}
function size() {
  const h = pose.focus > 0 || open >= 0 ? H : tall;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2, 2600 / Math.max(W, 1)) * (h === H && open >= 0 ? quality : 1));
  renderer.setSize(W, h);
  const s = renderer.getPixelRatio();
  target.setSize(W * s, h * s); second.setSize(W * s, h * s);
  canvas.classList.toggle('fixed', h !== tall || open >= 0);
  render(); // resizing clears the canvas, so fill it again before it shows
}

// ---- Camera -----------------------------------------------------------------------------------
// At rest the camera looks straight down with a shifted lens, so the board lines up with the page
// exactly while the chip still shows its sides. Opening a block flies in to a normal angled view.
interface View { eye: THREE.Vector3; turn: THREE.Quaternion; frame: [number, number, number, number]; near: number }
const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
function restView(): View {
  const inFlight = canvas.classList.contains('fixed'), y0 = inFlight ? scrollY - stage.offsetTop : 0, h = inFlight ? H : tall, D = Math.max(H, W * 0.5) * 1.5;
  const ex = at.x + pointer.sx * 90, ey = -at.y - at.size * 1.05 + pointer.sy * 60;
  return { eye: new THREE.Vector3(ex, ey, D), turn: new THREE.Quaternion(), frame: [(0 - ex) / D, (W - ex) / D, (-y0 - ey) / D, (-(y0 + h) - ey) / D], near: D * 0.4 };
}
function blockView(i: number): View {
  const b = blocks[i], u = (at.size * DIE) / 100, wide = W / H > 1;
  const cx = wide ? (W - panelWidth()) / W : 1, cy = wide ? 1 : 0.42; // the part of the screen the panel leaves free
  const c = new THREE.Vector3(at.x + (b.x + b.w / 2 - 50) * u, -at.y - (b.y + b.h / 2 - 50) * u, at.size * Z.die);
  const lift = 0.86, yaw = (b.x + b.w / 2 - 50) * -0.007 + 0.32 + pointer.sx * 0.1, tan = Math.tan(0.24), aspect = W / H;
  const w = (b.w * Math.cos(yaw) + b.h * Math.sin(Math.abs(yaw))) * u, h = (b.h * Math.cos(yaw) + b.w * Math.sin(Math.abs(yaw))) * u * Math.sin(lift);
  const away = Math.max((w * 0.62) / (tan * aspect * cx), (h * 0.7) / (tan * cy), 9 * u / tan);
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(lift), -Math.cos(yaw) * Math.cos(lift), Math.sin(lift - pointer.sy * 0.05));
  const eye = c.clone().addScaledVector(dir, away), turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(eye, c, new THREE.Vector3(0, 0, 1)));
  const ta = tan * aspect, sx = cx - 1, sy = 1 - cy;
  return { eye, turn, frame: [-ta - sx * ta, ta - sx * ta, tan - sy * tan, -tan - sy * tan], near: away * 0.15 };
}
// ?shot hides the panel, for scripts/closeups.mjs.
const shot = new URLSearchParams(location.search).has('shot');
if (shot) document.querySelector<HTMLElement>('.panels')!.hidden = true;
const panelWidth = () => (shot ? 0 : Math.min(Math.max(W * 0.42, 440), 720));

const pose = { focus: 0, from: null as View | null, t: 1, length: 1, to: -1 };
let open = -1, dirty = true, clock = 0, last = 0;
let quality = 1, slow = 0; // older computers get a softer close-up in return for smooth movement
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
function mix(a: View, b: View, e: number, hop: number): View {
  // Height changes by ratio, so zooming in feels steady, and the sideways move follows it.
  const z = a.eye.z * (b.eye.z / a.eye.z) ** e, flat = Math.abs(b.eye.z / a.eye.z - 1) < 0.35, f = flat ? e : (a.eye.z - z) / (a.eye.z - b.eye.z);
  const eye = new THREE.Vector3().lerpVectors(a.eye, b.eye, f); eye.z = z + hop * Math.sin(Math.PI * e);
  return { eye, turn: a.turn.clone().slerp(b.turn, e), frame: a.frame.map((v, i) => v + (b.frame[i] - v) * e) as View['frame'], near: Math.min(a.near, b.near) };
}
let now: View = restView();
function place(v: View) {
  now = v;
  camera.position.copy(v.eye); camera.quaternion.copy(v.turn);
  const n = v.near, far = 60000;
  camera.projectionMatrix.makePerspective(v.frame[0] * n, v.frame[1] * n, v.frame[2] * n, v.frame[3] * n, n, far, camera.coordinateSystem);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld();
}

// ---- Close-up blur, as a macro lens gives ------------------------------------------------------
const target = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType }), second = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
const blur = new THREE.ShaderMaterial({
  uniforms: { uFrom: { value: null as THREE.Texture | null }, uStep: { value: new THREE.Vector2() }, uMid: { value: 0.5 }, uAmount: { value: 0 }, uLast: { value: 0 } },
  depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D uFrom; uniform vec2 uStep; uniform float uMid; uniform float uAmount;
    void main() { float d = vUv.y - uMid, r = uAmount * smoothstep(0.16, 0.95, abs(d) * (d > 0.0 ? 1.7 : 1.35)); vec4 c = vec4(0.0); float n = 0.0;
      for (int i = -8; i <= 8; i++) { float w = exp(-float(i * i) / 26.0); c += texture2D(uFrom, vUv + uStep * float(i) * r) * w; n += w; }
      gl_FragColor = c / n; if (uStep.x == 0.0) { gl_FragColor = linearToOutputTexel(gl_FragColor); } }`,
});
const flatScene = new THREE.Scene(), flatCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
flatScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur));
function draw() {
  const strength = pose.focus;
  if (strength < 0.02) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
  renderer.setRenderTarget(target); renderer.render(scene, camera);
  const size = 0.0034 * strength;
  blur.uniforms.uMid.value = W / H > 1 ? 0.5 : 0.79;
  blur.uniforms.uAmount.value = size;
  blur.uniforms.uFrom.value = target.texture; blur.uniforms.uStep.value.set(H / W, 0);
  renderer.setRenderTarget(second); renderer.render(flatScene, flatCamera);
  blur.uniforms.uFrom.value = second.texture; blur.uniforms.uStep.value.set(0, 1);
  renderer.setRenderTarget(null); renderer.render(flatScene, flatCamera);
}

// ---- What is lit ------------------------------------------------------------------------------
let hover = -1, area = '';
const lit = shared.uLit.value, wanted = blocks.map(() => 0);
function light() {
  const chosen = names.concat(toggles).filter((n) => n.dataset.areas?.split(' ').includes(area)).map((n) => indexOf(n.dataset.block!));
  blocks.forEach((_, i) => { wanted[i] = open >= 0 ? +(i === open) : hover >= 0 ? +(i === hover) : area ? +chosen.includes(i) : 0; });
  names.forEach((n) => { const i = indexOf(n.dataset.block!); n.classList.toggle('lit', open < 0 && hover === i); n.classList.toggle('off', !!area && !chosen.includes(i)); });
  slot.style.cursor = hover >= 0 ? 'pointer' : '';
  dirty = true;
}
function setHover(i: number) { if (i !== hover) { hover = i; light(); } }

// ---- Frames -----------------------------------------------------------------------------------
// The traces grow out from the chip once a visit. Storage can be blocked, and then they grow every time.
const seen = (now = false) => { try { if (now) sessionStorage.setItem('seen', '1'); return !!sessionStorage.getItem('seen'); } catch { return false; } };
let grown = still.matches || seen() ? 1 : 0, begun = 0;
function frame(ms: number) {
  requestAnimationFrame(frame);
  const took = (ms - last) / 1000, dt = Math.min(took, 0.05); last = ms;
  let moving = dirty;
  dirty = false;
  for (const [k, s] of [['x', 'sx'], ['y', 'sy']] as const) { const d = pointer[k] - pointer[s]; if (Math.abs(d) > 0.002) { pointer[s] += d * Math.min(1, dt * 5); moving = true; } }
  let any = 0;
  blocks.forEach((_, i) => { const d = wanted[i] - lit[i]; if (Math.abs(d) > 0.004) { lit[i] += still.matches ? d : d * Math.min(1, dt * 9); moving = true; } else lit[i] = wanted[i]; any = Math.max(any, wanted[i]); });
  const calm = open >= 0 ? any * 0.55 : any, da = calm - shared.uAny.value;
  if (Math.abs(da) > 0.004) { shared.uAny.value += still.matches ? da : da * Math.min(1, dt * 8); moving = true; }
  if (grown < 1) { begun ||= ms; grown = Math.min(1, (ms - begun) / 1500); moving = true; if (grown === 1) seen(true); }
  growth.value = grown === 1 ? 100 : ease(grown) * 1.2;
  if (any && !still.matches) { clock += dt; moving = true; }
  if (pose.t < 1) {
    slow = took > 0.04 ? slow + 1 : 0;
    if (slow === 5 && quality === 1 && open >= 0) { quality = 0.6; slow = 0; size(); }
    // With no graphics card at all, skip the flight and just arrive.
    pose.t = still.matches || (slow > 3 && took > 0.15) ? 1 : Math.min(1, pose.t + dt / pose.length); moving = true;
    if (open < 0 && pose.t > 0.74) root.classList.remove('away');
    if (pose.t === 1 && open < 0) { pose.focus = 0; size(); return; }
  }
  if (!moving) return;
  render();
}
function render() {
  shared.uTime.value = clock; shared.uPulse.value = still.matches ? 0 : 1;
  const e = ease(pose.t), goal = pose.to >= 0 ? blockView(pose.to) : restView();
  place(pose.t < 1 && pose.from ? mix(pose.from, goal, e, pose.to >= 0 && pose.from.near < goal.near * 6 && open >= 0 ? at.size * 0.12 : 0) : goal);
  pose.focus = pose.to >= 0 ? Math.max(pose.focus, e) : pose.t < 1 ? Math.min(pose.focus, 1 - e) : 0;
  const L = shared.uLight.value.set(at.x + (-0.55 + pointer.sx * 1.1) * at.size, -at.y + (0.75 + pointer.sy * 0.8) * at.size, at.size * 2.1);
  sun.position.copy(L); sun.target.position.set(at.x, -at.y, 0); sun.target.updateMatrixWorld();
  draw();
}

// ---- Opening and closing ----------------------------------------------------------------------
const panels = new Map([...document.querySelectorAll<HTMLElement>('[data-panel]')].map((p) => [p.dataset.panel!, p]));
let came: HTMLElement | null = null, scrolled = 0;
function show(id: string, instant = false) {
  const i = indexOf(id), panel = panels.get(id);
  if (i === open && root.classList.contains('open') === (i >= 0)) return;
  const was = open;
  if (was < 0 && i >= 0) { came = document.activeElement as HTMLElement; scrolled = scrollY; }
  open = panel ? i : -1; hover = -1;
  root.classList.toggle('open', open >= 0);
  if (open >= 0 || instant) root.classList.toggle('away', open >= 0);
  for (const [k, p] of panels) p.classList.toggle('current', k === id);
  stage.inert = open >= 0;
  if (open >= 0) {
    if (was < 0) size();
    panel!.scrollTop = 0; panel!.focus({ preventScroll: true });
    panel!.querySelectorAll('video').forEach((v) => { if (!still.matches) v.play().catch(() => {}); });
  } else { scrollTo({ top: scrolled, behavior: 'instant' }); const n = names.find((n) => n.dataset.block === blocks[was]?.id); (n?.querySelector('a') ?? n ?? came)?.focus({ preventScroll: true }); }
  panels.forEach((p, k) => { if (k !== id) p.querySelectorAll('video').forEach((v) => v.pause()); });
  pose.from = now; pose.to = open; pose.t = instant ? 1 : 0; pose.length = was >= 0 && open >= 0 ? 1.1 : 1.35;
  if (instant && open < 0) size();
  light();
}
const fromAddress = () => decodeURIComponent(location.hash.slice(1));
addEventListener('popstate', () => show(fromAddress()));
const go = (id: string) => { if (id === (blocks[open]?.id ?? '')) return; if (!id && history.state?.chip) { history.back(); return; } try { history[fromAddress() && id ? 'replaceState' : 'pushState']({ chip: !!id }, '', id ? `#${id}` : location.pathname); } catch { /* it still opens, only without its own address */ } show(id); };
document.addEventListener('click', (e) => {
  const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const id = link.hash.slice(1);
  if (id && !panels.has(id)) return;
  e.preventDefault(); go(id);
});
addEventListener('keydown', (e) => {
  if (open < 0) return;
  if (e.key === 'Escape') { go(''); return; }
  const current = panels.get(blocks[open].id)!, step = e.key === 'ArrowRight' ? '[rel=next]' : e.key === 'ArrowLeft' ? '[rel=prev]' : '';
  if (step && !(e.target as HTMLElement).closest('video')) current.querySelector<HTMLAnchorElement>(step)?.click();
});

// ---- Pointer ----------------------------------------------------------------------------------
const ray = new THREE.Raycaster(), ground = new THREE.Plane(), hit = new THREE.Vector3();
function under(x: number, y: number) {
  const r = canvas.getBoundingClientRect(), [l, rr, t, b] = now.frame;
  const nx = (x - r.left) / r.width, ny = (y - r.top) / r.height;
  ray.ray.origin.copy(now.eye); ray.ray.direction.set(l + (rr - l) * nx, t + (b - t) * ny, -1).applyQuaternion(now.turn).normalize();
  ground.set(new THREE.Vector3(0, 0, 1), -at.size * Z.die);
  if (!ray.ray.intersectPlane(ground, hit)) return -1;
  const u = (at.size * DIE) / 100;
  return blockAt((hit.x - at.x) / u + 50, (-hit.y - at.y) / u + 50);
}
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  if (!still.matches) { pointer.x = (e.clientX / W) * 2 - 1; pointer.y = 1 - (e.clientY / H) * 2; }
  if (open >= 0) { canvas.style.cursor = e.target === canvas && under(e.clientX, e.clientY) >= 0 ? 'pointer' : ''; return; }
  const name = (e.target as HTMLElement).closest?.<HTMLElement>('[data-block]');
  setHover(name ? indexOf(name.dataset.block!) : slot.contains(e.target as Node) ? under(e.clientX, e.clientY) : -1);
}, { passive: true });
document.addEventListener('pointerleave', () => setHover(-1));
stage.addEventListener('focusin', (e) => { const n = (e.target as HTMLElement).closest<HTMLElement>('[data-block]'); if (n?.matches(':focus-visible, :has(:focus-visible)')) setHover(indexOf(n.dataset.block!)); });
stage.addEventListener('focusout', () => setHover(-1));
for (const el of [slot, canvas]) el.addEventListener('click', (e) => { const i = under(e.clientX, e.clientY); if (i >= 0) go(blocks[i].id); });

toggles.forEach((b) => b.addEventListener('click', () => {
  area = area === b.dataset.area ? '' : b.dataset.area!;
  toggles.forEach((o) => o.setAttribute('aria-pressed', String(o.dataset.area === area)));
  names.forEach((n) => { const sub = n.querySelector<HTMLElement>('[data-sub]'); if (sub) sub.textContent = (area && n.dataset[`used${area.toLowerCase()}`]) || sub.dataset.sub!; });
  light();
}));

// ---- Start ------------------------------------------------------------------------------------
let wait = 0;
new ResizeObserver(() => { cancelAnimationFrame(wait); wait = requestAnimationFrame(measure); }).observe(stage);
addEventListener('resize', () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(measure); });
addEventListener('scroll', () => { if (open < 0 && pose.t < 1) dirty = true; }, { passive: true });
await document.fonts.ready;
measure();
place(restView());
requestAnimationFrame((ms) => { last = ms; frame(ms); root.classList.add('ready'); show(fromAddress(), true); });
