import { isGameOver, PLAYER_HP, type GameState } from '../game/state'

const hpLabel = document.querySelector<HTMLElement>('#hp')!
const gameOverPanel = document.querySelector<HTMLElement>('#game-over')!

/** 글자는 확대한 캔버스 대신 HTML로 그려서 한글이 또렷하게 보이게 한다. */
export function drawHud(state: GameState) {
  hpLabel.textContent = `체력 ${state.player.hp} / ${PLAYER_HP}`
  gameOverPanel.hidden = !isGameOver(state)
}
