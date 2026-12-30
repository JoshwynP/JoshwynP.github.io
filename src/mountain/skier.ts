import * as THREE from 'three';
import { air, light, shadow } from './glsl';
import type { Shared } from './terrain';

/** The poses in skier.bin, in order. */
export const POSES = ['glide', 'turnLeft', 'turnRight', 'stand', 'strideLeft', 'strideRight'] as const;

const pose = /* glsl */ `
in vec3 position, p1, p2, p3, p4, p5; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uW[6]; uniform float uLo, uHi;
vec3 place() { vec3 q = position * uW[0] + p1 * uW[1] + p2 * uW[2] + p3 * uW[3] + p4 * uW[4] + p5 * uW[5]; return q * 16. * (uHi - uLo) + uLo; }
`;

export async function makeSkier(base: string, shared: Shared) {
  const info = await (await fetch(`${base}skier.json`)).json() as { v: number; t: number; poses: number; lo: number; hi: number };
  const r = await fetch(`${base}skier.bin`), zipped = new Uint8Array(await r.arrayBuffer());
  const raw = zipped[0] === 0x1f && zipped[1] === 0x8b
    ? new Uint8Array(await new Response(new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : zipped;
  const { v, t } = info, g = new THREE.BufferGeometry();
  let at = 0;
  const p = new Int32Array(v * 3), n = new Uint8Array(v * 3);
  for (let k = 0; k < info.poses; k++) {
    const position = new Uint16Array(v * 3), normal = new Int8Array(v * 3), m = v * 3;
    for (let a = 0; a < 3; a++) for (let i = 0; i < v; i++) {
      const j = a * v + i;
      p[i * 3 + a] += ((raw[at + j] | (raw[at + m + j] << 8)) << 16) >> 16;
      n[i * 3 + a] += raw[at + 2 * m + j];
    }
    at += 3 * m;
    position.set(p);
    normal.set(new Int8Array(n.buffer));
    g.setAttribute(k ? `p${k}` : 'position', new THREE.BufferAttribute(position, 3, true));
    g.setAttribute(`n${k}`, new THREE.BufferAttribute(normal, 3, true));
  }
  g.setAttribute('colour', new THREE.BufferAttribute(raw.slice(at, at + v * 4), 4, true)); at += v * 4;
  g.setAttribute('gloss', new THREE.BufferAttribute(raw.slice(at, at + v), 1, true)); at += v;
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(raw.slice(at, at + t * 6).buffer), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);

  const weights = [1, 0, 0, 0, 0, 0];
  const uniforms = { ...shared, uW: { value: weights }, uLo: { value: info.lo }, uHi: { value: info.hi }, uLit: { value: 1 }, uTurn: { value: new THREE.Matrix3() } };
  const mesh = new THREE.Mesh(g, new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms,
    vertexShader: `precision highp float; ${pose} in vec3 n0, n1, n2, n3, n4, n5; in vec4 colour; in float gloss; out vec3 vP, vN; out vec4 vC; out float vG;
      void main() { vec3 q = n0 * uW[0] + n1 * uW[1] + n2 * uW[2] + n3 * uW[3] + n4 * uW[4] + n5 * uW[5];
        vN = mat3(modelMatrix) * q; vC = colour; vG = gloss; vP = (modelMatrix * vec4(place(), 1.)).xyz; 
        // drawn a touch nearer than they are, so loose snow never covers the skis
        vec4 q4 = viewMatrix * vec4(vP, 1.); gl_Position = projectionMatrix * vec4(q4.xyz * (1. - .3 / length(q4.xyz)), 1.); }`,
    fragmentShader: `${light}${air}${shadow} in vec3 vP, vN; in vec4 vC; in float vG; out vec4 o; uniform vec3 uEye; uniform float uLit;
      void main() {
        vec3 n = normalize(vN), v = normalize(uEye - vP), base = pow(vC.rgb, vec3(2.2)); float ao = vC.a;
        float sun = max(dot(n, uSun), 0.) * uLit * nearShadow(vP + n * .03);
        vec3 up = vec3(0., 1., 0.);
        // sky from above, bright snow from below
        vec3 fill = mix(vec3(.80, .86, .98) * .62, SKYLIGHT, n.y * .5 + .5) * (.35 + .65 * ao);
        vec3 c = base * (SUN * sun / 3.1416 * 1.5 + fill);
        vec3 h = normalize(v + uSun); float s = mix(12., 420., vG * vG), f = .04 + .96 * pow(1. - max(dot(n, v), 0.), 5.);
        c += SUN * sun * pow(max(dot(n, h), 0.), s) * (s + 8.) / 25. * mix(.006, .05, vG);
        vec3 r = reflect(-v, n); vec3 env = mix(vec3(.80, .86, .95) * .8, skyBase(vec3(r.x, max(r.y, 0.), r.z)), smoothstep(-.1, .15, r.y));
        c += env * f * mix(.06, .85, vG * vG) * ao;
        if (vG > .97) c += env * vec3(1., .62, .30) * .55; // mirrored goggles
        c += base * SKYLIGHT * pow(1. - max(dot(n, v), 0.), 3.) * .5 * ao;
        o = vec4(finish(throughAir(c, uEye, vP)), 1.);
      }`,
  }));
  mesh.frustumCulled = false;
  const caster = new THREE.Mesh(g, new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, side: THREE.DoubleSide,
    vertexShader: `precision highp float; ${pose} void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(place(), 1.); }`,
    fragmentShader: 'precision highp float; out vec4 o; void main() { o = vec4(1.); }',
  }));
  caster.frustumCulled = false;
  caster.matrixAutoUpdate = false;
  caster.matrix = mesh.matrix;
  return { mesh, caster, weights, lit: uniforms.uLit };
}
