import type Phaser from 'phaser'
import type { BossSkill } from '../game/boss'
import type { Element } from '../game/element'
import type { Direction, Position } from '../game/map'
import { addGlow } from './glow'
import type { Particles, Spray } from './particles'
import { ANGLES, type Strike } from './strikes'
import { elementTile, HIT_TILE, SHADOW_COLOR, TILE_SIZE, type TileImage } from './tiles'

export const EFFECT_COLORS = {
  white: 0xffffff,
  red: 0xe43b44,
  green: 0x63c74d,
  gold: 0xfee761,
  blue: 0x2ce8f5,
  smoke: 0xc0cbdc,
  purple: 0xc874ff,
}

export const ELEMENT_COLORS: Record<Element, number> = {
  water: 0x3fa9ff,
  fire: 0xf77622,
  grass: 0x63c74d,
  earth: 0xd9a066,
  lightning: EFFECT_COLORS.gold,
  air: 0xbdf3ff,
}

/** 화면 흔들림이나 번쩍임이 불편한 사람을 위한 시스템 설정을 따른다. */
export const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const toCssColor = (color: number) => `#${color.toString(16).padStart(6, '0')}`

const centerOf = ({ x, y }: Position) => ({
  x: x * TILE_SIZE + TILE_SIZE / 2,
  y: y * TILE_SIZE + TILE_SIZE / 2,
})

const ABSORB_MS = 220

/** 바닥에 놓인 원은 비스듬히 내려다보면 납작해 보인다. */
const FLATNESS = 0.55

/**
 * 잠깐 나왔다가 사라지는 효과들. 모두 layer에 넣어 두고, 끝나면 스스로 지워진다.
 * 게임 상태와 상관없어서, 재생되는 동안에도 다음 행동을 할 수 있다.
 */
export class Effects {
  private locator: Phaser.GameObjects.Graphics | null = null
  /** 그림을 이루는 조각들. 같은 적이 쓰러질 때마다 그림을 다시 읽지 않게 담아 둔다. */
  private readonly pieces = new Map<string, readonly { x: number; y: number; color: number }[]>()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly layer: Phaser.GameObjects.Container,
    private readonly particles: Particles,
  ) {}

  /** 주인공이 어디 있는지 알려 준다. unlocate를 부를 때까지 화살표가 남는다. */
  locate(cell: Position) {
    this.unlocate()
    const { x, y } = centerOf(cell)
    // 맨 윗줄은 위쪽 막대에 가려지므로, 맵 위쪽에서 시작하면 아래에서 위를 가리킨다.
    const side = cell.y > 2 ? -1 : 1
    const arrow = drawArrow(this.scene.add.graphics()).setPosition(x, y + side * 14)
    arrow.scaleY = -side

    this.locator = arrow
    this.layer.add(arrow)
    if (isCalm()) return

    this.scene.tweens.add({
      targets: arrow,
      y: arrow.y + side * 5,
      ease: 'Sine.easeInOut',
      duration: 300,
      yoyo: true,
      repeat: -1,
    })
  }

  unlocate() {
    if (!this.locator) return
    this.scene.tweens.killTweensOf(this.locator)
    this.locator.destroy()
    this.locator = null
  }

  /** 캐릭터 위로 떠오르는 글자. isBig이면 두 배로 크게 띄운다. */
  text(
    cell: Position,
    text: string,
    color: number,
    { delay = 0, isBig = false, duration = 750 } = {},
  ) {
    const { x, y } = centerOf(cell)
    const size = isBig ? 2 : 1
    // 크게 나타났다가 제 크기로 줄어들어서 때리는 느낌이 난다.
    const startSize = isCalm() ? size : size + 0.6
    const label = this.scene.add
      .text(x, y - TILE_SIZE / 2, text, {
        fontFamily: 'Galmuri11',
        fontSize: 12,
        color: toCssColor(color),
        stroke: toCssColor(SHADOW_COLOR),
        strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
      .setScale(startSize)
      .setVisible(delay === 0)
    this.fadeOut(label, { y: label.y - 14, duration, delay })
    this.scene.tweens.add({
      targets: label,
      scale: size,
      duration: 140,
      delay,
      onStart: () => label.setVisible(true),
    })
  }

  /** 직업에 맞는 모양으로 공격한다. length는 가장 먼 적까지의 칸 수다. */
  strike(
    { shape, color }: Strike,
    from: Position,
    direction: Direction,
    { length, isStrong }: { length: number; isStrong: boolean },
  ) {
    const angle = ANGLES[direction]
    const { x, y } = centerOf(from)
    const weight = isStrong ? 1.6 : 1

    switch (shape) {
      case 'punch':
        this.crescent(x, y, angle - 0.5, 1, 13, 3 * weight, color)
        break
      case 'sweep':
        this.crescent(x, y, angle - 1.4, 2.8, 17, 6 * weight, color)
        break
      case 'spin':
        // 앞에서 시작해 한 바퀴를 돈다.
        this.crescent(x, y, angle, Math.PI * 2, 22, 6 * weight, color)
        break
      case 'thrust':
        this.lance(x, y, angle, length * TILE_SIZE + 6, 6 * weight, color)
        break
    }
    if (isStrong) this.ring(from, color, 34)
  }

  /** 보스의 공격. 맞는 칸마다 공격에 어울리는 모양이 보스의 속성 색으로 나타난다. */
  bossStrike(skill: BossSkill, color: number, boss: Position, cells: readonly Position[]) {
    const { x, y } = centerOf(boss)
    const spin = (radius: number) =>
      this.crescent(x, y, -Math.PI / 2, Math.PI * 2, radius, 10, color)
    if (skill === 'slam') spin(26)
    if (skill === 'eye') spin(42)
    if (skill === 'gale') this.ring(boss, color, 48)
    const last = cells.at(-1)
    if (skill === 'vine' && last) {
      const end = centerOf(last)
      const length = Math.hypot(end.x - x, end.y - y)
      this.lance(x, y, Math.atan2(end.y - y, end.x - x), length, 9, color)
    }
    for (const cell of cells) {
      if (skill === 'bolt') this.lightning(cell, color)
      if (skill === 'web') this.web(cell, color)
      if (skill === 'flame') this.rise(cell, [color, EFFECT_COLORS.gold, EFFECT_COLORS.red], 10)
      this.burst(cell, [color, EFFECT_COLORS.white, EFFECT_COLORS.smoke], 6, 70)
    }
    this.shake(0.012)
  }

  /** 쓰러진 적에게서 속성이 날아와 무기에 스며든다. */
  absorb(from: Position, to: Position, element: Element) {
    const color = ELEMENT_COLORS[element]
    const [start, end] = [centerOf(from), centerOf(to)]
    const { sheet, frame } = elementTile(element)
    const icon = this.scene.add.image(start.x, start.y, sheet, frame).setScale(2)
    this.layer.add(icon)
    this.scene.tweens.add({
      targets: icon,
      x: end.x,
      y: end.y,
      scale: 1,
      ease: 'Sine.easeIn',
      duration: ABSORB_MS,
      onComplete: () => {
        icon.destroy()
        this.ring(to, color, 26)
        this.burst(to, [color, EFFECT_COLORS.white], 12, 60)
      },
    })
  }

  /** 맞은 칸에 남는 빗금과 불꽃 */
  hit(cell: Position, color: number, isStrong: boolean) {
    const { x, y } = centerOf(cell)
    const image = this.scene.add.image(x, y - 3, HIT_TILE.sheet, HIT_TILE.frame)
    this.fadeOut(image, { scale: isStrong ? 2.2 : 1.5, duration: 170 })
    this.spray(x, y + 4, {
      colors: [EFFECT_COLORS.white, color, 0xfeae34],
      count: isStrong ? 22 : 10,
      speed: isStrong ? 110 : 75,
      up: 90,
      life: 420,
    })
    this.glow(cell, color, isStrong ? 34 : 22)
  }

  /** 사방으로 튀었다가 바닥에 떨어지는 조각 */
  burst(cell: Position, colors: readonly number[], count: number, speed = 60) {
    const { x, y } = centerOf(cell)
    this.spray(x, y + 4, { colors, count, speed, up: 100 })
  }

  /** 발밑에서 위로 천천히 떠오르는 조각 */
  rise(cell: Position, colors: readonly number[], count: number) {
    const { x, y } = centerOf(cell)
    this.spray(x, y + 5, {
      colors,
      count,
      speed: 6,
      up: 42,
      gravity: -20,
      life: 900,
      height: 0,
      spread: 10,
    })
  }

  /** 걸을 때 발밑에 이는 먼지 */
  dust(cell: Position) {
    const { x, y } = centerOf(cell)
    this.spray(x, y + 6, {
      colors: [EFFECT_COLORS.smoke],
      count: 3,
      speed: 14,
      up: 16,
      gravity: 40,
      life: 300,
      size: 1,
      height: 0,
    })
  }

  /** 쓰러진 적의 그림이 조각나서 바닥에 흩어진다. scale은 그림을 몇 배로 그렸는지다. */
  shatter(cell: Position, tile: TileImage, scale = 1) {
    this.ring(cell, EFFECT_COLORS.smoke, 18 * scale)
    if (isCalm()) return
    const { x: center, y: middle } = centerOf(cell)
    for (const { x, y, color } of this.piecesOf(tile)) {
      const aside = (x - TILE_SIZE / 2) * scale
      this.particles.add({
        x: center + aside,
        y: middle + TILE_SIZE / 2 - 2 + Math.random() * 3,
        height: (TILE_SIZE - y) * scale,
        size: 2 * scale,
        speedX: aside * 6 + Math.random() * 30 - 15,
        speedY: Math.random() * 24 - 12,
        speedUp: 40 + Math.random() * 70,
        gravity: 300,
        color,
        life: 550 + Math.random() * 350,
      })
    }
  }

  /** 바닥을 따라 퍼지는 고리 */
  ring(cell: Position, color: number, radius: number, delay = 0) {
    const { x, y } = centerOf(cell)
    this.draw(320, delay, (shapes, progress) => {
      const size = radius * easeOut(progress) * 2
      shapes.lineStyle(1 + 3 * (1 - progress), color, 1 - progress)
      shapes.strokeEllipse(x, y + 5, size, size * FLATNESS)
    })
  }

  /** 하늘에서 내려오는 빛기둥 */
  pillar(cell: Position, color: number, width: number, delay = 0) {
    if (isCalm()) return
    const { x, y } = centerOf(cell)
    const bottom = y + 6
    this.draw(700, delay, (shapes, progress) => {
      // 빠르게 넓어졌다가 천천히 가늘어진다.
      const open = progress < 0.2 ? progress / 0.2 : 1 - (progress - 0.2) / 0.8
      for (const [share, alpha] of [
        [1, 0.25],
        [0.6, 0.35],
        [0.25, 0.8],
      ] as const) {
        const size = Math.max(1, width * share * open)
        shapes.fillStyle(share < 0.5 ? EFFECT_COLORS.white : color, alpha * open)
        shapes.fillRect(x - size / 2, 0, size, bottom)
        shapes.fillEllipse(x, bottom, size * 1.3, size * 1.3 * FLATNESS)
      }
    })
  }

  /** 뒤에서 뻗어 나오는 빛줄기 */
  rays(cell: Position, color: number) {
    if (isCalm()) return
    const { x, y } = centerOf(cell)
    this.draw(900, 0, (shapes, progress) => {
      shapes.fillStyle(color, 0.5 * (1 - progress))
      const reach = 70 * easeOut(progress)
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2 + progress * 0.9
        shapes.fillTriangle(
          x,
          y,
          x + Math.cos(angle - 0.12) * reach,
          y + Math.sin(angle - 0.12) * reach,
          x + Math.cos(angle + 0.12) * reach,
          y + Math.sin(angle + 0.12) * reach,
        )
      }
    })
  }

  /** 공격을 막았을 때 주인공을 감싸는 둥근 막 */
  shield(cell: Position, color: number, delay: number) {
    const { x, y } = centerOf(cell)
    this.draw(360, delay, (shapes, progress) => {
      const size = 24 + 6 * easeOut(progress)
      shapes.fillStyle(color, 0.3 * (1 - progress)).fillCircle(x, y - 2, size / 2)
      shapes.lineStyle(2, EFFECT_COLORS.white, 1 - progress).strokeCircle(x, y - 2, size / 2)
    })
  }

  shake(strength: number) {
    if (!isCalm()) this.scene.cameras.main.shake(110, strength)
  }

  /** 캔버스에만 걸면 맵의 네모난 경계가 드러나서, 페이지 전체를 덮는 요소로 번쩍인다. */
  flash(color: number) {
    if (isCalm()) return
    const cover = document.querySelector<HTMLElement>('#flash')!
    cover.style.background = toCssColor(color)
    cover.animate({ opacity: [0.6, 0] }, { duration: 300, easing: 'ease-out' })
  }

  /** 새 지역이 서서히 나타난다. */
  fadeIn() {
    this.scene.game.canvas.animate({ opacity: [0, 1] }, 300)
  }

  private spray(x: number, y: number, options: Spray) {
    const count = isCalm() ? Math.floor(options.count / 4) : options.count
    this.particles.spray(x, y, { ...options, count })
  }

  /** 칼이 지나간 자리. 앞쪽은 두껍고 뒤로 갈수록 가늘고 흐려진다. */
  private crescent(
    x: number,
    y: number,
    start: number,
    span: number,
    radius: number,
    thickness: number,
    color: number,
  ) {
    const count = 16
    this.draw(230, 0, (shapes, progress) => {
      const head = easeOut(Math.min(1, progress * 1.5))
      const tail = Math.max(0, head - 0.75) + Math.max(0, progress - 0.67) * 0.75
      for (let i = 0; i < count; i++) {
        const near = i / count
        const from = start + span * (tail + (head - tail) * near)
        const to = start + span * (tail + (head - tail) * ((i + 1.2) / count))
        const alpha = near * (1 - progress * 0.6)
        const stroke = (width: number, tint: number, at: number) =>
          shapes
            .lineStyle(width, tint, alpha)
            .beginPath()
            .arc(x, y, at, from, to)
            .strokePath()
        stroke(Math.max(1, thickness * near), color, radius)
        stroke(Math.max(1, thickness * near * 0.4), EFFECT_COLORS.white, radius + thickness * 0.3)
      }
    })
  }

  /** 창이 지나간 자리. 앞으로 뻗었다가 가늘어지며 사라진다. */
  private lance(
    x: number,
    y: number,
    angle: number,
    length: number,
    thickness: number,
    color: number,
  ) {
    const [forwardX, forwardY] = [Math.cos(angle), Math.sin(angle)]
    this.draw(240, 0, (shapes, progress) => {
      const reach = length * easeOut(Math.min(1, progress * 2.2))
      const rest = 1 - progress
      const blade = (width: number, tint: number, alpha: number) =>
        shapes
          .fillStyle(tint, alpha)
          .fillTriangle(
            x + forwardX * 4 - forwardY * width,
            y + forwardY * 4 + forwardX * width,
            x + forwardX * 4 + forwardY * width,
            y + forwardY * 4 - forwardX * width,
            x + forwardX * (reach + 6),
            y + forwardY * (reach + 6),
          )
      blade(thickness * rest, color, 0.8)
      blade(thickness * rest * 0.45, EFFECT_COLORS.white, 1)
      // 창끝에서 옆으로 갈라지는 바람
      shapes.lineStyle(1, color, rest)
      for (const side of [-1, 1]) {
        const spread = side * (4 + progress * 10)
        shapes.lineBetween(
          x + forwardX * reach * 0.4 - forwardY * spread,
          y + forwardY * reach * 0.4 + forwardX * spread,
          x + forwardX * reach - forwardY * spread * 0.4,
          y + forwardY * reach + forwardX * spread * 0.4,
        )
      }
    })
  }

  /** 칸을 가운데에 두고 range칸까지 번지는 폭발. 이어서 터지면 delay만큼 차례로 보여 준다. */
  blast(cell: Position, range: number, delay: number) {
    const { x, y } = centerOf(cell)
    const reach = (range + 0.5) * TILE_SIZE
    this.draw(420, delay, (shapes, progress) => {
      const size = reach * easeOut(Math.min(1, progress * 1.6))
      const rest = 1 - progress
      shapes.fillStyle(0xf77622, 0.45 * rest).fillCircle(x, y, size)
      shapes.fillStyle(EFFECT_COLORS.gold, 0.6 * rest).fillCircle(x, y, size * 0.6)
      shapes.fillStyle(EFFECT_COLORS.white, rest).fillCircle(x, y, size * 0.3 * rest)
      shapes.lineStyle(1 + 3 * rest, EFFECT_COLORS.gold, rest).strokeCircle(x, y, size)
    })
    this.scene.time.delayedCall(delay, () => {
      this.burst(cell, [0xf77622, EFFECT_COLORS.gold, EFFECT_COLORS.red, 0x5a6988], 26, 130)
      this.shake(0.01)
    })
  }

  /** 하늘에서 칸으로 떨어지는 번개 */
  lightning(cell: Position, color: number) {
    if (isCalm()) return
    const { x, y } = centerOf(cell)
    const joints = 5
    const points = Array.from({ length: joints + 1 }, (_, i) => ({
      x: i === joints ? x : x + Math.random() * 14 - 7,
      y: y + 5 - (joints - i) * 18,
    }))
    this.draw(280, 0, (shapes, progress) => {
      drawLine(shapes.lineStyle(4, color, 1 - progress), points)
      drawLine(shapes.lineStyle(1.5, EFFECT_COLORS.white, 1 - progress), points)
    })
  }

  /** 칸을 덮는 거미줄 */
  private web(cell: Position, color: number) {
    const { x, y } = centerOf(cell)
    const spokes = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2)
    this.draw(520, 0, (shapes, progress) => {
      const reach = 10 * easeOut(Math.min(1, progress * 3))
      const pointsAt = (share: number) =>
        spokes.map((angle) => ({
          x: x + Math.cos(angle) * reach * share,
          y: y + Math.sin(angle) * reach * share,
        }))
      shapes.lineStyle(1, color, 1 - progress)
      pointsAt(1).forEach((end) => shapes.lineBetween(x, y, end.x, end.y))
      for (const share of [0.45, 0.85]) {
        const points = pointsAt(share)
        drawLine(shapes, [...points, points[0]!])
      }
    })
  }

  /** 잠깐 번지는 빛 */
  private glow(cell: Position, color: number, radius: number) {
    const { x, y } = centerOf(cell)
    const image = addGlow(this.scene, x, y, color, radius, 0.8)
    this.fadeOut(image, { duration: 220 })
  }

  private piecesOf({ sheet, frame }: TileImage) {
    const key = `${sheet}:${frame}`
    const known = this.pieces.get(key)
    if (known) return known

    // 점마다 따로 읽으면 느려서, 한 칸을 통째로 옮겨 그린 뒤 한 번에 읽는다.
    const { source, cutX, cutY } = this.scene.textures.getFrame(sheet, frame)!
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = TILE_SIZE
    const context = canvas.getContext('2d')!
    context.drawImage(source.image as HTMLImageElement, -cutX, -cutY)
    const { data } = context.getImageData(0, 0, TILE_SIZE, TILE_SIZE)

    const pieces = []
    for (let y = 0; y < TILE_SIZE; y += 2) {
      for (let x = 0; x < TILE_SIZE; x += 2) {
        const at = (y * TILE_SIZE + x) * 4
        const [red, green, blue, alpha] = data.subarray(at, at + 4)
        if (alpha) pieces.push({ x, y, color: (red! << 16) | (green! << 8) | blue! })
      }
    }
    this.pieces.set(key, pieces)
    return pieces
  }

  /** duration 동안 매 프레임 다시 그리는 그림. progress는 0에서 1로 커진다. */
  private draw(
    duration: number,
    delay: number,
    paint: (shapes: Phaser.GameObjects.Graphics, progress: number) => void,
  ) {
    const shapes = this.scene.add.graphics()
    this.layer.add(shapes)
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration,
      delay,
      onUpdate: (tween) => {
        // 지역이 바뀌면 끝나기 전에 지워질 수 있다.
        if (shapes.active) paint(shapes.clear(), tween.getValue() ?? 1)
      },
      onComplete: () => shapes.destroy(),
    })
  }

  private fadeOut(
    target: Phaser.GameObjects.Text | Phaser.GameObjects.Image,
    config: Record<string, number>,
  ) {
    this.layer.add(target)
    this.scene.tweens.add({
      targets: target,
      alpha: 0,
      ease: 'Quad.easeOut',
      ...config,
      onComplete: () => target.destroy(),
    })
  }
}

const easeOut = (progress: number) => 1 - (1 - progress) ** 3

/** 점들을 차례로 잇는 선 */
function drawLine(shapes: Phaser.GameObjects.Graphics, points: readonly { x: number; y: number }[]) {
  shapes.beginPath()
  points.forEach(({ x, y }) => shapes.lineTo(x, y))
  shapes.strokePath()
}

/** 아래를 가리키는 화살표의 줄마다의 너비. 마지막 줄이 끝이고, 끝이 (0, 0)에 온다. */
const ARROW_ROWS = [8, 8, 8, 8, 8, 20, 18, 16, 14, 12, 10, 8, 6, 4, 2]

function drawArrow(shapes: Phaser.GameObjects.Graphics): Phaser.GameObjects.Graphics {
  const drawRows = (color: number, border: number) => {
    shapes.fillStyle(color)
    ARROW_ROWS.forEach((width, i) => {
      const y = i - ARROW_ROWS.length
      shapes.fillRect(-width / 2 - border, y - border, width + border * 2, 1 + border * 2)
    })
  }
  drawRows(SHADOW_COLOR, 1)
  drawRows(EFFECT_COLORS.blue, 0)
  return shapes
}
