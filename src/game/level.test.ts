import { describe, expect, it } from 'vitest'
import { parseLevel, TEST_LEVEL } from './level'

describe('parseLevel', () => {
  it('글자 맵을 타일과 시작 위치로 바꾼다', () => {
    expect(parseLevel(['##', '@.'])).toEqual({
      map: {
        width: 2,
        height: 2,
        tiles: [
          ['wall', 'wall'],
          ['floor', 'floor'],
        ],
      },
      player: { x: 0, y: 1 },
    })
  })

  it('줄 길이가 다르거나, 시작 위치가 없거나, 모르는 글자가 있으면 오류를 낸다', () => {
    expect(() => parseLevel(['###', '#@'])).toThrow('길이')
    expect(() => parseLevel(['...'])).toThrow('시작 위치')
    expect(() => parseLevel(['@?'])).toThrow('모르는 글자')
  })

  it('테스트 맵은 20 x 12칸이고 테두리가 모두 벽이다', () => {
    const { map } = parseLevel(TEST_LEVEL)

    expect([map.width, map.height]).toEqual([20, 12])
    map.tiles.forEach((row, y) => {
      row.forEach((tile, x) => {
        const isBorder = x === 0 || y === 0 || x === map.width - 1 || y === map.height - 1
        if (isBorder) expect(tile).toBe('wall')
      })
    })
  })
})
