// The renderer, the sun and the camera. Everything is framed from screen positions,
// so the same scene fits a wide monitor and a phone.
import * as THREE from 'three';
import { BALL, surfaces } from '../data/surfaces';
import { INK, clamp, mix, mesh, solid } from './kit';

const FOV = 26;
const RAD = Math.PI / 180;

export interface Shot {
  /** Camera angle above the ground, in degrees. */
  pitch: number;
  /** Half the width and height of what has to fit in the picture. */
  w: number;
  h: number;
  /** Height of the point the camera looks at. */
  lift?: number;
  /** Where that point sits on screen (-1 to 1) and how much of the screen it may fill. */
  wide: { x: number; y: number; fw: number; fh: number };
  /** A phone can also have its own w and h, for scenes that rearrange themselves. */
  tall: { x: number; y: number; fw: number; fh: number; w?: number; h?: number };
  /** Direction the light comes from (0 is behind the scene, negative is left) and its height. */
  sun?: [number, number];
  /** Where the painted name starts, where its last line sits and how wide it is, in the same screen units. */
  title?: { wide: Place; tall: Place };
  /** Lets the scene stand in front of the name. Otherwise the name shrinks until it fits beside it. */
  front?: boolean;
  /** On a phone, how far the scene may run down over the painted name. */
  overlap?: number;
  /** Where the ball waits, unless the scene moves it itself. On a phone the height counts from the top of the name. */
  ball?: { wide: [number, number]; tall: [number, number] };
}
export interface Place { x: number; y: number; w: number }
export interface View {
  x: number; y: number; z: number;
  dist: number; pitch: number; yaw: number;
  sx: number; sy: number;
  sunTurn: number; sunRise: number;
}
export const blend = (a: View, b: View, t: number) =>
  Object.fromEntries(Object.keys(a).map((k) => [k, mix(a[k as keyof View], b[k as keyof View], t)])) as unknown as View;

export class Stage {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(FOV, 1, 1, 400);
  width = 0;
  height = 0;
  private sun = new THREE.DirectionalLight('#fff8ec', 3.1);
  private sky = new THREE.HemisphereLight('#ffffff', '#ffffff', 1.5);
  private shade: THREE.Mesh;
  private slow = 0;
  private ratio = 1;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setClearColor(surfaces.bottle.ground);
    this.ratio = Math.min(devicePixelRatio || 1, 2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(matchMedia('(max-width: 760px)').matches ? 1536 : 3072);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 2;
    this.shade = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2),
      new THREE.ShadowMaterial({ color: '#2a0638', opacity: 0.5 }),
    );
    this.shade.receiveShadow = true;
    this.scene.add(this.sun, this.sun.target, this.sky, this.shade);
  }

  get aspect() { return this.width / this.height; }
  get isTall() { return this.aspect < 0.95; }

  /** Returns true when the size changed and the layout has to be worked out again. */
  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (w === this.width && h === this.height) return false;
    this.width = w;
    this.height = h;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    return true;
  }

  /** The resting camera for a shot, centred on the origin. */
  view(shot: Shot): View {
    const f = this.isTall ? shot.tall : shot.wide;
    const v = Math.tan((FOV / 2) * RAD), u = v * this.aspect;
    const [sunTurn, sunRise] = shot.sun ?? [-60, 38];
    return {
      x: 0, y: shot.lift ?? 0, z: 0, yaw: 0, pitch: shot.pitch, sx: f.x, sy: f.y, sunTurn, sunRise,
      dist: Math.max(((this.isTall && shot.tall.w) || shot.w) / (u * f.fw), ((this.isTall && shot.tall.h) || shot.h) / (v * f.fh)),
    };
  }

  look(v: View) {
    const a = v.pitch * RAD, b = v.yaw * RAD, c = this.camera;
    c.position.set(v.x + Math.sin(b) * Math.cos(a) * v.dist, v.y + Math.sin(a) * v.dist, v.z + Math.cos(b) * Math.cos(a) * v.dist);
    c.lookAt(v.x, v.y, v.z);
    c.setViewOffset(this.width, this.height, (-v.sx * this.width) / 2, (v.sy * this.height) / 2, this.width, this.height);
    c.updateMatrixWorld();

    // The light follows the camera, moving in whole shadow pixels so edges don't shimmer.
    const s = this.sun.shadow, half = v.dist * 0.5, step = (half * 2) / s.mapSize.x;
    const t = v.sunTurn * RAD, r = v.sunRise * RAD;
    const tx = Math.round(v.x / step) * step, tz = Math.round(v.z / step) * step;
    this.sun.target.position.set(tx, 0, tz);
    this.sun.position.set(tx + Math.sin(t) * Math.cos(r) * 60, Math.sin(r) * 60, tz - Math.cos(t) * Math.cos(r) * 60);
    this.shade.position.set(tx, 0, tz);
    if (Math.abs(s.camera.right - half) > 0.01) {
      Object.assign(s.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 130 });
      s.camera.updateProjectionMatrix();
    }
  }

  /** The point on the ground under a screen position, for a given view. */
  ground(v: View, nx: number, ny: number) {
    this.look(v);
    const p = new THREE.Vector3(nx, ny, 0.5).unproject(this.camera), o = this.camera.position;
    const d = p.sub(o);
    return new THREE.Vector3().copy(o).addScaledVector(d, -o.y / Math.min(d.y, -1e-4));
  }

  /** Light bouncing off the ground tints the shaded sides of things. */
  bounce(c: THREE.Color) { this.sky.groundColor.copy(c); }

  render(dt: number) {
    this.renderer.render(this.scene, this.camera);
    // Drop the resolution a step if the device can't keep up.
    this.slow = clamp(this.slow + (dt > 0.03 ? 1 : -2), 0, 60);
    if (this.slow === 60 && this.ratio > 1) {
      this.slow = 0;
      this.ratio = Math.max(1, this.ratio - 0.5);
      this.renderer.setPixelRatio(this.ratio);
      this.renderer.setSize(this.width, this.height, false);
    }
  }
}

/** Optic yellow, with the seam. */
export function makeBall(r = 0.34) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(r, 40, 28), solid(BALL, { roughness: 0.95 })));
  class Seam extends THREE.Curve<THREE.Vector3> {
    getPoint(t: number, out = new THREE.Vector3()) {
      const a = t * Math.PI * 2, A = 0.75, B = 0.25, C = 2 * Math.sqrt(A * B);
      return out.set(A * Math.cos(a) + B * Math.cos(3 * a), A * Math.sin(a) - B * Math.sin(3 * a), C * Math.sin(2 * a)).setLength(r * 0.992);
    }
  }
  const seam = mesh(new THREE.TubeGeometry(new Seam(), 90, r * 0.05, 6, true), solid('#ffffff', { roughness: 0.9 }));
  seam.castShadow = false;
  g.add(seam);
  g.userData.r = r;
  return g;
}
export { INK };
