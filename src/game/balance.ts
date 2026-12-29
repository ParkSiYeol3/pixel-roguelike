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
  }
}

/**
 * 지역에 나오는 적들. 하나씩 익힐 수 있게 박쥐는 2번째, 외눈 거인은 3번째 지역부터 나온다.
 * 이 둘은 한 마리씩만 나온다. 움직임을 읽으면 기본 적보다 상대하기 쉬워서, 늘리면 오히려 쉬워진다.
 */
export function enemyKinds(areaNumber: number): readonly EnemyKind[] {
  const special: EnemyKind[] = []
  if (areaNumber >= 2) special.push('bat')
  if (areaNumber >= 3) special.push('ogre')

  const count = Math.min(MAX_ENEMY_COUNT, FIRST_ENEMY_COUNT + Math.floor((areaNumber - 1) / 2))
  return [...special, ...Array<EnemyKind>(count - special.length).fill('grunt')]
}

/** 지역의 적을 모두 잡으면 회복하는 체력. 크면 다친 채로 다음 지역에 가는 긴장이 사라진다. */
export const CLEAR_HEAL = 1
/** 지금까지 잡은 적이 이만큼이면 1차, 2차 전직을 할 수 있다. */
export const FIRST_PROMOTION_KILLS = 7
export const SECOND_PROMOTION_KILLS = 21

/** 성기사가 적을 쓰러뜨릴 때마다 회복하는 체력 */
export const PALADIN_HEAL = 1
/** 수호 기사가 지역마다 막는 공격의 수 */
export const GUARDIAN_BLOCKS = 3
/** 용기병이 같은 방향으로 이만큼 달린 뒤 공격하면 피해가 2배다. */
export const CHARGE_STEPS = 2
/** 광전사는 체력이 이 이하면 피해가 2배다. */
export const RAGE_HP = 4
