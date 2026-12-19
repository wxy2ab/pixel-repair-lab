// A single content-addressed index of every winning execution and all
// new attempts, including duplicates, linked to the original evidence.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {root as repo,version,environment} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,get,pinned,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {totals} from './mistvale-evolution-cairn-cycle.mjs'
import {fold} from './mistvale-evolution-cairn-expand.mjs'
import {id,root,source,load,oldBook} from './mistvale-evolution-estuary-hard.mjs'

export const last='e6b44407f225a636791e10b85f854b13ac692ee36fa01f3b343ae0210ce79e16'
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-estuary-hard-index.mjs')])
const tag='estuary-proof/'+revision
export function catalog(){
  const keys=[...load(last).p.keys,last],before=oldBook(),stages=[],extra=[]
  let rows=before.rows
  for(const key of keys){
    const {p,games,rows:after,s}=load(key)
    assert.deepEqual([p.source,p.parent,p.keys,p.revision],[source,digest(rows),stages.map(t=>t.key),version([...sources(p.script)])])
    assert.deepEqual(fold(rows,games),{rows:after,games})
    assert.deepEqual(s.totals,totals(after))
    for(const t of games){
      const task=p.tasks.find(task=>task.map.i===t.i&&task.seat===t.seat)
      assert.deepEqual(task.choices[t.n-1],t.q)
      assert.equal(t.arm,'estuary-'+p.round+'-'+t.n+'-'+digest(t.q).slice(0,12))
      extra.push({key,...t})
    }
    stages.push({key,round:p.round,played:s.played,distinct:s.distinct,wins:s.repeatWins,saved:s.saved})
    rows=after
  }
  assert.deepEqual([totals(rows).solved,new Set(rows.map(id)).size],[324,324])
  const history=(name,key)=>{
    const p=get(join(home,name,key),'plan')
    assert.equal(digest(p),key)
    if(p.engine)assert.deepEqual([p.engine,p.weights],[environment(),pinned])
    return p
  }
  const deep=history('deepen',source),resolve=history('resolve',deep.source),expand=history('expand',resolve.source)
  const {parents}=history('cycle',expand.source)
  const maps=new Map()
  for(const panel of parents){
    const p=history('series',panel.source)
    history('retry',panel.retry)
    for(const map of p.maps){
      assert.ok(!maps.has(map.i)&&map.index>=64&&map.index<=81)
      const base=verified(join(home,'series',panel.source),panel.source,map,null,'base')
      maps.set(map.i,{panel,map,combat:base.one.data.combat})
    }
  }
  assert.equal(maps.size,108)
  const links=new Map(extra.map(t=>[t.link,t]))
  const jobs=rows.map(t=>{
    const {panel,map,combat}=maps.get(t.i)
    assert.ok(map.seats.includes(t.seat)&&map.index===t.index)
    const choices=t.choices.filter(c=>c.result.win||links.has(c.link)).map(c=>{
      const arm=c.arm.split('/').at(-1)
      const trial=links.get(c.link)
      let place,key
      if(trial){
        assert.deepEqual([id(trial),arm,trial.result],[id(t),trial.arm,c.result])
        place='estuary-hard'
        key=trial.key
      }else if(c.arm.startsWith('retry/')){place='cairn/retry';key=panel.retry}
      else if(c.arm.startsWith('delta/follow-')){place='cairn/deepen';key=source}
      else if(c.arm.startsWith('delta/resolve-')){place='cairn/resolve';key=deep.source}
      else if(c.arm.startsWith('delta/')){place='cairn/expand';key=resolve.source}
      else {place='cairn/series';key=panel.source}
      return {...c,place,key,chosen:t.best.link===c.link}
    })
    assert.equal(choices.filter(c=>c.chosen).length,1)
    return {map,combat,seat:t.seat,choices}
  })
  return {keys,stages,jobs,rows,extra}
}

export function replay(M,{map,combat,seat,choices}){
  return choices.map(c=>{
    const dir=join(home,'..',c.place,c.key),arm=c.arm.split('/').at(-1),actor=arm==='base'?null:seat
    const {one,receipt,link}=verified(dir,c.key,map,actor,arm)
    assert.deepEqual([link,one.data.combat,terminal(one.data,seat)],[c.link,combat,c.result])
    assert.deepEqual(check(M,map,one,actor),receipt)
    assert.equal(receipt.n,one.data.trace.length)
    const file=relative(repo,path(dir,map,actor,arm)).replaceAll('\\','/')
    return {i:map.i,index:map.index,players:map.players,seat,terrain:map.terrain,combat,...c,file,orders:receipt.n,repairs:one.data.repairs.length}
  })
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  await batch(url,tag,null,job=>replay(M,job))
}
export async function run(verify=false){
  const {keys,stages,jobs,rows,extra}=catalog()
  const plan={revision,source,keys,engine:environment(),weights:pinned,split:'search',rows:digest(rows),jobs:digest(jobs)}
  const key=digest(plan),dir=join(root,'index',key),closed=verify||existsSync(join(dir,'summary.json'))
  const release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    console.log({key,n:jobs.length,files:jobs.flatMap(t=>t.choices).length})
    const entries=(await batch(url,tag,jobs,null,3)).flat(),winners=entries.filter(t=>t.result.win)
    const best=entries.filter(t=>t.chosen)
    assert.deepEqual(best.map(t=>[id(t),t.link]),rows.map(t=>[id(t),t.best.link]))
    assert.equal(entries.filter(t=>t.place==='estuary-hard').length,extra.length)
    const report={key,source,last,stages,totals:totals(rows),entries:digest(entries),best:digest(best),wins:digest(winners),
      checked:entries.length,actions:entries.reduce((n,t)=>n+t.orders,0),repairs:entries.reduce((n,t)=>n+t.repairs,0),
      winners:winners.length,unique:new Set(winners.map(t=>t.result.hash)).size,selected:best.length,
      completeMaps:new Set(best.map(t=>t.i)).size,added:extra.length,extraDistinct:extra.filter(t=>!t.duplicate).length,
      extraWins:extra.filter(t=>t.result.win).length,extraRepairs:extra.reduce((n,t)=>n+t.repairs,0)}
    for(const [k,v] of Object.entries({entries,best,wins:winners,extra,rows}))write(dir,k,v,closed)
    report.csv=table(dir,'best',[['batch','map','players','seat','best','rounds','losses','hash','link','file'],
      ...best.map(t=>[t.index,t.i,t.players,t.seat,t.arm,t.result.rounds,t.result.losses,t.result.hash,t.link,t.file])],closed)
    write(dir,'summary',report,closed)
    console.log(JSON.stringify(report))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'))
