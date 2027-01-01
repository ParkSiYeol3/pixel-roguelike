import Phaser from 'phaser'
import { EXPLOSION_RANGE } from '../game/balance'
import { tierOf, type Tier } from '../game/blessing'
import type { Aim } from '../game/boss'
import { affinityOf, type Affinity } from '../game/element'
import type { Enemy } from '../game/enemy'
import { isDoubled, isFocused, powerOf, type Job } from '../game/job'
import type { MonsterId } from '../game/monster'
import {
  DIRECTIONS,
  distanceBetween,
  isSamePosition,
  neighborAt,
  type Direction,
  type GameMap,
  type Position,
} from '../game/map'
import {
  blessingChoices,
  choicesOf,
  isExitLocked,
  isGameOver,
  step,
  targetsToward,
  whetstoneAttackOf,
  type Action,
  type GameState,
  type Player,
} from '../game/state'
import { isConfirmKey, isMuteKey, isRestartKey, keyToAction } from '../input/keyToAction'
import { loadBestArea, updateBestArea } from '../storage/bestArea'
import { loadCount, saveCount } from '../storage/count'
import { loadFlag, saveFlag } from '../storage/flags'
import { closeEncounter, isEncounterOpen, showIntro } from '../ui/encounter'
import { drawHud, drawMute } from '../ui/hud'
import { BLESSING_INFO } from '../ui/blessingInfo'
import { BEGINNER, JOB_INFO } from '../ui/jobInfo'
import { drawMinimap } from '../ui/minimap'
import { MONSTER_NAMES } from '../ui/monsterInfo'
import { drawPicker } from '../ui/picker'
import { drawResult } from '../ui/result'
import { closeTitle, isTitleOpen, showTitle } from '../ui/title'
import { TREASURE_INFO } from '../ui/treasureInfo'
import { Ambience } from './ambience'
import { EFFECT_COLORS, Effects, ELEMENT_COLORS, isCalm } from './effects'
import { Figure } from './figure'
import { WORLD_HEIGHT, WORLD_WIDTH } from './fitView'
import { addGlow } from './glow'
import { findLamps, keepLamps, type Lamp } from './light'
import { paintMap } from './paintMap'
import { Particles } from './particles'
import { loadSounds, playSound, soundOf, type SoundName } from './sounds'
import { strikeOf } from './strikes'
import {
  elementTile,
  EXIT_BARS_TILE,
  EXIT_TILE,
  ITEM_TILES,
  MARKER_TILE,
  monsterTile,
  SHADOW_COLOR,
  THEME_LOOKS,
  TILE_SIZE,
  type TileImage,
} from './tiles'

const SLIDE_MS = 100
const LUNGE_MS = 60
/** 보스는 다른 것보다 이만큼 크게 그린다. 자리는 똑같이 한 칸만 차지한다. */
const BOSS_SCALE = 2
const AIM_COLOR = 0xff0044
const AIM_EDGE_COLOR = 0xffc2cf
/** 이어서 터지는 폭발 사이의 간격 */
const BLAST_MS = 80
const ICE_COLOR = 0x8be9fd
/** 적의 체력 막대. 왼쪽 끝에 속성 그림이 놓인다. */
const BAR_X = 5
const BAR_WIDTH = 10

/** 처음 나온 몬스터가 이 칸 수 안으로 들어오면 이름을 띄운다. */
const NAME_RANGE = 4

/** 때릴 수 있는 적의 표시. 금색이면 2배, 회색이면 절반만 들어간다. */
const AFFINITY_COLORS: Record<Affinity, number> = {
  strong: EFFECT_COLORS.gold,
  even: EFFECT_COLORS.red,
  weak: 0x8b9bb4,
}

const TIER_COLORS: Record<Tier, number> = {
  common: 0xc0cbdc,
  rare: EFFECT_COLORS.gold,
  legendary: EFFECT_COLORS.purple,
}

type Container = Phaser.GameObjects.Container

/** 상태를 화면에 그리고 입력을 step에 넘긴다. 규칙은 여기에 두지 않는다. */
export class DungeonScene extends Phaser.Scene {
  private state!: GameState
  /** 이번 판을 시작하기 전의 최고 기록. 결과 화면에서 새 기록인지 알려 줄 때 쓴다. */
  private previousBest = 0
  /** 이번 판이 몇 번째 기사인지. 아직 한 판도 시작하지 않았으면 0이다. */
  private knightNumber = 0
  private paintedMap: GameMap | null = null
  private paintedArea = 0
  private lamps: readonly Lamp[] = []
  private mapLayer!: Container
  /** 턴마다 바뀌는 것(출구, 아이템, 적, 플레이어) */
  private thingLayer!: Container
  private effectLayer!: Container
  private particles!: Particles
  private effects!: Effects
  private ambience!: Ambience
  private player!: Figure
  private readonly enemyFigures = new Map<number, Figure>()
  private itemFigures: Figure[] = []
  /** 보스가 다음 턴에 공격할 칸의 표시. 없으면 null이다. */
  private aimMark: Phaser.GameObjects.Graphics | null = null
  /** 이 지역에서 이미 이름을 띄운 몬스터 */
  private readonly named = new Set<MonsterId>()
  /** 마지막으로 옆으로 움직인 쪽. 무기를 그쪽 손에 든다. */
  private facesLeft = false
  /**
   * 카메라가 따라가는 자리. 주인공이 있는 칸이다.
   * 주인공 그림을 바로 따라가면, 공격할 때 튀어나가는 동작까지 따라가서 맵이 흔들린다.
   */
  private readonly focus = { x: 0, y: 0 }

  constructor(private readonly startNewGame: () => GameState) {
    super('dungeon')
  }

  preload() {
    const size = { frameWidth: TILE_SIZE, frameHeight: TILE_SIZE }
    this.load.spritesheet('dungeon', '/tiles/dungeon.png', size)
    this.load.spritesheet('town', '/tiles/town.png', size)
    this.load.spritesheet('monsters', '/tiles/monsters.png', size)
    this.load.spritesheet('elements', '/tiles/elements.png', { frameWidth: 8, frameHeight: 8 })
  }

  /** 처음 열 때와 다시 시작할 때(scene.restart) 불린다. */
  create() {
    this.paintedMap = null
    this.paintedArea = 0
    this.facesLeft = false
    // 먼저 만든 것이 아래에 깔린다.
    this.mapLayer = this.add.container()
    const flames = this.add.graphics()
    const glowLayer = this.add.container()
    this.thingLayer = this.add.container()
    this.particles = new Particles(this.add.graphics())
    this.effectLayer = this.add.container()
    this.effects = new Effects(this, this.effectLayer, this.particles)
    this.ambience = new Ambience(glowLayer, flames, this.particles, isCalm())
    // 맵이 화면에 다 들어가면 움직이지 않는다. 다 들어가지 않으면 맵 밖이 보이지 않는 데까지만 따라간다.
    this.cameras.main
      .setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT)
      .startFollow(this.focus, true, 1, 1, -TILE_SIZE / 2, -TILE_SIZE / 2)
    this.setMuted(loadFlag(() => localStorage, 'muted'))
    this.previousBest = loadBestArea(() => localStorage)
    // 페이지를 열었을 때만 제목 화면을 보여 주고, 다시 시작할 때는 바로 던전으로 들어간다.
    const isOpening = this.knightNumber === 0
    // 저장소가 막혀 있으면 이번에 연 페이지에서 쓰러진 수만 센다.
    this.knightNumber = Math.max(this.knightNumber, loadCount(() => localStorage, 'fallen')) + 1
    this.showState(this.startNewGame())
    if (isOpening) showTitle(this.knightNumber, this.previousBest)
    else this.startArea()
    loadSounds(this)

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => this.handleKey(event))
  }

  /** 매 프레임 불린다. 상태와 상관없이 계속 움직이는 것만 다룬다. */
  update(now: number, delta: number) {
    this.ambience.update(now, delta)
    this.particles.update(delta)
    if (isCalm()) return
    this.aimMark?.setAlpha(0.8 + Math.sin(now / 110) * 0.2)
    const figures = [this.player, ...this.enemyFigures.values(), ...this.itemFigures]
    figures.forEach((figure) => figure.update(now))
  }

  /** 제목 화면을 닫고 첫 지역을 시작한다. */
  begin() {
    if (!isTitleOpen()) return
    closeTitle()
    this.effects.fadeIn()
    playSound(this, 'confirm')
    this.startArea()
  }

  restartIfOver() {
    if (isGameOver(this.state)) this.scene.restart()
  }

  move(direction: Direction) {
    this.play({ type: 'move', direction })
  }

  toggleMute() {
    const isMuted = !this.sound.mute
    saveFlag(() => localStorage, 'muted', isMuted)
    this.setMuted(isMuted)
  }

  private setMuted(isMuted: boolean) {
    this.sound.mute = isMuted
    drawMute(isMuted)
  }

  private handleKey(event: KeyboardEvent) {
    if (isTitleOpen()) {
      // 잘못 누를 일이 없는 화면이라, 움직이는 키를 눌러도 시작한다.
      if (isConfirmKey(event) || keyToAction(event, [])) this.begin()
      return
    }
    if (isMuteKey(event)) return this.toggleMute()
    if (isRestartKey(event)) return this.restartIfOver()
    if (isEncounterOpen()) {
      if (isConfirmKey(event)) this.dismissEncounter()
      return
    }

    const action = keyToAction(event, choicesOf(this.state))
    if (action) this.play(action)
  }

  private play(action: Action) {
    if (isTitleOpen() || isEncounterOpen()) return

    const before = this.state
    const next = step(before, action)
    if (next === before) return this.showLockedExit(action)

    if (action.type === 'move' && (action.direction === 'left' || action.direction === 'right')) {
      this.facesLeft = action.direction === 'left'
    }
    this.effects.unlocate()
    this.showState(next)
    this.showMovement(before)
    this.showEvents(before)
    this.announceLegendary(before)
    if (next.areaNumber !== before.areaNumber) this.startArea()
    else this.showName()
  }

  /** 잠긴 문으로 나가려고 하면 잠겼다고 알려 준다. */
  private showLockedExit(action: Action) {
    const { player, exit } = this.state
    if (action.type !== 'move' || !isExitLocked(this.state) || isGameOver(this.state)) return
    if (!isSamePosition(neighborAt(player, action.direction), exit)) return
    this.effects.text(exit, '잠김', EFFECT_COLORS.red)
    playSound(this, 'locked')
  }

  /** 새로 나온 축복이 전설이면 소리와 빛으로 알린다. */
  private announceLegendary(before: GameState) {
    const offer = blessingChoices(this.state)
    const isNew = offer.join() !== blessingChoices(before).join()
    if (!isNew || !offer[0] || tierOf(offer[0]) !== 'legendary') return
    this.effects.flash(EFFECT_COLORS.purple)
    playSound(this, 'legendary', 200)
  }

  /** 이 지역에서 처음 다가온 몬스터의 이름을 띄운다. 한 턴에 하나씩만 띄워서 글자가 겹치지 않게 한다. */
  private showName() {
    const { enemies, player } = this.state
    const isNew = ({ monster }: Enemy) => !this.named.has(monster)
    const near = enemies.find((enemy) => isNew(enemy) && distanceBetween(enemy, player) <= NAME_RANGE)
    if (!near) return
    this.named.add(near.monster)
    const { x, y, monster, element } = near
    this.effects.text({ x, y: y - 0.5 }, MONSTER_NAMES[monster], ELEMENT_COLORS[element], {
      duration: 1400,
    })
  }

  /** 처음 보는 규칙이나 적이 있으면 먼저 소개하고, 카드를 모두 닫으면 주인공이 어디 있는지 알려 준다. */
  private startArea() {
    const { enemies } = this.state
    if (showIntro(enemies, () => this.dismissEncounter())) {
      playSound(this, 'card', 150)
      return
    }
    this.effects.locate(this.state.player)
    playSound(this, isExitLocked(this.state) ? 'bossArea' : 'locate', 250)
  }

  private dismissEncounter() {
    if (!isEncounterOpen()) return
    closeEncounter()
    playSound(this, 'confirm')
    this.startArea()
  }

  /** 상태를 보고 처음부터 다시 그린다. 그래서 죽은 적이나 주운 아이템을 따로 지우지 않아도 된다. */
  private showState(state: GameState) {
    this.state = state
    const { player, enemies, items, exit, areaNumber } = state
    this.showMap(state)

    this.tweens.killTweensOf([...this.thingLayer.list, this.focus])
    this.focus.x = player.x * TILE_SIZE
    this.focus.y = player.y * TILE_SIZE
    this.thingLayer.removeAll(true)
    this.addExit(exit)
    this.itemFigures = items.map((item) => {
      const figure = this.addFigure(item, ITEM_TILES[item.kind], item.x)
      const color = item.kind === 'potion' ? EFFECT_COLORS.red : EFFECT_COLORS.gold
      figure.sprite.addAt(addGlow(this, 8, 8, color, 16, 0.6), 0)
      return figure
    })

    // 지금 공격할 수 있는 적을 표시한다. 창병이나 전사는 멀거나 비스듬한 적도 때릴 수 있다.
    const reachable = new Set(DIRECTIONS.flatMap((direction) => targetsToward(state, direction)))
    this.enemyFigures.clear()
    enemies.forEach((enemy) => {
      this.enemyFigures.set(enemy.id, this.addEnemy(enemy, reachable.has(enemy)))
    })
    this.player = this.addPlayer(player)
    // 아래쪽에 있는 것일수록 앞에 있는 것이라 나중에 그린다.
    this.thingLayer.sort('y')
    this.showBoss(enemies.find(({ kind }) => kind === 'boss'))

    drawHud(state, updateBestArea(() => localStorage, areaNumber))
    drawMinimap(state)
    drawPicker(state, (choice) => this.play(choice))
    drawResult(state, this.previousBest, this.knightNumber)
  }

  /** 맵은 칸이 많아서, 지역이 바뀌거나 보스가 벽을 부쉈을 때만 다시 그린다. */
  private showMap({ map, theme, areaNumber }: GameState) {
    if (this.paintedMap === map) return

    if (this.paintedArea === areaNumber) {
      this.lamps = keepLamps(map, this.lamps)
    } else {
      this.lamps = findLamps(map, theme)
      this.effectLayer.removeAll(true)
      this.particles.clear()
      this.named.clear()
    }
    paintMap(this.mapLayer, map, theme, this.lamps)
    this.ambience.setArea(theme, this.lamps, map)
    this.paintedMap = map
    this.paintedArea = areaNumber
  }

  /** 보스는 커서 옆 칸까지 가리므로 맨 뒤에 그리고, 그 바로 위에 공격할 칸을 붉게 표시한다. */
  private showBoss(boss: Enemy | undefined) {
    this.aimMark = null
    const figure = boss && this.enemyFigures.get(boss.id)
    if (!figure) return

    this.thingLayer.sendToBack(figure.sprite)
    if (!boss.aim) return
    this.aimMark = drawAim(this.add.graphics(), boss.aim)
    this.thingLayer.addAt(this.aimMark, 1)
  }

  /** 자리가 바뀐 캐릭터를 원래 자리에서 새 자리로 미끄러지게 한다. 카메라도 주인공과 함께 움직인다. */
  private showMovement(before: GameState) {
    if (before.areaNumber !== this.state.areaNumber) return

    const now = this.time.now
    const slide = (target: { x: number; y: number } | undefined, from: Position) => {
      const [x, y] = [from.x * TILE_SIZE, from.y * TILE_SIZE]
      if (!target || (target.x === x && target.y === y)) return false
      this.tweens.add({
        targets: target,
        x: { from: x, to: target.x },
        y: { from: y, to: target.y },
        duration: SLIDE_MS,
      })
      return true
    }
    if (slide(this.player.sprite, before.player)) {
      this.player.hop(now)
      this.effects.dust(before.player)
    }
    slide(this.focus, before.player)
    before.enemies.forEach((enemy) => {
      const figure = this.enemyFigures.get(enemy.id)
      if (slide(figure?.sprite, enemy)) figure?.hop(now)
    })
  }

  /** 이번 턴에 일어난 일을 순서대로 효과와 소리로 보여 준다. */
  private showEvents(before: GameState) {
    const { events, player, theme, enemies } = this.state
    const colors = EFFECT_COLORS
    // 공격은 때릴 때 무기에 있던 속성의 색으로 보인다.
    const { element } = before.player
    const jobStrike = strikeOf(player.job)
    const strike = element ? { ...jobStrike, color: ELEMENT_COLORS[element] } : jobStrike
    const boss = enemies.find(({ kind }) => kind === 'boss')
    const isStrongHit = (damage: number) => damage > powerOf(player)
    // 여럿을 한꺼번에 때려도 같은 소리는 한 번만 낸다. 겹치면 그만큼 커진다.
    const played = new Set<SoundName>()
    let blasts = 0
    // 번개나 폭발에 맞은 적까지 무기가 닿은 것처럼 보이지 않게, 직접 때린 것은 그 앞까지만 본다.
    const afterStrike = events.findIndex(({ type }) => type === 'storm' || type === 'explode')
    const directHits = events
      .slice(0, afterStrike < 0 ? undefined : afterStrike)
      .filter((event) => event.type === 'enemyHurt')
    // 한 턴에 여러 번 맞거나 회복하면 숫자가 겹치므로, 더해서 한 번만 띄운다.
    const damages = new Map<number, number>()
    let healed = 0
    for (const event of events) {
      if (event.type === 'enemyHurt') {
        damages.set(event.id, (damages.get(event.id) ?? 0) + event.damage)
      }
      if (event.type === 'heal') healed += event.amount
    }

    for (const event of events) {
      // 적의 공격은 플레이어의 행동이 보인 다음에 나오게 조금 늦춘다.
      const delay = event.type === 'enemyAttack' ? SLIDE_MS : 0
      const sound = soundOf(event, player.job)
      if (sound && !played.has(sound)) {
        played.add(sound)
        playSound(this, sound, delay)
      }

      switch (event.type) {
        case 'playerAttack': {
          this.lunge(this.player, player, neighborAt(player, event.direction))
          this.effects.strike(strike, player, event.direction, {
            length: Math.max(1, ...directHits.map((hit) => distanceBetween(hit, player))),
            isStrong: directHits.some((hit) => isStrongHit(hit.damage)),
          })
          break
        }
        case 'enemyHurt': {
          const isStrong = directHits.includes(event) && isStrongHit(event.damage)
          this.effects.hit(event, strike.color, isStrong)
          const damage = damages.get(event.id)
          if (damage) {
            const color = event.affinity === 'weak' ? colors.smoke : colors.white
            this.effects.text(event, String(damage), isStrong ? colors.gold : color, {
              isBig: isStrong,
            })
            damages.delete(event.id)
          }
          if (isStrong) this.effects.shake(0.005)
          const figure = this.enemyFigures.get(event.id)
          figure?.push(this.time.now, player, event)
          this.flashWhite(figure)
          break
        }
        case 'freeze':
          this.effects.burst(event, [ICE_COLOR, colors.white, colors.blue], 14, 60)
          this.effects.ring(event, ICE_COLOR, 18)
          break
        case 'reap':
          this.effects.ring(event, colors.purple, 24)
          this.effects.burst(event, [colors.purple, 0x68386c, colors.white], 16, 90)
          break
        case 'storm':
          this.effects.lightning(event, colors.gold)
          this.effects.burst(event, [colors.gold, colors.white], 12, 90)
          break
        case 'explode':
          this.effects.blast(event, EXPLOSION_RANGE, blasts * BLAST_MS)
          blasts += 1
          break
        case 'extraTurn':
          this.effects.text({ x: player.x, y: player.y - 0.8 }, '한 번 더', colors.gold)
          this.effects.ring(player, colors.gold, 26)
          break
        case 'enemyDeath':
          if (event.kind === 'boss') {
            this.showBossDeath(event, event.monster)
            break
          }
          this.effects.shatter(event, monsterTile(event.monster))
          this.effects.shake(0.003)
          break
        case 'absorb':
          this.effects.absorb(event, player, event.element)
          break
        case 'bossAim':
          if (boss) this.effects.text({ x: boss.x, y: boss.y - 1 }, '!', colors.red, { isBig: true })
          break
        case 'bossStrike':
          // 반격으로 쓰러졌으면 보스가 없다. 그때는 쓰러지는 모습만 보여 준다.
          if (boss) {
            this.effects.bossStrike(event.skill, ELEMENT_COLORS[boss.element], boss, event.cells)
          }
          break
        case 'bossSummon':
          event.cells.forEach((cell) => {
            this.effects.pillar(cell, colors.purple, 14)
            this.effects.burst(cell, [colors.purple, colors.white], 14, 80)
          })
          break
        case 'breakWalls':
          event.cells.forEach((cell) => {
            this.effects.burst(cell, THEME_LOOKS[theme].debris, 16, 90)
          })
          this.effects.shake(0.007)
          break
        case 'enemyAttack': {
          const attacker = this.state.enemies.find(({ id }) => id === event.id)
          if (attacker) this.lunge(this.enemyFigures.get(event.id), attacker, player, delay)
          if (event.damage === 0) {
            // 같은 턴에 나온 피해 숫자와 겹치지 않게 더 위에 띄운다.
            this.effects.text({ x: player.x, y: player.y - 0.8 }, '막음', colors.blue, { delay })
            this.effects.shield(player, colors.blue, delay)
            break
          }
          this.effects.text(player, `-${event.damage}`, colors.red, { delay })
          this.time.delayedCall(delay, () => {
            this.effects.burst(player, [colors.red, 0x9e2835], 6 + event.damage * 4, 70)
            this.effects.shake(0.004 * event.damage)
          })
          break
        }
        case 'heal':
          if (healed > 0) this.effects.text(player, `+${healed}`, colors.green, { delay: 150 })
          healed = 0
          this.effects.rise(player, [colors.green, 0xa7f070, colors.white], 8 + event.amount * 3)
          this.effects.pillar(player, colors.green, 8 + event.amount * 3)
          break
        case 'takeTreasure':
          this.effects.rays(player, colors.gold)
          this.effects.pillar(player, colors.gold, 26)
          this.effects.ring(player, colors.gold, 60)
          this.effects.burst(player, [colors.gold, colors.white, 0xfeae34], 40, 110)
          this.effects.text(
            { x: player.x, y: player.y - 0.8 },
            TREASURE_INFO[event.treasure].name,
            colors.gold,
          )
          break
        case 'revive':
          this.effects.flash(colors.gold)
          this.effects.rays(player, colors.gold)
          this.effects.pillar(player, colors.white, 26)
          this.effects.rise(player, [colors.gold, colors.white], 30)
          this.effects.text({ x: player.x, y: player.y - 0.8 }, '되살아남', colors.gold, {
            delay: 200,
          })
          break
        case 'endure':
          this.effects.flash(colors.gold)
          this.effects.pillar(player, 0xf77622, 26)
          this.effects.rise(player, [colors.gold, 0xf77622, colors.red], 36)
          this.effects.text({ x: player.x, y: player.y - 0.8 }, '되살아남', colors.gold, {
            delay: 200,
          })
          break
        case 'levelUp':
          this.effects.ring(player, colors.gold, 40)
          this.effects.rise(player, [colors.gold, colors.white], 18)
          this.effects.text({ x: player.x, y: player.y - 1.6 }, `레벨 ${event.level}`, colors.gold)
          break
        case 'takeBlessing': {
          const tier = tierOf(event.blessing)
          const color = TIER_COLORS[tier]
          this.effects.pillar(player, color, 22)
          this.effects.ring(player, color, 50)
          this.effects.burst(player, [color, colors.white], 30, 110)
          if (tier !== 'common') this.effects.rays(player, color)
          if (tier === 'legendary') {
            this.effects.flash(colors.white)
            this.effects.ring(player, colors.gold, 90, 120)
            this.effects.rise(player, [colors.purple, colors.blue, colors.gold, colors.red], 40)
          }
          this.effects.text(
            { x: player.x, y: player.y - 0.8 },
            BLESSING_INFO[event.blessing].name,
            color,
          )
          break
        }
        case 'takeItem':
          if (event.kind === 'whetstone') {
            const gained = powerOf({ ...player, attack: whetstoneAttackOf(player) })
            this.effects.text(player, `공격력 +${gained}`, colors.gold)
            this.effects.burst(player, [colors.gold, colors.white, 0xfeae34], 26, 90)
            this.effects.pillar(player, colors.gold, 18)
            this.effects.ring(player, colors.gold, 30)
          }
          break
        case 'clear':
          this.effects.text({ x: player.x, y: player.y - 1 }, '모두 물리침', colors.gold, {
            delay: 200,
          })
          // 마지막 적이 쓰러진 자리에 떨어지는 숫돌을 빛기둥으로 알려 준다.
          this.state.items
            .filter(({ kind }) => kind === 'whetstone')
            .forEach((item) => {
              this.effects.pillar(item, colors.gold, 14, 200)
              this.effects.ring(item, colors.gold, 40, 200)
            })
          break
        case 'promote':
          this.effects.flash(colors.white)
          this.effects.rays(player, strike.color)
          this.effects.pillar(player, strike.color, 30)
          this.effects.ring(player, strike.color, 50)
          this.effects.ring(player, colors.gold, 80, 120)
          this.effects.burst(player, [strike.color, colors.gold, colors.white], 60, 130)
          this.effects.rise(player, [colors.gold, strike.color], 24)
          this.effects.text(player, JOB_INFO[event.job].name, colors.gold, { isBig: true })
          break
        case 'enterArea':
          this.effects.fadeIn()
          break
        case 'gameOver':
          saveCount(() => localStorage, 'fallen', this.knightNumber)
          this.effects.flash(colors.red)
          this.effects.shatter(player, this.bodyTile(player.job))
          this.player.sprite.setAlpha(0.3)
          break
      }
    }
  }

  /** 보스는 크게 부서지고, 떨어진 상자를 빛기둥으로 알려 준다. */
  private showBossDeath(cell: Position, monster: MonsterId) {
    const { gold, white, red } = EFFECT_COLORS
    this.effects.flash(white)
    this.effects.shatter(cell, monsterTile(monster), BOSS_SCALE)
    this.effects.rays(cell, gold)
    this.effects.ring(cell, red, 60)
    this.effects.ring(cell, gold, 90, 120)
    this.effects.burst(cell, [red, gold, white], 40, 140)
    this.effects.pillar(cell, gold, 20, 250)
    this.effects.shake(0.02)
  }

  /** 때리는 쪽으로 살짝 튀어나갔다가 돌아온다. */
  private lunge(figure: Figure | undefined, from: Position, to: Position, delay = 0) {
    this.tweens.add({
      targets: figure?.sprite ?? [],
      x: from.x * TILE_SIZE + Math.sign(to.x - from.x) * 7,
      y: from.y * TILE_SIZE + Math.sign(to.y - from.y) * 7,
      duration: LUNGE_MS,
      delay,
      yoyo: true,
    })
  }

  private flashWhite(figure: Figure | undefined) {
    const image = figure?.body.first
    if (!(image instanceof Phaser.GameObjects.Image)) return
    image.setTintMode(Phaser.TintModes.FILL)
    this.time.delayedCall(LUNGE_MS, () => image.active && image.setTintMode(Phaser.TintModes.MULTIPLY))
  }

  private addExit(cell: Position) {
    if (isExitLocked(this.state)) {
      this.addThing(cell, [
        addGlow(this, 8, 8, EFFECT_COLORS.red, 24, 0.5),
        this.tile(EXIT_TILE).setTint(0x8b9bb4),
        this.tile(EXIT_BARS_TILE),
      ])
      return
    }
    // 지역의 적을 모두 잡으면 문이 더 밝게 빛나서, 이제 나갈 차례라는 것을 알려 준다.
    const isCleared = this.state.enemies.length === 0
    this.addThing(cell, [
      addGlow(this, 8, 8, EFFECT_COLORS.gold, isCleared ? 44 : 24, isCleared ? 1 : 0.6),
      this.tile(EXIT_TILE),
      this.tile(MARKER_TILE).setTint(EFFECT_COLORS.gold),
    ])
  }

  private addPlayer(player: Player): Figure {
    const figure = this.addFigure(player, this.bodyTile(player.job), 0)
    // 주인공이 든 등불
    figure.sprite.addAt(addGlow(this, 8, 8, 0xfee7a1, 46, 0.32), 0)
    figure.body.list.forEach((part) => (part as Phaser.GameObjects.Image).setFlipX(this.facesLeft))
    // 무기에 옮겨 온 속성이 은은하게 빛난다. 아직 무기가 없으면 주먹이 빛난다.
    const handX = this.facesLeft ? -1 : 17
    const color = player.element && ELEMENT_COLORS[player.element]
    if (color !== null) figure.body.add(addGlow(this, handX, 8, color, 13, 0.75))
    if (player.job) {
      const weapon = this.tile({ sheet: 'dungeon', frame: JOB_INFO[player.job].weaponTile })
      weapon.setX(handX - 8).setFlipX(this.facesLeft)
      if (color !== null) weapon.setTint(color)
      // 다음 공격이 2배면 무기가 금색으로 빛난다.
      if (isDoubled(player) || isFocused(player)) {
        weapon.setTint(EFFECT_COLORS.gold)
        figure.body.add(addGlow(this, handX, 8, EFFECT_COLORS.gold, 14, 0.8))
      }
      figure.body.add(weapon)
    }
    return figure
  }

  private bodyTile(job: Job | null): TileImage {
    return { sheet: 'dungeon', frame: (job ? JOB_INFO[job] : BEGINNER).bodyTile }
  }

  private addEnemy(enemy: Enemy, isReachable: boolean): Figure {
    const { id, kind, monster, element, hp, maxHp, isResting } = enemy
    const affinity = affinityOf(this.state.player.element, element)
    const scale = kind === 'boss' ? BOSS_SCALE : 1
    const figure = this.addFigure(enemy, monsterTile(monster), id * 2, scale)
    // 바닥에 표시한 것처럼 보이게 몸보다 먼저 그린다.
    if (isReachable) {
      figure.sprite.addAt(this.tile(MARKER_TILE).setTint(AFFINITY_COLORS[affinity]), 0)
    }

    // 맨 윗줄의 머리 위는 화면 위쪽 막대에 가려질 수 있어서 발밑에 둔다.
    const bar = this.add.graphics({ y: enemy.y > 1 ? -7 : 13 })
    // 보스의 체력은 화면 위쪽 막대에 크게 나온다.
    if (kind !== 'boss') {
      // 1이라도 남아 있으면 보이게 올림한다.
      const barWidth = Math.ceil((BAR_WIDTH * hp) / maxHp)
      bar.fillStyle(SHADOW_COLOR).fillRect(BAR_X - 1, 0, BAR_WIDTH + 2, 4)
      bar.fillStyle(EFFECT_COLORS.red).fillRect(BAR_X, 1, barWidth, 2)
    }
    if (isResting) drawRestMark(bar)
    drawAffinity(bar, affinity)
    // 기본 적과 박쥐는 얼었을 때만 쉰다.
    if (isResting && kind !== 'ogre' && kind !== 'boss') {
      const image = figure.body.first as Phaser.GameObjects.Image
      image.setTint(ICE_COLOR)
    }
    const icon = this.tile(elementTile(element)).setPosition(-3, bar.y - 2)
    figure.sprite.add([bar, icon])
    return figure
  }

  /** 칸 위에 서 있는 것. 발밑에 그림자가 있고, 몸은 그림자와 따로 움직인다. */
  private addFigure(cell: Position, tile: TileImage, breath: number, scale = 1): Figure {
    // 크게 그리면 칸의 가운데에서 사방으로 이만큼씩 커진다.
    const extra = (TILE_SIZE * (scale - 1)) / 2
    const shadow = this.add.graphics()
    shadow.fillStyle(SHADOW_COLOR, 0.4).fillEllipse(8, 14 + extra, 14 * scale, 6 * scale)
    const image = this.tile(tile).setScale(scale).setPosition(-extra, -extra)
    const body = this.add.container(0, 0, [image])
    return new Figure(this.addThing(cell, [shadow, body]), body, breath)
  }

  /** 칸 하나에 놓이는 것. 그 위에 덧그리는 것까지 함께 움직이도록 묶어 둔다. */
  private addThing(cell: Position, parts: Phaser.GameObjects.GameObject[]): Container {
    const thing = this.add.container(cell.x * TILE_SIZE, cell.y * TILE_SIZE, parts)
    this.thingLayer.add(thing)
    return thing
  }

  private tile({ sheet, frame }: TileImage): Phaser.GameObjects.Image {
    return this.make.image({ key: sheet, frame, origin: 0 }, false)
  }
}

/** 공격할 칸마다 붉은 네모를 그린다. 바닥이 붉은 지역에서도 보이게 테두리를 밝게 한다. */
function drawAim(shapes: Phaser.GameObjects.Graphics, { cells }: Aim) {
  for (const cell of cells) {
    const [x, y] = [cell.x * TILE_SIZE, cell.y * TILE_SIZE]
    shapes.fillStyle(AIM_COLOR, 0.55).fillRect(x + 1, y + 1, 14, 14)
    shapes.lineStyle(1, AIM_EDGE_COLOR, 0.9).strokeRect(x + 1.5, y + 1.5, 13, 13)
  }
  return shapes
}

/** 속성 그림의 왼쪽에, 내가 이기면 위로 가는 금색 화살표, 지면 아래로 가는 회색 화살표를 그린다. */
function drawAffinity(shapes: Phaser.GameObjects.Graphics, affinity: Affinity) {
  if (affinity === 'even') return
  const isStrong = affinity === 'strong'
  shapes.fillStyle(SHADOW_COLOR).fillRect(-10, -1, 7, 5)
  shapes.fillStyle(AFFINITY_COLORS[affinity])
  for (let i = 0; i < 3; i++) shapes.fillRect(-7 - i, isStrong ? i : 2 - i, 1 + i * 2, 1)
}

/** 쉬고 있다는 뜻으로 체력 막대의 오른쪽 끝에 z를 그린다. */
function drawRestMark(shapes: Phaser.GameObjects.Graphics) {
  shapes.fillStyle(SHADOW_COLOR).fillRect(9, 0, 7, 7)
  shapes.fillStyle(EFFECT_COLORS.blue)
  shapes.fillRect(10, 1, 5, 1).fillRect(13, 2, 1, 1).fillRect(12, 3, 1, 1)
  shapes.fillRect(11, 4, 1, 1).fillRect(10, 5, 5, 1)
}
