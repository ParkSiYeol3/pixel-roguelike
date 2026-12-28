import { createRng, randomInt, type Rng } from './rng'
import type { GameMap, Position, Tile } from './state'

export const MAP_WIDTH = 40
export const MAP_HEIGHT = 22

const ROOM_ATTEMPTS = 60
const MAX_ROOMS = 9
const ROOM_WIDTH = { min: 4, max: 9 }
const ROOM_HEIGHT = { min: 3, max: 6 }

/** 방의 바닥 영역. x, y는 왼쪽 위 칸이다. */
export type Room = {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export type Dungeon = {
  readonly map: GameMap
  readonly rooms: readonly Room[]
}

/**
 * 같은 시드면 항상 같은 던전을 돌려준다.
 * 1. 전부 벽으로 채운다.
 * 2. 방을 랜덤한 자리에 놓아 보고, 다른 방과 겹치거나 붙으면 버린다.
 * 3. 새 방을 놓을 때마다 이미 있는 방 중 가장 가까운 방과 복도로 잇는다.
 *    모든 방이 앞선 방과 이어지므로 갈 수 없는 방이 생기지 않는다.
 */
export function generateDungeon(seed: number): Dungeon {
  const rng = createRng(seed)
  const tiles = Array.from({ length: MAP_HEIGHT }, () => Array<Tile>(MAP_WIDTH).fill('wall'))
  const rooms: Room[] = []

  for (let i = 0; i < ROOM_ATTEMPTS && rooms.length < MAX_ROOMS; i++) {
    const room = randomRoom(rng)
    if (rooms.some((other) => isTouching(room, other))) continue

    const nearest = findNearest(room, rooms)
    carveRoom(tiles, room)
    if (nearest) carveCorridor(tiles, centerOf(nearest), centerOf(room), rng() < 0.5)
    rooms.push(room)
  }

  return { map: { width: MAP_WIDTH, height: MAP_HEIGHT, tiles }, rooms }
}

export function centerOf(room: Room): Position {
  return {
    x: room.x + Math.floor(room.width / 2),
    y: room.y + Math.floor(room.height / 2),
  }
}

/** 겹치거나, 사이에 벽이 한 칸도 없으면 true */
export function isTouching(a: Room, b: Room): boolean {
  return (
    a.x <= b.x + b.width &&
    b.x <= a.x + a.width &&
    a.y <= b.y + b.height &&
    b.y <= a.y + a.height
  )
}

function randomRoom(rng: Rng): Room {
  const width = randomInt(rng, ROOM_WIDTH.min, ROOM_WIDTH.max)
  const height = randomInt(rng, ROOM_HEIGHT.min, ROOM_HEIGHT.max)
  // 맵 테두리 한 칸은 벽으로 남긴다.
  return {
    x: randomInt(rng, 1, MAP_WIDTH - 1 - width),
    y: randomInt(rng, 1, MAP_HEIGHT - 1 - height),
    width,
    height,
  }
}

function findNearest(room: Room, others: readonly Room[]): Room | undefined {
  const from = centerOf(room)
  const distanceTo = (other: Room) => {
    const to = centerOf(other)
    return Math.abs(from.x - to.x) + Math.abs(from.y - to.y)
  }
  return others.toSorted((a, b) => distanceTo(a) - distanceTo(b))[0]
}

function carveRoom(tiles: Tile[][], room: Room) {
  for (let y = room.y; y < room.y + room.height; y++) {
    tiles[y]!.fill('floor', room.x, room.x + room.width)
  }
}

/** 두 칸을 ㄱ자 복도로 잇는다. */
function carveCorridor(tiles: Tile[][], from: Position, to: Position, horizontalFirst: boolean) {
  const corner = horizontalFirst ? { x: to.x, y: from.y } : { x: from.x, y: to.y }

  for (let x = Math.min(from.x, to.x); x <= Math.max(from.x, to.x); x++) {
    tiles[corner.y]![x] = 'floor'
  }
  for (let y = Math.min(from.y, to.y); y <= Math.max(from.y, to.y); y++) {
    tiles[y]![corner.x] = 'floor'
  }
}
