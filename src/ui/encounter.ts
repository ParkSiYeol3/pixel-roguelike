import type { Theme } from '../game/area'
import { BOSS_PATTERNS } from '../game/boss'
import type { Enemy, EnemyKind } from '../game/enemy'
import { enemyTile } from '../scenes/tiles'
import { loadFlag, saveFlag } from '../storage/flags'
import { createCard, type CardContent } from './card'
import { BOSS_NAMES } from './names'

type Intro = {
  /** 이미 본 카드인지 저장할 때 쓰는 이름 */
  readonly key: string
  readonly heading: string
  readonly card: Omit<CardContent, 'keyLabel'>
}

const CARDS: Record<'bat' | 'ogre', Pick<CardContent, 'title' | 'subtitle' | 'diagram' | 'text'>> = {
  bat: {
    title: '박쥐',
    subtitle: '한 턴에 두 번 움직인다',
    diagram: ['..x..', '.xxx.', 'xx@xx', '.xxx.', '..x..'],
    text: '두 칸 앞에 있어도 날아와서 문다. 두 칸 거리가 되면 한 칸 물러선 뒤, 다가온 박쥐를 먼저 때린다.',
  },
  ogre: {
    title: '외눈 거인',
    subtitle: '한 턴 움직이고 한 턴 쉰다',
    diagram: ['x.x.x.'],
    text: '체력이 많고 세게 때린다. z가 뜨면 쉬는 턴이니 그때 때리고, 움직이는 턴에는 물러난다.',
  },
}

const BOSS_CARDS: Record<Theme, Pick<CardContent, 'subtitle' | 'diagram' | 'text'>> = {
  cellar: {
    subtitle: '번개를 부른다',
    diagram: BOSS_PATTERNS.bolt,
    text: '붉은 칸은 다음 턴에 번개가 떨어질 자리다. 옆으로 한 칸 비켜서고, z가 뜨면 다가가 때린다.',
  },
  forest: {
    subtitle: '거미줄을 던진다',
    diagram: BOSS_PATTERNS.web,
    text: '내가 선 칸(금색)과 그 주변에 떨어진다. 붉은 칸을 보고 어느 쪽이든 한 칸 움직이면 맞지 않는다.',
  },
  cave: {
    subtitle: '집게로 휩쓸고 돌진한다',
    diagram: BOSS_PATTERNS.slam,
    text: '가까우면 주변 여덟 칸을 휩쓸고, 같은 줄에 서면 달려온다. 붉은 칸에서 벗어난 뒤 때린다.',
  },
}

const panel = document.querySelector<HTMLElement>('#encounter')!
const heading = document.querySelector<HTMLElement>('#encounter-heading')!
const holder = document.querySelector<HTMLElement>('#encounter-card')!

/** 저장소가 막힌 브라우저에서도 같은 카드가 되풀이되지 않게, 여기에도 적어 둔다. */
const seen = new Set<string>()

/** 이 브라우저에서 처음 만나는 적이 있으면 소개 카드를 띄운다. 띄웠으면 true를 돌려준다. */
export function showNewEnemy(enemies: readonly Enemy[], theme: Theme, onClose: () => void): boolean {
  const intro = enemies
    .map(({ kind }) => introOf(kind, theme))
    .find((intro) => intro && !seen.has(intro.key) && !loadFlag(() => localStorage, `seen-${intro.key}`))
  if (!intro) return false

  seen.add(intro.key)
  saveFlag(() => localStorage, `seen-${intro.key}`, true)
  heading.textContent = intro.heading
  holder.replaceChildren(createCard({ ...intro.card, keyLabel: 'Enter' }, onClose))
  panel.hidden = false
  return true
}

/** 기본 적은 처음부터 나오고 규칙이 단순해서 따로 소개하지 않는다. */
function introOf(kind: EnemyKind, theme: Theme): Intro | null {
  if (kind === 'grunt') return null

  const tiles = [enemyTile(kind, theme).frame]
  if (kind === 'boss') {
    return {
      // 지역마다 공격이 달라서 따로 소개한다.
      key: `boss-${theme}`,
      heading: '군주가 문을 지키고 있습니다',
      card: { ...BOSS_CARDS[theme], title: BOSS_NAMES[theme], tiles, look: 'boss', isAdvanced: true },
    }
  }
  return { key: kind, heading: '새로운 적', card: { ...CARDS[kind], tiles, look: kind } }
}

export function isEncounterOpen(): boolean {
  return !panel.hidden
}

export function closeEncounter() {
  panel.hidden = true
}
