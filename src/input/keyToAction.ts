import type { Direction } from '../game/map'
import type { Action } from '../game/state'

// event.key가 아니라 event.code(자판 위치)를 쓴다.
// 한글 입력 상태에서 W를 누르면 key는 'ㅈ'이지만 code는 그대로 'KeyW'다.
const DIRECTION_BY_CODE: Partial<Record<string, Direction>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
}

type KeyInput = Pick<KeyboardEvent, 'code' | 'repeat' | 'altKey' | 'ctrlKey' | 'metaKey'>

/** 게임에서 쓰지 않는 키면 null을 돌려준다. */
export function keyToAction(event: KeyInput): Action | null {
  // 한 번 누르면 한 칸만 움직이도록, 누르고 있을 때 반복되는 입력은 무시한다.
  if (event.repeat) return null
  // Cmd+S, Ctrl+D 같은 브라우저 단축키는 이동으로 보지 않는다.
  if (event.altKey || event.ctrlKey || event.metaKey) return null

  const direction = DIRECTION_BY_CODE[event.code]
  return direction ? { type: 'move', direction } : null
}
