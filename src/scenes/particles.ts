import type Phaser from 'phaser'

type Particle = {
  /** 바닥에서의 자리(px) */
  x: number
  y: number
  /** 바닥에서 떠 있는 높이(px). 화면에서는 그만큼 위에 그린다. */
  height: number
  /** 1초에 움직이는 거리(px) */
  speedX: number
  speedY: number
  speedUp: number
  /** 1초에 떨어지는 속도가 얼마나 붙는지. 음수면 떠오른다. */
  gravity: number
  size: number
  color: number
  /** 태어난 뒤 지난 시간과 사는 시간(ms) */
  age: number
  life: number
}

export type Spray = {
  readonly colors: readonly number[]
  readonly count: number
  /** 바닥을 따라 퍼지는 빠르기와 위로 솟는 빠르기(1초에 px) */
  readonly speed: number
  readonly up?: number
  readonly gravity?: number
  readonly life?: number
  readonly size?: number
  /** 시작하는 높이와, 흩어져서 시작하는 범위(px) */
  readonly height?: number
  readonly spread?: number
}

/** 바닥에 닿으면 이만큼 남은 힘으로 다시 튀어 오른다. */
const BOUNCE = 0.45
/** 한꺼번에 많이 나와도 느려지지 않게 한다. */
const MAX_COUNT = 600

/**
 * 작은 조각들. 바닥에서의 자리와 높이를 따로 계산해서, 튀어 올랐다가 바닥에 떨어져 튕긴다.
 * 조각마다 물체를 만들지 않고 하나의 Graphics에 매 프레임 다시 그린다.
 */
export class Particles {
  private list: Particle[] = []

  constructor(private readonly shapes: Phaser.GameObjects.Graphics) {}

  add(particle: Partial<Particle> & Pick<Particle, 'x' | 'y' | 'color'>) {
    if (this.list.length >= MAX_COUNT) return
    this.list.push({
      height: 0,
      speedX: 0,
      speedY: 0,
      speedUp: 0,
      gravity: 0,
      size: 2,
      age: 0,
      life: 500,
      ...particle,
    })
  }

  /** 한 자리에서 사방으로 뿜는다. */
  spray(x: number, y: number, options: Spray) {
    const { colors, count, speed, up = 60, gravity = 260, life = 500, height = 6 } = options
    for (let i = 0; i < count; i++) {
      const angle = ((i + Math.random()) / count) * Math.PI * 2
      const pace = speed * (0.4 + Math.random() * 0.6)
      const spread = (options.spread ?? 0) * Math.random()
      this.add({
        x: x + Math.cos(angle) * spread,
        // 바닥을 비스듬히 내려다보는 그림이라 위아래로는 덜 퍼진다.
        y: y + Math.sin(angle) * spread * 0.6,
        height,
        speedX: Math.cos(angle) * pace,
        speedY: Math.sin(angle) * pace * 0.6,
        speedUp: up * (0.5 + Math.random() * 0.5),
        gravity,
        size: options.size ?? (Math.random() < 0.3 ? 3 : 2),
        color: colors[i % colors.length]!,
        life: life * (0.6 + Math.random() * 0.4),
      })
    }
  }

  clear() {
    this.list = []
    this.shapes.clear()
  }

  update(delta: number) {
    const seconds = delta / 1000
    this.shapes.clear()
    this.list = this.list.filter((particle) => {
      particle.age += delta
      if (particle.age >= particle.life) return false

      particle.x += particle.speedX * seconds
      particle.y += particle.speedY * seconds
      particle.speedUp -= particle.gravity * seconds
      particle.height += particle.speedUp * seconds
      if (particle.height < 0) {
        particle.height = 0
        particle.speedUp *= -BOUNCE
        particle.speedX *= BOUNCE
        particle.speedY *= BOUNCE
      }

      // 사는 시간의 마지막 3분의 1 동안 흐려진다.
      const alpha = Math.min(1, (1 - particle.age / particle.life) * 3)
      const { x, y, height, size, color } = particle
      this.shapes.fillStyle(color, alpha).fillRect(Math.round(x), Math.round(y - height), size, size)
      return true
    })
  }
}
