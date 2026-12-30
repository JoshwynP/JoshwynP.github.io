import * as THREE from 'three';
import { CENTRE_X, loadTrees, type WorldInfo } from './data';
import { air, light } from './glsl';
import type { Shared } from './terrain';

// Each tree is a card showing one of 32 pictures: four trees, seen from eight sides.
// A picture holds sunlight in red, skylight in green and how snowy it is in blue, so one set works in sun and shade.
const place = /* glsl */ `
in vec2 position; in vec4 aPlace; in vec4 aKind;
uniform float uLo, uHi;
const float HALF = 4096.;
vec3 root() { return vec3((aPlace.x * 2. - 1.) * HALF + ${CENTRE_X}., mix(uLo, uHi, aPlace.y) - .35, (aPlace.z * 2. - 1.) * HALF); }
float tall() { return aKind.x * 255. / 6.; }
vec2 cell(float k, float view) { return vec2((mod(view, 8.) + position.x + .5) / 8., (k + 1. - position.y) / 4.); }
`;

export async function makeTrees(base: string, info: WorldInfo, picture: Promise<THREE.Texture>, shared: Shared, fewer: boolean) {
  const [{ place: where, kind }, map] = await Promise.all([loadTrees(base, info.trees), picture]);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0.5, 0, 0.5, 1, -0.5, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  g.setAttribute('aPlace', new THREE.InstancedBufferAttribute(where, 4, true));
  g.setAttribute('aKind', new THREE.InstancedBufferAttribute(kind, 4, true));
  g.instanceCount = fewer ? Math.min(info.trees, 26000) : info.trees; // nearest to the run first
  const uniforms = { ...shared, uMap: { value: map }, uLo: { value: info.lo }, uHi: { value: info.hi } };
  const mesh = new THREE.Mesh(g, new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, alphaToCoverage: true, side: THREE.DoubleSide,
    vertexShader: `precision highp float; ${place} uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uEye;
      out vec2 vA, vB; out float vMix, vSun, vFade; out vec3 vP;
      void main() {
        vec3 r = root(); vec2 to = uEye.xz - r.xz; float d = length(to); to /= d;
        float h = tall() * 1.04, k = floor(aKind.y * 255. / 64.), spin = floor(mod(aKind.y * 255., 8.));
        float view = atan(to.x, -to.y) / 6.2831853 * 8.; if (view < 0.) view += 8.;
        // the light in the pictures is fixed, so the view has to be the true one; every tree differs by size and kind instead
        float v0 = floor(view); vMix = smoothstep(.3, .7, view - v0);
        vA = cell(k, v0); vB = cell(k, v0 + 1.); vSun = aKind.z;
        vec3 side = vec3(-to.y, 0., to.x);
        vec3 p = r + side * position.x * h * .5 * (.9 + .25 * fract(aKind.y * 37.)) + vec3(0., position.y * h - .02 * h, 0.);
        vP = p; vFade = smoothstep(7., 16., d);
        gl_Position = projectionMatrix * viewMatrix * vec4(p.x, p.y - d * d / 12742000., p.z, 1.);
      }`,
    fragmentShader: `${light}${air} in vec2 vA, vB; in float vMix, vSun, vFade; in vec3 vP; out vec4 o; uniform sampler2D uMap; uniform vec3 uEye;
      void main() {
        vec4 t = mix(texture(uMap, vA), texture(uMap, vB), vMix);
        vec2 q = vA * vec2(2560.); float lod = max(0., .5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q)))));
        float a = t.a * (1. + lod * .22);
        a = clamp((a - .42) / max(fwidth(a), .0001) + .5, 0., 1.) * vFade;
        if (a < .02) discard;
        vec3 e = t.rgb / max(t.a, .05); e.rg *= e.rg; // stored as square roots
        vec3 body = mix(vec3(.80, 1.12, .78), vec3(1.), clamp(e.b * 1.6, 0., 1.));
        vec3 c = body * (SUN * vSun * e.r * .92 + (SKYLIGHT * 1.0 + BOUNCE * .35) * e.g * 1.25);
        o = vec4(finish(throughAir(c, uEye, vP)), a);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;

  // The same cards turned to face the sun, for shadows by the run.
  const near = g.clone() as THREE.InstancedBufferGeometry;
  near.instanceCount = Math.min(info.trees, 9000);
  const caster = new THREE.Mesh(near, new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, side: THREE.DoubleSide,
    vertexShader: `precision highp float; ${place} uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uSun; out vec2 vA;
      void main() { vec2 to = normalize(uSun.xz); float h = tall() * 1.04, view = atan(to.x, -to.y) / 6.2831853 * 8.;
        vA = cell(floor(aKind.y * 255. / 64.), floor(view + .5));
        vec3 p = root() + vec3(-to.y, 0., to.x) * position.x * h * .5 * (.9 + .25 * fract(aKind.y * 37.)) + vec3(0., position.y * h, 0.);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `precision highp float; in vec2 vA; out vec4 o; uniform sampler2D uMap; void main() { if (texture(uMap, vA).a < .45) discard; o = vec4(1.); }`,
  }));
  caster.frustumCulled = false;
  return { mesh, caster };
}
