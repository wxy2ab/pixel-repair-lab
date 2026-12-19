// Transfer a single successful rule before seeing the new cohort's results.
// Reserve all failures from the ninth training stage, including timeouts.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,study} from './mistvale-evolution-relay-games.mjs'
import {relayInput} from './mistvale-evolution-relay-input.mjs'
import {replay} from './mistvale-evolution-relay-replay.mjs'
import {dir,isolated} from './mistvale-evolution-rank-games.mjs'
import {compact} from './mistvale-evolution-rank-panel.mjs'
import {compare} from './mistvale-evolution-rank-stats.mjs'

const cohort='river-9',target=join(dir,'transfer',cohort),folder=join(home,'focus',cohort)
const axis={base:'shared',axis:'flank'},growth={base:'shared','line.growth':'spearhead'}
const json=(folder,name)=>read(join(folder,name+'.json'))
export function evidence(before,after){
  assert.equal(before.step,5)
  assert.equal(after.step,6)
  const examples=after.games.filter(t=>before.unresolved.includes(t.id)).flatMap(t=>
    t.history.filter(g=>g.generation===6&&digest(g.program)===digest(growth)))
  assert.equal(new Set(examples.map(label)).size,examples.length)
  return {initial:before.unresolved.length,tried:examples.length,won:examples.filter(t=>t.win).map(label)}
}

export async function transfer({threads=2,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=8)
  const release=verify?()=>{}:lock(target)
  try{
    const cfg=json(folder,'config'),first=json(folder,'plan-1')
    assert.equal(digest(cfg),'7695dcc64cf047ad710524e3a1e52dfbe093dd547d1ca124806c428d0b01dc90')
    assert.equal(digest(first),'dacda379167c5cd7024f62055e63bb440cc7be0b5e9c995caefb82fd2d0de7cc')
    const early=join(home,'focus','123'),before=json(early,'round-5'),after=json(early,'round-6')
    assert.equal(digest(before),'f92ac18254fa92bef408049b7fb00615a7b954d43901fbaf7eeb6dd9ea1cfdb6')
    assert.equal(digest(after),'5a467eeeaa05467b5993b800b63b5287b42ef74938cb386c711ab71ce34f2c0e')
    const db=isolated(await study(cohort,{verify:true}),{threads,verify})
    const input=relayInput(cohort,{worker:true})
    assert.equal(cfg.db,db.key)
    assert.deepEqual(db.tasks,cfg.tasks)
    const assigns=db.tasks.flatMap((task,index)=>{
      const id=label(task)
      if(cfg.previous.includes(id)){
        assert.equal(first.moves[index],null)
        return []
      }
      assert.deepEqual(first.moves[index].program,axis)
      const {row}=input.load(task)
      assert.equal(row.root.hash,db.proofs[index].hash)
      return [{id,index,task,players:row.config.sides,rootActions:row.trace.length}]
    })
    assert.equal(assigns.length,51)
    const config={axis,growth,assigns,example:evidence(before,after),origin:digest(after),
      source:version([import.meta.url,'mistvale-evolution-rank-games.mjs','mistvale-evolution-rank-stats.mjs']),
      base:digest(first),engine:db.identity}
    write(target,'plan',config,verify)
    console.log(JSON.stringify({key:digest(config),maps:assigns.length,example:config.example}))
    const locked=existsSync(join(target,'summary.json'))
    const trials=await db.run(assigns.map(t=>({job:db.job(t.index,growth),cost:t.rootActions})),locked)
    const selection=trials.flatMap((g,i)=>g.win?[{i:assigns[i].index,link:g.link,program:growth}]:[])
    const dest=join(target,'confirmed')
    const missing=selection.filter(t=>!existsSync(join(dest,t.link+'.json')))
    if(missing.length){
      assert.ok(!verify&&!locked)
      for(const t of await replay(db,missing,threads))write(dest,t.link,t)
    }
    const original=json(folder,'round-1')
    assert.equal(original.plan,digest(first))
    assert.equal(json(join(home,'confirmed/focus',cohort),'round-1').key,digest(original))
    const rows=assigns.map(({id,index,task,players,rootActions},j)=>{
      const g=trials[j],b=db.load(db.job(index,axis))
      const {stage,i}=task
      assert.equal(label(g),id)
      assert.equal(b.link,original.games[index].history[0].link)
      assert.deepEqual(g.program,growth)
      if(g.win){
        const {hash,link,rounds,losses,actions}=g
        write(dest,link,{i:index,stage,map:i,hash,link,rounds,losses,actions},true)
      }
      return {id,stage,i,index,players,rootActions,ranked:[compact(g)],random:[compact(b)]}
    })
    const ids=k=>rows.filter(t=>t[k][0].win).map(t=>t.id)
    const winners={growth:ids('ranked'),axis:ids('random')}
    const won=[...new Set([...winners.axis,...winners.growth])]
    const stats=compare(rows)
    const result={key:digest(config),reference:digest(original),winners,won,stats,rows,
      method:'ranked is growth, random is axis. Paired training maps with no prior win before the first relay generation.'}
    write(target,'summary',result,verify)
    console.log(JSON.stringify({winners,won:won.length,difference:stats.all.deltaPP,interval:stats.all.ci95PP}))
    return result
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  await transfer(v)
}
