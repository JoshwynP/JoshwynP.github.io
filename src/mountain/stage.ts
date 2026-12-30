import * as THREE from 'three';
import { Course, type WorldInfo } from './data';
import { makeDetail } from './detail';
import { makeSky } from './sky';
import { makeTerrain, terrainParts, type Shared } from './terrain';
import { makeTrees } from './trees';

export interface Quality { small: boolean; pixels: number }

/** The mountain: ground, sky, trees and light. What moves on it is added by run.ts. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 1, 1.2, 140000);
  readonly casters = new THREE.Scene();
  readonly shared: Shared;
  course!: Course;
  info!: WorldInfo;
  private shadowCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1600);
  private shadowTarget: THREE.WebGLRenderTarget;

  constructor(canvas: HTMLCanvasElement, private quality: Quality) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // shaders do their own finishing
    this.renderer.info.autoReset = false;
    const depth = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType);
    this.shadowTarget = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: depth, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    const detail = makeDetail(this.renderer, quality.small ? 512 : 1024);
    this.shared = {
      uSun: { value: new THREE.Vector3() }, uEye: { value: new THREE.Vector3() }, uTime: { value: 0 },
      uRock: { value: detail.rock }, uSnow: { value: detail.snow },
      uShadow: { value: depth }, uShadowMatrix: { value: new THREE.Matrix4() }, uShadowOn: { value: 1 },
    };
  }

  async load(base: string, onProgress: (p: number) => void) {
    this.info = await (await fetch(`${base}world.json`)).json();
    const sets = this.quality.small ? `${base}small/` : base;
    if (this.quality.small) this.info.mesh = await (await fetch(`${sets}mesh.json`)).json();
    this.shared.uSun.value.fromArray(this.info.sun);
    let done = 0;
    const part = () => onProgress(++done / (terrainParts + 2));
    const pines = new THREE.TextureLoader().loadAsync(`${sets}pines.webp`).then((t) => {
      t.flipY = false; t.premultiplyAlpha = true; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace;
      return t;
    });
    const [terrain, trees, course] = await Promise.all([
      makeTerrain(sets, this.info, this.renderer, this.shared, part),
      makeTrees(base, this.info, pines, this.shared, this.quality.small).then((t) => (part(), t)),
      Course.load(base, this.info).then((c) => (part(), c)),
    ]);
    this.course = course;
    this.scene.add(terrain, trees.mesh, makeSky(this.shared));
    this.casters.add(trees.caster);
  }

  resize(w: number, h: number, ratio = this.quality.pixels) {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, ratio));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Point the shadow window at what the camera is following. */
  private shadows(focus: THREE.Vector3, reach: number) {
    const c = this.shadowCamera, sun = this.shared.uSun.value as THREE.Vector3, size = (reach * 2) / 2048;
    c.left = c.bottom = -reach; c.right = c.top = reach;
    c.position.copy(focus).addScaledVector(sun, 800);
    c.lookAt(focus);
    c.updateMatrixWorld();
    // Move in whole texels, so edges don't crawl.
    const p = c.position.clone().applyQuaternion(c.quaternion.clone().invert());
    const e = new THREE.Vector3(Math.round(p.x / size) * size - p.x, Math.round(p.y / size) * size - p.y, 0).applyQuaternion(c.quaternion);
    c.position.add(e);
    c.updateMatrixWorld();
    c.updateProjectionMatrix();
    this.shared.uShadowMatrix.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    this.renderer.setRenderTarget(this.shadowTarget);
    this.renderer.clear();
    this.renderer.render(this.casters, c);
    this.renderer.setRenderTarget(null);
  }

  render(focus: THREE.Vector3, reach = 130) {
    this.renderer.info.reset();
    this.shared.uShadowOn.value = 1;
    this.shadows(focus, reach);
    (this.shared.uEye.value as THREE.Vector3).copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);
  }
}

