const MAX_SEED = 0xffffffff

/** 주소의 ?seed=123을 읽는다. 없거나 0 이상의 정수가 아니면 null을 돌려준다. */
export function parseSeed(search: string): number | null {
  const text = new URLSearchParams(search).get('seed')
  if (!text || !/^\d+$/.test(text)) return null

  const seed = Number(text)
  return seed <= MAX_SEED ? seed : null
}
