import {
  BOSS_EVERY,
  enemyKinds,
  isBossArea,
} from '../game/balance'
import { countOf, tierOf } from '../game/blessing'
import { affinityOf } from '../game/element'
import type { Enemy } from '../game/enemy'
import { isPromotionLevel, killsForLevel, levelOf } from '../game/growth'
import { isDoubled, isFirstJob, isFocused, powerOf, type SecondJob } from '../game/job'
import { distanceBetween } from '../game/map'
import {
  blocksPerArea,
  clearHealOf,
  potionHealOf,
  whetstoneAttackOf,
  type GameState,
  type Player,
} from '../game/state'
import type { Treasure } from '../game/treasure'
import { elementTile } from '../scenes/tiles'
import { BLESSING_INFO, TIER_NAMES } from './blessingInfo'
import { createBlock } from './card'
import { BEGINNER, JOB_INFO } from './jobInfo'
import { AFFINITY_NAMES, createElementIcon, ELEMENT_NAMES, MONSTER_NAMES } from './monsterInfo'
import { THEME_NAMES } from './names'
import { createSprite, setSprite } from './sprite'
import { TREASURE_INFO } from './treasureInfo'
import { drawWheel } from './wheel'

const DANGER_HP = 3
const MAX_LEVEL_PIPS = 10
/** 이 칸 수 안에 있는 적의 이름과 상성을 위쪽에 보여 준다. */
const NEAR_RANGE = 4

const find = (selector: string) => document.querySelector<HTMLElement>(selector)!

/** 글자는 확대한 캔버스 대신 HTML로 그려서 한글이 또렷하게 보이게 한다. */
export function drawHud(state: GameState, bestArea: number) {
  const { areaNumber, theme, player, enemies, kills } = state
  const job = player.job && JOB_INFO[player.job]
  const { name, bodyTile } = job ?? BEGINNER
  // 직업의 규칙은 이름에 마우스를 올리면 다시 볼 수 있다.
  find('.hero').title = job ? `${job.weapon}: ${job.rule}` : ''

  // 배경색을 지역에 맞춰서 맵과 페이지가 이어져 보이게 한다.
  document.body.dataset.theme = theme

  find('#area-number').textContent = `${areaNumber}번째 지역`
  find('#area-name').textContent = THEME_NAMES[theme]
  find('#boss-distance').textContent = isBossArea(areaNumber)
    ? '보스 지역'
    : `${BOSS_EVERY - (areaNumber % BOSS_EVERY)}지역 뒤 보스`
  find('#best').textContent = `${bestArea}번째 지역`

  find('#enemy-count').textContent = String(enemies.length)
  // 보스가 부하를 부르면 처음보다 많아지기도 한다.
  const enemyTotal = Math.max(enemies.length, enemyKinds(areaNumber).length)
  drawPips(find('#enemy-pips'), enemies.length, enemyTotal)
  drawBoss(state)
  drawNear(state)
  find('#goal').textContent = goalOf(state)

  setSprite(find('#portrait'), bodyTile)
  find('#job-title').textContent = name
  drawPips(find('#hearts'), player.hp, player.maxHp)
  find('#hp').textContent = `${player.hp} / ${player.maxHp}`
  find('#attack').textContent = String(powerOf(player))
  drawWeaponElement(player)
  drawWheel(find('#wheel'), player.element)
  drawTreasures(player)

  drawLevel(kills)
  drawStatus(player)
  drawBlessings(player)
  find('#potion-heal').textContent = String(potionHealOf(player))
  find('#whetstone-attack').textContent = String(whetstoneAttackOf(player))

  // 체력이 얼마 남지 않으면 화면 가장자리를 붉게 한다.
  document.body.toggleAttribute('data-danger', player.hp > 0 && player.hp <= DANGER_HP)
}

/** 보스가 살아 있는 동안 이름과 남은 체력을 보여 준다. */
function drawBoss({ player, enemies }: GameState) {
  const boss = enemies.find(({ kind }) => kind === 'boss')
  find('#enemy-pips').hidden = boss !== undefined
  find('#boss').hidden = boss === undefined
  if (!boss) return

  find('#boss-name').replaceChildren(...describe(player, boss))
  const share = boss.hp / boss.maxHp
  find('#boss-hp').style.setProperty('--share', String(share))
}

/** 가까이 온 적이 누구이고 상성이 어떤지, 할 일 대신 보여 준다. 보스는 체력 옆에 늘 나온다. */
function drawNear({ player, enemies }: GameState) {
  const near = enemies
    .filter((enemy) => enemy.kind !== 'boss' && distanceBetween(enemy, player) <= NEAR_RANGE)
    .toSorted((a, b) => distanceBetween(a, player) - distanceBetween(b, player))[0]
  find('#near').hidden = near === undefined
  find('#goal').hidden = near !== undefined
  if (near) find('#near').replaceChildren(...describe(player, near))
}

/** 속성 그림, 이름, 내가 때릴 때의 상성 */
function describe(player: Player, { monster, element }: Enemy): readonly HTMLElement[] {
  const affinity = affinityOf(player.element, element)
  const note = createBlock('note', AFFINITY_NAMES[affinity])
  note.dataset.affinity = affinity
  const icon = createElementIcon(element)
  icon.title = ELEMENT_NAMES[element]
  return [icon, createBlock('', MONSTER_NAMES[monster]), note]
}

/** 마지막으로 쓰러뜨린 적에게서 옮겨 온 속성 */
function drawWeaponElement({ element }: Player) {
  const icon = find('#weapon-element')
  icon.hidden = element === null
  if (!element) return
  setSprite(icon, elementTile(element).frame, 'elements')
  icon.title = `${ELEMENT_NAMES[element]} 속성`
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

/** 지금 레벨과, 다음 레벨에서 무엇을 고르는지 */
function drawLevel(kills: number) {
  const level = levelOf(kills)
  const [from, to] = [killsForLevel(level), killsForLevel(level + 1)]
  find('#level').textContent = `레벨 ${level}`
  // 레벨이 오를수록 필요한 수가 늘어나므로, 칸이 화면을 넘지 않게 비율로 바꾼다.
  const pips = Math.min(MAX_LEVEL_PIPS, to - from)
  drawPips(find('#level-pips'), Math.floor(((kills - from) * pips) / (to - from)), pips)
  const reward = isPromotionLevel(level + 1) ? '전직' : '축복'
  find('#next-level').textContent = `${reward}까지 ${to - kills}마리`
}

/** 지금까지 고른 축복. 같은 것은 하나로 모으고 몇 개인지 적는다. */
function drawBlessings(player: Player) {
  const list = find('#blessings')
  const owned = [...new Set(player.blessings)]
  list.hidden = owned.length === 0
  list.replaceChildren(
    ...owned.map((blessing) => {
      const { name, rule, icon } = BLESSING_INFO[blessing]
      const tier = tierOf(blessing)
      const count = countOf(player, blessing)
      const item = document.createElement('li')
      item.dataset.tier = tier
      item.title = `${name} (${TIER_NAMES[tier]})\n${rule}`
      // 이 지역에서 이미 쓴 불사조의 깃털은 흐리게, 준비된 집중은 밝게 보인다.
      item.classList.toggle('used', blessing === 'undying' && player.hasEndured)
      item.classList.toggle('ready', blessing === 'focus' && isFocused(player))
      item.append(createSprite(icon, 'blessings'))
      if (count > 1) item.append(createBlock('count', String(count)))
      return item
    }),
  )
}

/** 조건이 맞을 때만 켜지는 2차 직업의 힘. 글자 너비가 바뀌지 않게 켜고 끄는 것은 색으로 보여 준다. */
const STATUS_NAMES: Partial<Record<SecondJob, string>> = {
  dragoon: '돌진 2배',
  berserker: '분노 2배',
  executioner: '처형 2배',
}

function drawStatus(player: Player) {
  const { job, blocks } = player
  const doubled = job && !isFirstJob(job) ? STATUS_NAMES[job] : undefined
  const chips = [
    ...(doubled ? [{ text: doubled, isOn: isDoubled(player) }] : []),
    ...(blocksPerArea(player) > 0 ? [{ text: `막기 ${blocks}번`, isOn: blocks > 0 }] : []),
  ]
  find('#status').hidden = chips.length === 0
  find('#status').replaceChildren(
    ...chips.map(({ text, isOn }) => createBlock(isOn ? 'chip on' : 'chip', text)),
  )
}

export function drawMute(isMuted: boolean) {
  find('#mute-label').textContent = isMuted ? '소리 꺼짐' : '소리 켜짐'
}

/** 지금 무엇을 하면 좋은지 한 줄로 알려 준다. */
function goalOf({ enemies, items, player }: GameState): string {
  if (enemies.some(({ kind }) => kind === 'boss')) return '보스를 쓰러뜨리면 문이 열림'
  if (items.some(({ kind }) => kind === 'chest')) return '상자를 열면 보물 획득'
  if (enemies.length > 0) return `모두 잡으면 체력 +${clearHealOf(player)}, 숫돌 획득`
  if (items.some(({ kind }) => kind === 'whetstone')) {
    return `숫돌을 주우면 공격력 +${whetstoneAttackOf(player)}`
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
