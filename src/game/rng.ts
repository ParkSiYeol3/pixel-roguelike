/** 부를 때마다 0 이상 1 미만의 수를 돌려준다. Math.random과 모양이 같다. */
export type Rng = () => number

/**
 * 시드가 있는 랜덤(mulberry32 알고리즘).
 * Math.random은 시작값을 정할 수 없어서, 같은 시드면 같은 순서로 수가 나오는 함수를 따로 둔다.
 */
export function createRng(seed: number): Rng {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

/** min 이상 max 이하의 정수 */
export function randomInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1))
}
