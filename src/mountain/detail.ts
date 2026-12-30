import * as THREE from 'three';
import { hash } from './glsl';

/** Two tiling textures drawn once on the graphics card: fractured granite, and wind-packed snow with cloud noise. */
export function makeDetail(renderer: THREE.WebGLRenderer, size: number) {
  const make = (body: string) => {
    const target = new THREE.WebGLRenderTarget(size, size, {
      wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false,
    });
    target.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: 'in vec3 position; out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `precision highp float; in vec2 vUv; out vec4 o; ${hash}
        float vn(vec2 p, vec2 per) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
          #define AT(a) h12(mod(i + a, per))
          return mix(mix(AT(vec2(0, 0)), AT(vec2(1, 0)), f.x), mix(AT(vec2(0, 1)), AT(vec2(1, 1)), f.x), f.y); }
        float fbm(vec2 u, vec2 f, int n) { float a = .5, s = 0., t = 0.; for (int i = 0; i < n; i++) { s += a * vn(u * f + 0., f); t += a; a *= .52; f *= 2.; } return s / t; }
        /** Distance to the nearest crack between blocks, and a tilt for each block's face. */
        vec3 blocks(vec2 u, vec2 f) { vec2 p = u * f, i = floor(p), r = fract(p); float d1 = 9., d2 = 9.; vec2 id = vec2(0), rel = vec2(0);
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), c = mod(i + g, f), q = g + h22(c) * .86 + .07 - r; float d = max(abs(q.x) * 1.25, abs(q.y)) * .6 + length(q) * .4;
            if (d < d1) { d2 = d1; d1 = d; id = c; rel = q; } else if (d < d2) d2 = d; }
          vec2 t = h22(id + 7.) - .5; return vec3(d2 - d1, h12(id + 3.) + dot(rel, t) * 1.3, h12(id + 11.)); }
        ${body}
        void main() { o = pack(vUv); }`,
      depthTest: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    renderer.setRenderTarget(target);
    renderer.render(quad, new THREE.Camera());
    renderer.setRenderTarget(null);
    material.dispose();
    return target.texture;
  };
  const px = (1 / size).toFixed(8);
  return {
    // r,g: slope of the rock face, b: height, a: colour variation
    rock: make(`
      float H(vec2 u) {
        vec2 w = vec2(fbm(u, vec2(5.), 4), fbm(u + .37, vec2(5.), 4)) - .5;
        vec2 j = vec2(fbm(u, vec2(48.), 4), fbm(u + .37, vec2(48.), 4)) - .5;
        vec3 a = blocks(u + w * .03 + j * .012, vec2(11., 3.)), b = blocks(u + w * .03 + j * .012 + .21, vec2(29., 11.)), c = blocks(u + j * .01 + .57, vec2(73., 37.));
        float open = smoothstep(.42, .62, fbm(u + .13, vec2(7.), 4));
        float h = a.y * .40 + b.y * .26 + c.y * .12;
        h -= open * .26 * (1. - smoothstep(0., .07, a.x)) + (1. - open) * .09 * (1. - smoothstep(0., .10, b.x)) + .035 * (1. - smoothstep(0., .16, c.x));
        return h + fbm(u, vec2(8., 5.), 8) * .62 + abs(fbm(u + .7, vec2(13., 5.), 6) - .5) * .5; }
      vec4 pack(vec2 u) { float e = ${px}, h = H(u); vec2 g = vec2(H(u + vec2(e, 0)) - h, H(u + vec2(0, e)) - h) / e;
        float v = fbm(u + .3, vec2(4.), 7) * .6 + fbm(u, vec2(40., 5.), 4) * .4;
        return vec4(g * .02 + .5, clamp(h * .62 + .06, 0., 1.), v); }`),
    // r,g: slope of the snow surface, b: soft noise, a: speckle
    snow: make(`
      float H(vec2 u) { vec2 w = vec2(fbm(u, vec2(4.), 4), fbm(u + .61, vec2(4.), 4)) - .5;
        float r = fbm(u + w * .10, vec2(7., 19.), 5); r = pow(r, 1.6);
        return r * .8 + fbm(u + w * .05, vec2(17., 40.), 5) * .22 + fbm(u, vec2(90.), 3) * .035; }
      vec4 pack(vec2 u) { float e = ${px}, h = H(u); vec2 g = vec2(H(u + vec2(e, 0)) - h, H(u + vec2(0, e)) - h) / e;
        return vec4(g * .05 + .5, fbm(u, vec2(4.), 9), h12(floor(u * ${size}.))); }`),
  };
}
