import type { EnemyKind } from './enemy'

// 난이도를 정하는 숫자를 모아 둔다. 값은 가상 플레이어를 돌려 보고 정했다(DEVLOG 참고).

export const PLAYER_HP = 10
export const PLAYER_ATTACK = 1

/**
 * 적은 플레이어까지 걸어서 이 칸 수 안일 때만 쫓아온다.
 * 짝수여야 한다. 서로 한 칸씩 다가오므로, 짝수면 플레이어가 먼저 때리고 홀수면 적이 먼저 때리게 된다.
 */
export const ENEMY_SIGHT = 10

/** 첫 지역에 나오는 적의 수. 두 지역마다 하나씩, 정해진 수까지 늘어난다. */
export const FIRST_ENEMY_COUNT = 7
export const MAX_ENEMY_COUNT = 10

/** 이만큼의 지역마다 보스가 문을 지킨다. */
export const BOSS_EVERY = 3
/** 보스가 있는 지역에 함께 나오는 기본 적의 수 */
export const BOSS_GUARD_COUNT = 6
/** 체력이 절반이 된 보스가 부르는 부하의 수 */
export const BOSS_SUMMON_COUNT = 2
/** 보스는 벽을 부수고 오므로, 걸어가는 거리가 아니라 벽이 없다고 할 때의 거리로 알아챈다. */
export const BOSS_SIGHT = 8
/** 거미줄을 던지고 돌진하는 거리(칸) */
export const BOSS_WEB_RANGE = 5
export const BOSS_CHARGE_RANGE = 6

export const POTION_COUNT = 2
export const POTION_HEAL = 4
/** 숫돌은 지역의 마지막 적이 떨어뜨린다. 바닥에 두면 싸우지 않고 줍기만 해도 똑같이 강해진다. */
export const WHETSTONE_ATTACK = 1

/** 지역을 지날수록 적이 강해진다. areaNumber는 1부터 센다. */
export function enemyStats(
  areaNumber: number,
  kind: EnemyKind,
): { readonly hp: number; readonly attack: number } {
  const attack = 1 + Math.floor((areaNumber - 1) / 3)

  switch (kind) {
    case 'grunt':
      return { hp: 2 * areaNumber, attack }
    case 'bat':
      return { hp: areaNumber, attack }
    case 'ogre':
      return { hp: 3 * areaNumber, attack: attack + 1 }
    case 'boss':
      return { hp: 9 * areaNumber, attack: attack + 3 }
  }
}

export function isBossArea(areaNumber: number): boolean {
  return areaNumber % BOSS_EVERY === 0
}

/**
 * 지역에 나오는 적들. 하나씩 익힐 수 있게 박쥐는 2번째, 보스는 3번째, 외눈 거인은 4번째 지역부터 나온다.
 * 박쥐와 외눈 거인은 한 마리씩만 나온다. 움직임을 읽으면 기본 적보다 상대하기 쉬워서, 늘리면 오히려 쉬워진다.
 */
export function enemyKinds(areaNumber: number): readonly EnemyKind[] {
  if (isBossArea(areaNumber)) return ['boss', ...Array<EnemyKind>(BOSS_GUARD_COUNT).fill('grunt')]

  const special: EnemyKind[] = []
  if (areaNumber >= 2) special.push('bat')
  if (areaNumber >= 4) special.push('ogre')

  const count = Math.min(MAX_ENEMY_COUNT, FIRST_ENEMY_COUNT + Math.floor((areaNumber - 1) / 2))
  return [...special, ...Array<EnemyKind>(count - special.length).fill('grunt')]
}

/** 지역의 적을 모두 잡으면 회복하는 체력. 크면 다친 채로 다음 지역에 가는 긴장이 사라진다. */
export const CLEAR_HEAL = 1
/** 지금까지 잡은 적이 이만큼이면 1차, 2차 전직을 할 수 있다. */
export const FIRST_PROMOTION_KILLS = 7
export const SECOND_PROMOTION_KILLS = 18

/** 성기사가 적을 쓰러뜨릴 때마다 회복하는 체력 */
export const PALADIN_HEAL = 1
/** 수호 기사가 지역마다 막는 공격의 수 */
export const GUARDIAN_BLOCKS = 3
/** 용기병이 같은 방향으로 이만큼 달린 뒤 공격하면 피해가 2배다. */
export const CHARGE_STEPS = 2
/** 광전사는 체력이 이 이하면 피해가 2배다. */
export const RAGE_HP = 4

/** 거인의 영약으로 늘어나는 최대 체력 */
export const ELIXIR_HP = 3
/** 전쟁 망치로 오르는 공격력. 숫돌보다 커야 보스를 잡은 보람이 있다. */
export const HAMMER_ATTACK = 3
/** 부활의 지팡이로 되살아날 때의 체력 */
export const REVIVE_HP = 4
