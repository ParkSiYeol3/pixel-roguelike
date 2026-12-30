import type Phaser from 'phaser'
import type { Position } from '../game/map'

/** 바닥에서 떠 있는 높이(px). 그림자와 떨어져서 서 있는 것처럼 보인다. */
const STAND = 3
const HOP_MS = 120
const HOP_HEIGHT = 5
const KICK_MS = 140

/**
 * 칸 위에 서 있는 것 하나. sprite는 바닥의 자리이고, body는 그 위에 떠 있는 몸이다.
 * 자리를 옮기는 일은 sprite로, 뛰거나 밀려나는 동작은 body로 해서 서로 방해하지 않는다.
 */
export class Figure {
  private hoppedAt = -Infinity
  private kickedAt = -Infinity
  private kick = { x: 0, y: 0 }

  constructor(
    readonly sprite: Phaser.GameObjects.Container,
    readonly body: Phaser.GameObjects.Container,
    /** 숨 쉬는 때가 서로 어긋나게 하는 값. 숨 쉬지 않는 것은 null이다. */
    private readonly breath: number | null,
  ) {
    body.y = -STAND
  }

  /** 걸을 때 살짝 뛴다. */
  hop(now: number) {
    this.hoppedAt = now
  }

  /** 맞은 쪽으로 밀려났다가 돌아온다. */
  push(now: number, from: Position, to: Position) {
    this.kickedAt = now
    this.kick = { x: Math.sign(to.x - from.x) * 5, y: Math.sign(to.y - from.y) * 4 }
  }

  update(now: number) {
    const arc = (start: number, length: number) => {
      const progress = (now - start) / length
      return progress > 0 && progress < 1 ? Math.sin(progress * Math.PI) : 0
    }
    const breathing = this.breath !== null && Math.sin(now / 260 + this.breath) > 0 ? 1 : 0
    const kicked = arc(this.kickedAt, KICK_MS)
    this.body.setPosition(
      Math.round(this.kick.x * kicked),
      Math.round(
        this.kick.y * kicked - STAND - breathing - arc(this.hoppedAt, HOP_MS) * HOP_HEIGHT,
      ),
    )
  }
}
