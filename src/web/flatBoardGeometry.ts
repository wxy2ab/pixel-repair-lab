// Use layout pixels so the camera's zoom scales both the grid and its moving actors once.
export function flatCellStride(board: HTMLElement) {
  const grid = getComputedStyle(board)
  return {
    width: (board.clientWidth + parseFloat(grid.columnGap)) / Number(grid.getPropertyValue('--cols')),
    height: (board.clientHeight + parseFloat(grid.rowGap)) / Number(grid.getPropertyValue('--rows')),
    gap: grid.columnGap,
  }
}
