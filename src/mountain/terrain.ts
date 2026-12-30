import * as THREE from 'three';
import { CENTRE_X, loadGrey, loadMesh, type WorldInfo } from './data';
import { air, hash, light, shadow } from './glsl';

export type Shared = Record<string, THREE.IUniform>;

const vertex = /* glsl */ `
precision highp float;
in vec4 position; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uEye; uniform float uHalf, uLo, uHi;
out vec3 vP; out vec2 vUv;
void main() {
  vUv = position.xz / 2048.;
  vP = vec3((vUv.x * 2. - 1.) * uHalf + ${CENTRE_X}., mix(uLo, uHi, position.y / 65535.), (vUv.y * 2. - 1.) * uHalf);
  vec2 d = vP.xz - uEye.xz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP.x, vP.y - dot(d, d) / 12742000., vP.z, 1.);
}`;

const fragment = /* glsl */ `
${light}${air}${hash}${shadow}
in vec3 vP; in vec2 vUv; out vec4 o;
uniform vec3 uEye; uniform sampler2D uNx, uNz, uSunMap, uSkyMap, uForest, uRock, uSnow; uniform float uHalf;
float dec(float t) { t = t * 2. - 1.0039; return sign(t) * t * t; }
void main() {
  vec3 toEye = uEye - vP; float dist = length(toEye); vec3 V = toEye / dist;
  vec3 n; n.x = dec(texture(uNx, vUv).r); n.z = dec(texture(uNz, vUv).r); n.y = sqrt(max(1. - n.x * n.x - n.z * n.z, .0025));
  n = normalize(n);
  float sun = texture(uSunMap, vUv).r, open = sqrt(texture(uSkyMap, vUv).r), wood = texture(uForest, vUv).r;

  // granite, projected from three sides at three sizes
  vec3 w = pow(abs(n), vec3(5.)); w /= w.x + w.y + w.z;
  vec3 slope = vec3(0.); float rh = 0., tint = 0.;
  if (n.y < .93) {
    float amp[4] = float[4](.40, .30, .20, .10), size[4] = float[4](620., 143., 37., 9.);
    for (int i = 0; i < 4; i++) {
      float fade = 1. - smoothstep(size[i] * 9., size[i] * 45., dist); if (fade <= 0.) continue;
      vec2 a = vP.zy / size[i] + float(i) * .37, b = vP.xy / size[i] + float(i) * .71, c = vP.xz / size[i];
      vec4 x = texture(uRock, a), z = texture(uRock, b), y = texture(uRock, c);
      vec2 gx = x.rg * 2. - 1., gz = z.rg * 2. - 1., gy = y.rg * 2. - 1.;
      slope += amp[i] * fade * (vec3(0., gx.y, gx.x) * w.x + vec3(gz.x, gz.y, 0.) * w.z + vec3(gy.x, 0., gy.y) * w.y);
      rh += amp[i] * mix(.5, x.b * w.x + z.b * w.z + y.b * w.y, fade); tint += amp[i] * mix(.5, x.a * w.x + z.a * w.z + y.a * w.y, fade);
    }
  } else { rh = .5; tint = .5; }
  vec3 rn = normalize(n - (slope - n * dot(slope, n)) * 1.9);

  // snow lies where the ground is not too steep, and catches on ledges
  vec4 s1 = texture(uSnow, vP.xz / 310.), s2 = texture(uSnow, vP.xz * mat2(.8, .6, -.6, .8) / 1900.);
  float hold = n.y * .62 + rn.y * .38 + (s1.b - .5) * .20 + (s2.b - .5) * .16 - (rh - .5) * .22;
  float aa = fwidth(hold) * .7 + .018;
  float snow = smoothstep(.585 - aa, .60 + aa, hold);

  // the surface of the snow: wind ripples up close
  vec3 sn = n;
  float near = 1. - smoothstep(20., 420., dist);
  if (dist < 1500.) {
    vec2 p = vP.xz * mat2(.94, .34, -.34, .94);
    vec2 g = (texture(uSnow, p / 47.).rg - .5) * .50 * (1. - smoothstep(250., 1500., dist)) + (texture(uSnow, p / 11.3).rg - .5) * .34 * near + (texture(uSnow, p / 2.7).rg - .5) * .16 * (1. - smoothstep(6., 60., dist));
    sn = normalize(n + vec3(g.x, 0., g.y) * .85 * smoothstep(.5, .85, n.y));
  }

  float direct = sun * nearShadow(vP);
  float ns = max(dot(sn, uSun), 0.), nr = max(dot(rn, uSun), 0.) * smoothstep(-.05, .2, dot(n, uSun));
  vec3 snowLit = vec3(.93, .945, .965) * (SUN * direct * (ns * .94 + .05) / 3.1416 * 1.5 + ambient(sn, open));
  // light passing through the surface, and glints from single crystals
  float back = pow(max(dot(-V, uSun), 0.), 4.);
  snowLit += SUN * direct * back * .06;
  if (dist < 90.) {
    vec2 c = vP.xz * 26.; vec2 id = floor(c); vec3 r = vec3(h22(id), h12(id + 9.)); vec3 m = normalize(vec3(r.x - .5, .62, r.y - .5));
    float spark = pow(max(dot(m, normalize(V + uSun)), 0.), 700.) * step(.55, r.z) * smoothstep(.45, .1, length(fract(c) - .5));
    snowLit += SUN * direct * spark * 2.6 * (1. - smoothstep(30., 90., dist));
  }
  float cavity = mix(.42, 1.12, smoothstep(.22, .72, rh));
  vec3 stone = mix(vec3(.110, .108, .112), vec3(.350, .335, .318), smoothstep(.25, .75, tint)) * cavity;
  stone = mix(stone, vec3(.40, .33, .26) * cavity, .28 * smoothstep(.55, .8, s2.b));
  vec3 rockLit = stone * (SUN * direct * nr / 3.1416 * 1.55 + ambient(rn, open * cavity) * 1.05);
  vec3 c = mix(rockLit, snowLit, snow);

  // woods too far away to draw tree by tree
  float grain = texture(uSnow, vP.xz / 210.).a, g1 = texture(uSnow, vP.xz / 124.).b;
  float g2 = texture(uSnow, vP.xz * mat2(.6, .8, -.8, .6) / 2900.).b, g3 = texture(uSnow, vP.zx / 870.).b;
  float ragged = wood + (g1 - .5) * .5 + (g2 - .5) * 1.1 + (g3 - .5) * .8;
  float trees = smoothstep(.40, .56, ragged) * smoothstep(.04, .2, wood) * smoothstep(uHalf < 5000. ? 900. : 120., uHalf < 5000. ? 3200. : 900., dist) * .88;
  grain = mix(grain, g3, smoothstep(2500., 9000., dist));
  vec3 pine = vec3(.030, .045, .036) + vec3(.13, .145, .17) * smoothstep(.55, .95, grain) * .6;
  vec3 woodLit = pine * (SUN * mix(.55, 1., sun) * sun * (.35 + .65 * max(dot(n, uSun), 0.)) / 3.1416 * 1.6 + ambient(vec3(0., 1., 0.), open));
  c = mix(c, woodLit, trees);

  o = vec4(finish(throughAir(c, uEye, vP)), 1.);
}`;

export async function makeTerrain(base: string, info: WorldInfo, renderer: THREE.WebGLRenderer, shared: Shared, onPart: () => void) {
  const group = new THREE.Group();
  await Promise.all((['N', 'M', 'O'] as const).map(async (name) => {
    const m = info.mesh[name];
    const [geometry, nx, nz, sun, sky, wood] = await Promise.all([
      loadMesh(base, name, m).then((g) => (onPart(), g)),
      ...['nx', 'nz', 'sun', 'sky', 'for'].map((k) => loadGrey(`${base}${name}_${k}.webp`, renderer).then((t) => (onPart(), t))),
    ] as const) as [THREE.BufferGeometry, ...THREE.Texture[]];
    const material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment,
      uniforms: {
        ...shared, uNx: { value: nx }, uNz: { value: nz }, uSunMap: { value: sun }, uSkyMap: { value: sky }, uForest: { value: wood },
        uHalf: { value: m.h }, uLo: { value: m.lo }, uHi: { value: m.hi },
      },
      // Outer rings sit a hair further back, so the finer ground wins where they meet.
      polygonOffset: name !== 'N', polygonOffsetFactor: 1, polygonOffsetUnits: name === 'M' ? 4 : 8,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = name === 'N' ? 0 : name === 'M' ? 2 : 3;
    group.add(mesh);
  }));
  return group;
}
export const terrainParts = 18;
