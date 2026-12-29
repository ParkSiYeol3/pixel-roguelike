type GetStorage = () => Pick<Storage, 'getItem' | 'setItem'>

const keyOf = (name: string) => `pixel-roguelike:${name}`

/** 켜고 끄는 값(소리 끄기, 이미 본 카드)을 읽는다. 저장된 적이 없거나 저장소가 막혀 있으면 false다. */
export function loadFlag(getStorage: GetStorage, name: string): boolean {
  try {
    return getStorage().getItem(keyOf(name)) === 'true'
  } catch {
    return false
  }
}

export function saveFlag(getStorage: GetStorage, name: string, value: boolean) {
  try {
    getStorage().setItem(keyOf(name), String(value))
  } catch {
    // 저장하지 못해도 게임은 할 수 있어야 한다. 다음에 열 때 처음 값으로 돌아갈 뿐이다.
  }
}
