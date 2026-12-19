// Three-page terrain folds on SEARCH only. Keep both executions' labels
// together and keep all seats on a map in one fold.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as feed,read,ready,started} from './mistvale-evolution-inlet-ford-feed.mjs'
import {root as fit,learn,score,report,totals,locked} from './mistvale-evolution-inlet-ford-fit.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ford-validation.mjs')])
export const root=join(home,'ford-validation',revision)
const eq=assert.deepEqual
const has=(d,k)=>existsSync(join(d,k+'.json'))
export function split(fold){
  assert.ok(Number.isInteger(fold)&&fold>=0&&fold<11)
  const ids=Array.from({length:33},(_,i)=>(i+fold*3)%33+1)
  return {train:ids.slice(3,27),cal:ids.slice(27),test:ids.slice(0,3)}
}
export function validate(pages){
  const rows=pages.flat(),by=Map.groupBy(rows,t=>t.terrain)
  eq([by.size,rows.length],[297,891])
  for(const rs of by.values())eq(rs.map(t=>t.seat),Array.from({length:rs[0].players},(_,k)=>k))
}
export function runFolds(pages,verify){
  validate(pages)
  const select=ids=>ids.flatMap(n=>pages[n-1])
  const rows=[],receipts=[]
  for(let j=0;j<11;j++){
    const spec=split(j),d=join(root,'fold-'+j)
    const train=select(spec.train),cal=select(spec.cal),test=select(spec.test)
    const closure=has(d,'seal')
    const {models,audit}=closure&&!verify?get(d,'fit'):learn(train,cal)
    save(d,'fit',{models,audit},closure||verify)
    const ts=test.map((t,i)=>score(models,t,81*j+i))
    const stats=totals(ts)
    const seal={revision,j,spec,train:digest(train),cal:digest(cal),test:digest(test),models:digest(models),
      tuning:digest(audit),scores:digest(ts),stats}
    save(d,'rows',ts,closure||verify);save(d,'seal',seal,closure||verify)
    receipts.push(digest(seal));rows.push(...ts)
    const {policies:p,search:s}=stats
    console.log(JSON.stringify({fold:j,wins:[p.base.wins,p.old.wins,p.hold.wins,p.move.wins,p.moveTuned.wins],
      hits:[s.table.hit,s.move.hit,s.guided.hit]}))
  }
  eq(rows.map(t=>[t.i,t.seat]),pages.flat().map(t=>[t.i,t.seat]))
  const results=report(rows)
  const summary={revision,receipts,scores:digest(rows),results}
  save(root,'rows',rows,verify);save(root,'summary',summary,verify)
  console.log(JSON.stringify({all:results.all,moveVsHold:results.moveVsHold.all,vsBase:results.vsBase.all}))
  return summary
}
export async function run(mode){
  const verify=mode==='verify'
  assert.ok(verify||mode==='run'||mode==='follow')
  const release=verify?()=>{}:lock(root)
  try{
    const models=locked(),ticket=get(fit,'ticket')
    const plan={revision,split:'search',fixed:digest(ticket),source:digest(get(feed,'plan')),diagnostic:[1,33],
      future:[34,35,36],purpose:'11 terrain folds plus separate previously committed fixed policies. Forward tag set by deployment ticket.'}
    save(root,'plan',plan,verify)
    console.log(root)
    async function awaitReady(n){
      while(!ready(n)){
        if(mode!=='follow'||existsSync(join(root,'STOP')))return false
        assert.ok(alive(feed),'Upstream contact samples need checking')
        await wait(10000)
      }
      return true
    }
    if(!await awaitReady(33))return
    const history=Array.from({length:33},(_,i)=>read(i+1))
    const s=runFolds(history,verify)
    const seen=new Set(history.flat().map(t=>t.terrain))
    const groups={retrospective:[],forward:[]}
    let chain=digest(s)
    for(let b=34;b<=36;b++){
      if(!await awaitReady(b))return
      const page=read(b),ts=page.map((t,j)=>score(models,t,27*(b-1)+j))
      assert.ok(started(b)&&ts.every(t=>!seen.has(t.terrain)))
      ts.forEach(t=>seen.add(t.terrain))
      const tag=ticket.tags[b-34]
      groups[tag].push(...ts)
      const receipt={chain,b,tag,hash:digest(ts),page:digest(page),ticket:digest(ticket),
        stats:totals(ts),total:totals(groups[tag])}
      save(root,'rows-'+b,ts,verify);save(root,'batch-'+b,receipt,verify)
      chain=digest(receipt)
      console.log(JSON.stringify({b,tag,stats:receipt.total}))
    }
    eq(seen.size,323)
    const out={chain}
    for(const [k,rows] of Object.entries(groups))if(rows.length)out[k]=report(rows)
    save(root,'finished',out,verify)
  }finally{release()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
