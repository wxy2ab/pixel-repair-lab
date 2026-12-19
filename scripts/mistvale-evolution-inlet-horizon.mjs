import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {root as grid,alive} from './mistvale-evolution-inlet-grid.mjs'
import {root as trainer} from './mistvale-evolution-inlet-grid-evolve.mjs'
import {root as films} from './mistvale-evolution-inlet-film.mjs'
import {path,defaultArm} from './mistvale-evolution-inlet-grid-player.mjs'
import {fit,promote,utility,variants} from './mistvale-evolution-inlet-horizon-fit.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'

const revision=version([...sources('mistvale-evolution-inlet-horizon.mjs')])
export const root=join(home,'horizon',revision)
export function panel(index){
  const name='batch-'+index,seal=get(trainer,name),film=get(films,name)
  const dir=join(trainer,String(index),seal.key),p=get(dir,'plan'),sum=get(dir,'summary')
  const deployed=get(dir,'models'),old=get(dir,'rows'),v=get(dir,'positions'),stamp=get(grid,name)
  const raw=get(join(grid,String(index),stamp.grid),'rows')
  assert.deepEqual([p.split,p.index,digest(p),digest(sum),digest(old),digest(v),digest(deployed)],
    ['search',index,seal.key,seal.chain,sum.hash,sum.positions,p.heads])
  assert.deepEqual([p.stamp,digest(raw),film.index,film.stamp,digest(film.rows),raw.length],
    [stamp,stamp.hash,index,stamp,film.hash,108])
  const rows=raw.map((t,j)=>{
    for(const r of [old[j],v[j],film.rows[j]])assert.deepEqual([r.i,r.seat],[t.i,t.seat])
    assert.equal(t.index,index)
    return {...t,windows:v[j].windows,film:film.rows[j].arms,former:old[j].candidate}
  })
  return {rows,model:deployed.model,seal,stamp,film:film.hash}
}
export function decision(t,models){
  const {index,i,seat,group,results}=t
  const picks={ray:defaultArm(group)},scores={},wins={},timeouts={},hashes={}
  for(const [name,model] of Object.entries(models)){
    assert.equal(model.index,index)
    picks[name]=path(model,group,t.windows)
  }
  assert.equal(picks.grid,t.former)
  for(const [k,a] of Object.entries(picks)){
    const r=results[a]
    scores[k]=utility(r,t.film[a])
    wins[k]=r.win
    timeouts[k]=r.timeout
    hashes[k]=r.hash
  }
  return {index,i,seat,group,picks,scores,wins,timeouts,hashes}
}
export function summarize(ts){
  const n=f=>ts.filter(f).length
  const totals={}
  for(const k of ['ray',...variants,'chosen']){
    totals[k]={wins:n(t=>t.wins[k]),timeouts:n(t=>t.timeouts[k]),
      switched:n(t=>t.picks[k]!==t.picks.grid),changed:n(t=>t.hashes[k]!==t.hashes.grid),
      gain:n(t=>t.wins[k]&&!t.wins.grid),lost:n(t=>!t.wins[k]&&t.wins.grid)}
  }
  return {seats:ts.length,totals}
}
export async function train(through,mode){
  assert.ok(Number.isInteger(through)&&through>=184&&through<=210&&['run','follow','verify'].includes(mode))
  const verify=mode==='verify',done=verify?()=>{}:lock(root)
  try{
    console.log(JSON.stringify({revision,mode,through}))
    const history=[],past=[]
    let chain=revision
    for(let index=184;index<=through;index++){
      const name='batch-'+index
      for(const parent of [trainer,films]){
        const ready=()=>existsSync(join(parent,name+'.json'))
        while(mode==='follow'&&!ready()&&alive(parent))await wait(20000)
        if(!ready()&&mode==='follow')return
      }
      const {rows,model,seal,stamp,film}=panel(index)
      const candidates=fit(history,model,index)
      const {chosen,evidenceByGroup}=promote(past,candidates,index)
      const models={...candidates,chosen}
      const meta={index,chain,revision,split:'search',seal,stamp,film,hash:digest(models)}
      const tests=rows.map(t=>decision(t,models))
      history.push(...rows)
      past.push(...tests)
      const stats=summarize(tests),cumulative=summarize(past),prospective=summarize(past.filter(t=>t.index>=193))
      const report={meta,models,evidenceByGroup,tests,stats,cumulative,prospective}
      write(root,name,report,verify)
      chain=digest(report)
      console.log(JSON.stringify({index,chain,totals:Object.values(stats.totals).map(t=>t.wins),
        selected:Object.values(evidenceByGroup).filter(t=>t.mode!=='grid').map(t=>t.mode),
        wins:Object.values(cumulative.totals).map(t=>t.wins)}))
    }
  }finally{done()}
}
if(import.meta.main)await train(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'run')
