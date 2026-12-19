// Train from complete counterfactual panels. Keep the six-batch blocks
// chronological, with a separate seal for each newly fitted pair of models.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readdirSync,existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {sample,get} from './mistvale-evolution-cairn-arena.mjs'
import {model} from './mistvale-evolution-cairn-fit.mjs'
import {home} from './mistvale-evolution-estuary-series.mjs'
import {formations} from './mistvale-evolution-estuary-force.mjs'
import {hidden} from './mistvale-evolution-estuary-hidden.mjs'
import {fitChoice,fitSearch,choose,retry,fixed,available} from './mistvale-evolution-estuary-learn.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const root=join(home,'series')
const options={...formations,...hidden}
const risk=model(63)
const revision=version([...sources('mistvale-evolution-estuary-fit.mjs')])
function source(file,expected,maps){
  const tag=version([...sources('mistvale-evolution-estuary-'+file+'.mjs')])
  const keys=readdirSync(root).filter(key=>{
    if(!existsSync(join(root,key,'summary.json')))return false
    const p=get(join(root,key),'plan')
    return p.revision===tag&&p.maps[0].i===maps[0].i&&p.maps.length===maps.length
  })
  assert.equal(keys.length,1,'Missing or ambiguous '+file+' block beginning '+maps[0].index)
  const key=keys[0],dir=join(root,key),p=get(dir,'plan'),s=get(dir,'summary'),rows=get(dir,'rows'),games=get(dir,'games')
  assert.deepEqual([digest(p),s.key,s.hash,s.links,s.repairs,p.split,p.engine,p.options,p.source,p.model,p.maps],
    [key,key,digest(rows),digest(games),0,'search',environment(),expected,risk.key,digest(risk.m),maps])
  const by=new Map(games.map(t=>[[t.i,t.seat,t.arm].join('/'),t]))
  const slots=maps.flatMap(m=>m.seats.map(seat=>[m.i,seat]))
  assert.deepEqual(rows.map(r=>[r.i,r.seat]),slots)
  assert.equal(by.size,maps.length+slots.length*Object.keys(expected).length)
  for(const r of rows){
    const m=maps.find(t=>t.i===r.i)
    assert.deepEqual([r.index,r.fog,r.players],[m.index,m.config.fog,m.players])
    for(const a of ['base',...Object.keys(expected)]){
      const ref=a==='base',t=by.get([r.i,ref?null:r.seat,a].join('/'))
      assert.equal(t.link,r.links[a])
      assert.deepEqual(r.results[a],ref?t.result[r.seat]:t.result)
    }
  }
  return {key,rows,hash:s.hash}
}
export async function panels(first,last){
  assert.ok(first>=94&&(first-94)%12===0&&(last-first+1)%12===0&&last>=first)
  const lists=[],inputs=[],maps=await sample(first,last)
  assert.equal(new Set(maps.map(t=>t.terrain)).size,maps.length)
  for(let low=first;low<=last;low+=12){
    const block=maps.filter(t=>t.index>=low&&t.index<low+12)
    const ext=source('hidden',hidden,block.filter(t=>t.config.fog==='all'))
    inputs.push([ext.key,ext.hash])
    for(const start of [low,low+6]){
      const data=source('build',formations,block.filter(t=>t.index>=start&&t.index<start+6))
      inputs.push([data.key,data.hash])
      const rows=data.rows.map(r=>{
        const {config}=block.find(t=>t.i===r.i)
        const other=ext.rows.find(t=>r.i===t.i&&r.seat===t.seat)
        assert.equal(!!other,r.fog==='all')
        if(other)assert.deepEqual(r.results.base,other.results.base)
        const results={...r.results,...other?.results}
        assert.deepEqual(Object.keys(results),['base',...available(r.fog)])
        return {...r,size:config.size,mode:config.mode,results,extra:other?.links??null}
      })
      lists.push({start,rows})
    }
  }
  return {inputs,maps,lists}
}
export function forecasts(past,rows){
  const policy=fitChoice(past),search=fitSearch(past)
  const cutoff=Math.max(...past.map(t=>t.index)),seen=new Set(past.map(t=>t.i))
  const pairs={}
  const out=rows.map(t=>{
    assert.ok(t.index>cutoff&&!seen.has(t.i),'Training overlaps evaluation')
    const {i,index,players,seat,fog,size,results:r}=t,base=r.base
    const q={players,fog,size},pick=choose(policy,q)
    const run=a=>r[a]
    const pair=pairs[fog+'/'+base.win]??=fixed(past,fog,base.win)
    const auto=retry(search,q,base,run,2),control=retry(search,q,base,run,2,pair)
    const full=retry(search,q,base,run,available(fog).length)
    assert.deepEqual(full.history.slice(0,2),auto.history)
    return {i,index,players,seat,fog,size,pick,auto,control,full,
      results:{base,anchor:r.anchor,policy:r[pick]}}
  })
  return {cutoff,pairs,out}
}
export function stats(rows){
  const n=fn=>rows.filter(fn).length
  const metric=k=>({newWins:n(t=>!t.results.base.win&&t[k].better),
    improvedWins:n(t=>t.results.base.win&&t[k].better),
    first:n(t=>t[k].history[0].better),attempts:rows.flatMap(t=>t[k].history).length,
    distinct:rows.flatMap(t=>t[k].history).filter(t=>t.different).length})
  const search={n:rows.length,lost:n(t=>!t.results.base.win),control:metric('control'),auto:metric('auto'),full:metric('full'),
    gained:n(t=>t.auto.better&&!t.control.better),lostAgainstFixed:n(t=>!t.auto.better&&t.control.better)}
  return {search,...report(rows,['base','anchor','policy'])}
}
export async function train(last,verify=false){
  const {inputs,lists,maps}=await panels(94,last)
  const plan={revision,inputs,first:94,last,split:'search',risk:risk.key,engine:environment(),
    maps:maps.map(t=>[t.index,t.i,t.terrain]),options,block:6}
  const key=digest(plan),dir=join(home,'fit',key)
  const history=[],tests=[],steps=[]
  for(const {start,rows} of lists){
    if(history.length){
      const {cutoff,pairs,out}=forecasts(history,rows)
      const {search,all}=stats(out)
      steps.push({start,cutoff,pairs,search,arms:all.arms})
      tests.push(...out)
    }
    history.push(...rows)
  }
  const policy=fitChoice(history),search=fitSearch(history)
  const player={options,policy,risk:risk.m}
  const summary={key,player:digest(player),searchModel:digest(search),n:history.length,tests:digest(tests),steps,...stats(tests)}
  for(const [k,v] of Object.entries({plan,model:player,search,tests,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify({key,dir,wins:summary.all.arms,search:summary.search,picks:Object.values(policy).map(t=>t.pick)}))
  return {dir,key,plan,player,search,history,summary}
}
if(import.meta.main)await train(+process.argv[2],process.argv.includes('--verify'))
