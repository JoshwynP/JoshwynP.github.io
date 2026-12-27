import { getCollection } from 'astro:content';

/** The projects in the order they happened. Work from a job has a page too, but it belongs to the Jobs story. */
export async function projectsInOrder() {
  return (await getCollection('projects', (p) => !p.data.job)).sort((a, b) => a.data.order - b.data.order);
}
export async function jobPages() {
  return (await getCollection('projects', (p) => p.data.job)).sort((a, b) => a.data.order - b.data.order);
}
