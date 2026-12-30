import { expect, it } from 'vitest'
import { enemyStats } from './balance'
import { FIRST_JOBS, firstJobOf, SECOND_JOBS } from './job'
import { isWalkable, type Direction, type Position } from './map'
import { findPath } from './path'
import { createRng, randomInt } from './rng'
import { choicesOf, isExitLocked, isGameOver, newGame, step, type GameState } from './state'
import { TREASURES } from './treasure'

const SEEDS = Array.from({ length: 100 }, (_, seed) => seed)
const DIRECTIONS = ['up', 'down', 'left', 'right'] as const

/** 플레이어와 적이 모두 바닥에 있고, 서로 겹치지 않고, 번호와 체력이 올바른지 */
function isValid({ map, player, enemies, areaNumber }: GameState): boolean {
  const actors = [player, ...enemies]
  const cells = new Set(actors.map(({ x, y }) => `${x},${y}`))
  const ids = new Set(enemies.map(({ id }) => id))

  return (
    cells.size === actors.length &&
    ids.size === enemies.length &&
    actors.every((actor) => isWalkable(map, actor)) &&
    player.hp >= 0 &&
    player.hp <= player.maxHp &&
    enemies.every(({ kind, hp }) => hp > 0 && hp <= enemyStats(areaNumber, kind).hp)
  )
}

/** 절반은 출구 쪽으로, 절반은 아무 방향으로나 간다. 그래야 여러 지역을 지나간다. */
it('시드 100개를 끝까지 해도 규칙이 깨지지 않고, 여러 지역과 모든 1차 직업을 거친다', () => {
  let farthestArea = 0
  const usedJobs = new Set<string>()

  for (const seed of SEEDS) {
    const rng = createRng(seed)
    let state = newGame(seed)

    for (let i = 0; i < 300 && !isGameOver(state); i++) {
      const choices = choicesOf(state)
      const choice = choices[seed % choices.length]
      if (choice) {
        state = step(state, choice)
        if (choice.type === 'promote') usedJobs.add(choice.job)
        continue
      }
      const direction =
        rng() < 0.5 ? DIRECTIONS[randomInt(rng, 0, 3)]! : directionTo(state, state.exit)

      const next = step(state, { type: 'move', direction })
      expect(isValid(next), `시드 ${seed}, ${i}번째 입력`).toBe(true)
      if (isExitLocked(state)) expect(next.areaNumber).toBe(state.areaNumber)
      state = next
    }
    farthestArea = Math.max(farthestArea, state.areaNumber)
  }
  expect(farthestArea).toBeGreaterThanOrEqual(3)
  expect(usedJobs.size).toBeGreaterThanOrEqual(FIRST_JOBS.length)
})

/** 2차 전직과 보스는 적을 많이 잡아야 만날 수 있어서, 여기서는 가까운 적부터 찾아가 싸운다. */
it.each(Object.values(SECOND_JOBS).flat())('%s까지 전직해서 끝까지 해도 규칙이 깨지지 않는다', (job) => {
  let promoted = 0

  for (const seed of SEEDS.slice(0, 6)) {
    // 끝까지 가서 보스를 만나도록 튼튼하게 시작한다.
    const game = newGame(seed)
    let state: GameState = { ...game, player: { ...game.player, hp: 60, maxHp: 60, attack: 3 } }
    const taken = new Set<string>()

    for (let i = 0; i < 800 && !isGameOver(state); i++) {
      const choices = choicesOf(state)
      const choice =
        choices.find((other) => other.type === 'promote' && [job, firstJobOf(job)].includes(other.job)) ??
        choices[i % choices.length]
      if (choice) {
        state = step(state, choice)
        if (choice.type === 'takeTreasure') taken.add(choice.treasure)
        continue
      }
      state = step(state, { type: 'move', direction: directionTo(state, nextGoal(state)) })
      expect(isValid(state), `시드 ${seed}, ${i}번째 입력`).toBe(true)
    }
    if (state.player.job === job) promoted++
    expect(state.player.treasures.every((treasure) => TREASURES.includes(treasure))).toBe(true)
    expect(taken.size, `시드 ${seed}`).toBeGreaterThan(0)
  }
  expect(promoted).toBe(6)
})

function nextGoal({ map, player, enemies, items, exit }: GameState): Position {
  const byDistance = (list: readonly Position[]) =>
    list
      .map((cell) => ({ cell, steps: findPath(map, player, cell).length }))
      .filter(({ steps }) => steps > 0)
      .toSorted((a, b) => a.steps - b.steps)[0]?.cell

  const potions = player.hp <= 4 ? items.filter(({ kind }) => kind === 'potion') : []
  const drops = items.filter(({ kind }) => kind !== 'potion')
  return byDistance(potions) ?? byDistance(drops) ?? byDistance(enemies) ?? exit
}

function directionTo({ map, player }: GameState, goal: Position): Direction {
  const next = findPath(map, player, goal)[0]!
  if (next.x !== player.x) return next.x > player.x ? 'right' : 'left'
  return next.y > player.y ? 'down' : 'up'
}
