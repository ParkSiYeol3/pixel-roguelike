import { centerOf, generateDungeon } from './dungeon'
import { ENEMY_HP, PLAYER_HP, type GameState } from './state'

/** 시드로 던전을 만들고, 첫 번째 방 가운데에서 시작한다. 나머지 방 가운데마다 적을 한 마리씩 놓는다. */
export function newGame(seed: number): GameState {
  const { map, rooms } = generateDungeon(seed)
  const [startRoom, ...enemyRooms] = rooms

  return {
    map,
    // 첫 방은 겹칠 방이 없어서 항상 놓인다.
    player: { ...centerOf(startRoom!), hp: PLAYER_HP },
    enemies: enemyRooms.map((room) => ({ ...centerOf(room), hp: ENEMY_HP })),
  }
}
