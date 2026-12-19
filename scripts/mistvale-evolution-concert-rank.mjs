// The optimizer is allowed a finished incumbent and the actual cost of
// its first completed retry. The live player never receives either one.
import {better} from './mistvale-evolution-sequence-learn.mjs'
import {routes} from './mistvale-evolution-adapt-memory.mjs'

export const options=[...routes,'form','regroup']
export function context(row){
  const {base}=row.results
  const {players,scene,available}=row
  return {players,base,available,scene:{...scene,
    duration:base.timeout?'timeout':base.rounds<=16?'short':'long',
    losses:base.losses>=base.rounds?'high':'low'}}
}
// A training observation is a compact vector of paid retry costs, binary
// improvements and exact equivalence classes. Never store a terrain id.
export function sample(row,names){
  const x=context(row),ids=[x.base.hash],trials={}
  for(const a of names){
    if(!x.available[a])continue
    const r=row.results[a]
    if(!ids.includes(r.hash))ids.push(r.hash)
    trials[a]={cost:r.actions,hit:better(x.base,r),path:ids.indexOf(r.hash)}
  }
  return {scene:x.scene,players:x.players,base:x.base.actions,won:x.base.win,trials}
}
function neighbors(memory,x){
  const fields=Object.entries(x.scene)
  const list=[]
  for(const t of memory){
    if(t.won!==x.base.win)continue
    let same=0
    for(const [k,v] of fields)if(t.scene[k]===v)same++
    const near=same/Math.max(1,fields.length)
    const weight=(t.players===x.players?1:.45)*(.4+1.8*near**3)
    const ratio=Math.sqrt(x.base.actions/t.base)
    list.push({trials:t.trials,weight,scale:Math.max(.65,Math.min(1.55,ratio))})
  }
  return list
}
// Translate the current seat's remaining command budget to past games.
// Missing trials are not defeats. Smooth small groups toward the global
// improvement rate and compare the two probes as a portfolio.
function estimate(rows,x,a,left,previous){
  const prior=x.base.win?.12:.14
  const expected=Math.sqrt(x.base.actions*1250)
  let n=0,hits=0,cost=0,finish=0,duplicates=0
  let pairs=0,extra=0,repeat=0
  for(const {weight:w,scale,trials} of rows){
    const r=trials[a]
    if(!r)continue
    const paid=r.cost*scale
    const ok=paid<=left
    n+=w
    hits+=w*Number(ok&&r.hit)
    cost+=w*Math.min(paid,left)
    finish+=w*Number(ok)
    duplicates+=w*Number(!r.path)
    const first=trials[previous]
    if(first&&!first.hit){
      pairs+=w
      extra+=w*Number(ok&&r.hit)
      repeat+=w*Number(!r.path||r.path===first.path)
    }
  }
  const prob=(finish+6*Math.min(1,left/expected))/(n+6)
  const rate=(hits+9*prior*prob)/(n+9)
  const gain=(extra+12*rate)/(pairs+12)
  const duplicate=(repeat+12*duplicates/(n+6))/(pairs+12)
  return {name:a,p:gain,duplicate,cost:(cost+6*Math.min(expected,left))/(n+6)}
}
function second(rows,a,b,limit,standalone){
  let support=0,gained=0,cost=0
  for(const {weight:w,scale,trials} of rows){
    const first=trials[a.name],next=trials[b.name]
    if(!first||!next)continue
    support+=w
    if(first.hit)continue
    const left=Math.max(0,limit-first.cost*scale)
    gained+=w*Number(next.hit&&next.cost*scale<=left)
    cost+=w*Math.min(left,next.cost*scale)
  }
  const rest=standalone*Math.min(1,Math.max(0,limit-a.cost)/Math.max(1,b.cost))
  return {p:(gained+12*rest*b.p)/(support+12),cost:(cost+12*rest*b.cost)/(support+12)}
}
export function choose(memory,x,names,limit,previous=null){
  if(!(limit>0))return null
  const rows=neighbors(memory,x)
  const candidates=names.filter(a=>x.available[a]&&a!==previous).map(a=>estimate(rows,x,a,limit,previous))
  let best=null
  for(const a of candidates){
    const pairs=previous||candidates.length===1?[null]:candidates.filter(b=>b!==a)
    for(const b of pairs){
      const next=b?second(rows,a,b,limit,1-a.p):{p:0,cost:0}
      const expected=a.p+next.p
      const cost=a.cost+next.cost
      const score=expected/Math.pow(Math.max(.1,cost/1500),.32)-.025*a.duplicate
      if(!best||score>best.score)best={first:a.name,backup:b?.name??null,score,expected,cost,duplicate:a.duplicate}
    }
  }
  return best
}
// Stop at the first verified improvement. The second probe can be ranked
// again only after the first has actually completed, even on a timeout.
export function search(x,select,run,limit,depth=2){
  const used=[]
  let spent=0,partial=null,best='base',previous=null
  while(spent<limit&&used.length<depth){
    const plan=select(limit-spent,previous),a=plan?.first
    if(!a)break
    if(!x.available[a]||used.includes(a))throw Error('Invalid retry')
    const r=run(a,limit-spent)
    if(!r){spent=limit;partial=a;break}
    if(!(r.actions>0&&r.actions<=limit-spent))throw Error('Unpaid retry')
    used.push(a)
    spent+=r.actions
    if(better(x.base,r)){best=a;break}
    previous=a
  }
  return {used,spent,partial,best}
}
