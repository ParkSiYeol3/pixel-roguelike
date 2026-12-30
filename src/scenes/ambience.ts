import type Phaser from 'phaser'
import type { Theme } from '../game/area'
import { addGlow } from './glow'
import type { Lamp } from './light'
import type { Particles } from './particles'
import { TILE_SIZE } from './tiles'

const LAMP_GLOWS: Record<Lamp['kind'], { color: number; radius: number; alpha: number }> = {
  torch: { color: 0xfe8a34, radius: 34, alpha: 0.5 },
  slime: { color: 0x2ce8a5, radius: 46, alpha: 0.42 },
  sun: { color: 0xfee7a1, radius: 44, alpha: 0.13 },
}

const FLAME_COLORS = [0xe43b44, 0xf77622, 0xfeae34, 0xfee761]

/** 지역의 분위기. 불빛이 일렁이고, 불티나 나뭇잎이 떠다닌다. 규칙과는 상관없다. */
export class Ambience {
  private lamps: readonly Lamp[] = []
  private theme: Theme = 'cellar'
  private size = { width: 0, height: 0 }

  constructor(
    private readonly layer: Phaser.GameObjects.Container,
    private readonly flames: Phaser.GameObjects.Graphics,
    private readonly particles: Particles,
    /** 움직임을 줄이는 설정이면 불빛을 가만히 두고 아무것도 날리지 않는다. */
    private readonly isCalm: boolean,
  ) {}

  setArea(theme: Theme, lamps: readonly Lamp[], size: { width: number; height: number }) {
    this.theme = theme
    this.lamps = lamps
    this.size = { width: size.width * TILE_SIZE, height: size.height * TILE_SIZE }
    this.layer.removeAll(true)
    for (const lamp of lamps) {
      const { color, radius, alpha } = LAMP_GLOWS[lamp.kind]
      const { x, y } = lampCenter(lamp)
      this.layer.add(addGlow(this.layer.scene, x, y, color, radius, alpha))
    }
    this.drawFlames(0)
  }

  update(now: number, delta: number) {
    if (this.isCalm) return

    this.layer.list.forEach((glow, i) => {
      const lamp = this.lamps[i]!
      const { alpha } = LAMP_GLOWS[lamp.kind]
      // 횃불은 빠르고 고르지 않게, 물과 햇빛은 천천히 일렁인다.
      const wave =
        lamp.kind === 'torch'
          ? Math.sin(now / 90 + i * 7) * 0.5 + Math.sin(now / 37 + i * 3) * 0.5
          : Math.sin(now / 900 + i * 2)
      ;(glow as Phaser.GameObjects.Image).setAlpha(alpha * (1 + wave * 0.16))
    })
    this.drawFlames(now)
    this.emit(delta)
  }

  private drawFlames(now: number) {
    this.flames.clear()
    this.lamps.forEach((lamp, i) => {
      if (lamp.kind !== 'torch') return
      const { x, y } = lampCenter(lamp)
      this.flames.fillStyle(0x3e2731).fillRect(x - 2, y + 1, 4, 2).fillRect(x - 1, y + 3, 2, 4)
      // 색마다 조금씩 작고 낮은 불꽃을 겹친다.
      FLAME_COLORS.forEach((color, level) => {
        const width = 7 - level * 2
        if (width <= 0) return
        const sway = Math.round(Math.sin(now / 110 + i * 5 + level) * 0.8)
        const height = 9 - level * 2 + Math.round(Math.sin(now / 70 + i * 3 + level * 2))
        this.flames.fillStyle(color)
        this.flames.fillRect(x - Math.ceil(width / 2), y + 1 - Math.ceil(height / 2), width, Math.ceil(height / 2))
        this.flames.fillRect(x - 1 + sway, y + 1 - height, Math.max(1, width - 4), height)
      })
    })
  }

  /** 1초에 나오는 수에 맞춰서, 이번 프레임에 나올지 정한다. */
  private emit(delta: number) {
    const happens = (perSecond: number) => Math.random() < (perSecond * delta) / 1000
    const { width, height } = this.size

    for (const lamp of this.lamps) {
      const { x, y } = lampCenter(lamp)
      if (lamp.kind === 'torch' && happens(2.5)) {
        this.particles.add({
          x: x + Math.random() * 4 - 2,
          y: y - 6,
          speedX: Math.random() * 10 - 5,
          speedUp: 14,
          gravity: -8,
          size: 1,
          color: FLAME_COLORS[1 + Math.floor(Math.random() * 3)]!,
          life: 900 + Math.random() * 500,
        })
      }
      if (lamp.kind === 'slime' && happens(2)) {
        this.particles.add({
          x: x + Math.random() * 20 - 10,
          y: y + 12 + Math.random() * 10,
          speedUp: 9,
          size: 1,
          color: Math.random() < 0.5 ? 0x63f5a5 : 0x2ce8a5,
          life: 1600,
        })
      }
    }
    if (this.theme === 'forest' && happens(5)) {
      // 나뭇잎은 높은 곳에서 비스듬히 떨어진다.
      this.particles.add({
        x: Math.random() * width,
        y: Math.random() * height,
        height: 40,
        speedX: 10 + Math.random() * 10,
        speedUp: -8 - Math.random() * 6,
        size: 2,
        color: [0xa7e05c, 0x63c74d, 0xfeae34][Math.floor(Math.random() * 3)]!,
        life: 3200,
      })
    }
    if (this.theme !== 'forest' && happens(3)) {
      this.particles.add({
        x: Math.random() * width,
        y: Math.random() * height,
        speedX: Math.random() * 6 - 3,
        speedUp: 4,
        size: 1,
        color: this.theme === 'cave' ? 0x9a6ab0 : 0xc0cbdc,
        life: 2600,
      })
    }
  }
}

/** 불빛의 가운데(px) */
function lampCenter({ x, y }: Lamp) {
  return { x: x * TILE_SIZE + TILE_SIZE / 2, y: y * TILE_SIZE + TILE_SIZE / 2 }
}
