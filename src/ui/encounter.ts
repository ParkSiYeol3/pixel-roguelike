import { BOSS_PATTERNS } from '../game/boss'
import { ELEMENTS, hunterOf } from '../game/element'
import type { Enemy } from '../game/enemy'
import type { MonsterId } from '../game/monster'
import { elementTile, monsterTile } from '../scenes/tiles'
import { loadFlag, saveFlag } from '../storage/flags'
import { createCard, type CardContent } from './card'
import { ELEMENT_NAMES, MONSTER_NAMES } from './monsterInfo'

type Intro = {
  /** 이미 본 카드인지 저장할 때 쓰는 이름 */
  readonly key: string
  readonly heading: string
  readonly card: Omit<CardContent, 'keyLabel'>
}

const ELEMENT_INTRO: Intro = {
  key: 'elements',
  heading: '속성은 꼬리를 뭅니다',
  card: {
    look: 'elements',
    sheet: 'elements',
    tiles: ELEMENTS.map((element) => elementTile(element).frame),
    title: '꼬리 물기',
    subtitle: '쓰러뜨린 적의 속성이 무기로 옮겨 온다',
    text: '물은 불을, 불은 풀을, 풀은 땅을, 땅은 번개를, 번개는 공기를, 공기는 다시 물을 이긴다. 이기는 적은 2배로 때리고 절반만 다친다. 지는 적에게는 절반만 들어간다.',
  },
}

/** 움직이는 방법이 같은 몬스터는 생김새가 달라도 한 번만 소개한다. */
const CARDS: Record<'bat' | 'ogre', Pick<CardContent, 'subtitle' | 'diagram' | 'text'>> = {
  bat: {
    subtitle: '한 턴에 두 번 움직인다',
    diagram: ['..x..', '.xxx.', 'xx@xx', '.xxx.', '..x..'],
    text: '두 칸 앞에 있어도 날아와서 문다. 두 칸 거리가 되면 한 칸 물러선 뒤, 다가온 적을 먼저 때린다.',
  },
  ogre: {
    subtitle: '한 턴 움직이고 한 턴 쉰다',
    diagram: ['x.x.x.'],
    text: '체력이 많고 세게 때린다. z가 뜨면 쉬는 턴이니 그때 때리고, 움직이는 턴에는 물러난다.',
  },
}

const BOSS_CARDS: Partial<Record<MonsterId, Pick<CardContent, 'subtitle' | 'diagram' | 'text'>>> = {
  crab: {
    subtitle: '밀물을 부르는 집게',
    diagram: BOSS_PATTERNS.slam,
    text: '가까우면 집게로 주변 여덟 칸을 휩쓸고, 같은 줄에 서면 달려온다. 붉은 칸에서 벗어난 뒤 때린다.',
  },
  dragon: {
    subtitle: '꺼지지 않는 불길',
    diagram: BOSS_PATTERNS.flame,
    text: '내가 선 줄(금색)을 한 줄 걸러 태운다. 불길을 따라 달리면 계속 타니, 바로 옆줄로 비켜선다.',
  },
  vineQueen: {
    subtitle: '숲을 삼킨 뿌리',
    diagram: ['@xxxxx'],
    text: '같은 줄에 서면 덩굴을 뻗고, 맞으면 바로 앞까지 끌려간다. 붉은 줄에서 한 칸 비켜선 뒤 다가간다.',
  },
  spiderQueen: {
    subtitle: '어둠을 짜는 실',
    diagram: BOSS_PATTERNS.web,
    text: '내가 선 칸(금색)과 그 주변에 거미줄이 떨어진다. 붉은 칸을 보고 어느 쪽이든 한 칸 움직이면 맞지 않는다.',
  },
  wizard: {
    subtitle: '번개를 삼킨 자',
    diagram: BOSS_PATTERNS.bolt,
    text: '붉은 칸은 다음 턴에 번개가 떨어질 자리다. 옆으로 한 칸 비켜서고, z가 뜨면 다가가 때린다.',
  },
  owl: {
    subtitle: '폭풍의 눈',
    diagram: BOSS_PATTERNS.eye,
    text: '조금 떨어지면 둘레에 폭풍이 돌고, 붙으면 십자로 바람이 분다. 폭풍이 보이면 바로 옆으로 파고든다.',
  },
}

const panel = document.querySelector<HTMLElement>('#encounter')!
const heading = document.querySelector<HTMLElement>('#encounter-heading')!
const holder = document.querySelector<HTMLElement>('#encounter-card')!

/** 저장소가 막힌 브라우저에서도 같은 카드가 되풀이되지 않게, 여기에도 적어 둔다. */
const seen = new Set<string>()

/** 이 브라우저에서 처음 보는 규칙이나 적이 있으면 소개 카드를 띄운다. 띄웠으면 true를 돌려준다. */
export function showIntro(enemies: readonly Enemy[], onClose: () => void): boolean {
  const intro = [ELEMENT_INTRO, ...enemies.map(introOf)].find(
    (intro) => intro && !seen.has(intro.key) && !loadFlag(() => localStorage, `seen-${intro.key}`),
  )
  if (!intro) return false

  seen.add(intro.key)
  saveFlag(() => localStorage, `seen-${intro.key}`, true)
  heading.textContent = intro.heading
  holder.replaceChildren(createCard({ ...intro.card, keyLabel: 'Enter' }, onClose))
  panel.hidden = false
  return true
}

/** 기본 적은 처음부터 나오고 규칙이 단순해서 따로 소개하지 않는다. */
function introOf({ kind, monster, element }: Enemy): Intro | null {
  if (kind === 'grunt') return null

  const { frame } = monsterTile(monster)
  const common = { title: MONSTER_NAMES[monster], element, tiles: [frame], sheet: 'monsters' } as const
  if (kind !== 'boss') {
    return { key: kind, heading: '새로운 적', card: { ...CARDS[kind], ...common, look: kind } }
  }

  const boss = BOSS_CARDS[monster]
  if (!boss) return null
  const hint = `${ELEMENT_NAMES[hunterOf(element)]} 속성으로 때리면 2배다.`
  return {
    key: `boss-${monster}`,
    heading: '보스가 문을 지키고 있습니다',
    card: { ...boss, ...common, text: `${boss.text} ${hint}`, look: 'boss', isAdvanced: true },
  }
}

export function isEncounterOpen(): boolean {
  return !panel.hidden
}

export function closeEncounter() {
  panel.hidden = true
}
