// Every trial is charged in native orders. Transfer is restricted to the
// one common control. A branch that hits the cap returns no outcome.
import {menu,production} from './mistvale-evolution-inlet-lance-kestrel-policy.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'

export function validate(y,k,n){
  if(!y||!Number.isSafeInteger(y.actions)||y.actions<1||!Number.isSafeInteger(y.rounds)||y.rounds<1||
    !Number.isSafeInteger(y.losses)||y.losses<0||!(/^[0-9a-f]{64}$/.test(y.hash))||
    !(y.winner===null||Number.isInteger(y.winner)&&y.winner>=0&&y.winner<n)||
    y.timeout!==(y.winner===null)||y.win!==(y.winner===k))throw Error('Invalid receipt')
}
const same=(y,b)=>['actions','rounds','hash','winner','timeout'].every(k=>y[k]===b[k])
export function validateMap(ys){
  const n=ys.length
  if(n<2||n>4)throw Error('Invalid size')
  for(const [k,r] of ys.entries()){
    if(Object.keys(r).length!==5||!same(r.base,ys[0].base))throw Error('Mixed controls')
    for(const a of menu)validate(r[a],k,n)
  }
}
export const init=()=>({bins:{},boards:0,stale:0,probes:0})
function indices(p,a){
  const c=p.c,b=p.b,w=+b.win,g=+(c.goal==='leaders'),d=+(c.n===2),k=+(c.slots===1)
  const slow=+(b.rounds>=25),big=+(b.actions>1800),mode=+(production.includes(p.incumbent)===production.includes(a))
  return ['all/'+w,[w,a].join('/'),[w,a,g,k].join('/'),[w,a,d,g].join('/'),
    [w,mode,d,k,slow].join('/'),['time',w,d,g,slow,big].join('/'),[w,p.incumbent,a].join('/')]
}
export function quote(s,p,q,pred,plan){
  const {b}=p,a=q.arm
  let ratio=0,prob=0,count=0
  for(const id of indices(p,a)){
    const r=s.bins[id]
    if(!r)continue
    const w=Math.min(1,r.n/20)
    ratio+=w*r.r/r.n;prob+=w*r.hit/r.n;count+=w
  }
  const cost=Math.max(1,Math.round(q.cost**.55*(b.actions*Math.exp(ratio/Math.max(1,count)))**.45))
  const hit=pred?Math.max(0,Math.min(1,pred.hit)):.22
  const value=.52*q.value+.33*(prob+.3)/(count+1)+.15*hit
  // Only the R1 proposal is used when the parent is a production opening.
  const support=plan===a
  return {arm:a,cost,value,priority:value*(support?1.22:1)/cost**.58,support}
}
export function learn(s,parents,runs){
  if(parents.length!==runs.rows.length)throw Error('Partial budget')
  s.stale=runs.rows.some(r=>r.hits)?0:s.stale+1
  if(runs.exploring)s.probes++
  for(const [j,t] of runs.rows.entries())for(const [a,y] of Object.entries(t.results)){
    const p=parents[j]
    for(const k of indices(p,a)){
      const q=s.bins[k]??={n:0,hit:0,r:0}
      q.n++;q.hit+=+strict(t.b,y);q.r+=Math.max(-2,Math.min(2,Math.log(y.actions/t.b.actions)))
    }
  }
  s.boards++
}
export function reader(ys){
  const allowed=new Set()
  return {
    pay(k,a,room){
      const y=ys[k][a]
      if(y.actions>room)return {cost:room}
      if(a==='base')allowed.add(k)
      return {y,cost:y.actions}
    },
    base(k,from,prior){
      if(!prior&&!allowed.has(from))throw Error('Unavailable control')
      return ys[k].base
    }
  }
}
export function allocate(s,parents,read,mode='adaptive'){
  const n=parents.length
  if(n<2||n>4||!['adaptive','protect','coverage'].includes(mode))throw Error('Unknown policy')
  const rows=parents.map(({seat,incumbent,b,quotes},k)=>{
    validate(b,k,n)
    if(k!==seat||!menu.includes(incumbent)||quotes.length!==4||
      new Set(quotes.map(q=>q.arm)).size!==4||quotes.some(t=>t.arm===incumbent||
        !menu.includes(t.arm)||!(t.cost>0)||!(t.priority>0)||!Number.isFinite(t.priority)))throw Error('Bad order')
    return {seat,b,incumbent,results:{},hits:0,best:b,bestArm:incumbent}
  })
  const cap=rows.reduce((a,t)=>a+2*t.b.actions,0),calls=[]
  let spent=0,shared=0
  function accept(k,a,y,from,paid){
    const r=rows[k]
    if(r.incumbent===a||r.results[a])throw Error('Duplicate')
    validate(y,k,n)
    r.results[a]=y
    const hit=strict(r.best,y)
    if(hit){r.hits++;r.best=y;r.bestArm=a}
    calls.push({k,a,paid,hit,from})
  }
  function expose(from,b,prior){
    for(const r of rows){
      if(r.incumbent==='base'){
        if(!same(b,r.b))throw Error('Different baselines')
      }else if(r.seat!==from){
        const y=read.base(r.seat,from,prior)
        if(!same(y,b))throw Error('Control mismatch')
        accept(r.seat,'base',y,from,0)
        shared++
      }
    }
  }
  const initial=rows.find(t=>t.incumbent==='base')
  if(initial)expose(initial.seat,initial.b,true)
  const exploring=s.stale>=3
  while(spent<cap){
    const room=cap-spent
    let selected,high=-Infinity
    for(const [k,r] of rows.entries()){
      const paid=Object.keys(r.results).length
      for(const [j,q] of parents[k].quotes.entries()){
        if(r.results[q.arm])continue
        // If a control still has to be bought, charge it once and credit
        // the actual improvement potential across the remaining seats.
        if(q.arm==='base'&&k!==0)continue
        let score=q.priority
        if(q.arm==='base')score=parents.reduce((a,t)=>a+t.quotes.find(w=>w.arm==='base').priority,0)
        const fit=Math.min(1,room/q.cost)
        score=score*fit**2/(1+.19*paid)
        if(mode==='protect'&&r.b.win&&!r.hits)score*=1.6
        if(mode==='coverage'&&!r.hits&&paid===0)score*=2
        if(exploring&&!spent&&k===s.probes%n&&j===s.probes%4)score+=1
        if(r.hits)score-=4
        if(score>high){high=score;selected={k,a:q.arm}}
      }
    }
    if(!selected)break
    const {k,a}=selected,{cost,y}=read.pay(k,a,room)
    if(!Number.isSafeInteger(cost)||cost<1||cost>room||(!y?cost!==room:y.actions!==cost))throw Error('Incorrect cost')
    spent+=cost
    if(!y){calls.push({k,a,paid:cost,cut:true});break}
    accept(k,a,y,null,cost)
    if(a==='base')expose(k,y,false)
  }
  return {cap,spent,shared,calls,rows,exploring}
}
