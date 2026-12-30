import type Phaser from 'phaser'

const GLOW_KEY = 'glow'
const GLOW_SIZE = 64

/** 가운데가 밝고 가장자리로 갈수록 사라지는 둥근 빛. 아래 그림의 색에 더해져서 그 자리가 밝아진다. */
export function addGlow(
  scene: Phaser.Scene,
  x: number,
  y: number,
  color: number,
  radius: number,
  alpha: number,
): Phaser.GameObjects.Image {
  if (!scene.textures.exists(GLOW_KEY)) paintGlow(scene)
  return scene.make
    .image({ x, y, key: GLOW_KEY }, false)
    .setTint(color)
    .setAlpha(alpha)
    .setScale((radius * 2) / GLOW_SIZE)
    .setBlendMode('ADD')
}

function paintGlow(scene: Phaser.Scene) {
  const texture = scene.textures.createCanvas(GLOW_KEY, GLOW_SIZE, GLOW_SIZE)!
  const center = GLOW_SIZE / 2
  const gradient = texture.context.createRadialGradient(center, center, 0, center, center, center)
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
  gradient.addColorStop(0.4, 'rgba(255, 255, 255, 0.35)')
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
  texture.context.fillStyle = gradient
  texture.context.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE)
  texture.refresh()
}
