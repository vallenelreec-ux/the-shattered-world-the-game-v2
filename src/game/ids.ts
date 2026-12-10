/**
 * Session-wide unique id generator for world entities.
 *
 * The 3D world is rebuilt from a fixed seed, so resetting the counter before
 * generation (see `IslandEngine.initScene`) makes the ids deterministic for a
 * given build: `tree-1`, `enemy-4`, ... stay the same between reloads.
 */
let counter = 0;

export function makeId(prefix: string): string {
  counter += 1;
  return `${prefix}-${counter}`;
}

export function resetIdCounter(): void {
  counter = 0;
}
