import { levelOf } from '../game/growth'
import { firstJobOf, isFirstJob, powerOf, type Job } from '../game/job'
import { isGameOver, type GameState } from '../game/state'
import { enemyTile } from '../scenes/tiles'
import { createBanner, createBlock } from './card'
import { BEGINNER, JOB_INFO } from './jobInfo'
import { createLoot } from './loot'
import { enemyName, knightName, THEME_NAMES } from './names'
import { createSprite } from './sprite'

const panel = document.querySelector<HTMLElement>('#game-over')!
const heading = document.querySelector<HTMLElement>('#game-over-heading')!
const holder = document.querySelector<HTMLElement>('#result-card')!

/** 쓰러지면 이번 판의 기록을 직업 카드와 같은 모양으로 보여 준다. previousBest는 이 판을 시작하기 전의 최고 기록이다. */
export function drawResult(state: GameState, previousBest: number, knightNumber: number) {
  panel.hidden = !isGameOver(state)
  if (panel.hidden) return

  heading.textContent = `${knightName(knightNumber)}가 쓰러졌습니다`
  holder.replaceChildren(createResultCard(state, previousBest))
}

function createResultCard(state: GameState, previousBest: number): HTMLElement {
  const { areaNumber, theme, player, kills, events } = state
  const { job } = player
  const info = job ? JOB_INFO[job] : { ...BEGINNER, weaponTile: null }
  const isNewBest = areaNumber > previousBest

  const card = createBlock('card result')
  card.dataset.look = job ? firstJobOf(job) : 'beginner'
  card.classList.toggle('advanced', job !== null && !isFirstJob(job))

  const rows = [
    createRow('도달한 곳', `${areaNumber}번째 지역 · ${THEME_NAMES[theme]}`),
    createRow('최고 기록', isNewBest ? '새 기록!' : `${previousBest}번째 지역`, isNewBest),
    createRow('잡은 적', `${kills}마리 · 레벨 ${levelOf(kills)}`),
    createRow('공격력', String(powerOf(player))),
  ]
  // 막아 낸 공격은 피해가 0이라, 마지막으로 다치게 한 적을 찾는다.
  const lastHit = events.findLast((event) => event.type === 'enemyAttack' && event.damage > 0)
  if (lastHit?.type === 'enemyAttack') {
    const row = createRow('마지막 상대', enemyName(lastHit.kind, theme))
    row.lastElementChild!.prepend(createSprite(enemyTile(lastHit.kind, theme).frame))
    rows.push(row)
  }

  const records = createBlock('result-rows')
  records.append(...rows)

  card.append(
    createBanner(info.weaponTile === null ? [info.bodyTile] : [info.bodyTile, info.weaponTile]),
    createBlock('card-title', info.name),
    createBlock('card-subtitle', info.weapon),
    createRoute(job),
    records,
  )
  if (player.treasures.length + player.blessings.length > 0) {
    card.classList.add('with-loot')
    card.append(createLoot(player))
  }
  return card
}

/** 견습 기사에서 지금 직업까지 걸어온 길 */
function createRoute(job: Job | null): HTMLElement {
  const jobs = job ? [...new Set([firstJobOf(job), job])] : []
  const steps = [BEGINNER, ...jobs.map((step) => JOB_INFO[step])]

  const route = createBlock('route')
  steps.forEach(({ name, bodyTile }, i) => {
    const step = createBlock('route-step', name)
    step.prepend(createSprite(bodyTile))
    if (i > 0) route.append(createBlock('route-arrow'))
    route.append(step)
  })
  return route
}

function createRow(label: string, value: string, isHighlighted = false): HTMLElement {
  const row = createBlock('result-row')
  row.append(createBlock('label', label), createBlock(isHighlighted ? 'highlight' : '', value))
  return row
}
