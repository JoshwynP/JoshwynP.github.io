import { getCollection } from 'astro:content';
import { layerIds } from './layers';

/** Every project, from the top of the stack to the bottom. */
export async function projectsByLayer() {
  const all = await getCollection('projects');
  return all.sort((a, b) => layerIds.indexOf(a.data.layer) - layerIds.indexOf(b.data.layer) || a.data.order - b.data.order);
}
