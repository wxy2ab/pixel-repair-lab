// A portrait viewport displays the landscape stage 90° clockwise. Pointer hit tests
// stay in client coordinates, but movement and animation use the stage's axes.
function rotated(element: Element) {
  return element.closest('[data-landscape]') && window.matchMedia('(orientation: portrait)').matches
}

export function gamePoint(element: Element, clientX: number, clientY: number) {
  return rotated(element) ? { x: clientY, y: window.innerWidth - clientX } : { x: clientX, y: clientY }
}

export function gameRect(element: Element) {
  const rect = element.getBoundingClientRect()
  return rotated(element) ? new DOMRect(rect.top, window.innerWidth - rect.right, rect.height, rect.width) : rect
}
