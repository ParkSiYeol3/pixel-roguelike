// 난이도를 정하는 숫자를 모아 둔다. 값은 가상 플레이어를 돌려 보고 정했다(DEVLOG 참고).

export const PLAYER_HP = 10
export const PLAYER_ATTACK = 1

/**
 * 적은 플레이어까지 걸어서 이 칸 수 안일 때만 쫓아온다.
 * 짝수여야 한다. 서로 한 칸씩 다가오므로, 짝수면 플레이어가 먼저 때리고 홀수면 적이 먼저 때리게 된다.
 */
export const ENEMY_SIGHT = 8
export const ENEMY_COUNT = 7

export const POTION_COUNT = 2
export const POTION_HEAL = 4
export const WHETSTONE_COUNT = 1
export const WHETSTONE_ATTACK = 1

/** 지역을 지날수록 적이 강해진다. areaNumber는 1부터 센다. */
export function enemyStats(areaNumber: number): { readonly hp: number; readonly attack: number } {
  return { hp: 2 * areaNumber, attack: 1 + Math.floor((areaNumber - 1) / 4) }
}
