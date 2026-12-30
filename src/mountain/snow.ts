import * as THREE from 'three';
import type { Course } from './data';
import { air, light } from './glsl';
import type { Shared } from './terrain';

/** Where the skis go: long linked turns either side of the centre line. */
export const line = (s: number) => {
  const open = THREE.MathUtils.smoothstep(s, 12, 70);
  return open * (5.2 * Math.sin(s * 0.108) + 1.9 * Math.sin(s * 0.0371 + 1.1));
};
export const slant = (s: number) => (line(s + 0.5) - line(s - 0.5));
export const bend = (s: number) => (slant(s + 1) - slant(s - 1)) / 2;

/** The two tracks left in the snow. They darken what is already drawn, so they pick up the same light. */
export function makeTrack(course: Course, shared: Shared) {
  const across = [-1.25, -0.5, 0, 0.5, 1.25], step = 1.5, n = Math.floor((course.length - 2) / step);
  const position = new Float32Array(n * across.length * 3), info = new Float32Array(n * across.length * 3), index: number[] = [];
  const p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const s = i * step, c = line(s), t = slant(s);
    across.forEach((a, k) => {
      const j = (i * across.length + k) * 3, l = Math.hypot(1, t);
      course.point(s - (a * t) / l, c + a / l, 0.05, p);
      position.set([p.x, p.y, p.z], j);
      info.set([a, s, THREE.MathUtils.clamp(-bend(s) / 0.05, -1, 1)], j);
      if (i && k) { const q = i * across.length + k, w = across.length; index.push(q - w - 1, q - w, q - 1, q - 1, q - w, q); }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('info', new THREE.BufferAttribute(info, 3));
  g.setIndex(index);
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...shared, uReach: { value: 0 } }, side: THREE.DoubleSide,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor,
    vertexShader: `precision highp float; in vec3 position, info; uniform mat4 viewMatrix, projectionMatrix; out vec3 vI, vP; void main() { vI = info; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; in vec3 vI, vP; out vec4 o; uniform float uReach; uniform vec3 uEye; uniform sampler2D uSnow;
      float ski(float u, float w) { return smoothstep(w, w * .35, abs(u)); }
      void main() {
        if (vI.y > uReach) discard;
        float turn = abs(vI.z), far = length(uEye - vP), n = texture(uSnow, vP.xz / 3.1).b - .5, n2 = texture(uSnow, vP.xz / .9).b - .5;
        float u = vI.x + n * .10, w = mix(.075, .13, turn);
        // a groove for each ski, with a lit lip on one side and a shaded wall on the other
        float a = ski(u - .19, w), b = ski(u + .19, w);
        float wall = ski(u - .19 - w * .55, w * .6) + ski(u + .19 - w * .55, w * .6);
        float loose = smoothstep(1.15, .2, abs(u + vI.z * .5)) * turn * (.5 + n * 1.8 + n2 * 1.4);
        float dark = clamp((a + b) * .13 + wall * .20 + loose * .13, 0., .5);
        dark *= 1. - smoothstep(60., 420., far) * .55; dark *= smoothstep(0., 3., uReach - vI.y);
        o = vec4(mix(vec3(1.), vec3(.42, .60, .86), dark), 1.);
      }`,
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return { mesh, reach: material.uniforms.uReach };
}

/** Snow thrown up by the skis. */
export class Spray {
  readonly points: THREE.Points;
  private n = 700; private next = 0; private owed = 0;
  private position = new Float32Array(this.n * 3); private state = new Float32Array(this.n * 3); private speed = new Float32Array(this.n * 3);
  private scale: THREE.IUniform;
  constructor(shared: Shared) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.position, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('state', new THREE.BufferAttribute(this.state, 3).setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { ...shared, uScale: { value: 1 }, uLit: { value: 1 } }, transparent: true, depthWrite: false,
      vertexShader: `precision highp float; in vec3 position, state; uniform mat4 viewMatrix, projectionMatrix; uniform float uScale; out float vA, vR; out vec3 vP;
        void main() { vP = position; vA = state.x; vR = state.z; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); gl_PointSize = min(220., state.y * uScale / gl_Position.w); if (vA <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: `${light}${air} in float vA, vR; in vec3 vP; out vec4 o; uniform vec3 uEye; uniform sampler2D uSnow; uniform float uLit;
        void main() { vec2 q = gl_PointCoord - .5; float r = length(q) * 2.; float n = texture(uSnow, gl_PointCoord * .12 + vR).b;
          float a = smoothstep(1., .15, r + (n - .5) * 1.3) * vA; if (a < .004) discard;
          vec3 d = normalize(vP - uEye); float through = pow(max(dot(d, uSun), 0.), 3.);
          o = vec4(finish(vec3(.95) * (SUN * uLit * (.30 + through * .5) + SKYLIGHT * .75 + BOUNCE * .4)), a); }`,
    });
    this.scale = material.uniforms.uScale;
    this.points = new THREE.Points(g, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 12;
  }
  /** `force` 0..1; `out` points away from the inside of the turn. */
  update(dt: number, at: THREE.Vector3, forward: THREE.Vector3, out: THREE.Vector3, force: number, travel: number, height: number, fov: number) {
    this.scale.value = height / (2 * Math.tan((fov * Math.PI) / 360));
    this.owed = Math.min(this.owed + force * dt * 420, 60);
    while (this.owed >= 1) {
      this.owed--;
      const i = this.next = (this.next + 1) % this.n, r = Math.random, k = i * 3, back = (r() - 0.2) * 1.4;
      for (let a = 0; a < 3; a++) {
        const f = forward.getComponent(a), o = out.getComponent(a);
        this.position[k + a] = at.getComponent(a) - f * back + o * (0.15 + r() * 0.35) + (a === 1 ? 0.05 : 0);
        this.speed[k + a] = o * (1.5 + r() * 4.5) * force + f * travel * (0.1 + r() * 0.35) + (r() - 0.5) * 0.9 + (a === 1 ? 0.7 + r() * 2.6 * force : 0);
      }
      this.state.set([0.30 + r() * 0.35, 0.10 + r() * r() * 0.5, r()], k);
    }
    for (let i = 0; i < this.n; i++) {
      const k = i * 3;
      if (this.state[k] <= 0) continue;
      const drag = Math.exp(-dt * 1.9);
      this.speed[k] *= drag; this.speed[k + 2] *= drag; this.speed[k + 1] = this.speed[k + 1] * drag - 4.2 * dt;
      for (let a = 0; a < 3; a++) this.position[k + a] += this.speed[k + a] * dt;
      this.state[k] -= dt * 0.42; this.state[k + 1] += dt * 0.75;
    }
    (this.points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.points.geometry.attributes.state as THREE.BufferAttribute).needsUpdate = true;
  }
}
