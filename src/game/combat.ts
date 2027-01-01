import { EXPLOSION_RANGE, STORM_RANGE } from './balance'
import { hasBlessing } from './blessing'
import { affinityOf, applyAffinity, type Element } from './element'
import type { Enemy } from './enemy'
import type { GameEvent } from './events'
import { powerOf } from './job'
import { distanceBetween, type Position } from './map'
import { hurt, isAlive, type Player } from './state'

/** 적의 체력을 깎고, 다쳤거나 쓰러진 일을 적어 둔다. element는 공격의 속성이고, 적지 않으면 무기의 속성이다. */
export function hurtEnemy(
  player: Player,
  enemy: Enemy,
  baseDamage: number,
  events: GameEvent[],
  element: Element | null = player.element,
): Enemy {
  const { id, kind, monster, x, y, maxHp } = enemy
  const affinity = affinityOf(element, enemy.element)
  const damage = applyAffinity(baseDamage, affinity)
  const wounded = hurt(enemy, damage)
  // 사신의 축복은 보스에게는 통하지 않는다.
  const isReaped =
    hasBlessing(player, 'reaper') && kind !== 'boss' && isAlive(wounded) && wounded.hp * 2 <= maxHp
  const isFrozen = hasBlessing(player, 'frost') && enemy.hp === maxHp && isAlive(wounded) && !isReaped
  const next = {
    ...wounded,
    hp: isReaped ? 0 : wounded.hp,
    isResting: isFrozen || wounded.isResting,
  }

  events.push({ type: 'enemyHurt', id, x, y, damage, affinity })
  if (isFrozen) events.push({ type: 'freeze', id, x, y })
  if (isReaped) events.push({ type: 'reap', x, y })
  if (!isAlive(next)) events.push({ type: 'enemyDeath', kind, monster, element: enemy.element, x, y })
  return next
}

/** 이번 턴에 마지막으로 쓰러진 적의 속성이 무기로 옮겨 온다. */
export function absorbElement(player: Player, events: GameEvent[]): Player {
  const fallen = events.findLast((event) => event.type === 'enemyDeath')
  if (!fallen || fallen.element === player.element) return player

  const { element, x, y } = fallen
  events.push({ type: 'absorb', element, x, y })
  return { ...player, element }
}

/** 폭풍의 축복: 공격한 적이 아닌 적 가운데 가장 가까운 하나에게 번개가 떨어진다. */
export function callStorm(
  player: Player,
  enemies: readonly Enemy[],
  targets: readonly Enemy[],
  events: GameEvent[],
): readonly Enemy[] {
  if (!hasBlessing(player, 'storm')) return enemies

  const targetIds = new Set(targets.map(({ id }) => id))
  const nearest = enemies
    .filter((enemy) => !targetIds.has(enemy.id) && distanceBetween(enemy, player) <= STORM_RANGE)
    .toSorted((a, b) => distanceBetween(a, player) - distanceBetween(b, player))[0]
  if (!nearest) return enemies

  events.push({ type: 'storm', x: nearest.x, y: nearest.y })
  const struck = hurtEnemy(player, nearest, powerOf(player), events, 'lightning')
  return enemies.map((enemy) => (enemy === nearest ? struck : enemy))
}

/** 폭발의 축복: 쓰러진 적이 터져서, 그 적의 최대 체력만큼 주변의 적이 다친다. 그래서 쓰러진 적도 이어서 터진다. */
export function explodeFallen(
  player: Player,
  enemies: readonly Enemy[],
  events: GameEvent[],
): readonly Enemy[] {
  if (!hasBlessing(player, 'explosion')) return enemies

  const current = [...enemies]
  const fallen: Enemy[] = enemies.filter((enemy) => !isAlive(enemy))
  // 도는 동안 새로 쓰러진 적이 뒤에 붙어서, 더 터질 적이 없을 때까지 이어진다.
  for (const center of fallen) {
    events.push({ type: 'explode', x: center.x, y: center.y })
    current.forEach((enemy, i) => {
      if (!isAlive(enemy) || !isInBlast(center, enemy)) return
      const burnt = hurtEnemy(player, enemy, center.maxHp, events, 'fire')
      current[i] = burnt
      if (!isAlive(burnt)) fallen.push(burnt)
    })
  }
  return current
}

/** 폭발은 대각선으로도 똑같이 퍼진다. */
function isInBlast(center: Position, { x, y }: Position): boolean {
  return Math.max(Math.abs(center.x - x), Math.abs(center.y - y)) <= EXPLOSION_RANGE
}
