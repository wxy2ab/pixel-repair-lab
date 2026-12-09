import sudokuCampaign from './puzzles/sudoku.json' with { type: 'json' }
import kenkenCampaign from './puzzles/kenken.json' with { type: 'json' }

export type SlideDirection = 'left' | 'right' | 'up' | 'down'
export type MergeBoard = { cells: number[]; score: number; merged: number[]; spawned: number; moves: number }
export const mergeItemCosts = { sort: 64, sortBottomRight: 64, clear: 128 } as const
export type MergeItem = keyof typeof mergeItemCosts

function spawn(cells: number[], position: number, value: number) {
  const empty = cells.flatMap((tile, index) => tile ? [] : [index])
  const index = empty[Math.floor(position * empty.length)]
  if (index !== undefined) cells[index] = value < 0.9 ? 2 : 4
  return index ?? -1
}

export function startMerge(random = Math.random): MergeBoard {
  const cells = Array<number>(16).fill(0)
  spawn(cells, random(), random())
  const spawned = spawn(cells, random(), random())
  return { cells, score: 0, merged: [], spawned, moves: 0 }
}

export function mergeStatus(cells: number[]) {
  if (cells.includes(0)) return 'playing'
  for (let i = 0; i < cells.length; i++) {
    if ((i % 4 < 3 && cells[i + 1] === cells[i]) || cells[i + 4] === cells[i]) return 'playing'
  }
  return 'lost'
}

// Each cell's rank in descending order. Rank 0 starts at the bottom right.
const bottomRightSortRanks = [
  12, 13, 14, 15,
  11, 10,  9,  8,
   4,  5,  6,  7,
   3,  2,  1,  0,
]

function arrangeMergeTiles(cells: number[], item: MergeItem) {
  if (item === 'clear') return cells.map(value => value < 64 ? 0 : value)
  const descending = [...cells].sort((a, b) => b - a)
  return item === 'sortBottomRight' ? bottomRightSortRanks.map(rank => descending[rank]) : descending
}

export function redeemMergeItem(board: MergeBoard, item: MergeItem): MergeBoard {
  if (board.score < mergeItemCosts[item]) return board
  const cells = arrangeMergeTiles(board.cells, item)
  if (cells.every((value, index) => value === board.cells[index])) return board
  return { cells, score: board.score - mergeItemCosts[item], moves: board.moves, merged: [], spawned: -1 }
}

export function canRedeemMergeItem(board: MergeBoard, item: MergeItem): boolean {
  return redeemMergeItem(board, item) !== board
}

export function slideTiles(board: MergeBoard, direction: SlideDirection, spawnPosition: number, spawnValue: number): MergeBoard {
  if (mergeStatus(board.cells) !== 'playing') return board
  const cells = Array<number>(16).fill(0)
  const merged: number[] = []
  let score = board.score
  for (let line = 0; line < 4; line++) {
    const slots = Array.from({ length: 4 }, (_, offset) => {
      const step = direction === 'right' || direction === 'down' ? 3 - offset : offset
      return direction === 'left' || direction === 'right' ? line * 4 + step : step * 4 + line
    })
    const tiles = slots.map(index => board.cells[index]).filter(Boolean)
    let output = 0
    for (let i = 0; i < tiles.length; i++) {
      const index = slots[output++]
      cells[index] = tiles[i]
      if (tiles[i] === tiles[i + 1]) {
        cells[index] += tiles[++i]
        merged.push(index)
        score += cells[index]
      }
    }
  }
  // A clear can empty the board. The first slide then places the next tile.
  if (cells.some(Boolean) && cells.every((tile, index) => tile === board.cells[index])) return board
  const spawned = spawn(cells, spawnPosition, spawnValue)
  return { cells, score, merged, spawned, moves: board.moves + 1 }
}

export type Cage = { target: number; operation: '' | '+' | '−' | '×' | '÷'; cells: number[] }
export type NumberPuzzle = { size: number; givens: number[]; solution: number[]; cages?: Cage[] }
const digits = (text: string) => Array.from(text, Number)

// Each pair is a board in row order followed by its unique solution. Zero marks an empty square.
const sudokuBoards = [
  ['670005290301200647009007305093704560000061809500000000020006903000482076107900082', '674315298351298647289647315893724561742561839516839724428176953935482176167953482'],
  ['106000004004136020270004310085400067010000895600985000041302000002798000708000002', '136279584854136729279854316985413267413627895627985143541362978362798451798541632'],
  ['408603019070000050902850000000960020009405300500007060200708006630000708800106090', '458673219376219854912854673783961425169425387524387961295748136631592748847136592'],
  ['000023905591000000040000800800347000010605070437192650659000041024009003000200090', '786423915591876432243951867865347129912685374437192658659738241124569783378214596'],
  ['923400000000501209000000408000700064006350700000106095760000000105830000302670051', '923487516847561239651293478539728164416359782278146395764915823195832647382674951'],
  ['753009602021000000809200730900600007064030008300005100000026500206000001007100003', '753489612621573894849261735985614327164732958372895146418326579236957481597148263'],
]
export const sudokuPuzzles: NumberPuzzle[] = [...sudokuBoards, ...sudokuCampaign].map(([board, solution]) => ({ size: 9, givens: digits(board), solution: digits(solution) }))

function cage(target: number, operation: Cage['operation'], ...cells: number[]): Cage {
  return { target, operation, cells }
}
function kenken(solution: string, cages: Cage[]): NumberPuzzle {
  return { size: Math.sqrt(solution.length), givens: Array<number>(solution.length).fill(0), solution: digits(solution), cages }
}
export const kenkenPuzzles = [
  kenken('2413123431424321', [
    cage(4, '×', 0, 4, 5), cage(8, '+', 1, 2, 6), cage(3, '', 3), cage(10, '+', 7, 10, 11),
    cage(36, '×', 8, 9, 12, 13), cage(1, '−', 14, 15),
  ]),
  kenken('3214413223411423', [
    cage(6, '+', 0, 1, 5), cage(4, '+', 2, 6), cage(2, '÷', 3, 7), cage(4, '', 4),
    cage(3, '+', 8, 12), cage(1, '−', 9, 13), cage(4, '×', 10, 11), cage(5, '+', 14, 15),
  ]),
  kenken('2341312414324213', [
    cage(5, '+', 0, 1), cage(2, '÷', 2, 6), cage(1, '', 3), cage(3, '×', 4, 5),
    cage(2, '−', 7, 11), cage(16, '×', 8, 9, 12), cage(9, '×', 10, 14, 15), cage(2, '', 13),
  ]),
  kenken('4521352341231541453231425', [
    cage(40, '×', 0, 1, 2), cage(12, '×', 3, 7, 8), cage(3, '', 4), cage(30, '×', 5, 6, 11),
    cage(3, '−', 9, 14), cage(2, '', 10), cage(1, '', 12), cage(13, '+', 13, 17, 18),
    cage(4, '÷', 15, 16), cage(3, '−', 19, 24), cage(3, '', 20), cage(8, '×', 21, 22, 23),
  ]),
  kenken('4531234251125345142323145', [
    cage(60, '×', 0, 1, 2), cage(7, '+', 3, 8, 9), cage(2, '', 4), cage(2, '−', 5, 10),
    cage(11, '+', 6, 7, 12), cage(2, '', 11), cage(12, '×', 13, 14), cage(30, '×', 15, 20, 21),
    cage(7, '+', 16, 17, 18), cage(3, '', 19), cage(10, '+', 22, 23, 24),
  ]),
  kenken('2143543521352141435252143', [
    cage(9, '+', 0, 5, 10), cage(1, '', 1), cage(11, '+', 2, 7, 8), cage(15, '×', 3, 4),
    cage(15, '×', 6, 11), cage(1, '', 9), cage(6, '×', 12, 17), cage(4, '÷', 13, 14),
    cage(4, '×', 15, 16), cage(9, '+', 18, 23), cage(6, '×', 19, 24), cage(7, '+', 20, 21), cage(1, '', 22),
  ]),
  ...kenkenCampaign.map(({ solution, cages }) => kenken(solution, cages as Cage[])),
]

export function cageMatches(cage: Cage, values: number[]) {
  if (values.some(value => !value)) return false
  const [first, second] = values
  switch (cage.operation) {
    case '': return first === cage.target
    case '+': return values.reduce((sum, n) => sum + n, 0) === cage.target
    case '×': return values.reduce((product, n) => product * n, 1) === cage.target
    case '−': return Math.abs(first - second) === cage.target
    case '÷': return Math.max(first, second) === cage.target * Math.min(first, second)
  }
}

export function puzzleMistakes(puzzle: NumberPuzzle, entries: number[]) {
  return entries.flatMap((value, index) => value !== 0 && value !== puzzle.solution[index] ? [index] : [])
}
