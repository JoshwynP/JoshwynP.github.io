// Connects a world to the page: scrolling, the tags on things you can play with, clicking and hitting the ball.
import * as THREE from 'three';
import { chase, clamp, ease, type Piece, type Tag } from './kit';
import { pock } from './sound';
import { World, type StopData } from './world';

const REST = 0.06; // how close to a stop counts as being there

export function run(root: HTMLElement) {
  const canvas = root.querySelector('canvas')!;
  const data: StopData[] = JSON.parse(root.querySelector('script[type="application/json"]')!.textContent!);
  // scripts/stills.mjs opens a page with #still=name to photograph one stop on its own.
  const still = location.hash.startsWith('#still=') ? location.hash.slice(7) : '';
  const sections = [...root.querySelectorAll<HTMLElement>('[data-stop]')];
  const says = sections.map((s) => s.querySelector<HTMLElement>('.say')!);
  const boards = sections.map((s) => s.querySelector<HTMLElement>('[data-status]'));
  const single = data.length === 1;
  const world = new World(canvas, data, !single, still);
  const nav = [...root.querySelectorAll<HTMLElement>('[data-goto]')];
  const page = document.documentElement;
  // The text is pinned to the part of the screen a phone's address bar never covers. The view can be taller.
  const frameHeight = () => says[0].parentElement!.offsetHeight;

  world.textTops = () => says.map((el) => {
    const pin = el.parentElement!, below = (parseFloat(getComputedStyle(pin).paddingBottom) || 0) + canvas.clientHeight - pin.offsetHeight;
    return ((below + el.offsetHeight) / canvas.clientHeight) * 2 - 1;
  });

  // ---- Scrolling ----
  let smooth = scrollY, last = 0, time = 0, raf = 0, awake = true, started = false, now = { at: 0, p: 0 };
  const pointer = { x: 0, y: 0 };
  /** The scroll position that puts stop k at progress p. */
  const topOf = (k: number, p: number) => root.offsetTop + sections[k].offsetTop + (sections[k].offsetHeight - frameHeight()) * p;

  // Links to a stop land a little way in, where the scene has settled and is ready to play with.
  const go = (id: string, behavior: ScrollBehavior = 'auto') => {
    const k = sections.findIndex((el) => el.id === id);
    if (k < 0) return false;
    scrollTo({ top: topOf(k, 0.3), behavior });
    return true;
  };
  root.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    if (!go(a.hash.slice(1))) return;
    e.preventDefault();
    history.replaceState(null, '', a.hash);
    // From the keyboard, carry on from the stop instead of the link.
    if (e.detail === 0) sections.find((s) => `#${s.id}` === a.hash)?.focus({ preventScroll: true });
  }));
  world.stops.forEach((s) => { s.piece.go = (to) => { if (!go(to)) location.href = to; }; });
  // Tabbing into the text of another stop brings that stop into view.
  if (!single) sections.forEach((s, k) => s.addEventListener('focusin', () => { if (Math.abs(now.at - k) > REST) go(s.id); }));

  function where(y: number) {
    // On a project page the scene plays itself in, and scrolling finishes it.
    if (still) return { at: data.findIndex((d) => d.id === still), p: 1 };
    if (single) return { at: 0, p: 0.35 * ease(clamp((time - 0.2) / 2.2)) + 0.65 * clamp(y / (0.24 * Math.max(1, root.offsetHeight))) };
    const vh = frameHeight();
    let at = 0, p = 0;
    for (let i = 0; i < sections.length; i++) {
      const start = topOf(i, 0), end = topOf(i, 1);
      if (y < start) break;
      p = end > start ? clamp((y - start) / (end - start)) : 0;
      at = i + clamp((y - end) / vh);
    }
    if (Math.abs(at - Math.round(at)) < 0.004) at = Math.round(at);
    return { at, p };
  }
  // Turning a phone or resizing the window changes how tall everything is, so go back to the same moment.
  let size = [innerWidth, frameHeight()], below = 0;
  const bottom = () => root.offsetTop + root.offsetHeight;
  addEventListener('scroll', () => { below = scrollY - bottom(); }, { passive: true });
  addEventListener('resize', () => {
    const next = [innerWidth, frameHeight()];
    if (next[0] === size[0] && next[1] === size[1]) return;
    size = next;
    if (single || !started || over) return;
    if (!seen) { if (below > -innerHeight) scrollTo({ top: bottom() + below, behavior: 'instant' }); return; }
    const k = Math.min(Math.floor(now.at), sections.length - 1), between = now.at - k;
    smooth = topOf(k, between ? 1 : now.p) + between * next[1];
    scrollTo({ top: smooth, behavior: 'instant' });
  });

  /** The piece in front of the visitor, or nothing while the view is moving. */
  const here = (): Piece | null => (Math.abs(now.at - Math.round(now.at)) < REST ? world.stops[Math.round(now.at)]?.piece ?? null : null);
  let front: Piece | null = null, frames = 0;

  function frame(t: number) {
    raf = requestAnimationFrame(frame);
    const gap = (t - last) / 1000, dt = gap > 0 ? Math.min(0.05, gap) : 0;
    last = t;
    time += dt;
    const far = Math.abs(scrollY - smooth);
    smooth = !started || far < 0.5 || far > innerHeight * 6 ? scrollY : chase(smooth, scrollY, 9, dt);
    world.lean.x = chase(world.lean.x, pointer.x, 4, dt);
    world.lean.y = chase(world.lean.y, pointer.y, 4, dt);
    now = where(smooth);
    const { at, p } = now, piece = here(), k = Math.round(at);
    if (piece !== front) {
      front?.hover?.(null);
      front = piece;
      root.style.cursor = '';
      world.hits = 0;
      world.mark.visible = false;
      tags.forEach((set, i) => set.box.classList.toggle('on', !!piece && i === k));
      boards.forEach((b, i) => { if (b && (i !== k || !piece)) b.classList.remove('on'); });
    }
    moveBall(dt, at);
    world.draw(at, p, time, dt);
    const stop = Math.min(k, data.length - 1);
    says.forEach((el, i) => {
      const shown = clamp(1.25 - Math.abs(at - i) * 3.2);
      el.style.opacity = String(shown);
      // Kept in the page for keyboards and screen readers, but only the text on screen can be clicked.
      el.classList.toggle('away', shown < 0.5);
    });
    root.style.setProperty('--at', String(Math.min(at, data.length - 1) / Math.max(1, data.length - 1)));
    // Dragging steers instead of scrolling, but only in a game that needs steering.
    root.classList.toggle('playing', !!piece?.busy?.() && !!piece.aim);
    // The menus step aside while the view is moving between courts.
    page.classList.toggle('travelling', Math.abs(at - Math.round(at)) > 0.12);
    root.classList.toggle('leaving', at > data.length - 0.8);
    page.dataset.surface = !single && at > data.length - 0.5 ? 'bottle' : data[stop].surface;
    if (root.dataset.at !== String(stop)) {
      root.dataset.at = String(stop);
      nav.forEach((a) => (a.dataset.goto === data[stop].id ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current')));
    }
    if (piece) {
      write(boards[k], piece);
      place(k);
      // Things move under a pointer that's standing still, so look again now and then.
      if (mouse && (moved || ++frames % 8 === 0) && !(piece.busy?.() && piece.aim)) point(piece);
    }
    if (!started) { started = true; root.classList.add('running'); }
  }

  // ---- The scoreboard ----
  function write(board: HTMLElement | null | undefined, piece: Piece) {
    if (!board) return;
    const s = piece.status?.() ?? '', { text, href, label } = typeof s === 'string' ? { text: s, href: '', label: '' } : s;
    board.classList.toggle('on', !!text);
    if (board.dataset.now === text) return;
    board.dataset.now = text;
    if (!text) return; // the old words stay while it fades out
    board.setAttribute('aria-live', piece.busy?.() || !tags[world.stops.findIndex((x) => x.piece === piece)]?.box.classList.contains('used') ? 'off' : 'polite');
    board.textContent = text;
    if (href) board.append(' ', Object.assign(document.createElement('a'), { href, textContent: label }));
  }

  // ---- Tags ----
  let flight: { from: THREE.Vector3; to: THREE.Vector3; t: number; at: number } | null = null;
  const wordsOn = (t: Tag) => (typeof t.label === 'string' ? t.label : t.label());
  interface Pinned { tag: Tag; el: HTMLButtonElement; text: string; w: number; h: number }
  const tags = still ? [] : world.stops.map((s, k) => {
    const box = document.createElement('div'), list: Tag[] = [...(s.piece.tags ?? [])];
    box.className = 'tags';
    if (s.piece.serve) list.push({ label: () => (flight ? '' : 'Serve'), on: world.ball, up: 0.55, press: () => serve(s.piece) });
    sections[k].querySelector('.say')!.after(box);
    return { box, list: list.map((tag): Pinned => {
      const el = Object.assign(document.createElement('button'), { type: 'button', className: 'tag', textContent: wordsOn(tag), hidden: !wordsOn(tag) });
      if (tag.name) el.setAttribute('aria-label', tag.name);
      el.addEventListener('click', () => { box.classList.add('used'); tag.press(); });
      box.append(el);
      return { tag, el, text: '', w: 0, h: 0 };
    }) };
  });
  const anchor = new THREE.Vector3();
  function place(k: number) {
    const set = tags[k];
    if (!set?.list.length) return;
    const W = canvas.clientWidth, H = canvas.clientHeight, floor = frameHeight() - 70, edge = 10, taken: number[][] = [], say = says[k], board = boards[k];
    const rect = (el: HTMLElement) => [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight];
    taken.push(rect(say));
    for (const q of set.list) {
      const text = wordsOn(q.tag);
      if (text !== q.text) {
        q.text = text;
        q.el.hidden = !text;
        if (text) { q.el.textContent = text; q.w = q.el.offsetWidth; q.h = q.el.offsetHeight; }
      }
      if (!text) continue;
      const on = typeof q.tag.on === 'function' ? q.tag.on() : q.tag.on;
      on.getWorldPosition(anchor);
      anchor.y += q.tag.up ?? 0;
      anchor.project(world.stage.camera);
      const px = ((anchor.x + 1) / 2) * W, py = ((1 - anchor.y) / 2) * H;
      let x = clamp(px - q.w / 2, edge, W - q.w - edge);
      let y = clamp(py - q.h - 12, 66, floor - q.h);
      if (board?.classList.contains('on')) {
        const [bx, by, bw, bh] = rect(board);
        if (x < bx + bw + 4 && x + q.w + 4 > bx && y < by + bh + 4 && y + q.h + 4 > by) y = by + bh + 8;
      }
      for (const [tx, ty, tw, th] of taken) if (x < tx + tw + 4 && x + q.w + 4 > tx && y < ty + th + 4 && y + q.h + 4 > ty) {
        // Move clear of the last one: above it, or beside it when that would run into the menu.
        if (ty - q.h - 6 >= 66) y = ty - q.h - 6; else x = px > tx + tw / 2 ? tx + tw + 5 : tx - q.w - 5;
      }
      taken.push([x, y, q.w, q.h]);
      q.el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      q.el.style.setProperty('--stem', `${clamp(px - x, 8, q.w - 8).toFixed(1)}px`);
    }
  }

  // ---- Pointing and clicking ----
  // A finger is less exact than a mouse, so near misses count.
  const ray = new THREE.Raycaster(), at2 = new THREE.Vector2();
  const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));
  function pick(piece: Piece, x: number, y: number, slack: number) {
    if (!piece.targets) return null;
    const b = canvas.getBoundingClientRect();
    for (const [dx, dy] of slack ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 0]]) {
      ray.setFromCamera(at2.set(x + (dx * slack * 2) / b.width, y + (dy * slack * 2) / b.height), world.stage.camera);
      for (const hit of ray.intersectObjects(piece.targets, true)) {
        if (!shown(hit.object)) continue;
        let o: THREE.Object3D | null = hit.object;
        while (o && !piece.targets.includes(o)) o = o.parent;
        if (o && piece.can?.(o) !== false) return { target: o, hit };
      }
    }
    return null;
  }
  const spot = (e: { clientX: number; clientY: number }) => {
    const b = canvas.getBoundingClientRect();
    return [((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2] as const;
  };
  /** Where a ball sent to this point on screen would land. Clicking something tall means the ground in front of it. */
  function landing(piece: Piece, x: number, y: number) {
    const { origin } = world.stops[Math.round(now.at)];
    ray.setFromCamera(at2.set(x, y), world.stage.camera);
    const solid = ray.intersectObject(piece.group, true).find((h) => shown(h.object) && (h.object.castShadow || h.object.receiveShadow));
    const to = solid ? solid.point.clone().setZ(solid.point.z + 0.7) : world.under(x, y).clone();
    const [l, r, b, f] = piece.yard ?? [-Infinity, Infinity, -Infinity, Infinity];
    return to.set(clamp(to.x, origin.x + l, origin.x + r), 0, clamp(to.z, origin.z + b, origin.z + f));
  }
  let mouse: readonly [number, number] | null = null, moved = false;
  function point(piece: Piece) {
    moved = false;
    const [x, y] = mouse!, got = pick(piece, x, y, 0);
    root.style.cursor = got ? 'pointer' : '';
    piece.hover?.(got?.target ?? null, got?.hit);
    world.mark.visible = !!piece.serve && !got && !flight && y < 0.8;
    if (world.mark.visible) world.mark.position.copy(landing(piece, x, y));
  }
  function steer(e: PointerEvent) {
    const piece = here();
    if (!piece?.busy?.() || !piece.aim) return;
    const [x, y] = spot(e), { origin } = world.stops[Math.round(now.at)];
    ray.setFromCamera(at2.set(x, y), world.stage.camera);
    piece.aim(ray.ray, origin);
  }

  // Hitting the ball: it flies to where you click, takes two smaller bounces and stays there until you scroll on.
  let drop = 0, dropping = !still && !world.stops[0].piece.ball;
  function moveBall(dt: number, at: number) {
    // On arrival the ball drops in and settles while the light swings round.
    if (dropping) {
      drop += dt;
      dropping = drop < 1.6 && at < 0.01 && !flight;
      world.opening = dropping ? (1 - clamp(drop / 1.5)) ** 3 : 0;
      if (dropping) {
        const first = world.stops[0], hops = [[-0.55, 0.55, 7], [0.55, 1.05, 1.7], [1.05, 1.38, 0.6], [1.38, 1.6, 0.15]];
        const [a, b, high] = hops.find((h) => drop < h[1])!, k = (drop - a) / (b - a);
        (world.hit ??= new THREE.Vector3()).copy(first.origin).add(first.rest);
        world.hit.y = world.ball.userData.r + 4 * high * k * (1 - k);
        return;
      }
      // Let go, or the ball would stay on the first court for the whole visit.
      if (!flight) world.hit = null;
    }
    if (!flight) return;
    flight.t += dt;
    const r = world.ball.userData.r as number, hops = [[0, 0.75, 3.4], [0.75, 1.15, 1], [1.15, 1.4, 0.3]];
    const u = clamp(flight.t / 1.4), hop = hops.find(([, b]) => flight!.t < b);
    const pos = (world.hit ??= new THREE.Vector3());
    pos.lerpVectors(flight.from, flight.to, 1 - (1 - u) ** 1.6);
    pos.y = r + flight.from.y * Math.max(0, 1 - flight.t / 0.75);
    if (hop) { const k = (flight.t - hop[0]) / (hop[1] - hop[0]); pos.y += 4 * hop[2] * k * (1 - k); }
    if (u < 1) world.ball.rotation.x += dt * 9;
    if (u < 1 && Math.abs(at - flight.at) < REST) return;
    // It has settled, or the visitor scrolled on. Either way it carries on from where it is now.
    const s = world.stops[flight.at];
    s.left = pos.clone().sub(s.origin).setY(Math.max(0, pos.y - r));
    flight = world.hit = null;
  }
  function hit(to: THREE.Vector3) {
    const from = world.ball.position.clone();
    from.y = Math.max(0, from.y - world.ball.userData.r);
    flight = { from, to, t: 0, at: Math.round(now.at) };
    world.hits++;
    world.mark.visible = false;
    tags[flight.at]?.box.classList.add('used');
    pock();
  }
  function serve(piece: Piece) {
    // Anywhere on the open part of the court that isn't where the ball already is.
    let to = landing(piece, 0, -0.4);
    for (let i = 0; i < 6; i++) { to = landing(piece, Math.random() * 1.3 - 0.5, Math.random() * 0.8 - 0.55); if (to.distanceTo(world.ball.position) > 3) break; }
    hit(to);
  }

  let tapped = -1e4;
  root.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a, button')) return;
    const piece = here(), [x, y] = spot(e);
    if (!piece) return;
    const got = pick(piece, x, y, matchMedia('(pointer: coarse)').matches ? 16 : 5);
    if (got) tapped = e.timeStamp;
    if (got) { tags[Math.round(now.at)]?.box.classList.add('used'); return piece.tap?.(got.target, got.hit); }
    // The second half of a double click isn't meant for the ball.
    if (piece.ball || piece.busy?.() || y > 0.94 || e.timeStamp - tapped < 450) return;
    hit(landing(piece, x, y));
  });
  addEventListener('pointermove', (e) => {
    steer(e);
    if (e.pointerType !== 'mouse') return;
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = (e.clientY / innerHeight) * 2 - 1;
    const over = root.contains(e.target as Node) && !(e.target as HTMLElement).closest('a, button');
    if (over) { mouse = spot(e); moved = true; } else if (mouse) leave();
  }, { passive: true });
  function leave() { mouse = null; front?.hover?.(null); root.style.cursor = ''; world.mark.visible = false; }
  page.addEventListener('pointerleave', () => { if (mouse) leave(); });
  root.addEventListener('pointerdown', steer);

  // Holding an arrow key keeps the racket moving.
  const held = new Set<string>();
  addEventListener('keydown', (e) => {
    const piece = here();
    if (e.key === 'Escape' && piece?.busy?.()) return piece.stop?.();
    if (!/^Arrow(Left|Right)$/.test(e.key) || !piece?.busy?.() || !piece.nudge) return;
    e.preventDefault();
    held.add(e.key);
    piece.nudge(+held.has('ArrowRight') - +held.has('ArrowLeft'));
  });
  addEventListener('keyup', (e) => { if (held.delete(e.key)) here()?.nudge?.(+held.has('ArrowRight') - +held.has('ArrowLeft')); });
  addEventListener('blur', () => { held.clear(); front?.nudge?.(0); });

  // ---- Sleeping while the scene is off screen or the tab is hidden ----
  let ready = false, seen = true, over = false;
  const wake = () => {
    const on = ready && seen && !over && !document.hidden;
    if (on === awake && raf) return;
    awake = on;
    cancelAnimationFrame(raf);
    raf = 0;
    if (on) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(root);
  document.addEventListener('visibilitychange', wake);
  // If the graphics card drops the page and doesn't come back, show the pictures.
  const giveUp = () => {
    over = true;
    wake();
    says.forEach((el) => { el.style.opacity = ''; el.classList.remove('away'); });
    page.classList.remove('live', 'travelling');
    root.classList.remove('running', 'playing', 'leaving');
    if (seen) sections[Math.min(Math.round(now.at), sections.length - 1)].scrollIntoView({ behavior: 'instant' });
  };
  let lost = 0;
  canvas.addEventListener('webglcontextlost', () => { lost = window.setTimeout(giveUp, 2000); });
  canvas.addEventListener('webglcontextrestored', () => clearTimeout(lost));
  if (still || location.search === '?debug') Object.assign(window, { world });

  // Start once the pictures are in, so nothing pops into place.
  const begin = () => {
    if (ready) return;
    ready = true;
    // A link from another page lands in the same place as a link on this one. A reload stays where it was.
    const kind = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
    if (!single && kind !== 'reload' && kind !== 'back_forward') go(location.hash.slice(1), 'instant');
    wake();
  };
  THREE.DefaultLoadingManager.onLoad = begin;
  const pictures = data.some((d) => Object.keys(d.assets).length);
  setTimeout(begin, !pictures ? 0 : single ? 1200 : 2500);
  return world;
}
