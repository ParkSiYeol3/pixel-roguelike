import { describe, expect, it } from 'vitest'
import { fitView } from './fitView'

describe('fitView', () => {
  it('맵이 다 들어가면 전체를 보여 준다', () => {
    expect(fitView(1280, 704)).toEqual({ zoom: 2, width: 640, height: 352 })
  })

  it('다 들어가는 가장 큰 정수 배율로 키운다', () => {
    expect(fitView(1919, 1200).zoom).toBe(2)
    expect(fitView(1920, 1055).zoom).toBe(2)
    expect(fitView(1920, 1056)).toEqual({ zoom: 3, width: 640, height: 352 })
  })

  it('좁은 화면에서도 2배보다 작게 줄이지 않고, 들어가는 만큼만 보여 준다', () => {
    expect(fitView(390, 341)).toEqual({ zoom: 2, width: 195, height: 170 })
  })

  it('한쪽만 모자라면 그쪽만 잘라서 보여 준다', () => {
    expect(fitView(1512, 600)).toEqual({ zoom: 2, width: 640, height: 300 })
    expect(fitView(800, 900)).toEqual({ zoom: 2, width: 400, height: 352 })
  })
})
