import { describe, expect, it } from 'vitest'
import { enemyStats, PLAYER_ATTACK, PLAYER_HP } from './balance'
import { parseLevel } from './level'

describe('parseLevel', () => {
  it('글자 맵을 게임 상태로 바꾼다', () => {
    expect(parseLevel(['##>', '@ep', 'bow', 'Bc.'])).toMatchObject({
      map: {
        width: 3,
        height: 4,
        tiles: [
          ['wall', 'wall', 'floor'],
          ['floor', 'floor', 'floor'],
          ['floor', 'floor', 'floor'],
          ['floor', 'floor', 'floor'],
        ],
      },
      player: { x: 0, y: 1, hp: PLAYER_HP, attack: PLAYER_ATTACK },
      exit: { x: 2, y: 0 },
      enemies: [
        { id: 0, kind: 'grunt', x: 1, y: 1, ...enemyStats(1, 'grunt') },
        { id: 1, kind: 'bat', x: 0, y: 2, ...enemyStats(1, 'bat') },
        { id: 2, kind: 'ogre', x: 1, y: 2, ...enemyStats(1, 'ogre') },
        { id: 3, kind: 'boss', x: 0, y: 3, ...enemyStats(1, 'boss') },
      ],
      items: [
        { x: 2, y: 1, kind: 'potion' },
        { x: 2, y: 2, kind: 'whetstone' },
        { x: 1, y: 3, kind: 'chest' },
      ],
    })
  })

  it('줄 길이가 다르거나, 시작 위치가 없거나, 모르는 글자가 있으면 오류를 낸다', () => {
    expect(() => parseLevel(['###', '#@'])).toThrow('길이')
    expect(() => parseLevel(['...'])).toThrow('시작 위치')
    expect(() => parseLevel(['@?'])).toThrow('모르는 글자')
  })
})
