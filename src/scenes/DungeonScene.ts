import Phaser from 'phaser'
import { enemyStats } from '../game/balance'
import type { Enemy } from '../game/enemy'
import { isDoubled, type Job } from '../game/job'
import {
  DIRECTIONS,
  distanceBetween,
  neighborAt,
  type Direction,
  type GameMap,
  type Position,
} from '../game/map'
import {
  isGameOver,
  promotionChoices,
  step,
  targetsToward,
  type Action,
  type GameState,
  type Player,
} from '../game/state'
import { isConfirmKey, isMuteKey, isRestartKey, keyToAction } from '../input/keyToAction'
import { loadBestArea, updateBestArea } from '../storage/bestArea'
import { loadFlag, saveFlag } from '../storage/flags'
import { closeEncounter, isEncounterOpen, showNewEnemy } from '../ui/encounter'
import { drawHud, drawMute } from '../ui/hud'
import { BEGINNER, JOB_INFO } from '../ui/jobInfo'
import { drawJobPicker } from '../ui/jobPicker'
import { drawMinimap } from '../ui/minimap'
import { drawResult } from '../ui/result'
import { Ambience } from './ambience'
import { EFFECT_COLORS, Effects, isCalm } from './effects'
import { Figure } from './figure'
import { WORLD_HEIGHT, WORLD_WIDTH } from './fitView'
import { addGlow } from './glow'
import { findLamps, keepLamps, type Lamp } from './light'
import { paintMap } from './paintMap'
import { Particles } from './particles'
import { loadSounds, playSound, soundOf } from './sounds'
import { strikeOf } from './strikes'
import {
  enemyTile,
  EXIT_TILE,
  ITEM_TILES,
  MARKER_TILE,
  SHADOW_COLOR,
  TILE_SIZE,
  type TileImage,
} from './tiles'

const SLIDE_MS = 100
const LUNGE_MS = 60

type Container = Phaser.GameObjects.Container

/** 상태를 화면에 그리고 입력을 step에 넘긴다. 규칙은 여기에 두지 않는다. */
export class DungeonScene extends Phaser.Scene {
  private state!: GameState
  /** 이번 판을 시작하기 전의 최고 기록. 결과 화면에서 새 기록인지 알려 줄 때 쓴다. */
  private previousBest = 0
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
    this.showState(this.startNewGame())
    this.startArea()
    loadSounds(this)

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => this.handleKey(event))
  }

  /** 매 프레임 불린다. 상태와 상관없이 계속 움직이는 것만 다룬다. */
  update(now: number, delta: number) {
    this.ambience.update(now, delta)
    this.particles.update(delta)
    if (isCalm()) return
    const figures = [this.player, ...this.enemyFigures.values(), ...this.itemFigures]
    figures.forEach((figure) => figure.update(now))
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
    if (isMuteKey(event)) return this.toggleMute()
    if (isRestartKey(event)) return this.restartIfOver()
    if (isEncounterOpen()) {
      if (isConfirmKey(event)) this.dismissEncounter()
      return
    }

    const action = keyToAction(event, promotionChoices(this.state))
    if (action) this.play(action)
  }

  private play(action: Action) {
    if (isEncounterOpen()) return

    const before = this.state
    const next = step(before, action)
    if (next === before) return

    if (action.type === 'move' && (action.direction === 'left' || action.direction === 'right')) {
      this.facesLeft = action.direction === 'left'
    }
    this.effects.unlocate()
    this.showState(next)
    this.showMovement(before)
    this.showEvents()
    if (next.areaNumber !== before.areaNumber) this.startArea()
  }

  /** 처음 만나는 적이 있으면 먼저 소개하고, 카드를 모두 닫으면 주인공이 어디 있는지 알려 준다. */
  private startArea() {
    if (showNewEnemy(this.state.enemies, () => this.dismissEncounter())) {
      playSound(this, 'card', 150)
      return
    }
    this.effects.locate(this.state.player)
    // 페이지를 연 직후에는 브라우저가 소리를 막는다. 그때 재생하면 첫 입력과 함께 뒤늦게 들린다.
    if (!this.sound.locked) playSound(this, 'locate', 250)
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

    drawHud(state, updateBestArea(() => localStorage, areaNumber))
    drawMinimap(state)
    drawJobPicker(state, (job) => this.play({ type: 'promote', job }))
    drawResult(state, this.previousBest)
  }

  /** 맵은 칸이 많아서, 지역이 바뀌거나 벽이 부서졌을 때만 다시 그린다. */
  private showMap({ map, theme, areaNumber }: GameState) {
    if (this.paintedMap === map) return

    if (this.paintedArea === areaNumber) {
      this.lamps = keepLamps(map, this.lamps)
    } else {
      this.lamps = findLamps(map, theme)
      this.effectLayer.removeAll(true)
      this.particles.clear()
    }
    paintMap(this.mapLayer, map, theme, this.lamps)
    this.ambience.setArea(theme, this.lamps, map)
    this.paintedMap = map
    this.paintedArea = areaNumber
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
  private showEvents() {
    const { events, player, theme } = this.state
    const colors = EFFECT_COLORS
    const strike = strikeOf(player.job)
    const isStrongHit = (damage: number) => damage > player.attack

    for (const event of events) {
      // 적의 공격은 플레이어의 행동이 보인 다음에 나오게 조금 늦춘다.
      const delay = event.type === 'enemyAttack' ? SLIDE_MS : 0
      const sound = soundOf(event, player.job)
      if (sound) playSound(this, sound, delay)

      switch (event.type) {
        case 'playerAttack': {
          this.lunge(this.player, player, neighborAt(player, event.direction))
          const hits = events.filter((other) => other.type === 'enemyHurt')
          this.effects.strike(strike, player, event.direction, {
            length: Math.max(1, ...hits.map((hit) => distanceBetween(hit, player))),
            isStrong: hits.some((hit) => isStrongHit(hit.damage)),
          })
          break
        }
        case 'enemyHurt': {
          const isStrong = isStrongHit(event.damage)
          this.effects.hit(event, strike.color, isStrong)
          this.effects.text(event, String(event.damage), isStrong ? colors.gold : colors.white, {
            isBig: isStrong,
          })
          if (isStrong) this.effects.shake(0.005)
          const figure = this.enemyFigures.get(event.id)
          figure?.push(this.time.now, player, event)
          this.flashWhite(figure)
          break
        }
        case 'extraTurn':
          this.effects.text({ x: player.x, y: player.y - 0.8 }, '한 번 더', colors.gold)
          this.effects.ring(player, colors.gold, 26)
          break
        case 'enemyDeath':
          this.effects.shatter(event, enemyTile(event.kind, theme))
          this.effects.shake(0.003)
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
          this.effects.text(player, `+${event.amount}`, colors.green, { delay: 150 })
          this.effects.rise(player, [colors.green, 0xa7f070, colors.white], 8 + event.amount * 3)
          this.effects.pillar(player, colors.green, 8 + event.amount * 3)
          break
        case 'takeItem':
          if (event.kind === 'whetstone') {
            this.effects.text(player, '공격력 +1', colors.gold)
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
          this.effects.flash(colors.red)
          this.effects.shatter(player, this.bodyTile(player.job))
          this.player.sprite.setAlpha(0.3)
          break
      }
    }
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
    if (player.job) {
      const weapon = this.tile({ sheet: 'dungeon', frame: JOB_INFO[player.job].weaponTile })
      weapon.setX(this.facesLeft ? -9 : 9).setFlipX(this.facesLeft)
      // 다음 공격이 2배면 무기가 금색으로 빛난다.
      if (isDoubled(player)) {
        weapon.setTint(EFFECT_COLORS.gold)
        figure.body.add(addGlow(this, weapon.x + 8, 8, EFFECT_COLORS.gold, 14, 0.8))
      }
      figure.body.add(weapon)
    }
    return figure
  }

  private bodyTile(job: Job | null): TileImage {
    return { sheet: 'dungeon', frame: (job ? JOB_INFO[job] : BEGINNER).bodyTile }
  }

  private addEnemy(enemy: Enemy, isReachable: boolean): Figure {
    const { id, kind, hp, isResting } = enemy
    const figure = this.addFigure(enemy, enemyTile(kind, this.state.theme), id * 2)
    // 바닥에 표시한 것처럼 보이게 몸보다 먼저 그린다.
    if (isReachable) figure.sprite.addAt(this.tile(MARKER_TILE).setTint(EFFECT_COLORS.red), 0)

    // 1이라도 남아 있으면 보이게 올림한다.
    const barWidth = Math.ceil((12 * hp) / enemyStats(this.state.areaNumber, kind).hp)
    // 맨 윗줄의 머리 위는 화면 위쪽 막대에 가려질 수 있어서 발밑에 둔다.
    const bar = this.add.graphics({ y: enemy.y > 1 ? -7 : 13 })
    bar.fillStyle(SHADOW_COLOR).fillRect(1, 0, 14, 4)
    bar.fillStyle(EFFECT_COLORS.red).fillRect(2, 1, barWidth, 2)
    if (isResting) drawRestMark(bar)
    figure.sprite.add(bar)
    return figure
  }

  /** 칸 위에 서 있는 것. 발밑에 그림자가 있고, 몸은 그림자와 따로 움직인다. */
  private addFigure(cell: Position, tile: TileImage, breath: number): Figure {
    const shadow = this.add.graphics()
    shadow.fillStyle(SHADOW_COLOR, 0.4).fillEllipse(8, 14, 14, 6)
    const body = this.add.container(0, 0, [this.tile(tile)])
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

/** 쉬고 있다는 뜻으로 체력 막대의 오른쪽 끝에 z를 그린다. */
function drawRestMark(shapes: Phaser.GameObjects.Graphics) {
  shapes.fillStyle(SHADOW_COLOR).fillRect(9, 0, 7, 7)
  shapes.fillStyle(EFFECT_COLORS.blue)
  shapes.fillRect(10, 1, 5, 1).fillRect(13, 2, 1, 1).fillRect(12, 3, 1, 1)
  shapes.fillRect(11, 4, 1, 1).fillRect(10, 5, 5, 1)
}
