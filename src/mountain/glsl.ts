// Shared by everything in the scene, so the ground, trees, skier and sky all sit in the same light and air.
export const light = /* glsl */ `
precision highp float;
precision highp sampler2D;
uniform vec3 uSun;
const vec3 SUN = vec3(1.0, .905, .765) * 4.3;
const vec3 SKYLIGHT = vec3(.36, .56, .98) * .92;
const vec3 BOUNCE = vec3(1.0, .95, .90) * .36;
vec3 ambient(vec3 n, float open) {
  float up = n.y * .5 + .5;
  return SKYLIGHT * (.30 + .70 * up) * open + BOUNCE * (1. - .72 * up) * (.35 + .65 * open);
}
vec3 finish(vec3 c) {
  c *= .60;
  c = (c * (2.51 * c + .03)) / (c * (2.36 * c + .56) + .16);
  c = clamp(c, 0., 1.);
  return pow(c, vec3(1. / 2.2));
}
`;

export const air = /* glsl */ `
vec3 skyBase(vec3 d) {
  float h = max(d.y, 0.);
  float s = max(dot(d, uSun), 0.);
  vec3 c = mix(vec3(.075, .215, .56), vec3(.30, .52, .90), exp(-h * 4.2));
  c = mix(c, vec3(.74, .85, .97), exp(-h * 15.) * .82);
  c += vec3(1., .80, .55) * (.16 * pow(s, 6.) + .45 * pow(s, 60.)) * (.35 + .65 * exp(-h * 3.));
  return c * 1.32;
}
/** Light lost and gained between the camera and a point. */
vec3 throughAir(vec3 c, vec3 eye, vec3 p) {
  vec3 v = p - eye; float dist = length(v); vec3 d = v / dist;
  float dy = v.y;
  // haze that thins out with height, integrated along the ray
  float a = exp(-(eye.y - 1500.) / 2100.);
  float k = dy / 2100.;
  float haze = dist * a * (abs(k) > 1e-3 ? (1. - exp(-k)) / k : 1.) / 52000.;
  // mist lying in the far valleys
  float m0 = exp(-max(p.y - 1080., 0.) / 190.);
  float mist = m0 * smoothstep(5000., 19000., dist) * 1.5;
  vec3 ext = exp(-haze * vec3(.72, 1.0, 1.45));
  float s = max(dot(d, uSun), 0.);
  vec3 glow = vec3(.50, .69, 1.0) * 1.02 + vec3(1., .78, .5) * .34 * pow(s, 5.);
  vec3 o = c * ext + glow * (1. - ext);
  return mix(o, vec3(.80, .88, 1.) * 1.12 + vec3(1., .8, .55) * .22 * pow(s, 4.), 1. - exp(-mist));
}
`;

export const hash = /* glsl */ `
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
`;

/** Crisp shadows close to the camera, from the skier and the trees beside the run. */
export const shadow = /* glsl */ `
uniform sampler2D uShadow; uniform mat4 uShadowMatrix; uniform float uShadowOn;
float nearShadow(vec3 p) {
  vec4 q = uShadowMatrix * vec4(p, 1.);
  vec3 u = q.xyz * .5 + .5;
  if (uShadowOn < .5 || u.x < .01 || u.y < .01 || u.x > .99 || u.y > .99 || u.z > 1.) return 1.;
  float z = u.z - .0009, t = 0.; const float S = 1. / 2048.;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
    t += step(z, texture(uShadow, u.xy + vec2(i, j) * S * 1.25).r);
  }
  float edge = smoothstep(0., .08, min(min(u.x, 1. - u.x), min(u.y, 1. - u.y)));
  return mix(1., t / 9., edge);
}
`;
