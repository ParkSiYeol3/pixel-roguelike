import type { GameMap } from '../map'
import type { Rng } from '../rng'
import { createMap, floorCells, keepLargestRegion, scatterWalls } from './region'

const WALL_CHANCE = 0.45
const SMOOTH_COUNT = 4
const MIN_FLOOR = 300

/**
 * 동굴: 벽이 울퉁불퉁하고 넓은 곳과 좁은 곳이 섞여 있다.
 * 벽을 아무렇게나 뿌린 뒤, 주변에 벽이 많은 칸은 벽으로, 적은 칸은 바닥으로 바꾸기를 되풀이한다.
 * 그러면 흩어진 점들이 뭉쳐서 동굴 모양이 된다. 너무 좁게 나오면 처음부터 다시 만든다.
 */
export function generateCave(rng: Rng): GameMap {
  while (true) {
    let map = scatterWalls(rng, WALL_CHANCE)
    for (let i = 0; i < SMOOTH_COUNT; i++) map = smooth(map)

    const cave = keepLargestRegion(map)
    if (floorCells(cave).length >= MIN_FLOOR) return cave
  }
}

/** 자신을 포함한 3 x 3칸 중 벽이 5칸 이상이면 벽이 된다. */
function smooth(map: GameMap): GameMap {
  return createMap(({ x, y }) => {
    let wallCount = 0
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (map.tiles[y + dy]?.[x + dx] !== 'floor') wallCount++
      }
    }
    return wallCount >= 5 ? 'wall' : 'floor'
  })
}
