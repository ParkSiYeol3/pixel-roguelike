import { DIRECTIONS, type Direction } from '../game/map'

/**
 * 화면의 방향 버튼. 누르는 순간 한 번 움직인다.
 * click은 손가락을 뗄 때 생기고 조금만 미끄러져도 사라져서, 빠르게 누르면 놓치기 쉽다.
 */
export function listenTouchPad(onMove: (direction: Direction) => void) {
  for (const direction of DIRECTIONS) {
    document
      .querySelector(`#touch-pad [data-direction='${direction}']`)!
      .addEventListener('pointerdown', () => onMove(direction))
  }
}
