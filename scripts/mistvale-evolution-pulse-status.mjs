// Read only river's committed training summaries, relay's training cohorts,
// and the proofs for those cohorts. No games from evaluation or test panels.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {reward} from './mistvale-evolution-relay-learn.mjs'
import {signature,distinct} from './mistvale-evolution-river-distinct.mjs'

export const home=fileURLToPath(new URL('../training/mistvale/evolution/',import.meta.url))
const sum=(xs,fn)=>xs.reduce((n,x)=>n+Number(fn(x)),0)

// Count each first win once, even when it has several confirmed upgrades.
// Inherited attempts on the older cohorts may predate the focus generations.
export function activity(book,proof){
  const {group,step,games,previous,solved,unresolved}=book
  assert.equal(proof.key,digest(book))
  assert.equal(proof.group,group)
  assert.equal(proof.step,step)
  assert.equal(proof.layer,'focus')
  const skip=new Set(previous),open=new Set(unresolved)
  assert.equal(new Set(games.map(g=>g.id)).size,book.maps)
  assert.equal(games.length,book.maps)
  assert.deepEqual(games.filter(g=>skip.has(g.id)).map(g=>g.id).sort(),previous.slice().sort())
  const tasks=games.filter(g=>!skip.has(g.id))
  const byGeneration=Array(step).fill(0)
  for(const g of tasks){
    const first=g.history.findIndex(t=>t.win)
    assert.equal(g.first,first)
    if(first<0)continue
    const t=g.history[first]
    assert.equal(t.stream,0)
    assert.ok(proof.ids.includes(g.id)&&proof.games.some(w=>w.link===t.link&&w.hash===t.hash&&
      w.stage+'-'+w.map===g.id),'Missing first win proof for '+g.id)
    if(t.generation!=null){
      assert.ok(t.generation>=1&&t.generation<=step)
      byGeneration[t.generation-1]++
    }
  }
  assert.deepEqual(tasks.filter(t=>t.first>=0).map(t=>t.id),solved)
  assert.deepEqual(tasks.filter(t=>t.first<0).map(t=>t.id),unresolved)
  const history=games.flatMap(t=>t.history),last=history.filter(t=>t.generation===step)
  assert.equal(history.length,book.attempts)
  assert.equal(sum(history,t=>!t.duplicate),book.novel)
  const losses=games.filter(g=>open.has(g.id))
  const flat=sum(losses,g=>g.history.length>=2&&new Set(g.history.map(reward)).size===1)
  const firstParent=sum(losses,g=>g.index===0)
  const hard=losses.flatMap(t=>t.history.filter(g=>g.generation===step))
  const dry=step-1-byGeneration.findLastIndex(n=>n>0)
  return {group,step,key:proof.key,maps:book.maps,prior:previous.length,won:solved.length,
    remaining:unresolved.length,attempts:book.attempts,novel:book.novel,last:last.length,
    lastNovel:sum(last,t=>!t.duplicate),lastWon:byGeneration.at(-1),hardNovel:sum(hard,t=>!t.duplicate),
    dry,flat,firstParent,byGeneration}
}

export function confirmed(group,step,root=home){
  assert.match(group,/^(?:123|45|6|7|8|river-(?:9|[1-9]\d+))$/)
  assert.ok(Number.isSafeInteger(step)&&step>0)
  const base=join(root,'relay'),name='round-'+step+'.json'
  const book=read(join(base,'focus',group,name))
  const proof=read(join(base,'confirmed','focus',group,name))
  assert.equal(book.group,group)
  assert.equal(book.step,step)
  return {book,proof,stats:activity(book,proof)}
}

export function pulse(root=home){
  const dir=join(root,'river'),s=read(join(dir,'status.json'))
  const rows=[],models=[]
  let previous
  for(let k=1;k<=s.history.length;k++){
    const folder=stagePath(dir,k),r=read(join(folder,'summary.json')),model=read(join(folder,'model.json'))
    assert.equal(r.stage,k)
    assert.equal(r.hashes.model,digest(model))
    if(previous)assert.equal(r.hashes.prev,previous)
    previous=digest(r)
    models.push(model)
    rows.push(r)
  }
  const ids=distinct(models,s.patience)
  const last=ids.rows.at(-1),head=rows.at(-1)
  const rule=t=>t.training.strategy?.menu?.final?.rule??null
  const policy=head&&rule(head)
  const runner=read(join(root,'relay/cycles/status.json'))
  const groups=[],pending=[]
  for(const {group,step,confirmed:ready} of runner.rows){
    if(!ready)pending.push({group,step})
    const sealed=ready?step:step-1
    if(sealed>0)groups.push(confirmed(group,sealed,root).stats)
  }
  const totals=Object.fromEntries(['maps','prior','won','remaining','attempts','novel','last','lastNovel',
    'lastWon','hardNovel','flat','firstParent'].map(k=>[k,sum(groups,t=>t[k])]))
  const legacy=join(root,'relay/inventory/latest.json')
  const inventory=existsSync(legacy)?read(legacy):null
  return {river:{stage:s.stage,phase:s.phase,reason:s.reason,done:s.done,total:s.total,committed:rows.length,
      champion:s.champion,stale:s.stale,planner:head?.planner.active??0,plannerStale:s.diagnosis.plannerStale,
      distinct:ids.unique,repeated:ids.groups.filter(g=>g.stages.length>1).map(t=>t.stages),
      consecutive:last?.streak??0,rule:policy,ruleStreak:policy?rows.length-1-rows.findLastIndex(t=>
        digest(rule(t))!==digest(policy)):0,
      training:{maps:sum(rows,r=>r.maps),original:sum(rows,r=>r.originalWins),revised:sum(rows,r=>r.revisedWins)},
      rejection:Object.fromEntries([...Map.groupBy(rows.filter(r=>!r.promote),t=>t.reason)].map(
        ([k,a])=>[k,a.length])),candidate:last?signature(models.at(-1)):null},
    relay:{pid:runner.pid,job:runner.job,until:runner.until,pending,totals,
      capped:groups.filter(t=>t.step>=runner.until&&t.remaining).length,
      stalled:groups.filter(t=>t.dry>=s.patience&&t.remaining).map(t=>t.group),
      legacyInventory:inventory?{groups:inventory.archives.length,remaining:inventory.total.remaining}:null,
      groups}}
}
if(import.meta.main){
  const {river,relay}=pulse()
  if(!process.argv.includes('--groups'))delete relay.groups
  console.log(JSON.stringify({river,relay},null,2))
}
