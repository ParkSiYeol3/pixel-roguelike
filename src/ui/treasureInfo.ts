import { ELIXIR_HP, HAMMER_ATTACK, REVIVE_HP } from '../game/balance'
import type { Treasure } from '../game/treasure'

type TreasureInfo = {
  readonly name: string
  readonly summary: string
  readonly rule: string
  /** public/tiles/dungeon.png에서 몇 번째 그림인지 */
  readonly tile: number
  /** 글자의 뜻은 card.ts에 있다. */
  readonly diagram: readonly string[]
}

export const TREASURE_INFO: Record<Treasure, TreasureInfo> = {
  elixir: {
    name: '거인의 영약',
    summary: `최대 체력 +${ELIXIR_HP}`,
    rule: `최대 체력이 ${ELIXIR_HP} 늘고, 바로 체력을 모두 회복한다.`,
    tile: 127,
    diagram: ['hhhhh', 'hhhhh', '+'.repeat(ELIXIR_HP).padEnd(5, '.')],
  },
  hammer: {
    name: '전쟁 망치',
    summary: `공격력 +${HAMMER_ATTACK}`,
    rule: `공격력이 ${HAMMER_ATTACK} 오른다. 직업의 무기와 함께 쓴다.`,
    tile: 117,
    diagram: ['!'.repeat(HAMMER_ATTACK)],
  },
  staff: {
    name: '부활의 지팡이',
    summary: '한 번 되살아난다',
    rule: `쓰러지면 그 자리에서 체력 ${REVIVE_HP}로 한 번 되살아난다.`,
    tile: 130,
    diagram: ['-----', 'h'.repeat(REVIVE_HP).padEnd(5, '-')],
  },
}
