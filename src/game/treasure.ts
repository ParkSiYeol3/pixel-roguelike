/**
 * 보스의 상자에서 하나를 고르는 보물. 여러 번 고르면 그만큼 겹친다.
 * elixir(거인의 영약): 최대 체력이 늘고, 체력을 모두 회복한다.
 * hammer(전쟁 망치): 공격력이 오른다.
 * staff(부활의 지팡이): 쓰러지면 한 번 되살아난다.
 */
export const TREASURES = ['elixir', 'hammer', 'staff'] as const
export type Treasure = (typeof TREASURES)[number]
