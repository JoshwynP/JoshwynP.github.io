/**
 * Where each stop is: `s` is metres skied from the summit, `peak` is the summit its label hangs from (east, up, south).
 * The camera is worked out from those. To nudge it, py and feet set how high the peak and the skier's boots sit on screen (-1 to 1),
 * and turn swings the camera round the skier by some degrees.
 */
export interface Place { s: number; peak: [number, number, number]; py?: number; feet?: number; turn?: number }

export const hero = { look: [1250, 2990, -900] as [number, number, number], py: 0.02, feet: -0.52 };

export const stops: Record<string, Place> = {
  'magnet-forensics': { s: 300, peak: [-356.2, 3018.1, 1570.3] },
  'geotab': { s: 580, peak: [1292.5, 2814.2, 840.8] },
  'liftwerx-vr': { s: 1080, peak: [2805.8, 2951.7, -2809.1] },
  'cooperators': { s: 1410, peak: [14709.0, 3053.5, 831.8] },
  'dematic': { s: 1860, peak: [2267.4, 2700.2, -1569.4] },
  'chrysalis': { s: 2280, peak: [2164.9, 2781.7, -1642.8] },
  'clearcourse': { s: 2560, peak: [15471.9, 3039.6, -3105.1] },
  'tellme': { s: 3080, peak: [14739.1, 3056.1, 832.8] },
  'bert': { s: 3700, peak: [1305.3, 2811.2, 829.8] },
  'kernel': { s: 4000, peak: [1637.7, 2925.3, 1852.4] },
  'sw1ft-shot': { s: 4300, peak: [1275.3, 3064.0, -583.2] },
  'awards': { s: 4700, peak: [2393.0, 2757.1, 2022.0] },
  'teams': { s: 5100, peak: [802.3, 3006.8, 1022.1] },
  'waterloo': { s: 5500, peak: [9215.4, 2330.2, 367.6] },
  'contact': { s: 5900, peak: [1268.7, 3066.9, -581.4] },
};
