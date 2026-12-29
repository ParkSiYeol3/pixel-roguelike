import type Phaser from 'phaser'
import type { Position } from '../game/map'
import { HIT_TILE, TILE_SIZE, type TileImage } from './tiles'

export const EFFECT_COLORS = {
  white: 0xffffff,
  red: 0xe43b44,
  green: 0x63c74d,
  gold: 0xfee761,
  blue: 0x2ce8f5,
  smoke: 0xc0cbdc,
}

/** 화면 흔들림이나 번쩍임이 불편한 사람을 위한 시스템 설정을 따른다. */
const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const toCssColor = (color: number) => `#${color.toString(16).padStart(6, '0')}`

const centerOf = ({ x, y }: Position) => ({
  x: x * TILE_SIZE + TILE_SIZE / 2,
  y: y * TILE_SIZE + TILE_SIZE / 2,
})

/**
 * 잠깐 나왔다가 사라지는 효과들. 모두 layer에 넣어 두고, 끝나면 스스로 지워진다.
 * 게임 상태와 상관없어서, 재생되는 동안에도 다음 행동을 할 수 있다.
 */
export class Effects {
  private locator: Phaser.GameObjects.GameObject[] = []

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly layer: Phaser.GameObjects.Container,
  ) {}

  /** 주인공이 어디 있는지 알려 준다. 네모가 좁혀 들어오고, unlocate를 부를 때까지 화살표가 남는다. */
  locate(cell: Position) {
    this.unlocate()
    const { x, y } = centerOf(cell)
    const frame = this.scene.add.graphics({ x, y })
    const drawFrame = (size: number) =>
      frame
        .clear()
        .lineStyle(2, EFFECT_COLORS.blue)
        .strokeRect(-size / 2, -size / 2, size, size)
    drawFrame(FRAME_SIZE)

    // 맨 윗줄은 위쪽 막대에 가려지므로, 맵 위쪽에서 시작하면 아래에서 위를 가리킨다.
    const side = cell.y > 2 ? -1 : 1
    const arrow = drawArrow(this.scene.add.graphics()).setPosition(x, y + side * 14)
    arrow.scaleY = -side

    this.locator = [frame, arrow]
    this.layer.add(this.locator)
    if (isCalm()) return

    this.scene.tweens.addCounter({
      from: FRAME_SIZE * 12,
      to: FRAME_SIZE,
      ease: 'Cubic.easeOut',
      duration: 500,
      onUpdate: (tween) => frame.active && drawFrame(tween.getValue() ?? FRAME_SIZE),
    })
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
    this.scene.tweens.killTweensOf(this.locator)
    this.locator.forEach((part) => part.destroy())
    this.locator = []
  }

  /** 캐릭터 위로 떠오르는 글자 */
  text(cell: Position, text: string, color: number, delay = 0) {
    const { x, y } = centerOf(cell)
    const label = this.scene.add
      .text(x, y - TILE_SIZE / 2, text, {
        fontFamily: 'Galmuri11',
        fontSize: 12,
        color: toCssColor(color),
        stroke: '#181425',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
    this.fadeOut(label, { y: label.y - 12, duration: 700, delay })
  }

  /** 공격한 칸에 남는 빗금 */
  slash(cell: Position) {
    const { x, y } = centerOf(cell)
    const image = this.scene.add.image(x, y, HIT_TILE.sheet, HIT_TILE.frame)
    this.fadeOut(image, { scale: 1.4, duration: 160 })
  }

  /** 사방으로 튀는 작은 조각 */
  burst(cell: Position, color: number, count: number, reach = 14) {
    const { x, y } = centerOf(cell)
    for (let i = 0; i < count; i++) {
      const angle = ((i + Math.random()) / count) * Math.PI * 2
      const distance = reach * (0.5 + Math.random() / 2)
      const piece = this.scene.add.rectangle(x, y, 2, 2, color)
      this.fadeOut(piece, {
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance,
        duration: 250 + Math.random() * 200,
      })
    }
  }

  /** 쓰러진 적이 납작해지며 사라진다. */
  vanish(cell: Position, { sheet, frame }: TileImage) {
    const image = this.scene.add
      .image(cell.x * TILE_SIZE, (cell.y + 1) * TILE_SIZE, sheet, frame)
      .setOrigin(0, 1)
    this.fadeOut(image, { scaleY: 0.2, duration: 220 })
    this.burst(cell, EFFECT_COLORS.smoke, 8)
  }

  shake(strength: number) {
    if (!isCalm()) this.scene.cameras.main.shake(90, strength)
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

  private fadeOut(
    target: Phaser.GameObjects.Text | Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle,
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

/** 아래를 가리키는 화살표의 줄마다의 너비. 마지막 줄이 끝이고, 끝이 (0, 0)에 온다. */
const ARROW_ROWS = [8, 8, 8, 8, 8, 20, 18, 16, 14, 12, 10, 8, 6, 4, 2]
/** 주인공을 둘러싸는 네모의 크기 */
const FRAME_SIZE = 20

function drawArrow(shapes: Phaser.GameObjects.Graphics): Phaser.GameObjects.Graphics {
  const drawRows = (color: number, border: number) => {
    shapes.fillStyle(color)
    ARROW_ROWS.forEach((width, i) => {
      const y = i - ARROW_ROWS.length
      shapes.fillRect(-width / 2 - border, y - border, width + border * 2, 1 + border * 2)
    })
  }
  drawRows(0x181425, 1)
  drawRows(EFFECT_COLORS.blue, 0)
  return shapes
}
