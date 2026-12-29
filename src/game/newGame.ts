import { centerOf, generateDungeon } from './dungeon'
import type { GameState } from './state'

/** 시드로 던전을 만들고, 첫 번째 방 가운데에서 시작한다. 적은 마지막 방 가운데에 놓는다. */
export function newGame(seed: number): GameState {
  const { map, rooms } = generateDungeon(seed)

  // 방은 5개 이상 나온다(dungeon.test.ts에서 확인). 그래서 첫 방과 마지막 방은 서로 다르다.
  return {
    map,
    player: centerOf(rooms[0]!),
    enemies: [centerOf(rooms.at(-1)!)],
  }
}
