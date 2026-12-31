/** 저장소가 막힌 브라우저에서는 localStorage를 꺼내는 것만으로 오류가 나서, 꺼내는 일도 함수로 받는다. */
type GetStorage = () => Pick<Storage, 'getItem' | 'setItem'>

const keyOf = (name: string) => `pixel-roguelike:${name}`

/** 세어 둔 수(최고 기록, 쓰러진 기사)를 읽는다. 저장된 적이 없거나 값이 이상하면 0이다. */
export function loadCount(getStorage: GetStorage, name: string): number {
  try {
    const value = Number(getStorage().getItem(keyOf(name)))
    return Number.isInteger(value) && value > 0 ? value : 0
  } catch {
    // 브라우저 설정으로 저장소가 막혀 있어도 게임은 할 수 있어야 한다.
    return 0
  }
}

export function saveCount(getStorage: GetStorage, name: string, value: number) {
  try {
    getStorage().setItem(keyOf(name), String(value))
  } catch {
    // 저장하지 못해도 이번에 연 페이지에서는 새 값으로 보여 준다.
  }
}
