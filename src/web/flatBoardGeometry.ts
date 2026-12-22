// Use layout pixels so the camera's zoom scales both the grid and its moving actors once.
export function flatCellStride(board: HTMLElement) {
  const grid = getComputedStyle(board)
  const left = parseFloat(grid.paddingLeft), top = parseFloat(grid.paddingTop)
  return {
    left, top,
    width: (board.clientWidth - left - parseFloat(grid.paddingRight) + parseFloat(grid.columnGap)) / Number(grid.getPropertyValue('--cols')),
    height: (board.clientHeight - top - parseFloat(grid.paddingBottom) + parseFloat(grid.rowGap)) / Number(grid.getPropertyValue('--rows')),
    gap: grid.columnGap,
  }
}
