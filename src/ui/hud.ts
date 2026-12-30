import {
  BOSS_EVERY,
  CLEAR_HEAL,
  enemyKinds,
  enemyStats,
  FIRST_PROMOTION_KILLS,
  isBossArea,
  SECOND_PROMOTION_KILLS,
  WHETSTONE_ATTACK,
} from '../game/balance'
import { isDoubled, isFirstJob, type SecondJob } from '../game/job'
import type { GameState, Player } from '../game/state'
import type { Treasure } from '../game/treasure'
import { BEGINNER, JOB_INFO } from './jobInfo'
import { BOSS_NAMES, THEME_NAMES } from './names'
import { createSprite, setSprite } from './sprite'
import { TREASURE_INFO } from './treasureInfo'

const DANGER_HP = 3

const find = (selector: string) => document.querySelector<HTMLElement>(selector)!

/** 글자는 확대한 캔버스 대신 HTML로 그려서 한글이 또렷하게 보이게 한다. */
export function drawHud(state: GameState, bestArea: number) {
  const { areaNumber, theme, player, enemies, kills } = state
  const job = player.job && JOB_INFO[player.job]
  const { name, bodyTile } = job ?? BEGINNER

  // 배경색을 지역에 맞춰서 맵과 페이지가 이어져 보이게 한다.
  document.body.dataset.theme = theme

  find('#area-number').textContent = `${areaNumber}번째 지역`
  find('#area-name').textContent = THEME_NAMES[theme]
  find('#boss-distance').textContent = isBossArea(areaNumber)
    ? '군주의 지역'
    : `${BOSS_EVERY - (areaNumber % BOSS_EVERY)}지역 뒤 군주`
  find('#best').textContent = `${bestArea}번째 지역`

  find('#enemy-count').textContent = String(enemies.length)
  // 보스가 부하를 부르면 처음보다 많아지기도 한다.
  const enemyTotal = Math.max(enemies.length, enemyKinds(areaNumber).length)
  drawPips(find('#enemy-pips'), enemies.length, enemyTotal)
  drawBoss(state)
  find('#goal').textContent = goalOf(state)

  setSprite(find('#portrait'), bodyTile)
  find('#job-title').textContent = name
  drawPips(find('#hearts'), player.hp, player.maxHp)
  find('#hp').textContent = `${player.hp} / ${player.maxHp}`
  find('#attack').textContent = String(player.attack)
  drawTreasures(player)

  const promotionPips = find('#promotion-pips')
  promotionPips.hidden = job !== null
  drawPips(promotionPips, kills, FIRST_PROMOTION_KILLS)
  find('#growth-label').textContent = job ? job.weapon : '전직까지'
  find('#growth').textContent = job ? job.summary : `${left(FIRST_PROMOTION_KILLS, kills)}마리`
  drawStatus(player)

  const nextPromotion = find('#next-promotion')
  nextPromotion.hidden = player.job === null || !isFirstJob(player.job)
  nextPromotion.textContent = `2차 전직까지 ${left(SECOND_PROMOTION_KILLS, kills)}마리`

  // 체력이 얼마 남지 않으면 화면 가장자리를 붉게 한다.
  document.body.toggleAttribute('data-danger', player.hp > 0 && player.hp <= DANGER_HP)
}

/** 보스가 살아 있는 동안 이름과 남은 체력을 보여 준다. */
function drawBoss({ theme, enemies, areaNumber }: GameState) {
  const boss = enemies.find(({ kind }) => kind === 'boss')
  find('#enemy-pips').hidden = boss !== undefined
  find('#boss').hidden = boss === undefined
  if (!boss) return

  find('#boss-name').textContent = BOSS_NAMES[theme]
  const share = boss.hp / enemyStats(areaNumber, 'boss').hp
  find('#boss-hp').style.setProperty('--share', String(share))
}

/** 지금 힘을 쓰고 있는 보물들. 부활의 지팡이는 쓰고 나면 사라진다. */
function drawTreasures({ treasures, revives }: Player) {
  const active: readonly Treasure[] = [
    ...treasures.filter((treasure) => treasure !== 'staff'),
    ...Array<Treasure>(revives).fill('staff'),
  ]
  const holder = find('#treasures')
  holder.hidden = active.length === 0
  holder.ariaLabel = `보물: ${active.map((treasure) => TREASURE_INFO[treasure].name).join(', ')}`
  holder.replaceChildren(...active.map((treasure) => createSprite(TREASURE_INFO[treasure].tile)))
}

const left = (goal: number, count: number) => Math.max(0, goal - count)

/** 조건이 맞을 때만 켜지는 2차 직업의 힘. 글자 너비가 바뀌지 않게 켜고 끄는 것은 색으로 보여 준다. */
const STATUS_NAMES: Partial<Record<SecondJob, string>> = {
  dragoon: '돌진 2배',
  berserker: '분노 2배',
  executioner: '처형 2배',
}

function drawStatus(player: Player) {
  const { job, blocks } = player
  const status = find('#status')
  const text =
    job === 'guardian' ? `막기 ${blocks}번` : job && !isFirstJob(job) ? STATUS_NAMES[job] : undefined

  status.hidden = text === undefined
  status.textContent = text ?? ''
  status.classList.toggle('on', blocks > 0 || isDoubled(player))
}

export function drawMute(isMuted: boolean) {
  find('#mute-label').textContent = isMuted ? '소리 꺼짐' : '소리 켜짐'
}

/** 지금 무엇을 하면 좋은지 한 줄로 알려 준다. */
function goalOf({ enemies, items }: GameState): string {
  if (enemies.some(({ kind }) => kind === 'boss')) return '군주를 쓰러뜨리면 문이 열림'
  if (items.some(({ kind }) => kind === 'chest')) return '상자를 열면 보물 획득'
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
