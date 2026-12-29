// 게임 규칙. 이 폴더(src/game)에서는 Phaser를 import하지 않는다.

import { createArea, type Actor, type Area, type Item } from './area'
import {
  ENEMY_SIGHT,
  PLAYER_ATTACK,
  PLAYER_HP,
  POTION_HEAL,
  WHETSTONE_ATTACK,
} from './balance'
import {
  distanceBetween,
  isSamePosition,
  isWalkable,
  neighborAt,
  type Direction,
  type Position,
} from './map'
import { findPath } from './path'

export type Action = { readonly type: 'move'; readonly direction: Direction }

/** enemies에는 살아 있는 적만, items에는 아직 줍지 않은 아이템만 들어 있다. */
export type GameState = Omit<Area, 'start'> & {
  readonly seed: number
  /** 몇 번째 지역인지. 1부터 센다. */
  readonly areaNumber: number
  readonly player: Actor
}

export function newGame(seed: number): GameState {
  const { start, ...area } = createArea(seed, 1)
  return {
    ...area,
    seed,
    areaNumber: 1,
    player: { ...start, hp: PLAYER_HP, attack: PLAYER_ATTACK },
  }
}

export function isGameOver(state: GameState): boolean {
  return state.player.hp <= 0
}

/**
 * 다음 상태 = step(지금 상태, 행동)
 * 받은 상태는 고치지 않는다.
 * 가려는 칸에 적이 있으면 공격하고, 비어 있으면 움직여서 아이템을 쓴다. 그다음 적이 행동한다.
 * 출구를 밟으면 적의 차례 없이 바로 다음 지역으로 간다.
 * 벽에 막히거나 이미 쓰러졌으면 턴이 지나지 않고, 받은 상태를 그대로 돌려준다.
 */
export function step(state: GameState, action: Action): GameState {
  const target = neighborAt(state.player, action.direction)

  if (isGameOver(state) || !isWalkable(state.map, target)) return state

  const isAttack = state.enemies.some((enemy) => isSamePosition(enemy, target))
  const acted = isAttack
    ? { ...state, enemies: attackAt(state.enemies, target, state.player.attack) }
    : takeItem({ ...state, player: moveTo(state.player, target) })

  if (isSamePosition(acted.player, acted.exit)) return enterNextArea(acted)
  return runEnemyTurn(acted)
}

/** 체력과 공격력은 그대로 가지고 다음 지역으로 간다. */
function enterNextArea({ seed, areaNumber, theme, player }: GameState): GameState {
  const next = areaNumber + 1
  const { start, ...area } = createArea(seed, next, theme)
  return { ...area, seed, areaNumber: next, player: moveTo(player, start) }
}

function moveTo(actor: Actor, { x, y }: Position): Actor {
  return { ...actor, x, y }
}

/** 그 칸에 있는 적의 체력을 깎고, 체력이 다 떨어진 적은 뺀다. */
function attackAt(enemies: readonly Actor[], target: Position, attack: number): readonly Actor[] {
  return enemies
    .map((enemy) => (isSamePosition(enemy, target) ? { ...enemy, hp: enemy.hp - attack } : enemy))
    .filter((enemy) => enemy.hp > 0)
}

/** 밟은 칸의 아이템을 바로 쓴다. 체력이 가득 차 있으면 물약은 그 자리에 남겨 둔다. */
function takeItem(state: GameState): GameState {
  const item = state.items.find((other) => isSamePosition(other, state.player))
  if (!item || (item.kind === 'potion' && state.player.hp >= PLAYER_HP)) return state

  return {
    ...state,
    player: applyItem(state.player, item),
    items: state.items.filter((other) => other !== item),
  }
}

function applyItem(player: Actor, item: Item): Actor {
  switch (item.kind) {
    case 'potion':
      return { ...player, hp: Math.min(PLAYER_HP, player.hp + POTION_HEAL) }
    case 'whetstone':
      return { ...player, attack: player.attack + WHETSTONE_ATTACK }
  }
}

/** 적이 차례로 행동한다. 바로 옆이면 공격하고, 가까우면 한 칸 다가오고, 멀면 가만히 있는다. */
function runEnemyTurn(state: GameState): GameState {
  const { map, player, enemies } = state
  const moved = [...enemies]
  let hp = player.hp

  enemies.forEach((enemy, i) => {
    // 확실히 먼 적은 길을 찾아 볼 필요가 없다.
    if (distanceBetween(enemy, player) > ENEMY_SIGHT) return

    const path = findPath(map, enemy, player)
    const next = path[0]

    if (!next || path.length > ENEMY_SIGHT) return
    if (path.length === 1) {
      hp = Math.max(0, hp - enemy.attack)
      return
    }
    // 다른 적이 있는 칸에는 들어가지 않는다.
    if (moved.some((other) => isSamePosition(other, next))) return
    moved[i] = moveTo(enemy, next)
  })

  return { ...state, player: { ...player, hp }, enemies: moved }
}
