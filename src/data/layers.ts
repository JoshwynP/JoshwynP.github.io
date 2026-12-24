// Projects are grouped by how close to the hardware they are, top to bottom.
// Every project names one of these ids, which decides its colour and position.
export const layers = [
  { id: 'screen', name: 'Screen', bg: '#ffffff', ink: '#101418' },
  { id: 'data', name: 'Data', bg: '#dce8ff', ink: '#101418' },
  { id: 'engine', name: 'Engine', bg: '#2c62d6', ink: '#ffffff' },
  { id: 'kernel', name: 'Kernel', bg: '#1c3f94', ink: '#ffffff' },
  { id: 'logic', name: 'Logic', bg: '#14204a', ink: '#ffffff' },
  { id: 'chip', name: 'Chip', bg: '#0b0f12', ink: '#ffffff' },
  { id: 'world', name: 'On site', bg: '#cbeaf5', ink: '#101418' },
] as const;

export type LayerId = (typeof layers)[number]['id'];
export const layerIds = layers.map((l) => l.id) as [LayerId, ...LayerId[]];
export const layerOf = (id: LayerId) => layers.find((l) => l.id === id)!;
