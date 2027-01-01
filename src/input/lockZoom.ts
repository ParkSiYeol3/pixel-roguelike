/**
 * 휴대폰에서 게임을 하다가 화면이 확대되지 않게 한다. 확대를 막는 일은 style.css의 touch-action이 한다.
 * 이미 확대된 채로 열린 페이지는 줄일 수 있어야 하므로, 그동안은 막지 않는다.
 */
export function lockZoom() {
  const viewport = window.visualViewport
  const isZoomed = () => viewport !== null && viewport.scale > 1.01
  const update = () => document.documentElement.toggleAttribute('data-zoomed', isZoomed())

  viewport?.addEventListener('resize', update)
  update()

  // 아이폰의 사파리는 두 손가락 확대를 이 이벤트로도 알린다. 맥의 트랙패드는 실수로 확대할 일이 없어 그대로 둔다.
  if (!matchMedia('(pointer: coarse)').matches) return
  document.addEventListener('gesturestart', (event) => {
    if (!isZoomed()) event.preventDefault()
  })
}
