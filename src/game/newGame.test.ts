import { describe, expect, it } from 'vitest'
import { isWalkable } from './map'
import { newGame } from './newGame'
import { createRng, randomInt } from './rng'
import { ENEMY_HP, isGameOver, PLAYER_HP, step, type GameState } from './state'

const SEEDS = Array.from({ length: 300 }, (_, seed) => seed)
const DIRECTIONS = ['up', 'down', 'left', 'right'] as const

/** 플레이어와 적이 모두 바닥에 있고, 서로 겹치지 않는지 */
function isValidPlacement({ map, player, enemies }: GameState): boolean {
  const actors = [player, ...enemies]
  const cells = new Set(actors.map(({ x, y }) => `${x},${y}`))
  return cells.size === actors.length && actors.every((actor) => isWalkable(map, actor))
}

describe('newGame', () => {
  it('첫 방을 뺀 방마다 적이 한 마리씩 있고, 모두 체력이 가득 차 있다', () => {
    for (const seed of SEEDS) {
      const state = newGame(seed)

      expect(isValidPlacement(state)).toBe(true)
      expect(state.player.hp).toBe(PLAYER_HP)
      expect(state.enemies.length).toBeGreaterThanOrEqual(4)
      expect(state.enemies.every((enemy) => enemy.hp === ENEMY_HP)).toBe(true)
    }
  })

  it('아무 방향으로나 움직여도 겹치거나 벽에 들어가지 않고, 체력과 적의 수가 늘지 않는다', () => {
    for (const seed of SEEDS) {
      const rng = createRng(seed)
      let state = newGame(seed)

      for (let i = 0; i < 100 && !isGameOver(state); i++) {
        const next = step(state, { type: 'move', direction: DIRECTIONS[randomInt(rng, 0, 3)]! })

        const isValid =
          isValidPlacement(next) &&
          next.player.hp >= 0 &&
          next.player.hp <= state.player.hp &&
          next.enemies.length <= state.enemies.length &&
          next.enemies.every((enemy) => enemy.hp > 0)
        expect(isValid, `시드 ${seed}, ${i}번째 입력`).toBe(true)

        state = next
      }
    }
  })
})
