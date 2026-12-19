import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-relay-games.mjs'
import {selectWins} from './mistvale-evolution-relay-check.mjs'
import {progress} from './mistvale-evolution-relay-cycle.mjs'
import {best} from './mistvale-evolution-relay-learn.mjs'

const dir=join(home,'inventory'),groups=['123','45','6','7','8']
const json=(folder,name)=>read(join(folder,name+'.json'))

// Keep a previously replayed victory while an improvement awaits a replay.
function groupStatus(group,step,ledger){
  const root=join(home,'focus',group),cfg=json(root,'config')
  let parent=digest(cfg),round
  for(let k=1;k<=step;k++){
    const plan=json(root,'plan-'+k)
    round=json(root,'round-'+k)
    assert.equal(plan.parent,parent)
    assert.equal(round.plan,digest(plan))
    assert.equal(round.step,k)
    assert.equal(round.group,group)
    parent=digest(round)
  }
  assert.deepEqual(round.games.map(g=>g.id),cfg.tasks.map(label))
  const rows=round.games.map(t=>t.history)
  const selections=selectWins({rows})
  let verified=0
  for(const [i,t] of cfg.tasks.entries()){
    const row=rows[i],item=ledger.get(label(t))
    assert.ok(item)
    assert.equal(t.origin,item.origin)
    assert.equal(round.previous.includes(item.id),item.win)
    if(item.win)continue
    assert.equal(item.group,undefined)
    item.group=group
    item.attempts=row.length
    item.unique=new Set(row.map(t=>t.hash)).size
    const k=best(row)
    assert.equal(round.games[i].index,k)
    const win=row[k]
    if(!win?.win)continue
    assert.ok(row.every(g=>g.stream===0&&label(g)===item.id))
    item.candidate={link:win.link,hash:win.hash,rounds:win.rounds,losses:win.losses,program:win.program}
    for(const {link} of selections.filter(s=>s.i===i)){
      const file=join(home,'confirmed','games',link+'.json')
      if(!existsSync(file))continue
      const g=row.find(t=>t.link===link)
      const {hash,rounds,losses,actions,program}=g
      assert.deepEqual(read(file),{i,stage:t.stage,map:t.i,hash,link,rounds,losses,actions})
      item.confirmed={link,hash,rounds,losses,program}
      verified++
    }
  }
  return {group,step,key:parent,verified,discovered:round.solved.length}
}
export function counts(games){
  return Array.from({length:8},(_,k)=>{
    const stage=k+1,rows=games.filter(t=>t.stage===stage)
    assert.deepEqual(rows.map(t=>t.i),Array.from({length:128},(_,i)=>i))
    const before=rows.filter(g=>g.win).length
    const added=rows.filter(g=>!g.win&&g.confirmed).length
    const pending=rows.filter(g=>!g.win&&!g.confirmed&&g.candidate).length
    const remaining=rows.length-before-added
    return {stage,before,added,won:before+added,pending,remaining,unseenWin:remaining-pending}
  })
}
export function snapshot({verify=false}={}){
  const baseline=json(dir,'base'),ledger=new Map(baseline.games.map(t=>[t.id,t]))
  const source=digest(baseline)
  assert.equal(source,'adbb2995fd365c819707fb6761a8b5187678c4e261392623611af388d16e86fa')
  assert.equal(ledger.size,1024)
  const archives=[]
  for(const g of groups){
    const {step}=progress(g)
    if(step)archives.push(groupStatus(g,step,ledger))
  }
  const games=[...ledger.values()],stages=counts(games)
  const total=Object.fromEntries(Object.keys(stages[0]).slice(1).map(k=>[k,stages.reduce((n,t)=>n+t[k],0)]))
  const remaining=games.filter(g=>!g.win&&!g.confirmed).map(t=>t.id)
  assert.equal(remaining.length,total.remaining)
  const book={source,archives,total,stages,remaining,games}
  const key=digest(book)
  if(!verify){
    write(join(dir,'history'),key,book)
    save(join(dir,'latest.json'),book)
  }
  return {key,source,total,stages,archives}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},follow:{type:'boolean'}}})
  const file=join(home,'cycles','trainer.pid')
  const pid=v.follow?read(file):null
  if(v.follow)assert.ok(Number.isSafeInteger(pid)&&pid>0&&!v.verify)
  function running(){
    if(!v.follow||!existsSync(file))return false
    try{
      if(read(file)!==pid)return false
      process.kill(pid,0)
      return true
    }catch(e){
      if(['ENOENT','ESRCH'].includes(e.code))return false
      throw e
    }
  }
  let marker
  for(;;){
    const active=running(),state=groups.map(progress)
    const key=digest(state.map(t=>[t.step,t.confirmed]))
    if(key!==marker||!active){
      const report=snapshot(v)
      console.log(JSON.stringify(report))
      marker=key
    }
    if(!active)break
    await delay(30000)
  }
}
