import type { Job } from '../game/job'

export type JobInfo = {
  readonly name: string
  readonly weapon: string
  /** 카드에 쓰는 설명 */
  readonly rule: string
  /** 화면 아래에 계속 띄워 두는 짧은 설명 */
  readonly summary: string
  /** public/tiles/dungeon.png에서 몇 번째 그림인지 */
  readonly bodyTile: number
  readonly weaponTile: number
  /** 공격 범위 그림. @는 나, x는 맞는 칸이고, 오른쪽을 공격할 때의 모습이다. */
  readonly range: readonly string[]
}

export const JOB_INFO: Record<Job, JobInfo> = {
  knight: {
    name: '기사',
    weapon: '장검',
    rule: '맞으면 때린 적 모두에게 반격한다. 여럿이 때려도 한 턴에 한 번만 다친다.',
    summary: '맞으면 모두에게 반격, 한 턴에 한 번만 다침',
    bodyTile: 96,
    weaponTile: 106,
    range: ['.x..', 'x@x.', '.x..'],
  },
  lancer: {
    name: '창병',
    weapon: '창',
    rule: '두 칸 앞의 적까지 찌른다. 뒤따라오는 적이 붙기 전에 먼저 공격할 수 있다.',
    summary: '두 칸 앞의 적까지 찌름',
    bodyTile: 112,
    weaponTile: 131,
    range: ['....', '.@xx', '....'],
  },
  warrior: {
    name: '전사',
    weapon: '도끼',
    rule: '한 번 휘둘러 주변 여덟 칸의 적을 모두 때린다. 여럿에게 둘러싸일수록 강하다.',
    summary: '주변 여덟 칸의 적을 모두 때림',
    bodyTile: 87,
    weaponTile: 118,
    range: ['xxx.', 'x@x.', 'xxx.'],
  },
}

/** 전직하기 전의 모습 */
export const BEGINNER_TILE = 85
