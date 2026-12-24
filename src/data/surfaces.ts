// Every project sits on its own court. The surface sets the page colour and the ground in its scene.
export const surfaces = {
  clay: { ground: '#e4502e', ink: '#1a1023' },
  pink: { ground: '#ffa3c0', ink: '#1a1023' },
  sky: { ground: '#8cc0ff', ink: '#1a1023' },
  lilac: { ground: '#ad95fc', ink: '#1a1023' },
  grass: { ground: '#57b877', ink: '#1a1023' },
  dusk: { ground: '#3b1c4e', ink: '#ffffff' },
  bottle: { ground: '#0f3d2e', ink: '#ffffff' },
} as const;

export type SurfaceId = keyof typeof surfaces;
export const surfaceIds = Object.keys(surfaces) as [SurfaceId, ...SurfaceId[]];
export const BALL = '#e2ff3d';
