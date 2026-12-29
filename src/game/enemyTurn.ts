import { ENEMY_SIGHT } from './balance'
import type { Enemy } from './enemy'
import type { GameEvent } from './events'
import { distanceBetween, isSamePosition } from './map'
import { findPath } from './path'
import { hurt, isAlive, moveTo, type GameState } from './state'

/** 적이 차례로 행동한다. 바로 옆이면 공격하고, 가까우면 한 칸 다가오고, 멀면 가만히 있는다. */
export function runEnemyTurn(state: GameState, events: GameEvent[]): GameState {
  const { map } = state
  let player = state.player
  const enemies = [...state.enemies]

  /** i번째 적이 한 번 행동한다. 더 행동할 수 있으면(한 칸 다가왔으면) true를 돌려준다. */
  function act(i: number, enemy: Enemy): boolean {
    // 확실히 먼 적은 길을 찾아 볼 필요가 없다.
    if (distanceBetween(enemy, player) > ENEMY_SIGHT) return false

    const path = findPath(map, enemy, player)
    const next = path[0]
    if (!next || path.length > ENEMY_SIGHT) return false

    const isResting = enemy.kind === 'ogre'

    if (path.length > 1) {
      // 다른 적이 있는 칸에는 들어가지 않는다.
      if (enemies.some((other) => isSamePosition(other, next))) return false
      enemies[i] = { ...moveTo(enemy, next), isResting }
      return true
    }

    // 기사는 여럿이 때려도 한 턴에 한 번만 다치고, 때린 적 모두에게 반격한다.
    const isKnight = player.job === 'knight'
    const isBlocked = isKnight && player.hp < state.player.hp
    const damage = isBlocked ? 0 : enemy.attack
    const attacker = { ...enemy, isResting }
    player = hurt(player, damage)
    events.push({ type: 'enemyAttack', id: enemy.id, damage })
    enemies[i] = isKnight ? hurtEnemy(attacker, player.attack, events) : attacker
    return false
  }

  state.enemies.forEach((enemy, i) => {
    if (enemy.isResting) {
      enemies[i] = { ...enemy, isResting: false }
      return
    }
    // 박쥐는 다가온 뒤에 한 번 더 행동한다. 공격은 한 턴에 한 번뿐이다.
    if (act(i, enemy) && enemy.kind === 'bat') act(i, enemies[i]!)
  })

  return { ...state, player, enemies: enemies.filter(isAlive) }
}

/** 적의 체력을 깎고, 다쳤거나 쓰러진 일을 적어 둔다. */
export function hurtEnemy(enemy: Enemy, damage: number, events: GameEvent[]): Enemy {
  const { id, kind, x, y } = enemy
  const next = hurt(enemy, damage)

  events.push({ type: 'enemyHurt', id, x, y, damage })
  if (!isAlive(next)) events.push({ type: 'enemyDeath', kind, x, y })
  return next
}
