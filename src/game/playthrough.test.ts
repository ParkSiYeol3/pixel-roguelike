import { expect, it } from 'vitest'
import { enemyStats, PLAYER_HP } from './balance'
import { JOBS } from './job'
import { isWalkable } from './map'
import { findPath } from './path'
import { createRng, randomInt } from './rng'
import { canPromote, isGameOver, newGame, step, type GameState } from './state'

const SEEDS = Array.from({ length: 100 }, (_, seed) => seed)
const DIRECTIONS = ['up', 'down', 'left', 'right'] as const

/** 플레이어와 적이 모두 바닥에 있고, 서로 겹치지 않고, 체력이 정해진 범위 안인지 */
function isValid({ map, player, enemies, areaNumber }: GameState): boolean {
  const actors = [player, ...enemies]
  const cells = new Set(actors.map(({ x, y }) => `${x},${y}`))
  const { hp: enemyHp } = enemyStats(areaNumber)

  return (
    cells.size === actors.length &&
    actors.every((actor) => isWalkable(map, actor)) &&
    player.hp >= 0 &&
    player.hp <= PLAYER_HP &&
    enemies.every(({ hp }) => hp > 0 && hp <= enemyHp)
  )
}

/** 절반은 출구 쪽으로, 절반은 아무 방향으로나 간다. 그래야 여러 지역을 지나간다. */
it('시드 100개를 끝까지 해도 규칙이 깨지지 않고, 여러 지역과 모든 직업을 거친다', () => {
  let farthestArea = 0
  const usedJobs = new Set<string>()

  for (const seed of SEEDS) {
    const rng = createRng(seed)
    let state = newGame(seed)

    for (let i = 0; i < 300 && !isGameOver(state); i++) {
      if (canPromote(state)) {
        const job = JOBS[seed % JOBS.length]!
        state = step(state, { type: 'promote', job })
        usedJobs.add(job)
      }
      const toExit = findPath(state.map, state.player, state.exit)[0]!
      const direction =
        rng() < 0.5
          ? DIRECTIONS[randomInt(rng, 0, 3)]!
          : toExit.x > state.player.x
            ? 'right'
            : toExit.x < state.player.x
              ? 'left'
              : toExit.y > state.player.y
                ? 'down'
                : 'up'

      state = step(state, { type: 'move', direction })
      expect(isValid(state), `시드 ${seed}, ${i}번째 입력`).toBe(true)
    }
    farthestArea = Math.max(farthestArea, state.areaNumber)
  }
  expect(farthestArea).toBeGreaterThanOrEqual(3)
  expect(usedJobs.size).toBe(JOBS.length)
})
