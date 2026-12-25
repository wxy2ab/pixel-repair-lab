import { useLayoutEffect, useRef } from 'react'
import { starPoints } from './starCheckers'

type Pen = CanvasRenderingContext2D
const colors = {
  minesweeper: ['#104050', '#419f90'], 'crystal-cascade': ['#282353', '#55589a'],
  '1024': ['#53382b', '#d29c50'], kenken: ['#193947', '#74c5b6'], sudoku: ['#2d3457', '#9aa9e1'],
  gomoku: ['#493527', '#cfa778'], reversi: ['#163d36', '#55a889'], chess: ['#223c46', '#8bb4b9'], xiangqi: ['#552f26', '#d1a076'],
  go: ['#3b4330', '#c1ad76'], halma: ['#28344d', '#6f9cbe'], jump: ['#203d4c', '#71ceb0'],
  doudizhu: ['#593926', '#b68c58'], guandan: ['#174b43', '#70aa91'], shuangkou: ['#243e61', '#83a8bb'],
  'big-two': ['#47273e', '#bb7f96'], tractor: ['#294335', '#a1ae6c'],
  bridge: ['#192e50', '#4b8ca1'], spider: ['#31234d', '#986a9e'], freecell: ['#124c4c', '#58ad92'],
  'three-kingdoms': ['#371e2d', '#c26945'], holdem: ['#153e32', '#438162'],
} satisfies Record<string, [string, string]>
const cardFaces = {
  doudizhu: [['K','♣'],['K','♦'],['K','♥']],
  guandan: [['10','♥'],['J','♥'],['Q','♥'],['K','♥'],['A','♥']],
  shuangkou: [['A','♠'],['A','♥'],['A','♣'],['A','♦']],
  'big-two': [['3','♦'],['3','♣'],['3','♥'],['2','♠'],['2','♦']],
  tractor: [['9','♣'],['9','♣'],['10','♣'],['10','♣']],
}
type DrawnCover = keyof typeof colors
function disk(p: Pen, x: number, y: number, r: number, color: string) {
  p.fillStyle = color; p.beginPath(); p.arc(x, y, r, 0, Math.PI * 2); p.fill()
}
function tile(p: Pen, x: number, y: number, w: number, h: number, color: string, radius = 4) {
  p.fillStyle = color; p.beginPath(); p.roundRect(x, y, w, h, radius); p.fill()
}
function textAt(p: Pen, value: string, x: number, y: number, size: number, color: string) {
  p.fillStyle = color; p.font = `bold ${size}px "Segoe UI Symbol", "Microsoft YaHei", system-ui, sans-serif`
  p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillText(value, x, y)
}
function line(p: Pen, x: number, y: number, x2: number, y2: number) {
  p.beginPath(); p.moveTo(x, y); p.lineTo(x2, y2); p.stroke()
}
function face(p: Pen, x: number, y: number, rank: string, suit: string, tilt = 0, scale = 1) {
  p.save()
  p.translate(x, y); p.rotate(tilt); p.scale(scale, scale)
  const ink = suit === '♥' || suit === '♦' ? '#b4473e' : '#244454'
  tile(p, -25, -41, 57, 85, '#15202d68', 5)
  tile(p, -28, -44, 56, 84, '#fff7e2', 5)
  textAt(p, rank, -15, -30, 17, ink)
  textAt(p, suit, -15, -14, 13, ink)
  textAt(p, suit, 2, 8, 33, ink)
  p.restore()
}
function paint(p: Pen, id: DrawnCover) {
  const [dark, light] = colors[id]
  const gradient = p.createLinearGradient(0, 100, 320, 10)
  gradient.addColorStop(0, dark); gradient.addColorStop(1, light)
  p.fillStyle = gradient; p.fillRect(0, 0, 360, 120)
  for (let i = 7; i < 360; i += 13) for (let j = 7; j < 120; j += 13) {
    p.fillStyle = '#ffffff1c'; p.fillRect(i, j, 2, 2)
  }
  p.save()
  p.translate(180, 60)
  if (id === '1024') {
    const faces = ['256', '512', '1024']
    faces.forEach((value, i) => {
      const x = -97 + 65 * i, y = 2 - 14 * i
      tile(p, x, y - 19, 58, 53, '#5b422e'); tile(p, x, y - 24, 58, 53, ['#fec77a', '#ffd752', '#f9ed9c'][i])
      textAt(p, value, x + 29, y + 3, i === 2 ? 22 : 25, '#513722')
    })
  } else if (id === 'minesweeper') {
    p.rotate(-.075)
    tile(p, -94, -49, 188, 101, '#0b2736', 9)
    for (const [row, clues] of [' 12###', ' 1#F##', ' 112##'].entries()) {
      for (let col = 0; col < clues.length; col++) {
        const x = col * 30 - 89, y = row * 30 - 44, mark = clues[col]
        if (mark === '#' || mark === 'F') {
          tile(p, x, y + 3, 28, 26, '#39787c')
          tile(p, x, y, 28, 25, '#92e4cb')
          if (mark === '#') disk(p, x + 14, y + 12, 2, '#57a8a1')
          else {
            p.strokeStyle = '#193849'; p.lineWidth = 3
            line(p, x+10, y+4, x+10, y+22); line(p, x+5, y+22, x+19, y+22)
            p.fillStyle = '#e74d36'; p.beginPath(); p.moveTo(x+10, y+3); p.lineTo(x+25, y+8); p.lineTo(x+10, y+14); p.fill()
          }
        } else {
          tile(p, x, y, 28, 28, '#203f50')
          textAt(p, mark, x + 14, y + 14, 20, mark === '1' ? '#8ccaff' : '#90f3bc')
        }
      }
    }
  } else if (id === 'crystal-cascade') {
    const gems = ['#6ef0da', '#ffb16c', '#b496ff', '#ff7da2', '#67bcff']
    for (const [row, pattern] of ['   11   ', '   1   4', '32    44', '322  553', '332  533'].entries()) {
      for (let i = 0; i < pattern.length; i++) {
        const color = gems[Number(pattern[i]) - 1]
        if (!color) continue
        const x = (i - 4) * 23, y = (row - 2) * 23 - 11
        tile(p, x, y + 2, 21, 21, '#151634'); tile(p, x, y, 21, 20, color)
        tile(p, x + 3, y + 2, 15, 3, '#ffffff73', 1)
        textAt(p, '◆', x + 10.5, y + 11, 10, '#19174455')
      }
    }
    p.strokeStyle = '#99f9e9'; p.setLineDash([3,3])
    for (const [x,y] of [[-23,12],[0,12],[-23,35]]) p.strokeRect(x,y,20,20)
  } else if (id === 'sudoku' || id === 'kenken') {
    p.rotate(-.075)
    const w = 25, cols = 6, rows = 4, left = -75, top = -50
    tile(p, left-4, top-3, 158, 107, '#162d3b'); tile(p, left, top, 150, 100, id === 'sudoku' ? '#edf1ff' : '#e0f7e8')
    for (let x = 1; x < cols; x++) {
      p.lineWidth = id === 'sudoku' && x % 3 === 0 ? 2.5 : .7; p.strokeStyle = '#657d91'
      line(p, left+x*w, top, left+x*w, top+100)
    }
    for (let y = 1; y < rows; y++) {
      p.lineWidth = id === 'sudoku' && y % 3 === 0 ? 2.5 : .7; line(p, left, top+y*w, left+150, top+y*w)
    }
    if (id === 'sudoku') {
      for (const [x,y,n] of [[0,0,5],[2,0,7],[4,0,2],[1,1,4],[3,1,8],[5,1,6],[0,2,8],[4,2,5],[2,3,9],[5,3,3]]) {
        textAt(p, String(n), left+(x+.5)*w, top+(y+.54)*w, 17, '#33476e')
      }
    } else {
      p.strokeStyle='#236762'; p.lineWidth=3
      line(p,-25,-50,-25,0); line(p,-75,0,-25,0); line(p,-25,0,25,0); line(p,25,0,25,50)
      line(p,25,-50,25,-25); line(p,25,-25,75,-25)
      for (const [label,x,y] of [['6×',-61,-39],['7+',-9,-39],['2÷',39,-39],['5+',-61,11],['3−',38,11]] as const) {
        textAt(p,label,x,y,12,'#205c58')
      }
    }
  } else if (id === 'bridge') {
    disk(p, 0, 0, 54, '#152e46'); disk(p, 0, 0, 51, '#408086')
    for (let i=0;i<4;i++) {
      p.rotate(Math.PI/2)
      face(p, 0, -22, ['Q', 'A', 'J', 'K'][i], ['♣', '♥', '♠', '♦'][i], 0, .6)
    }
    for (const dir of [-1, 1]) {
      disk(p, 86*dir, 0, 19, '#12283d'); textAt(p, dir === -1 ? 'W' : 'E', 86*dir, 0, 18, '#ffda88')
    }
  } else if (id === 'spider') {
    p.strokeStyle = '#f1cfed66'; p.lineWidth = 1
    for (let i=0; i<12; i++) {
      line(p, -84, 0, -84 + 104*Math.cos(i*Math.PI/6), 104*Math.sin(i*Math.PI/6))
      for (let r=18; r<=84; r+=18) line(p, -84+r*Math.cos(i*Math.PI/6), r*Math.sin(i*Math.PI/6),
        -84+r*Math.cos((i+1)*Math.PI/6), r*Math.sin((i+1)*Math.PI/6))
    }
    for(let j=0;j<4;j++) {
      p.strokeStyle='#191427'; p.lineWidth=3
      for(const d of [-1,1]) line(p,-84,4, -84+d*(18+Math.sin(j)*6), -19+j*13)
    }
    disk(p,-84,-4,13,'#191427'); disk(p,-84,9,9,'#191427'); disk(p,-87,11,2,'#ffbd66'); disk(p,-81,11,2,'#ffbd66')
    ;['K','Q','J','10','9'].forEach((rank, i) => face(p, -31+i*28, -11+i*6, rank, '♠', -.17, .8))
  } else if (id === 'freecell') {
    for (let i=0;i<4;i++) {
      const x = i * 52 - 78
      p.strokeStyle = '#b4edd2'; p.lineWidth = 1.6; p.setLineDash([4, 3])
      p.strokeRect(x-22, -41, 44, 70); p.setLineDash([])
      if (i !== 1) face(p, x, -5, 'A', ['♥','♦','♠','♣'][i], 0, .76)
    }
    face(p, -24, 26, 'A', '♦', .1, .76)
    p.strokeStyle='#fff2af'; p.lineWidth=3; line(p,-26,-26,-26,-15); line(p,-26,-26,-31,-21); line(p,-26,-26,-21,-21)
  } else if (id === 'holdem') {
    face(p, -59, -1, 'A', '♠', -.18); face(p, -16, 0, 'A', '♥', .1)
    for (const [x,y,n,ink] of [[40,9,5,'#204b77'],[77,21,8,'#ad423c'],[36,36,3,'#b3742e']] as const) {
      for (let i = 0; i < n; i++) {
        p.save(); p.translate(x,y-i*5); p.scale(1,.56)
        disk(p,0,4,24,'#202435'); disk(p,0,0,24,ink)
        p.strokeStyle='#fff2cd'; p.lineWidth=5; p.setLineDash([6,10]); p.beginPath(); p.arc(0,0,21,0,2*Math.PI); p.stroke()
        p.setLineDash([]); p.lineWidth=1; p.beginPath(); p.arc(0,0,15,0,2*Math.PI); p.stroke()
        textAt(p,'♦',0,1,20,'#fff2cd'); p.restore()
      }
    }
  } else if (id === 'three-kingdoms') {
    disk(p, 68, -18, 31, '#ffcf84')
    for (const d of [-1,1]) for(let i=0;i<5;i++) {
      const x = (44+i*35)*d
      p.fillStyle = i%2 ? '#48233688' : '#27233988'
      p.beginPath(); p.moveTo(x-50,60); p.lineTo(x, -16+(i%3)*17); p.lineTo(x+52,60); p.fill()
    }
    for(const d of [-1,1,0]) {
      p.save(); p.translate(d*57, d===0 ? -8 : 5); p.rotate(d*.17)
      const ink = d<0 ? '#174965' : d>0 ? '#903136' : '#23564a'
      for (const [w,y,color] of [[25,-40,'#f4c383'],[22,-37,ink]] as const) {
        p.fillStyle=color; p.beginPath(); p.moveTo(-w,y); p.lineTo(w,y); p.lineTo(w,-y-5); p.lineTo(0,-y+9); p.lineTo(-w,-y-5); p.fill()
      }
      tile(p,-31,-43,62,4,'#ffdb98',1)
      textAt(p,d<0?'魏':d>0?'吴':'蜀',0,-1,31,'#ffe2a4')
      p.restore()
    }
  } else if (id === 'doudizhu' || id === 'guandan' || id === 'shuangkou' || id === 'big-two' || id === 'tractor') {
    const faces = cardFaces[id]
    faces.forEach(([rank, suit], index) => {
      const offset = index - (faces.length - 1) / 2
      face(p, offset * 34, 1 + Math.abs(offset) * 5, rank, suit, offset * .115)
    })
  } else if (id === 'reversi') {
    p.rotate(-.06)
    const pattern = [' 1111 ', '111111', '111111', ' 1111 ']
    for (const [y, row] of pattern.entries()) for (const [x, cell] of [...row].entries()) {
      if (cell === '1') tile(p, (x - 3) * 26, (y - 2) * 26, 24, 24, (x + y) % 2 ? '#4c9a76' : '#63b68c', 2)
    }
    for (const [x, y, color] of [[1,1,'#182b32'],[2,1,'#f9f5df'],[3,1,'#182b32'],[2,2,'#182b32'],[3,2,'#f9f5df'],[4,2,'#f9f5df']] as const) {
      disk(p, (x - 2.5) * 26, (y - 1.5) * 26 + 2, 10, '#123b35')
      disk(p, (x - 2.5) * 26, (y - 1.5) * 26, 10, color)
    }
  } else if (id === 'chess') {
    p.rotate(-.07); const s=28
    for (let y=0; y<4; y++) for (let x=0; x<6; x++) {
      p.fillStyle = (x+y)%2 ? '#567e80' : '#d6e6d6'; p.fillRect((x-3)*s,(y-2)*s,s,s)
    }
    for (const [piece,x,y,c] of [['♞',1,0,'#1f3442'],['♜',4,0,'#1f3442'],['♟',3,1,'#1f3442'],['♞',2,2,'#fff9dc'],['♔',4,3,'#fff9dc']] as const)
      textAt(p,piece,(x-2.5)*s,(y-1.48)*s,31,c)
  } else if (id === 'halma') {
    for (const point of starPoints) {
      const x = (point.x - .5) * 150, y = (point.y - .5) * 117
      disk(p,x,y+1,3.5,'#14273d')
      disk(p,x,y,3.1,point.row<4?'#f4b079':point.row>12?'#85e1ca':'#a8bfc1')
    }
  } else if (id === 'jump') {
    for(const [x,y] of [[-72,26],[-8,-7],[54,-37]]) {
      p.fillStyle='#255257'; p.beginPath(); p.moveTo(x-28,y); p.lineTo(x,y+15); p.lineTo(x+28,y); p.lineTo(x+28,y+12); p.lineTo(x,y+27); p.lineTo(x-28,y+12); p.fill()
      p.fillStyle='#a1ead1'; p.beginPath(); p.moveTo(x-28,y); p.lineTo(x,y-15); p.lineTo(x+28,y); p.lineTo(x,y+15); p.fill()
    }
    p.strokeStyle='#fff2bb'; p.lineWidth=2; p.setLineDash([3,5]); p.beginPath(); p.moveTo(-71,21); p.quadraticCurveTo(-56,-49,-9,-11); p.stroke(); p.setLineDash([])
    tile(p,-52,-26,18,16,'#163841'); tile(p,-50,-25,14,10,'#e4f0ce'); disk(p,-43,-28,3,'#80da8d')
  } else {
    p.rotate(-.06); tile(p,-84,-53,168,106,'#deb985'); p.strokeStyle='#79583c'; p.lineWidth=1.2
    for(let x=-72;x<=72;x+=24) line(p,x,-48,x,48)
    for(let y=-48;y<=48;y+=24) line(p,-72,y,72,y)
    if(id==='xiangqi') {
      for(const [piece,x,y,red] of [['車',-48,0,false],['炮',0,-24,true],['馬',48,24,false],['帥',-24,24,true]] as const) {
        disk(p,x,y+2,14,'#885c38'); disk(p,x,y,13,'#f7d49b')
        p.strokeStyle=red?'#a13c31':'#493b34'; p.beginPath(); p.arc(x,y,10.5,0,2*Math.PI);p.stroke()
        textAt(p,piece,x,y+1,16,p.strokeStyle)
      }
    } else {
      const black = id==='gomoku' ? [[-48,24],[-24,0],[0,-24],[24,-48]] : [[-48,0],[-24,-24],[0,-24],[24,0],[0,24]]
      const white = id==='gomoku' ? [[-48,0],[0,0],[24,24],[48,0]] : [[-24,0],[0,0],[48,0],[24,24],[-48,24]]
      for(const [stones, color] of [[black,'#26343c'],[white,'#fff4db']] as const) for(const [x,y] of stones){
        disk(p,x+1,y+2,10,'#8f704f'); disk(p,x,y,10,color); disk(p,x-3,y-3,2.4,'#ffffff45')
      }
    }
  }
  p.restore()
}

export function GameCover({ game }: { game: DrawnCover }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const pen = canvas.current?.getContext('2d')
    if (pen) { pen.setTransform(2,0,0,2,0,0); paint(pen, game) }
  }, [game])
  return <canvas className="mini-cover" width={720} height={240} aria-hidden="true" ref={canvas}/>
}
