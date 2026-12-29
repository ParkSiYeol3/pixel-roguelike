import type { GameMap } from '../map'
import type { Rng } from '../rng'
import { keepLargestRegion, scatterWalls } from './region'

const TREE_CHANCE = 0.2

/** 숲: 트인 땅에 나무가 흩어져 있다. 숨을 곳이 적어서 여러 적에게 둘러싸이기 쉽다. */
export function generateForest(rng: Rng): GameMap {
  return keepLargestRegion(scatterWalls(rng, TREE_CHANCE))
}
