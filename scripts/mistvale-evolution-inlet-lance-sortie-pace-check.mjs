// Independently reconstruct each committed model and, on request, run
// the switched player from the opening, never from a recorded branch.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readdirSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {get,digest,home,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {old,decide,view} from './mistvale-evolution-inlet-lance-sortie-pick.mjs'
import {warm} from './mistvale-evolution-inlet-lance-sortie-fit.mjs'
import {choose,depart} from './mistvale-evolution-inlet-lance-sortie-timing.mjs'
import {root,revision,boundary,label,predict,result,prelude} from './mistvale-evolution-inlet-lance-sortie-pace.mjs'
import {update} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {root as transfer} from './mistvale-evolution-inlet-lance-sortie-transfer.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {player,plans} from './mistvale-evolution-inlet-ferry-economy-sprint.mjs'

const eq=assert.deepEqual
function verify(rt,opening,raw,row,t,q){
  const seat=row.k,input=get(join(raw,String(row.i)),'plan'),m=input.map
  eq([input.split,m.i,m.terrain],['search',row.i,t.terrain])
  const driver=(M,ctx,base,record)=>{
    const route=depart(name=>player(plans[name]),q)(M,ctx,base,record)
    return v=>{
      if(v.round===1)eq(decide(opening,view(M,v),old).routes.auto,'arrow')
      return route(v)
    }
  }
  const one=game(rt.M,rt.mask,m,seat,driver)
  const receipt=check(rt.M,m,one,seat)
  eq(receipt.repairs,0)
  eq(one.observations.filter(t=>t.value.stage==='sortie-timing'),
    [{offset:t.obs.off,value:{stage:'sortie-timing',arm:row.choice,round:3}}])
  eq(prelude(one.data,seat),{off:t.obs.off,prefix:t.obs.prefix})
  const y=terminal(one.data,seat)
  eq(y,row.ys[row.choice])
  return {i:row.i,seat,track:row.track,model:t.model,receipt,offset:t.obs.off,y}
}
export function inspect(rt=null){
  const p=get(root,'plan'),source=get(transfer,'plan'),raw=join(home,'variety',get(series,'plan').provenance.variety)
  const {model}=warm()
  eq([p.split,p.revision,p.source,p.boundary,source.model],['search',revision,digest(source),boundary,digest(model)])
  const items=[],checks=[],files=readdirSync(root).filter(t=>/^closed-\d+\.json$/.test(t))
  let chain=digest(p)
  const w=Array(31).fill(0),state={w,C:w.map((_,j)=>w.map((_,k)=>j===k?1/(j?5:2):0)),count:0}
  for(let j=0;j<files.length;j++){
    const t=get(root,'commit-'+j),r=get(root,'closed-'+j),q=predict(state)
    eq([r.commit,t.chain,r.chain,digest(q),t.i,t.k,t.track,t.choice,t.obs.x.length],
      [digest(t),chain,chain,t.model,r.i,r.k,r.track,choose(q,t.obs.x),31])
    eq(r.choice,t.choice)
    if(j<26)eq(r.track,'warm')
    else{
      const d=join(transfer,'map-'+r.i),ticket=get(d,'ticket'),rows=get(d,'rows')
      const s=get(transfer,'closed-'+ticket.j)
      eq([s.receipt.i,s.receipt.rows,s.receipt.key],[r.i,digest(rows),digest(ticket)])
      eq(rows[r.k].results,r.ys)
      eq(rows[r.k].choice.routes.auto,'arrow')
      eq(r.track,ticket.duels<source.excluded?'pilot':ticket.j<boundary?'historical':'future')
      if(rt&&r.choice==='column')checks.push(verify(rt,model,raw,r,t,q))
    }
    update(state,t.obs.x,label(r.ys.column,r.ys.arrow),1)
    eq(digest(state),r.after)
    items.push(r)
    chain=digest(r)
  }
  return {n:items.length,chain,summary:result(items),checks}
}
if(import.meta.main){
  assert.ok(['--verify','--prove'].includes(process.argv[2]))
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const rt=process.argv[2]==='--prove'?runtime():null
  try{
    const r=inspect(rt)
    if(rt){
      const key=version([...sources('mistvale-evolution-inlet-lance-sortie-pace-check.mjs')].sort())
      const dir=join(home,'lance-sortie-pace-check',key)
      save(dir,r.chain,r)
      console.log(join(dir,r.chain+'.json'))
    }
    console.log(JSON.stringify({n:r.n,summary:r.summary,verified:r.checks.map(t=>t.i)}))
  }finally{rt?.close()}
}
