import type { Theme } from '../game/area'
import { PLAYER_HP } from '../game/balance'
import { isGameOver, type GameState } from '../game/state'

const THEME_NAMES: Record<Theme, string> = { cellar: '성 지하', forest: '숲', cave: '동굴' }

const statusLabel = document.querySelector<HTMLElement>('#status')!
const gameOverPanel = document.querySelector<HTMLElement>('#game-over')!

/** 글자는 확대한 캔버스 대신 HTML로 그려서 한글이 또렷하게 보이게 한다. */
export function drawHud(state: GameState, bestArea: number) {
  const { areaNumber, theme, player } = state

  statusLabel.textContent = [
    `${areaNumber}번째 지역: ${THEME_NAMES[theme]}`,
    `체력 ${player.hp} / ${PLAYER_HP}`,
    `공격력 ${player.attack}`,
    `최고 기록 ${bestArea}번째 지역`,
  ].join(' · ')

  gameOverPanel.hidden = !isGameOver(state)
  gameOverPanel.innerText = `${areaNumber}번째 지역에서 쓰러졌습니다.\nR 키를 누르면 처음부터 다시 시작합니다.`
}
