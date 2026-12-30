import * as THREE from 'three';
import { drawCells } from './cells';
import { blocks } from './floorplan';

/** Shared by everything that reacts to the pointer or to a chosen block. */
export const shared = {
  uLight: { value: new THREE.Vector3() },
  uTime: { value: 0 },
  /** How much each block is picked out, and whether anything is. */
  uLit: { value: new Array(blocks.length).fill(0) as number[] },
  uAny: { value: 0 },
  uPulse: { value: 0 },
};

// Bare silicon has no pigment. Its colours come from light interfering in the thin layers on top, so
// they depend on how thick a layer is and shift as the light moves. This works the same way.
export const film = /* glsl */ `
  uniform vec3 uLight;
  vec3 interference(float path) { return 0.5 - 0.5 * cos(6.28318 * path / vec3(645.0, 545.0, 455.0)); }
`;

export function makeDie() {
  const group = new THREE.Group();
  const cells = drawCells();

  // A box without its underside.
  const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const keep: number[] = [], normals: number[] = [];
  const p = box.attributes.position, n = box.attributes.normal;
  for (let i = 0; i < p.count; i++) if (n.getZ(i) > -0.5) { keep.push(p.getX(i) + 0.5, p.getY(i) + 0.5, p.getZ(i) + 0.5); normals.push(n.getX(i), n.getY(i), n.getZ(i)); }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('aShape', new THREE.InstancedBufferAttribute(cells.shape, 4));
  geometry.setAttribute('aInfo', new THREE.InstancedBufferAttribute(cells.info, 4));
  geometry.setAttribute('aTint', new THREE.InstancedBufferAttribute(cells.tint, 1));
  geometry.instanceCount = cells.count;

  const material = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: /* glsl */ `
      attribute vec4 aShape; attribute vec4 aInfo; attribute float aTint;
      uniform float uLit[${blocks.length}]; uniform float uAny;
      varying vec3 vWorld; varying vec3 vNormal; varying vec2 vAt; varying vec2 vSize; varying float vUp;
      flat varying float vKind; flat varying float vPhase; flat varying float vTint; flat varying float vLit; flat varying float vDim; flat varying float vBlock;
      void main() {
        float lit = aInfo.w < 0.0 ? 0.0 : uLit[int(aInfo.w)];
        vec3 at = vec3(aShape.x + position.x * aShape.z, -(aShape.y + (1.0 - position.y) * aShape.w), position.z * aInfo.x);
        vAt = vec2(position.x, 1.0 - position.y) * aShape.zw; vSize = aShape.zw; vUp = position.z;
        vNormal = normal; vKind = aInfo.y; vPhase = aInfo.z; vTint = aTint; vLit = lit; vBlock = aInfo.w;
        vDim = uAny * (1.0 - lit);
        vec4 world = modelMatrix * vec4(at, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vWorld; varying vec3 vNormal; varying vec2 vAt; varying vec2 vSize; varying float vUp;
      flat varying float vKind; flat varying float vPhase; flat varying float vTint; flat varying float vLit; flat varying float vDim; flat varying float vBlock;
      uniform float uTime; uniform float uPulse;
      ${film}
      // A repeating line that fades to its average before it gets too fine to draw.
      float line(float x, float duty) {
        float w = fwidth(x), f = abs(fract(x) - 0.5) * 2.0;
        return mix(smoothstep(duty - w * 1.5, duty + w * 1.5, f), 1.0 - duty, smoothstep(0.35, 0.9, w));
      }
      void main() {
        int kind = int(vKind + 0.5);
        vec3 V = normalize(cameraPosition - vWorld), L = normalize(uLight - vWorld), H = normalize(V + L);
        // No two cells lie perfectly flat, so each catches the light a little differently.
        vec2 lean = (fract(sin(vec2(vTint * 91.7 + vSize.x * 13.1, vTint * 47.3 + vSize.y * 71.9)) * 4375.5) - 0.5) * 0.09;
        H = normalize(H + vec3(lean, 0.0));
        float path = kind == 0 ? 735.0 : kind == 1 ? 655.0 : kind == 2 ? 742.0 : kind == 3 ? 560.0 : kind == 5 ? 600.0 : 300.0;
        float colour = kind == 0 ? 0.62 : kind == 1 ? 0.9 : kind == 2 ? 0.86 : kind == 3 ? 0.5 : 0.35;
        float shine = kind == 0 ? 0.42 : kind == 1 ? 0.74 : kind == 2 ? 0.86 : kind == 3 ? 0.62 : kind == 5 ? 0.05 : 1.0;
        path += vTint * 46.0 + 26.0 * sin(vBlock * 2.4);
        path *= 1.0 - 1.7 * (1.0 - H.z);
        path += 70.0 * H.x - 40.0 * H.y;
        vec3 c = interference(path);
        c = mix(vec3(dot(c, vec3(0.3, 0.5, 0.2))), c, colour) * shine;
        if (kind == 3) c = mix(c, vec3(0.62, 0.55, 0.9) * shine, 0.45);
        if (kind == 4) {
          vec3 R = reflect(-V, normalize(vec3(lean, 1.0)));
          float room = 0.34 + 0.5 * smoothstep(-0.35, 0.75, R.y) + 0.55 * pow(max(dot(R, L), 0.0), 10.0);
          c = mix(vec3(0.62, 0.36, 0.12), vec3(1.0, 0.8, 0.5), room) * (0.55 + 0.75 * room);
        }

        // Wiring that shows up close.
        float fine = 1.0;
        if (kind == 0) fine = 0.72 + 0.4 * line(vAt.x * 5.0 + vTint * 7.0, 0.35);
        else if (kind == 1 || kind == 2) fine = 0.66 + 0.24 * line(vAt.x * 4.6, 0.3) + 0.24 * line(vAt.y * 4.6, 0.3);
        else if (kind == 3) fine = 0.85 + 0.2 * line((vSize.x > vSize.y ? vAt.y : vAt.x) * 9.0, 0.4);
        vec2 edge = min(vAt, vSize - vAt), rim = fwidth(vAt);
        float bevel = 1.0 - smoothstep(0.0, 1.0, min(edge.x / (0.035 + rim.x * 0.5), edge.y / (0.035 + rim.y * 0.5)));

        float up = step(0.5, vNormal.z);
        float gloss = pow(max(H.z, 0.0), 22.0);
        vec3 top = c * fine * (kind == 4 ? 0.78 + 0.3 * gloss : 0.38 + 0.95 * gloss) + bevel * c * 0.3 * smoothstep(0.5, 0.05, max(rim.x, rim.y));
        float side = 0.16 + 0.5 * max(dot(vNormal, L), 0.0);
        vec3 wall = mix(c, vec3(0.35, 0.36, 0.42), 0.4) * side * (0.35 + 0.65 * vUp);
        vec3 rgb = mix(wall, top, up);

        // Activity: a pulse that crosses the block in the order its cells take part.
        float run = vPhase < 0.0 ? 0.0 : exp(-9.0 * fract(uTime * 0.32 - vPhase * 0.86)) * vLit * uPulse;
        rgb *= 1.0 + vLit * 0.28;
        rgb = mix(rgb, vec3(dot(rgb, vec3(0.3, 0.5, 0.2))) * vec3(0.3, 0.32, 0.38), vDim * 0.8);
        rgb += run * (kind == 4 ? vec3(1.0, 0.75, 0.4) : vec3(0.55, 0.8, 1.0)) * mix(0.35, 0.9, up);
        gl_FragColor = vec4(rgb, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  // The silicon the cells sit on, with its cut edges.
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(100, 100, 3.2).translate(50, -50, -1.6),
    new THREE.ShaderMaterial({
      uniforms: shared,
      vertexShader: `varying vec3 vWorld; varying vec3 vNormal; varying vec3 vLocal; void main() { vNormal = normal; vLocal = position; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        varying vec3 vWorld; varying vec3 vNormal; varying vec3 vLocal;
        uniform float uAny;
        ${film}
        void main() {
          vec3 V = normalize(cameraPosition - vWorld), L = normalize(uLight - vWorld), H = normalize(V + L);
          vec3 c = interference(585.0 * (1.0 - 1.7 * (1.0 - H.z)) + 70.0 * H.x) * vec3(0.10, 0.09, 0.2) + 0.012;
          c *= 1.0 - 0.6 * uAny;
          if (vNormal.z < 0.5) c = vec3(0.5, 0.52, 0.56) * (0.25 + 0.75 * max(dot(vNormal, L), 0.0)) * (0.55 + 0.25 * vLocal.z / 3.2 + 0.2);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  group.add(slab, mesh);
  return { group, count: cells.count };
}
