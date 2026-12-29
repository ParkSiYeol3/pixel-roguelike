import type { Theme } from '../game/area'
import {
  CLEAR_HEAL,
  ENEMY_COUNT,
  PLAYER_HP,
  PROMOTION_KILLS,
  WHETSTONE_ATTACK,
} from '../game/balance'
import { isGameOver, type GameState } from '../game/state'
import { BEGINNER_TILE, JOB_INFO } from './jobInfo'
import { setSprite } from './sprite'

const THEME_NAMES: Record<Theme, string> = { cellar: '성 지하', forest: '숲', cave: '동굴' }

const DANGER_HP = 3

const find = (selector: string) => document.querySelector<HTMLElement>(selector)!

/** 글자는 확대한 캔버스 대신 HTML로 그려서 한글이 또렷하게 보이게 한다. */
export function drawHud(state: GameState, bestArea: number) {
  const { areaNumber, theme, player, enemies, kills } = state
  const job = player.job && JOB_INFO[player.job]

  // 배경색을 지역에 맞춰서 맵과 페이지가 이어져 보이게 한다.
  document.body.dataset.theme = theme

  find('#area-number').textContent = `${areaNumber}번째 지역`
  find('#area-name').textContent = THEME_NAMES[theme]
  find('#best').textContent = `${bestArea}번째 지역`

  find('#enemy-count').textContent = String(enemies.length)
  drawPips(find('#enemy-pips'), enemies.length, ENEMY_COUNT)
  find('#goal').textContent = goalOf(state)

  setSprite(find('#portrait'), job?.bodyTile ?? BEGINNER_TILE)
  find('#job-title').textContent = job?.name ?? '모험가'
  drawPips(find('#hearts'), player.hp, PLAYER_HP)
  find('#hp').textContent = `${player.hp} / ${PLAYER_HP}`
  find('#attack').textContent = String(player.attack)

  const promotionPips = find('#promotion-pips')
  promotionPips.hidden = job !== null
  drawPips(promotionPips, kills, PROMOTION_KILLS)
  find('#growth-label').textContent = job ? job.weapon : '전직까지'
  find('#growth').textContent = job ? job.summary : `${Math.max(0, PROMOTION_KILLS - kills)}마리`

  // 체력이 얼마 남지 않으면 화면 가장자리를 붉게 한다.
  document.body.toggleAttribute('data-danger', player.hp > 0 && player.hp <= DANGER_HP)

  find('#game-over').hidden = !isGameOver(state)
  find('#result').textContent = [
    `${areaNumber}번째 지역(${THEME_NAMES[theme]})`,
    job?.name ?? '모험가',
    `잡은 적 ${kills}마리`,
  ].join(' · ')
}

export function drawMute(isMuted: boolean) {
  find('#mute-label').textContent = isMuted ? '소리 꺼짐' : '소리 켜짐'
}

/** 지금 무엇을 하면 좋은지 한 줄로 알려 준다. */
function goalOf({ enemies, items }: GameState): string {
  if (enemies.length > 0) return `모두 잡으면 체력 +${CLEAR_HEAL}, 숫돌 획득`
  if (items.some(({ kind }) => kind === 'whetstone')) {
    return `숫돌을 주우면 공격력 +${WHETSTONE_ATTACK}`
  }
  return '문으로 나가면 다음 지역'
}

/** 전체 칸 중 채워진 칸의 수를 보여 준다. 하트와 진행 칸에 함께 쓴다. */
function drawPips(container: HTMLElement, filled: number, total: number) {
  container.replaceChildren(
    ...Array.from({ length: total }, (_, i) => {
      const pip = document.createElement('i')
      pip.className = i < filled ? 'on' : ''
      return pip
    }),
  )
}
