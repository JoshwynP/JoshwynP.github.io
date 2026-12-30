import * as THREE from 'three';
import { air, light } from './glsl';
import type { Shared } from './terrain';

export function makeSky(shared: Shared) {
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...shared, uInverse: { value: new THREE.Matrix4() } },
    vertexShader: `precision highp float; in vec3 position; uniform mat4 uInverse; out vec3 vD;
      void main() { gl_Position = vec4(position.xy, .99999, 1.); vec4 q = uInverse * vec4(position.xy, 1., 1.); vD = q.xyz; }`,
    fragmentShader: `${light}${air} in vec3 vD; out vec4 o; uniform sampler2D uSnow; uniform float uTime;
      void main() {
        vec3 d = normalize(vD), c = skyBase(d);
        float s = max(dot(d, uSun), 0.);
        // high, thin cloud
        if (d.y > .004) {
          vec2 p = d.xz / (d.y + .10);
          vec2 w = texture(uSnow, p * .045 + uTime * .0004).bb - .5; w.y = texture(uSnow, p * .045 + .37).b - .5;
          vec2 q = mat2(.86, .5, -.5, .86) * p;
          float a = texture(uSnow, q * vec2(.055, .16) + w * .22 + uTime * .0007).b;
          float b = texture(uSnow, q * vec2(.21, .62) + w * .5 + uTime * .0011).b;
          float k = texture(uSnow, p * .021 + .13).b;
          float cover = smoothstep(.56, .90, a * .72 + b * .28 + (k - .5) * .95);
          cover *= smoothstep(.0, .10, d.y) * .55;
          vec3 lit = vec3(1., .985, .97) * 1.55 + vec3(1., .85, .62) * .9 * pow(s, 8.);
          c = mix(c, lit, cover);
        }
        c += vec3(1., .93, .82) * (smoothstep(.99985, .99997, s) * 30. + .9 * pow(s, 900.) + .28 * pow(s, 90.));
        o = vec4(finish(c), 1.);
      }`,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  mesh.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  const m = new THREE.Matrix4();
  mesh.onBeforeRender = (_r, _s, camera) => {
    const c = camera as THREE.PerspectiveCamera;
    m.extractRotation(c.matrixWorld);
    material.uniforms.uInverse.value.multiplyMatrices(m, c.projectionMatrixInverse);
    material.uniformsNeedUpdate = true;
  };
  return mesh;
}
