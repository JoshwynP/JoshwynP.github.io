// Connects a world to the page: scrolling, the pointer, hitting the ball and the target game.
import * as THREE from 'three';
import { clamp, ease } from './kit';
import type { Range } from './pieces/sw1ft';
import { World, type StopData } from './world';

export function run(root: HTMLElement) {
  const canvas = root.querySelector('canvas')!;
  const data: StopData[] = JSON.parse(root.querySelector('script[type="application/json"]')!.textContent!);
  const sections = [...root.querySelectorAll<HTMLElement>('[data-stop]')];
  const says = sections.map((s) => s.querySelector<HTMLElement>('.say')!);
  const single = data.length === 1;
  // scripts/stills.mjs opens pages with #still to photograph a scene on its own.
  const still = location.hash === '#still';
  const world = new World(canvas, data, !single, still);
  const nav = [...document.querySelectorAll<HTMLElement>('[data-goto]')];

  world.textTops = () => says.map((el) => {
    const below = parseFloat(getComputedStyle(el.parentElement!).paddingBottom) || 0;
    return ((below + el.offsetHeight) / canvas.clientHeight) * 2 - 1;
  });

  // Links to a project land part way through its stop, where the scene has finished building.
  root.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const s = sections.find((el) => `#${el.id}` === a.hash);
    if (!s) return;
    e.preventDefault();
    history.replaceState(null, '', a.hash);
    scrollTo({ top: root.offsetTop + s.offsetTop + (s.offsetHeight - innerHeight) * 0.85 });
  }));

  let smooth = scrollY, last = 0, time = 0, awake = true, started = false;
  const pointer = { x: 0, y: 0 };

  function where(y: number) {
    // On a project page the scene plays itself in, and scrolling finishes it.
    if (single) return { at: 0, p: clamp(0.78 * ease(clamp((time - 0.2) / 2.6)) + y / Math.max(1, root.offsetHeight)) };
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

  function frame(now: number) {
    if (!awake) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    time += dt;
    smooth += (scrollY - smooth) * (1 - Math.exp(-dt * 9));
    if (Math.abs(scrollY - smooth) > innerHeight * 6) smooth = scrollY; // a jump, not a scroll
    world.lean.x += (pointer.x - world.lean.x) * (1 - Math.exp(-dt * 4));
    world.lean.y += (pointer.y - world.lean.y) * (1 - Math.exp(-dt * 4));
    const { at, p } = where(smooth);
    moveBall(dt, at);
    world.draw(at, p, time, dt);
    play?.(now);
    const stop = Math.round(Math.min(at, data.length - 1));
    says.forEach((el, k) => { el.style.opacity = String(clamp(1.25 - Math.abs(at - k) * 3.2)); });
    // The menus step aside while the view is moving between courts.
    document.documentElement.classList.toggle('travelling', Math.abs(at - Math.round(at)) > 0.12);
    root.classList.toggle('leaving', at > data.length - 0.8);
    if (root.dataset.at !== String(stop)) {
      root.dataset.at = String(stop);
      nav.forEach((a) => a.toggleAttribute('data-on', a.dataset.goto === data[stop].id));
      document.documentElement.dataset.surface = data[stop].surface;
    }
    if (!started) { started = true; root.classList.add('running'); }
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
  const spot = (e: { clientX: number; clientY: number }) => {
    const b = canvas.getBoundingClientRect();
    return [((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2] as const;
  };

  // The target game.
  let play: ((now: number) => void) | null = null;
  const rangeAt = data.findIndex((d) => d.id === 'sw1ft-shot');
  const button = root.querySelector<HTMLButtonElement>('[data-play]'), clock = root.querySelector<HTMLElement>('[data-clock]');
  const range = rangeAt >= 0 ? (world.stops[rangeAt].piece as Range) : null;
  const ray = new THREE.Raycaster();
  let begun = 0;
  const best = () => { try { return Number(localStorage.getItem('best')) || 0; } catch { return 0; } };
  button?.addEventListener('click', () => {
    if (!range || !clock) return;
    range.reset();
    root.classList.add('playing');
    button.textContent = 'Start over';
    begun = performance.now();
    play = (now) => {
      clock.textContent = `${((now - begun) / 1000).toFixed(2)} s, ${range.left()} to go`;
      if (range.left()) return;
      const s = (now - begun) / 1000, b = best();
      play = null;
      root.classList.remove('playing');
      button.textContent = 'Play again';
      if (!b || s < b) try { localStorage.setItem('best', s.toFixed(2)); } catch { /* private window */ }
      clock.textContent = !b || s < b ? `${s.toFixed(2)} s. That's your best so far.` : `${s.toFixed(2)} s. Your best is ${b.toFixed(2)} s.`;
    };
  });

  root.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a, button')) return;
    const [x, y] = spot(e), { at } = where(smooth);
    if (range && Math.abs(at - rangeAt) < 0.05) {
      ray.setFromCamera(new THREE.Vector2(x, y), world.stage.camera);
      const got = ray.intersectObjects(range.targets, false)[0];
      if (got) range.hit(got.object);
      return;
    }
    if (Math.abs(at - Math.round(at)) > 0.02 || data[Math.round(at)]?.id !== 'hero') return;
    const to = world.under(x, y);
    to.y = 0;
    flight = { from: world.ball.position.clone().setY(0), to, t: 0, at: Math.round(at) };
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });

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
  const go = () => { if (!ready) { ready = true; last = performance.now(); requestAnimationFrame(frame); } };
  THREE.DefaultLoadingManager.onLoad = go;
  setTimeout(go, single ? 1200 : 2500);
  return world;
}
