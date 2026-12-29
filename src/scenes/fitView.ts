import { MAP_HEIGHT, MAP_WIDTH } from '../game/map'
import { TILE_SIZE } from './tiles'

/** 맵 전체의 크기(px). 키우기 전의 크기다. */
export const WORLD_WIDTH = MAP_WIDTH * TILE_SIZE
export const WORLD_HEIGHT = MAP_HEIGHT * TILE_SIZE

/** 이보다 작으면 캐릭터를 알아보기 어렵다. */
const MIN_ZOOM = 2

export type View = {
  /** 1.5배 같은 배율은 픽셀 크기가 고르지 않아서 정수만 쓴다. */
  readonly zoom: number
  /** 한 번에 보여 줄 맵의 크기(px) */
  readonly width: number
  readonly height: number
}

/**
 * 맵이 다 들어가는 가장 큰 배율을 고른다.
 * 2배로도 다 들어가지 않으면 더 줄이지 않고, 들어가는 만큼만 보여 준다.
 */
export function fitView(screenWidth: number, screenHeight: number): View {
  const fitting = Math.floor(Math.min(screenWidth / WORLD_WIDTH, screenHeight / WORLD_HEIGHT))
  const zoom = Math.max(MIN_ZOOM, fitting)
  return {
    zoom,
    width: Math.min(WORLD_WIDTH, Math.floor(screenWidth / zoom)),
    height: Math.min(WORLD_HEIGHT, Math.floor(screenHeight / zoom)),
  }
}
