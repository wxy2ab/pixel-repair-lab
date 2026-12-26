// Loads the meshes of whoever takes part.
import type { Library, Shapes } from './kit'
import { plinths } from './plinth'
import type { RaceId } from './types'

// Only the races on the field are fetched.
const MODELS: Record<RaceId, { crease: number; load: () => Promise<{ default: unknown }> }> = {
  human: { crease: 32, load: () => import('./human.generated.json') }, swarm: { crease: 64, load: () => import('./swarm.generated.json') },
  radiant: { crease: 46, load: () => import('./radiant.generated.json') }, dark: { crease: 20, load: () => import('./dark.generated.json') }, meteor: { crease: 26, load: () => import('./meteor.generated.json') },
}
const loaded = new Map<string, Promise<Library[]>>()
export function librariesOf(races: readonly RaceId[]) {
  const kinds = [...new Set(races)].sort(), key = kinds.join()
  let all = loaded.get(key)
  if (!all) {
    all = Promise.all([import('./neutral.generated.json') as Promise<{ default: unknown }>, ...kinds.map(id => MODELS[id].load())]).then(([neutral, ...own]) => [...own.map((file, i) => ({ shapes: file.default as Shapes, crease: MODELS[kinds[i]].crease })), { shapes: neutral.default as Shapes, crease: 32 }, ...plinths()])
    // A failed download may work the next time.
    all.catch(() => loaded.delete(key))
    loaded.set(key, all)
  }
  return all
}
