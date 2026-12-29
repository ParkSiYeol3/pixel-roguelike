import type { Enemy, EnemyKind } from '../game/enemy'
import { loadFlag, saveFlag } from '../storage/flags'
import { createCard, type CardContent } from './card'

/** 기본 적은 처음부터 나오고 규칙이 단순해서 따로 소개하지 않는다. */
type SpecialKind = Exclude<EnemyKind, 'grunt'>

const CARDS: Record<SpecialKind, Omit<CardContent, 'look' | 'keyLabel'>> = {
  bat: {
    tiles: [120],
    title: '박쥐',
    subtitle: '한 턴에 두 번 움직인다',
    diagram: ['..x..', '.xxx.', 'xx@xx', '.xxx.', '..x..'],
    text: '두 칸 앞에 있어도 날아와서 문다. 두 칸 거리가 되면 한 칸 물러선 뒤, 다가온 박쥐를 먼저 때린다.',
  },
  ogre: {
    tiles: [109],
    title: '외눈 거인',
    subtitle: '한 턴 움직이고 한 턴 쉰다',
    diagram: ['x.x.x.'],
    text: '체력이 많고 세게 때린다. z가 뜨면 쉬는 턴이니 그때 때리고, 움직이는 턴에는 물러난다.',
  },
}

const panel = document.querySelector<HTMLElement>('#encounter')!
const holder = document.querySelector<HTMLElement>('#encounter-card')!

/** 저장소가 막힌 브라우저에서도 같은 카드가 되풀이되지 않게, 여기에도 적어 둔다. */
const seen = new Set<EnemyKind>()

/** 이 브라우저에서 처음 만나는 적이 있으면 소개 카드를 띄운다. 띄웠으면 true를 돌려준다. */
export function showNewEnemy(enemies: readonly Enemy[], onClose: () => void): boolean {
  const kind = enemies
    .map((enemy) => enemy.kind)
    .find((kind) => kind !== 'grunt' && !seen.has(kind) && !loadFlag(() => localStorage, `seen-${kind}`))
  if (!kind || kind === 'grunt') return false

  seen.add(kind)
  saveFlag(() => localStorage, `seen-${kind}`, true)
  holder.replaceChildren(createCard({ ...CARDS[kind], look: kind, keyLabel: 'Enter' }, onClose))
  panel.hidden = false
  return true
}

export function isEncounterOpen(): boolean {
  return !panel.hidden
}

export function closeEncounter() {
  panel.hidden = true
}
