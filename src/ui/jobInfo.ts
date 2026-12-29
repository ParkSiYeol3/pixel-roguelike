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
  /** 규칙을 보여 주는 칸 그림. 글자의 뜻은 card.ts에 있다. */
  readonly diagram: readonly string[]
}

export const JOB_INFO: Record<Job, JobInfo> = {
  knight: {
    name: '기사',
    weapon: '장검',
    rule: '맞으면 때린 적 모두에게 반격한다. 여럿이 때려도 한 턴에 한 번만 다친다.',
    summary: '맞으면 모두에게 반격, 한 턴에 한 번만 다침',
    bodyTile: 96,
    weaponTile: 106,
    diagram: ['.x..', 'x@x.', '.x..'],
  },
  lancer: {
    name: '창병',
    weapon: '창',
    rule: '두 칸 앞의 적까지 찌른다. 뒤따라오는 적이 붙기 전에 먼저 공격할 수 있다.',
    summary: '두 칸 앞의 적까지 찌름',
    bodyTile: 112,
    weaponTile: 131,
    diagram: ['....', '.@xx', '....'],
  },
  warrior: {
    name: '전사',
    weapon: '도끼',
    rule: '한 번 휘둘러 주변 여덟 칸의 적을 모두 때린다. 여럿에게 둘러싸일수록 강하다.',
    summary: '주변 여덟 칸의 적을 모두 때림',
    bodyTile: 87,
    weaponTile: 118,
    diagram: ['xxx.', 'x@x.', 'xxx.'],
  },
  paladin: {
    name: '성기사',
    weapon: '성검',
    rule: '적을 쓰러뜨릴 때마다 체력을 1 회복한다. 반격으로 쓰러뜨려도 회복한다.',
    summary: '쓰러뜨릴 때마다 체력 +1',
    bodyTile: 98,
    weaponTile: 107,
    diagram: ['@xx.hh'],
  },
  guardian: {
    name: '수호 기사',
    weapon: '방패',
    rule: '지역마다 처음 맞는 공격 3번을 막는다. 막으면서도 반격한다.',
    summary: '지역마다 처음 공격 3번을 막음',
    bodyTile: 97,
    weaponTile: 101,
    diagram: ['@.###'],
  },
  dragoon: {
    name: '용기병',
    weapon: '기병창',
    rule: '같은 방향으로 두 칸 이상 달린 뒤 그대로 공격하면 피해가 2배다.',
    summary: '두 칸 이상 달려가 찌르면 피해 2배',
    bodyTile: 99,
    weaponTile: 129,
    diagram: ['>>@!!'],
  },
  pikeman: {
    name: '장창병',
    weapon: '장창',
    rule: '앞 세 칸의 적을 한 번에 꿰뚫는다. 붙어 있지 않은 적에게는 피해가 절반이다.',
    summary: '세 칸을 꿰뚫음, 떨어진 적은 피해 절반',
    bodyTile: 100,
    weaponTile: 131,
    diagram: ['@x~~'],
  },
  berserker: {
    name: '광전사',
    weapon: '전투 도끼',
    rule: '체력이 4 이하면 피해가 2배다. 위험할수록 강하다.',
    summary: '체력이 4 이하면 피해 2배',
    bodyTile: 88,
    weaponTile: 118,
    diagram: ['hhhh------'],
  },
  executioner: {
    name: '처형인',
    weapon: '처형 도끼',
    rule: '적을 쓰러뜨리면 바로 한 번 더 행동하고, 다음 공격은 피해가 2배다.',
    summary: '쓰러뜨리면 한 번 더 행동, 다음 공격 2배',
    bodyTile: 111,
    weaponTile: 119,
    diagram: ['@x.@!'],
  },
}

/** 전직하기 전의 모습 */
export const BEGINNER = { name: '모험가', weapon: '맨손', bodyTile: 85 }
