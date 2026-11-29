export type BoardView = '2d' | '3d'
const viewKey = 'pixel-repair-lab:board-view'

export function readBoardView(): BoardView {
  try { return localStorage.getItem(viewKey) === '2d' ? '2d' : '3d' } catch { return '3d' }
}

export function rememberBoardView(view: BoardView) {
  try { localStorage.setItem(viewKey, view) } catch { /* The selection still applies to this scene. */ }
}
