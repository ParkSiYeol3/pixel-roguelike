import type { Job } from '../game/job'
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

/**
 * 한 번 누르면 한 번만 행동하도록, 누르고 있을 때 반복되는 입력은 무시한다.
 * Cmd+S, Cmd+R 같은 브라우저 단축키도 게임 입력으로 보지 않는다.
 */
function isSinglePress(event: KeyInput): boolean {
  return !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey
}

export function isRestartKey(event: KeyInput): boolean {
  return isSinglePress(event) && event.code === 'KeyR'
}

export function isMuteKey(event: KeyInput): boolean {
  return isSinglePress(event) && event.code === 'KeyM'
}

/** 카드를 닫는 키. 방향키는 문으로 들어오면서 잘못 누르기 쉬워서 넣지 않는다. */
export function isConfirmKey(event: KeyInput): boolean {
  return isSinglePress(event) && (event.code === 'Enter' || event.code === 'Space')
}

/** 게임에서 쓰지 않는 키면 null을 돌려준다. choices는 지금 고를 수 있는 직업들이다. */
export function keyToAction(event: KeyInput, choices: readonly Job[]): Action | null {
  if (!isSinglePress(event)) return null

  const direction = DIRECTION_BY_CODE[event.code]
  if (direction) return { type: 'move', direction }

  // 숫자 키는 화면에 나온 순서대로 직업을 고른다.
  const job = choices.find((_, i) => event.code === `Digit${i + 1}`)
  return job ? { type: 'promote', job } : null
}
