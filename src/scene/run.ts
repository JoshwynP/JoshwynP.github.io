// Connects a world to the page: scrolling, clicking things, the buttons under the text and hitting the ball.
import * as THREE from 'three';
import { chase, clamp, ease, type Piece } from './kit';
import { pock } from './sound';
import { World, type StopData } from './world';

export function run(root: HTMLElement) {
  const canvas = root.querySelector('canvas')!;
  const data: StopData[] = JSON.parse(root.querySelector('script[type="application/json"]')!.textContent!);
  // scripts/stills.mjs opens a page with #still=name to photograph one stop on its own.
  const still = location.hash.startsWith('#still=') ? location.hash.slice(7) : '';
  const sections = [...root.querySelectorAll<HTMLElement>('[data-stop]')];
  const says = sections.map((s) => s.querySelector<HTMLElement>('.say')!);
  const lines = sections.map((s) => s.querySelector<HTMLElement>('[data-status]'));
  const single = data.length === 1;
  const world = new World(canvas, data, !single, still);
  const nav = [...root.querySelectorAll<HTMLElement>('[data-goto]')];
  const page = document.documentElement;

  world.textTops = () => says.map((el) => {
    const below = parseFloat(getComputedStyle(el.parentElement!).paddingBottom) || 0;
    return ((below + el.offsetHeight) / canvas.clientHeight) * 2 - 1;
  });

  // Links to a stop land a little way in, where the scene has settled and is ready to play with.
  const go = (id: string) => {
    const s = sections.find((el) => el.id === id);
    if (!s) return false;
    history.replaceState(null, '', `#${id}`);
    scrollTo({ top: root.offsetTop + s.offsetTop + (s.offsetHeight - innerHeight) * 0.3 });
    return true;
  };
  root.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    if (go(a.hash.slice(1))) e.preventDefault();
  }));
  world.stops.forEach((s) => { s.piece.go = (to) => { if (!go(to)) location.href = to; }; });

  let smooth = scrollY, last = 0, time = 0, awake = true, started = false, now = { at: 0, p: 0 };
  const pointer = { x: 0, y: 0 };

  function where(y: number) {
    // On a project page the scene plays itself in, and scrolling finishes it.
    if (still) return { at: data.findIndex((d) => d.id === still), p: 1 };
    if (single) return { at: 0, p: clamp(0.35 * ease(clamp((time - 0.2) / 2.2)) + (y / Math.max(1, root.offsetHeight)) * 0.9) };
    const top = root.offsetTop, vh = innerHeight;
    let at = 0, p = 0;
    for (let i = 0; i < sections.length; i++) {
      const start = top + sections[i].offsetTop, end = start + sections[i].offsetHeight - vh;
      if (y < start) break;
      p = end > start ? clamp((y - start) / (end - start)) : 0;
      at = i + clamp((y - end) / vh);
    }
    return { at, p };
  }
  /** The piece in front of the visitor, or nothing while the view is moving. */
  const here = (): Piece | null => (Math.abs(now.at - Math.round(now.at)) < 0.06 ? world.stops[Math.round(now.at)]?.piece ?? null : null);

  function frame(t: number) {
    if (!awake) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    time += dt;
    smooth = chase(smooth, scrollY, 9, dt);
    if (Math.abs(scrollY - smooth) > innerHeight * 6) smooth = scrollY; // a jump, not a scroll
    world.lean.x = chase(world.lean.x, pointer.x, 4, dt);
    world.lean.y = chase(world.lean.y, pointer.y, 4, dt);
    now = where(smooth);
    const { at, p } = now, piece = here();
    moveBall(dt, at);
    world.draw(at, p, time, dt);
    const stop = Math.round(Math.min(at, data.length - 1));
    says.forEach((el, k) => {
      const seen = clamp(1.25 - Math.abs(at - k) * 3.2);
      el.style.opacity = String(seen);
      el.style.visibility = seen > 0.02 ? '' : 'hidden';
    });
    root.style.setProperty('--at', String(Math.min(at, data.length - 1) / Math.max(1, data.length - 1)));
    // Dragging steers instead of scrolling, but only in a game that needs steering.
    root.classList.toggle('playing', !!piece?.busy?.() && !!piece.aim);
    // The menus step aside while the view is moving between courts.
    page.classList.toggle('travelling', Math.abs(at - Math.round(at)) > 0.12);
    root.classList.toggle('leaving', at > data.length - 0.8);
    if (root.dataset.at !== String(stop)) {
      root.dataset.at = String(stop);
      nav.forEach((a) => a.toggleAttribute('data-on', a.dataset.goto === data[stop].id));
      page.dataset.surface = data[stop].surface;
    }
    if (piece) {
      write(lines[Math.round(at)], piece);
      if (moved && !piece.busy?.()) point(piece);
    }
    if (!started) { started = true; root.classList.add('running'); }
  }

  function write(line: HTMLElement | null | undefined, piece: Piece) {
    if (!line || !piece.status) return;
    const s = piece.status(), { text, href, label } = typeof s === 'string' ? { text: s, href: '', label: '' } : s;
    if (line.dataset.now === text) return;
    line.dataset.now = text;
    line.setAttribute('aria-live', piece.busy?.() ? 'off' : 'polite');
    line.textContent = text;
    if (href) line.append(' ', Object.assign(document.createElement('a'), { href, textContent: label }));
  }

  // Finding what is under the pointer. A finger is less exact than a mouse, so near misses count.
  const ray = new THREE.Raycaster(), at2 = new THREE.Vector2();
  function pick(piece: Piece, x: number, y: number, slack: number) {
    if (!piece.targets) return null;
    const b = canvas.getBoundingClientRect();
    for (const [dx, dy] of slack ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 0]]) {
      ray.setFromCamera(at2.set(x + (dx * slack * 2) / b.width, y + (dy * slack * 2) / b.height), world.stage.camera);
      const hit = ray.intersectObjects(piece.targets, true).find((h) => h.object.visible);
      if (!hit) continue;
      let o: THREE.Object3D | null = hit.object;
      while (o && !piece.targets.includes(o)) o = o.parent;
      if (o) return { target: o, hit };
    }
    return null;
  }
  const spot = (e: { clientX: number; clientY: number }) => {
    const b = canvas.getBoundingClientRect();
    return [((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2] as const;
  };
  let moved: readonly [number, number] | null = null;
  function point(piece: Piece) {
    const got = pick(piece, moved![0], moved![1], 0);
    moved = null;
    root.style.cursor = got ? 'pointer' : '';
    piece.hover?.(got?.target ?? null);
  }
  function steer(e: PointerEvent) {
    const piece = here();
    if (!piece?.busy?.() || !piece.aim) return;
    const [x, y] = spot(e), to = world.under(x, y), { origin } = world.stops[Math.round(now.at)];
    piece.aim(to.x - origin.x, to.z - origin.z);
  }

  // Hitting the ball: it flies to where you click, takes two smaller bounces and stays there until you scroll on.
  let flight: { from: THREE.Vector3; to: THREE.Vector3; t: number; at: number } | null = null;
  let drop = still ? 9 : 0;
  function moveBall(dt: number, at: number) {
    // On arrival the ball drops in and settles while the light swings round.
    if (drop < 1.7) {
      drop += dt;
      world.opening = (1 - clamp(drop / 1.5)) ** 3;
      const rest = world.stops[0], hops = [[-0.55, 0.55, 7], [0.55, 1.05, 1.7], [1.05, 1.38, 0.6], [1.38, 1.56, 0.15]];
      const hop = hops.find(([, b]) => drop < b);
      if (at < 0.01 && !rest.piece.ball && !flight) {
        const k = hop ? (drop - hop[0]) / (hop[1] - hop[0]) : 0;
        (world.hit ??= new THREE.Vector3()).copy(rest.origin).add(rest.rest);
        world.hit.y = world.ball.userData.r + (hop ? 4 * hop[2] * k * (1 - k) : 0);
        return;
      }
      world.opening = 0;
      drop = 9;
      if (!flight) world.hit = null;
    }
    if (!flight) return;
    const near = Math.abs(at - flight.at) < 0.02;
    if (!near) { flight = null; world.hit = null; return; }
    flight.t += dt;
    const r = world.ball.userData.r as number, hops = [[0, 0.75, 3.4], [0.75, 1.15, 1], [1.15, 1.4, 0.3]];
    const u = clamp(flight.t / 1.4), hop = hops.find(([, b]) => flight!.t < b);
    const pos = (world.hit ??= new THREE.Vector3());
    pos.lerpVectors(flight.from, flight.to, 1 - (1 - u) ** 1.6);
    pos.y = r;
    if (hop) { const k = (flight.t - hop[0]) / (hop[1] - hop[0]); pos.y += 4 * hop[2] * k * (1 - k); }
    if (u < 1) world.ball.rotation.x += dt * 9;
  }
  root.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a, button')) return;
    const piece = here(), [x, y] = spot(e);
    if (!piece) return;
    const got = pick(piece, x, y, matchMedia('(pointer: coarse)').matches ? 16 : 5);
    if (got) return piece.tap?.(got.target, got.hit);
    if (piece.ball || piece.busy?.() || y > 0.94) return;
    const to = world.under(x, y);
    to.y = 0;
    flight = { from: world.ball.position.clone().setY(0), to, t: 0, at: Math.round(now.at) };
    pock();
  });
  sections.forEach((s, k) => s.querySelectorAll<HTMLButtonElement>('[data-press]').forEach((b) => {
    b.addEventListener('click', () => world.stops[k].piece.press?.(Number(b.dataset.press)));
  }));
  addEventListener('pointermove', (e) => {
    steer(e);
    if (e.pointerType !== 'mouse') return;
    moved = spot(e);
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });
  root.addEventListener('pointerdown', steer);
  addEventListener('keydown', (e) => {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key], piece = here();
    if (!way || !piece?.busy?.() || !piece.nudge) return;
    e.preventDefault();
    piece.nudge(way);
  });

  // Sleep when the scene is off screen or the tab is hidden.
  const wake = (on: boolean) => {
    if (on === awake) return;
    awake = on;
    if (on && ready) { last = performance.now(); requestAnimationFrame(frame); }
  };
  let seen = true;
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(seen && !document.hidden); }).observe(root);
  document.addEventListener('visibilitychange', () => wake(seen && !document.hidden));
  if (still) Object.assign(window, { world });

  // Start once the pictures are in, so nothing pops into place.
  let ready = false;
  const begin = () => { if (!ready) { ready = true; last = performance.now(); requestAnimationFrame(frame); } };
  THREE.DefaultLoadingManager.onLoad = begin;
  const pictures = data.some((d) => Object.keys(d.assets).length);
  setTimeout(begin, !pictures ? 0 : single ? 1200 : 2500);
  return world;
}
