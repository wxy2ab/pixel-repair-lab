// Replay four late interventions from the first turn on which they could
// possibly differ. Use only the training maps, never the confirmation set.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v136-runtime.mjs'
import {trajectory} from './search-mistvale-v136.mjs'
import {createFFA,remnant} from './mistvale-v136-forks.mjs'
import {path,read,lines,write,json,digest,won,timeout} from './arena-mistvale-v136.mjs'
import {batch,src,sha,output} from './mistvale-parallel.mjs'
import {compare} from './select-mistvale-v136.mjs'
await import('../games/mistvale/v136-window.js')
const file=new URL(import.meta.url),windows=M.v136Windows,keys=Object.keys(windows)
const worker=workerData?.startsWith('window136/')
function finish(game,t,key,from){
  game.restore(from.point)
  const h=from.h.copy(),{s}=game,actions={}
  const model={...M.v136Model,track:x=>actions[x]=(actions[x]??0)+1}
  while(s.phase==='playing'){
    const k=game.side,v=game.view()
    let orphan=!v.units.some(u=>!u.side&&u.type==='leader')
    let driver=orphan?remnant():k===t.seat?M.v136WindowTurn(v,windows[key],model):M.v131Turn(v)
    if(orphan)game.remnantTurns[k]++
    for(let i=0;;i++){
      assert.ok(i<512)
      const view=i?game.view():v,a=driver.next(view)
      h.update(JSON.stringify([k,view.round,a])+'\n')
      game.act(a)
      if(s.phase!=='playing'||game.side!==k||a.kind==='end')break
      if(!orphan&&!s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true;game.remnantTurns[k]++;driver=remnant()
      }
    }
  }
  return {start:from.x.round,actions,actionsSHA256:h.digest('hex'),result:game.result()}
}
function train({t,frames}){
  const first=keys.map(key=>frames.find(x=>M.v136WindowPick(x,windows[key])!=='base')?.round)
  const results={},entry={initial:t.actionsSHA256,results}
  if(!first.some(Boolean))return entry
  const game=createFFA(t.config)
  try{
    const parent=trajectory(game,t.seat,'v131',[])
    assert.equal(parent.hash,t.actionsSHA256)
    for(const [i,key] of keys.entries())if(first[i]){
      const from=parent.frames.find(f=>f.x.round===first[i])
      assert.deepEqual(from.x,frames.find(x=>x.round===first[i]))
      results[key]=finish(game,t,key,from)
    }
    return entry
  }finally{game.dispose()}
}
async function main(){
  const n=worker?workerData.split('/')[1]:process.argv[2]
  const hash=sha(digest('final')+src(new URL('../games/mistvale/v136-window.js',file)))
  const jobs=['camp','league'].flatMap(group=>{
    const base=read(group+'/base'),views=read('frames/'+group)
    assert.equal(json('frames/'+group).sha,sha(lines(views)))
    return base.map((t,i)=>{
      assert.equal(views[i].actionsSHA256,t.actionsSHA256)
      return {t,frames:views[i].frames}
    })
  })
  const id='safety/training'
  const data=process.argv.includes('--summary')?read(id):await batch(file,'window136/'+n+'/'+hash,jobs,train,n)
  if(!data)return
  assert.equal(data.length,jobs.length)
  const base=jobs.map(j=>j.t),metrics={}
  for(const k of keys){
    const trials=data.map(({initial,results},i)=>{
      assert.equal(initial,base[i].actionsSHA256)
      const {frames}=jobs[i]
      const start=frames.find(x=>M.v136WindowPick(x,windows[k])!=='base')?.round
      assert.equal(results[k]?.start,start)
      return {...base[i],...results[k]}
    })
    const half=base.length/2
    const c=compare(trials,base)
    const groups=[0,half].map(i=>compare(trials.slice(i,i+half),base.slice(i,i+half)))
    const consistent=Math.min(...groups.map(g=>g.dw))
    const adjusted=c.value+50*consistent-12*Math.max(0,c.dt)
    metrics[k]={...c,consistent,adjusted,groups}
    console.log(k,c.dw,c.dt,c.rescued,c.slipped,c.bySize,adjusted)
  }
  const selected=keys.slice().sort((a,b)=>metrics[b].adjusted-metrics[a].adjusted)[0]
  const text=lines(data)
  output(path(id+'.jsonl'),text)
  write(id,{digest:hash,sha:sha(text),games:base.length,wins:base.filter(won).length,timeouts:base.filter(timeout).length,selected,metrics})
  console.log(selected)
}
if(import.meta.main||worker)await main()
