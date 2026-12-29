import { describe, expect, it } from 'vitest'
import { parseLevel } from './level'
import { ENEMY_HP, PLAYER_HP } from './state'

describe('parseLevel', () => {
  it('글자 맵을 타일, 시작 위치, 적 위치로 바꾼다', () => {
    expect(parseLevel(['##', '@e'])).toEqual({
      map: {
        width: 2,
        height: 2,
        tiles: [
          ['wall', 'wall'],
          ['floor', 'floor'],
        ],
      },
      player: { x: 0, y: 1, hp: PLAYER_HP },
      enemies: [{ x: 1, y: 1, hp: ENEMY_HP }],
    })
  })

  it('줄 길이가 다르거나, 시작 위치가 없거나, 모르는 글자가 있으면 오류를 낸다', () => {
    expect(() => parseLevel(['###', '#@'])).toThrow('길이')
    expect(() => parseLevel(['...'])).toThrow('시작 위치')
    expect(() => parseLevel(['@?'])).toThrow('모르는 글자')
  })
})
