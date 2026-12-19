// One paired label per alternative per seat. The historical baseline is
// the reference at training time only. The live route uses public x alone.
export const alternatives=['late','relief']
export const candidates=['group','pooled','local','conservative']
const utility=y=>Number(y.win)-.25*Number(y.timeout)
const bit=b=>Number(!!b)

function bins(x){
  const n=bit
  return [
    'map/'+x.city+'/'+x.rich+'/'+(x.full?2:x.fog),
    'position/'+x.first+'/'+n(x.gap<33),
    'town/'+n(x.crystal>=6)+'/'+n(x.gold>=20)+'/'+n(x.cash>=120),
    'stock/'+x.horn+'/'+n(x.elixir>0)+'/'+n(x.metal>=8),
    'team/'+n(x.team>=6)+'/'+n(x.guard>0)+'/'+n(x.ratio<.8),
    'threat/'+n(x.visible>0)+'/'+n(x.near<=1)+'/'+n(x.strike_axes>=2),
    'supply/'+x.route+'/'+n(x.strike_margin>=0)+'/'+n(x.strike_double>=0),
    'arrival/'+n(x.strike_doses<=2)+'/'+n(x.strike_second<=2)+'/'+n(x.strike_group>=2),
    'fire/'+n(x.strike_power>=45)+'/'+n(x.strike_reach>=3)+'/'+n(x.strike_enemyCover>0)
  ]
}
function groups(x,kind){
  const root='players/'+x.players
  if(kind==='group')return [root]
  const keys=bins(x)
  if(kind==='local')return [root,...keys.map(k=>root+'/'+k)]
  return [root,...keys]
}
export function fit(rows,round,kind){
  if(![5,6].includes(round)||!candidates.includes(kind))throw Error('Unknown decision')
  const table={}
  for(const t of rows){
    if(!(t.index>=184&&t.index<=200))throw Error('Expected fitting batches')
    const x=t.frames[round].x
    if(x.round!==round||x.players!==t.players)throw Error('Mismatched frame')
    // Equal map weights even when contexts pool several player counts.
    const weight=3/x.players
    for(const key of groups(x,kind)){
      const v=table[key]??={n:0,late:0,relief:0}
      v.n+=weight
      for(const a of alternatives)v[a]+=weight*(utility(t.results[a])-utility(t.results.base))
    }
  }
  return {round,kind,table}
}
export function choose(model,x){
  if(!x)return 'base'
  const {round,kind,table}=model
  if(x.round!==round)throw Error('Wrong decision time')
  const [key,...features]=groups(x,kind),prior=table[key]
  if(!prior)return 'base'
  let best='base',score=kind==='conservative'?.06:0
  for(const a of alternatives){
    const main=prior[a]/(prior.n+12)
    let local=0
    for(const k of features){
      const cell=table[k]
      if(cell)local+=(cell[a]-main*cell.n)/(cell.n+12)
    }
    const gain=main+local/Math.max(1,features.length)
    if(gain>score){best=a;score=gain}
  }
  return best
}
export function select(models,rows){
  if(rows.some(t=>t.index<201||t.index>204))throw Error('Expected selection batches')
  const scores=models.map(m=>{
    let gain=0,taken=0
    for(const t of rows){
      const a=choose(m,t.frames[m.round].x)
      gain+=(utility(t.results[a])-utility(t.results.base))/t.players
      if(a!=='base')taken++
    }
    return {kind:m.kind,gain,taken}
  })
  const best=scores.slice().sort((a,b)=>b.gain-a.gain||a.taken-b.taken)[0]
  return {scores,model:models.find(m=>m.kind===best.kind)}
}
export function summary(rows,decide){
  const pairs=rows.map(t=>({t,a:decide(t)}))
  function rates(xs){
    const out={seats:xs.length,maps:new Set(xs.map(x=>x.t.i)).size,
      baseWin:0,win:0,rescued:0,dropped:0,baseTimeout:0,timeout:0,changed:0}
    for(const {t,a} of xs){
      const b=t.results.base,y=t.results[a]
      out.baseWin+=bit(b.win)
      out.win+=bit(y.win)
      out.rescued+=bit(!b.win&&y.win)
      out.dropped+=bit(b.win&&!y.win)
      out.baseTimeout+=bit(b.timeout)
      out.timeout+=bit(y.timeout)
      out.changed+=bit(b.hash!==y.hash)
    }
    out.loss=out.seats-out.win-out.timeout
    return out
  }
  const by=f=>Object.fromEntries([...Map.groupBy(pairs,f)].map(([k,ts])=>[k,rates(ts)]))
  return {all:rates(pairs),players:by(({t})=>t.players),routes:by(({a})=>a),
    events:by(({t,a})=>t.events[a]?.action??a)}
}
