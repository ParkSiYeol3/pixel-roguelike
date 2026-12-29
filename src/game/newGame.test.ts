import { describe, expect, it } from 'vitest'
import { isSamePosition, isWalkable, type Position } from './map'
import { newGame } from './newGame'
import { createRng, randomInt } from './rng'
import { step } from './state'

const SEEDS = Array.from({ length: 300 }, (_, seed) => seed)
const DIRECTIONS = ['up', 'down', 'left', 'right'] as const

const distance = (a: Position, b: Position) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y)

describe('newGame', () => {
  it('적 한 마리가 플레이어와 떨어진 바닥 칸에 놓인다', () => {
    for (const seed of SEEDS) {
      const { map, player, enemies } = newGame(seed)

      expect(enemies).toHaveLength(1)
      expect(isWalkable(map, enemies[0]!)).toBe(true)
      expect(distance(player, enemies[0]!)).toBeGreaterThan(1)
    }
  })

  it('시드 300개에서 아무 방향으로나 200번씩 움직여도 이동 규칙이 지켜진다', () => {
    for (const seed of SEEDS) {
      const rng = createRng(seed)
      let state = newGame(seed)

      for (let i = 0; i < 200; i++) {
        const direction = DIRECTIONS[randomInt(rng, 0, 3)]!
        const next = step(state, { type: 'move', direction })
        const [before, after] = [state.enemies[0]!, next.enemies[0]!]

        const isValid =
          isWalkable(next.map, next.player) &&
          isWalkable(next.map, after) &&
          !isSamePosition(next.player, after) &&
          distance(state.player, next.player) <= 1 &&
          distance(before, after) <= 1
        expect(isValid, `시드 ${seed}, ${i}번째 입력`).toBe(true)

        state = next
      }
      // 적이 계속 쫓아오므로 200번 안에 두 칸 이내로 온다.
      expect(distance(state.player, state.enemies[0]!), `시드 ${seed}`).toBeLessThanOrEqual(2)
    }
  })
})
