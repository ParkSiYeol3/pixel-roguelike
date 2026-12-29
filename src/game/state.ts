// 게임 규칙. 이 폴더(src/game)에서는 Phaser를 import하지 않는다.

import { createArea, type Actor, type Area, type Item } from './area'
import {
  CLEAR_HEAL,
  ENEMY_SIGHT,
  PLAYER_ATTACK,
  PLAYER_HP,
  POTION_HEAL,
  PROMOTION_KILLS,
  WHETSTONE_ATTACK,
} from './balance'
import { attackTargets, type Job } from './job'
import {
  distanceBetween,
  isSamePosition,
  isWalkable,
  neighborAt,
  type Direction,
  type Position,
} from './map'
import { findPath } from './path'

export type Action =
  | { readonly type: 'move'; readonly direction: Direction }
  | { readonly type: 'promote'; readonly job: Job }

/** 전직하기 전에는 job이 null이다. */
export type Player = Actor & { readonly job: Job | null }

/** enemies에는 살아 있는 적만, items에는 아직 줍지 않은 아이템만 들어 있다. */
export type GameState = Omit<Area, 'start'> & {
  readonly seed: number
  /** 몇 번째 지역인지. 1부터 센다. */
  readonly areaNumber: number
  readonly player: Player
  /** 지금까지 잡은 적의 수 */
  readonly kills: number
}

export function newGame(seed: number): GameState {
  const { start, ...area } = createArea(seed, 1)
  return {
    ...area,
    seed,
    areaNumber: 1,
    player: { ...start, hp: PLAYER_HP, attack: PLAYER_ATTACK, job: null },
    kills: 0,
  }
}

export function isGameOver(state: GameState): boolean {
  return state.player.hp <= 0
}

/** 전직할 직업을 고를 차례인지. 고를 때까지 다른 행동은 할 수 없다. */
export function canPromote({ player, kills }: GameState): boolean {
  return player.hp > 0 && player.job === null && kills >= PROMOTION_KILLS
}

/**
 * 다음 상태 = step(지금 상태, 행동)
 * 받은 상태는 고치지 않는다.
 * 할 수 없는 행동이면 턴이 지나지 않고, 받은 상태를 그대로 돌려준다.
 */
export function step(state: GameState, action: Action): GameState {
  if (isGameOver(state)) return state
  if (canPromote(state) !== (action.type === 'promote')) return state

  return action.type === 'promote'
    ? { ...state, player: { ...state.player, job: action.job } }
    : moveOrAttack(state, action.direction)
}

/** 그 방향키를 누르면 공격하게 되는 적들. 빈 배열이면 공격하지 않는다. 화면에 표시할 때도 쓴다. */
export function targetsToward(state: GameState, direction: Direction): readonly Actor[] {
  const { map, player, enemies } = state
  if (!isWalkable(map, neighborAt(player, direction))) return []
  return attackTargets(player.job, player, direction, enemies)
}

/**
 * 공격할 적이 있으면 공격하고, 없으면 움직여서 아이템을 쓴다. 그다음 적이 행동한다.
 * 출구를 밟으면 적의 차례 없이 바로 다음 지역으로 간다.
 */
function moveOrAttack(state: GameState, direction: Direction): GameState {
  const { map, player, enemies, exit } = state
  const front = neighborAt(player, direction)
  if (!isWalkable(map, front)) return state

  const targets = targetsToward(state, direction)
  if (targets.length > 0) {
    const hit = enemies.map((enemy) =>
      targets.includes(enemy) ? hurt(enemy, player.attack) : enemy,
    )
    return finishTurn(state, { ...state, enemies: hit.filter(isAlive) })
  }

  const moved = takeItems({ ...state, player: moveTo(player, front) })
  return isSamePosition(front, exit) ? enterNextArea(moved) : finishTurn(state, moved)
}

/** 적의 차례를 마치고, 이번 턴에 잡은 적을 센다. before는 플레이어가 행동하기 전의 상태다. */
function finishTurn(before: GameState, acted: GameState): GameState {
  const next = runEnemyTurn(acted)
  const kills = before.kills + before.enemies.length - next.enemies.length

  const lastEnemy = before.enemies[0]
  const isCleared = lastEnemy !== undefined && next.enemies.length === 0
  if (!isCleared || isGameOver(next)) return { ...next, kills }

  // 지역의 적을 모두 잡으면 체력을 회복하고, 적이 있던 자리에 숫돌이 떨어진다.
  return {
    ...next,
    kills,
    player: heal(next.player, CLEAR_HEAL),
    items: [...next.items, { x: lastEnemy.x, y: lastEnemy.y, kind: 'whetstone' }],
  }
}

/** 체력, 공격력, 직업, 잡은 수는 그대로 가지고 다음 지역으로 간다. */
function enterNextArea({ seed, areaNumber, theme, player, kills }: GameState): GameState {
  const next = areaNumber + 1
  const { start, ...area } = createArea(seed, next, theme)
  return { ...area, seed, areaNumber: next, player: moveTo(player, start), kills }
}

function moveTo<T extends Actor>(actor: T, { x, y }: Position): T {
  return { ...actor, x, y }
}

function hurt<T extends Actor>(actor: T, damage: number): T {
  return { ...actor, hp: Math.max(0, actor.hp - damage) }
}

function heal(player: Player, amount: number): Player {
  return { ...player, hp: Math.min(PLAYER_HP, player.hp + amount) }
}

function isAlive({ hp }: Actor): boolean {
  return hp > 0
}

/** 밟은 칸의 아이템을 바로 쓴다. 체력이 가득 차 있으면 물약은 그 자리에 남겨 둔다. */
function takeItems(state: GameState): GameState {
  const { player, items } = state
  const taken = items.filter(
    (item) => isSamePosition(item, player) && (item.kind !== 'potion' || player.hp < PLAYER_HP),
  )
  if (taken.length === 0) return state

  return {
    ...state,
    player: taken.reduce(applyItem, player),
    items: items.filter((item) => !taken.includes(item)),
  }
}

function applyItem(player: Player, item: Item): Player {
  switch (item.kind) {
    case 'potion':
      return heal(player, POTION_HEAL)
    case 'whetstone':
      return { ...player, attack: player.attack + WHETSTONE_ATTACK }
  }
}

/** 적이 차례로 행동한다. 바로 옆이면 공격하고, 가까우면 한 칸 다가오고, 멀면 가만히 있는다. */
function runEnemyTurn(state: GameState): GameState {
  const { map, enemies } = state
  let player = state.player
  const acted = [...enemies]

  enemies.forEach((enemy, i) => {
    // 확실히 먼 적은 길을 찾아 볼 필요가 없다.
    if (distanceBetween(enemy, player) > ENEMY_SIGHT) return

    const path = findPath(map, enemy, player)
    const next = path[0]

    if (!next || path.length > ENEMY_SIGHT) return
    if (path.length === 1) {
      // 기사는 여럿이 때려도 한 턴에 한 번만 다치고, 때린 적 모두에게 반격한다.
      const isKnight = player.job === 'knight'
      const isAlreadyHurt = player.hp < state.player.hp
      if (!isKnight || !isAlreadyHurt) player = hurt(player, enemy.attack)
      if (isKnight) acted[i] = hurt(enemy, player.attack)
      return
    }
    // 다른 적이 있는 칸에는 들어가지 않는다.
    if (acted.some((other) => isSamePosition(other, next))) return
    acted[i] = moveTo(enemy, next)
  })

  return { ...state, player, enemies: acted.filter(isAlive) }
}
