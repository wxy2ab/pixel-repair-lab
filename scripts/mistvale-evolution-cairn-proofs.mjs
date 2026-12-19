// Reconcile the final seat ledger against every compressed trial, including
// losing branches, repeats and reused reference games. No new decisions.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {totals} from './mistvale-evolution-cairn-cycle.mjs'
import {improves} from './mistvale-evolution-cairn-rank.mjs'

const source='f6ddcfb6ddfbe243ddaaff8404dbddfb157d54505c048b8d8c3f1eda6f83adc9'
const open=(kind,k)=>{
  const dir=join(home,kind,k),plan=get(dir,'plan')
  assert.equal(digest(plan),k)
  if(kind==='retry')assert.ok(plan.group.tasks.every(t=>t.map.config.seed<0x80000000))
  else assert.equal(plan.split,'search')
  return {dir,plan,k}
}
export function audit(max,verify=false){
  assert.ok(Number.isInteger(max)&&max>0&&max<=64)
  const deep=open('deepen',source),resolve=open('resolve',deep.plan.source),expand=open('expand',resolve.plan.source)
  const cycle=open('cycle',expand.plan.source),series=new Map()
  for(const t of cycle.plan.parents){
    const input=open('series',t.source),retry=open('retry',t.retry)
    assert.equal(retry.plan.group.key,t.source)
    for(const map of input.plan.maps){
      assert.ok(!series.has(map.i)&&map.config.seed<0x80000000)
      series.set(map.i,{map,input,retry})
    }
  }
  const dir=join(deep.dir,'budget-'+max),rows=get(dir,'rows'),s=get(dir,'summary')
  assert.deepEqual([s.key,s.max,s.rows,s.totals],[source,max,digest(rows),totals(rows)])
  const seen=new Set(),unique=new Set(),pending=[],checks=[]
  const header=['batch','map','players','seat','stage','archive','label','path','winner','timeout','rounds','losses','hash','link']
  for(const t of rows){
    const {i,seat}=t
    assert.ok(!seen.has(i+'/'+seat))
    seen.add(i+'/'+seat)
    const {map,input,retry}=series.get(i)
    assert.ok(map.seats.includes(seat)&&map.players===t.players&&map.index===t.index)
    const hashes=new Map()
    let combat
    for(const choice of t.choices){
      const {arm,label=arm,link,result}=choice
      const [prefix,suffix]=arm.split('/')
      const [kind,bank]=prefix==='retry'?['retry',retry]:prefix!=='delta'?['series',input]:
        suffix.startsWith('resolve-')?['resolve',resolve]:suffix.startsWith('follow-')?['deepen',deep]:['expand',expand]
      const physical=arm==='base'?null:seat
      const {one,receipt,link:proof}=verified(bank.dir,bank.k,map,physical,suffix??arm)
      const d=one.data
      combat??=d.combat
      assert.deepEqual([proof,d.combat,terminal(d,seat),receipt.hash,receipt.n,receipt.repairs,d.repairs],
        [link,combat,result,result.hash,d.trace.length,0,[]])
      if(hashes.has(result.hash))assert.deepEqual(hashes.get(result.hash),result)
      hashes.set(result.hash,result)
      unique.add(proof)
      const file=[i,physical??'all',suffix??arm].join('-')+'.json.gz'
      checks.push([t.index,i,t.players,seat,kind,bank.k,label,file,result.winner??'',+result.timeout,result.rounds,result.losses,result.hash,link])
    }
    assert.equal(t.distinct,hashes.size-1)
    assert.equal(t.attempts+1,t.choices.length)
    assert.deepEqual(t.choices[0].result,t.base)
    assert.equal(!!t.best,t.choices.some(c=>c.result.win))
    if(t.best){
      assert.ok(t.best.result.win&&t.choices.some(c=>digest(c)===digest(t.best)))
      assert.ok(!t.base.win||t.best.link===t.choices[0].link||improves(t.base,t.best.result))
      assert.ok(!t.choices.some(c=>improves(t.best.result,c.result)))
    }else pending.push(t)
  }
  assert.deepEqual(pending,get(dir,'pending'))
  assert.equal(seen.size,[...series.values()].reduce((n,{map})=>n+map.players,0))
  assert.equal(unique.size,s.totals.attempts+series.size)
  const plan={source,max,rows:s.rows,revision:version([import.meta.url])}
  const key=digest(plan),out=join(home,'proofs',key)
  const summary={key,receipts:unique.size,executions:checks.length,maps:series.size,totals:totals(rows),
    complete:[...Map.groupBy(rows,t=>t.i).values()].filter(g=>g.every(r=>r.best)).length,
    byPlayers:Object.fromEntries([2,3,4].map(n=>[n,totals(rows.filter(t=>t.players===n))]))}
  assert.equal(summary.complete,s.completeMaps)
  write(out,'plan',plan,verify)
  summary.csv=table(out,'all',[header,...checks],verify)
  write(out,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)audit(Number(process.argv[2]),process.argv.includes('--verify'))
