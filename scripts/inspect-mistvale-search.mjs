// Inspect one training or fresh position without loading the full dataset.
import {label} from './mistvale-search-data.mjs'
import '../games/mistvale/search-weights.js'
const M=globalThis.MV
const seed=Number(process.argv[2]??25200000)
const {meta,board,method,nodes,rows}=label(seed)
const lines=board.tiles.map(line=>line.split(''))
for(const u of board.units)lines[u.y][u.x]=u.id
console.log(JSON.stringify({seed,...meta,method,nodes,candidates:rows.length}))
console.log(lines.map(row=>row.join(' ')).join('\n'))
console.table(board.units.map(({id,type,side,hp,mp,acted})=>({id,type,side,hp,mp,acted})))
const estimates=rows.map(([action,teacher,greedy,x])=>({
  action:action.join(','),teacher,greedy,student:+M.searchValue(x).toFixed(5)
})).sort((a,b)=>b.teacher-a.teacher)
const top=key=>estimates.reduce((best,r)=>r[key]>best[key]?r:best)
console.log('unit,x,y,target,weapon')
console.table({teacher:top('teacher'),student:top('student'),greedy:top('greedy')})
console.table(estimates.slice(0,8))
