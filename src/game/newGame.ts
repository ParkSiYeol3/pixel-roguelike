import { centerOf, generateDungeon } from './dungeon'
import type { GameState } from './state'

/** 시드로 던전을 만들고, 첫 번째 방 가운데에서 시작한다. */
export function newGame(seed: number): GameState {
  const { map, rooms } = generateDungeon(seed)
  // 첫 방은 겹칠 방이 없어서 항상 놓인다.
  return { map, player: centerOf(rooms[0]!) }
}
