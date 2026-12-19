// A lightweight monitor. No command or outcome is opened before its seal.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readdirSync,readFileSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const root=fileURLToPath(new URL('../training/mistvale/evolution/',import.meta.url))
const home=join(root,'detach-eval')
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
const read=(dir,name)=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'))
function progress(folder,key,n){
  const where=join(home,folder,key)
  const pidPath=join(folder==='trial'?join(home,folder):where,'trainer.pid')
  const pid=existsSync(pidPath)?Number(readFileSync(pidPath,'utf8')):null
  let running=false
  if(Number.isSafeInteger(pid)&&pid>0){
    try{process.kill(pid,0);running=true}catch(e){if(e.code!=='ESRCH')throw e}
  }
  const count=(name,suffix)=>existsSync(join(where,name))?
    readdirSync(join(where,name)).filter(s=>s.endsWith(suffix)).length:0
  const verified=existsSync(join(where,'verified.json')),err=join(home,folder+'.err')
  const games=count('games','.json.gz'),audits=count('audit','.json')
  assert.ok(games<=n)
  const state=verified?'sealed':!running?'not running':games<n?'collecting':'awaiting seal or checking'
  return {key,pid,running,state,games,total:n,verified,audits,errorBytes:existsSync(err)?statSync(err).size:null}
}
function compact(s){
  return {maps:s.maps,games:s.games,wins:Object.fromEntries(Object.entries(s.arms).map(([k,r])=>[k,r.wins])),
    timeouts:Object.fromEntries(Object.entries(s.arms).map(([k,r])=>[k,r.timeouts])),...Object.values(s.pairs)[0]}
}
export function status(){
  const {key,plan}=read(home,'candidate')
  assert.equal(key,hash(plan))
  assert.equal(plan.rotation.length,108)
  const control=progress('control',plan.control,72),trial=progress('trial',key,108)
  const out={control,trial}
  if(!control.verified||!trial.verified)return out
  const dir=join(home,'trial',key),base=join(home,'control',plan.control)
  const seal=read(dir,'verified'),parent=read(base,'verified')
  assert.equal(hash(read(dir,'plan')),key)
  assert.equal(hash(read(base,'plan')),plan.control)
  assert.equal(parent.key,plan.control)
  assert.equal(parent.records,hash(read(base,'records')))
  assert.deepEqual(seal.control,parent)
  assert.equal(seal.key,key)
  assert.equal(control.games,control.total)
  assert.equal(trial.games,trial.total)
  const summary=read(dir,'summary'),rows=read(dir,'rows')
  assert.equal(summary.key,key)
  assert.equal(hash(summary),seal.summary)
  assert.equal(hash(rows),summary.hash)
  assert.equal(rows.length,216)
  assert.equal(seal.receipts.length,trial.audits)
  const audit=join(dir,'audit')
  const receipts=readdirSync(audit).filter(n=>n.endsWith('.json')).map(n=>hash(read(audit,n.slice(0,-5))))
  assert.deepEqual(receipts.sort(),[...seal.receipts].sort())
  const active=rows.filter(t=>t.victory==='leaders')
  assert.equal(active.length,108)
  assert.deepEqual(summary.leaders,report(active,['staged','detach']))
  assert.deepEqual(summary.all,report(rows,['staged','detach']))
  return {...out,leaders:compact(summary.leaders.all),all:compact(summary.all.all)}
}
export async function league(){
  const backdrop='6ad05d72fbb10df7e7f6aa5bde0cacb5f20ba45cebf43ba15cd5ef1c7d69ab7f'
  const previous='281b060b4cbd6570d70f4a95fd55ac0cbb8e62374d28d4a5cbb03e9455a3497e'
  const out={}
  for(const [name,path,key] of [['staged','sentry/league',backdrop],['shared','beacon-retest',previous]]){
    const dir=join(root,path,key),receipt=read(dir,'verified')
    assert.equal(key,receipt.key)
    assert.equal(hash(read(dir,'plan')),key)
    const summary=read(dir,'summary'),rows=read(dir,'rows')
    assert.equal(receipt.summary??receipt.hash,hash(summary))
    assert.equal(summary.hash,hash(rows))
    if(name==='staged'){
      const {audit,evaluate}=await import('./mistvale-evolution-sentry-league.mjs')
      assert.deepEqual(evaluate(rows,key),summary)
      const groups=[...Map.groupBy(rows,r=>r.i).values()],check=audit(groups)
      const links=groups.filter((g,i)=>check[i]).map(g=>{
        const {i,link}=g[0]
        assert.deepEqual(read(dir,'audit/'+i),{key,i,link})
        return link
      })
      assert.deepEqual(links,receipt.receipts)
    }else{
      const {totals}=await import('./mistvale-evolution-beacon-retest.mjs')
      assert.deepEqual(totals(key,rows),summary)
    }
    const score=summary.total??summary.all
    out[name]={all:compact(score.all),byPlayers:Object.fromEntries(
      Object.entries(score.byPlayers).map(([k,s])=>[k,compact(s)]))}
  }
  return out
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{league:{type:'boolean'}}})
  console.log(JSON.stringify(v.league?await league():status(),null,2))
}
