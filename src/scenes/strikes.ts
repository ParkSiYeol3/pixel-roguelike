import type { Job } from '../game/job'
import type { Direction } from '../game/map'

/**
 * 직업마다 다른 공격의 모양.
 * punch: 주먹, sweep: 앞을 베는 초승달, thrust: 앞으로 뻗는 창, spin: 한 바퀴 도는 도끼
 */
export type Strike = {
  readonly shape: 'punch' | 'sweep' | 'thrust' | 'spin'
  readonly color: number
}

const STRIKES: Record<Job, Strike> = {
  knight: { shape: 'sweep', color: 0xc0cbdc },
  paladin: { shape: 'sweep', color: 0xfee761 },
  guardian: { shape: 'sweep', color: 0x2ce8f5 },
  lancer: { shape: 'thrust', color: 0x8be9fd },
  dragoon: { shape: 'thrust', color: 0xf77622 },
  pikeman: { shape: 'thrust', color: 0x7b8cff },
  warrior: { shape: 'spin', color: 0xfeae34 },
  berserker: { shape: 'spin', color: 0xe43b44 },
  executioner: { shape: 'spin', color: 0xb55088 },
}

export function strikeOf(job: Job | null): Strike {
  return job ? STRIKES[job] : { shape: 'punch', color: 0xffffff }
}

/** 방향을 각도로 바꾼다. 오른쪽이 0이고 시계 방향으로 커진다. */
export const ANGLES: Record<Direction, number> = {
  right: 0,
  down: Math.PI / 2,
  left: Math.PI,
  up: -Math.PI / 2,
}
