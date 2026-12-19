// Prequential SEARCH only. A batch is committed before its first map;
// train through b-2 so b-1 can still be playing. No development reader.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {inputs} from './mistvale-evolution-inlet-relay-source.mjs'
import {parameters} from './mistvale-evolution-inlet-shoal-release.mjs'
import {seed} from './mistvale-evolution-inlet-shoal-lessons.mjs'
import {observe} from './mistvale-evolution-inlet-shoal-log.mjs'
import {train,exercise,choose,resolve} from './mistvale-evolution-inlet-shoal-rank.mjs'
import {totals} from './mistvale-evolution-inlet-shoal-learn.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
const revision=version([...sources('mistvale-evolution-inlet-shoal-series.mjs')])
export const root=join(home,'shoal-series',revision)
const eq=assert.deepEqual
const block=b=>join(root,'block-'+b)
const exists=(d,k)=>existsSync(join(d,k+'.json'))
export function inspect(rows){
  const score=totals(rows)
  const ceiling={rescue:0,polish:0,over:0,none:0}
  for(const t of rows){
    const b=t.results.base
    const good=Object.values(t.results).filter(y=>y.win&&(!b.win||
      y.rounds<=b.rounds&&y.losses<=b.losses&&(y.rounds<b.rounds||y.losses<b.losses)))
    if(good.some(y=>y.actions<=2*b.actions))ceiling[b.win?'polish':'rescue']++
    else ceiling[good.length?'over':'none']++
  }
  const search=rows.map(({i,seat,calls})=>{
    const results={},routes={}
    for(const [key,r] of Object.entries(calls)){
      results[key]={win:!!r.hit,timeout:false};routes[key]=key
    }
    return {i,seat,results,routes}
  })
  return {score,ceiling,vsBase:compare(rows,'auto','base'),vsFrozen:compare(rows,'auto','frozen'),
    vsFull:compare(search,'auto','full'),vsSingle:compare(search,'auto','single')}
}
function expand(src,raw,b,chain,verify){
  const out=[],ids=[],file=join(block(b),'tapes.json.gz')
  const cached=existsSync(file)&&!verify?packed(file):null
  if(verify)assert.ok(existsSync(file))
  for(let j=36*(b-1);j<36*b;j++){
    assert.ok(src.sealed(j))
    const m=src.queue[j],u=src.read(j,chain)
    chain=u.upstream;ids.push(m.i)
    eq(u.rows.map(t=>t.seat),m.seats)
    if(cached)continue
    const dir=join(raw,String(m.i)),key=digest(get(dir,'plan'))
    let base
    for(const t of u.rows){
      out.push(observe(t,m,domain(m.config),a=>{
        if(a!=='base')return verified(dir,key,m,t.seat,a)
        return base??=verified(dir,key,m,null,'base')
      }))
    }
  }
  const tapes=cached??{chain,ids,rows:out}
  eq([tapes.ids,tapes.chain,tapes.rows.length],[ids,chain,108])
  if(!existsSync(file))compress(file,tapes)
  eq(digest(packed(file)),digest(tapes))
  return tapes
}
export function status(){
  if(!exists(root,'plan'))return {revision,started:false}
  const p=get(root,'plan')
  eq(p.revision,revision)
  let ready=0,closed=0
  const stats={}
  for(let b=1;b<=30;b++){
    if(exists(root,'ticket-'+b))ready=b
    if(!exists(root,'closed-'+b))break
    const r=get(root,'closed-'+b)
    stats[r.tag]=r.totals;closed=b
  }
  return {revision,alive:alive(root),closed,ready,next:ready>closed?get(root,'ticket-'+ready):null,stats}
}
export async function run(last,mode){
  assert.ok(Number.isSafeInteger(last)&&last>0&&last<=30)
  const verify=mode==='verify',follow=mode==='follow'
  assert.ok(verify||follow||mode==='run')
  const release=verify?()=>{}:lock(root)
  try{
    const src=inputs(),raw=join(home,'variety',src.provenance.variety),frozen=parameters()
    const {history,cal,rules,source}=seed(),past=[],groups={retrospective:[],forward:[]}
    const plan={revision,split:'search',source,frozen:digest(frozen),rules,provenance:src.provenance,
      batch:36,lag:2,protocol:'Before the first map. Two reference lengths per seat. No retries. Compare auto with static weights and non-interruptible full schedules.'}
    save(root,'plan',plan,verify)
    console.log(root)
    let upstream=src.provenance.upstream,chain=digest(plan),learning=digest(plan)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    async function settle(b){
      const closed=exists(root,'closed-'+b),d=block(b)
      if(verify)assert.ok(closed)
      while(!src.sealed(36*b-1)){
        if(!follow||stop())return false
        if(!alive(raw))throw Error('Upstream stopped before group '+b)
        await wait(15000)
      }
      const page=expand(src,raw,b,upstream,verify)
      upstream=page.chain
      const ticket=get(root,'ticket-'+b),trained=get(d,'weights'),choice=get(d,'choice')
      eq([ticket.model,ticket.decision],[digest(trained),digest(choice)])
      const rows=page.rows.map(t=>resolve(choice,exercise(trained,t,frozen,rules.search)))
      save(d,'rows',rows,verify||closed)
      const tag=ticket.tag
      for(const [j,t] of page.rows.entries())history.push({...t,lesson:rows[j].lesson})
      past.push(rows)
      groups[tag].push(...rows)
      const report={b,tag,ticket:digest(ticket),prior:learning,upstream,tapes:digest(page),rows:digest(rows),
        block:totals(rows),totals:totals(groups[tag])}
      save(root,'closed-'+b,report,verify||closed)
      learning=digest(report)
      const {live,search}=report.totals
      console.log(JSON.stringify({b,tag,n:report.totals.n,wins:[live.base.win,live.frozen.win,live.auto.win],
        hit:[search.full.hit,search.single.hit,search.auto.hit],saved:search.auto.rescue,polish:search.auto.polish}))
      return true
    }
    for(let b=1;b<=last;b++){
      if(stop())return
      const d=block(b),sealed=exists(root,'ticket-'+b),from=36*(b-1)
      assert.equal(past.length,Math.max(0,b-2))
      const trained=sealed&&!verify?get(d,'weights'):train(history,cal,rules.live)
      const choice=choose(past)
      save(d,'weights',trained,sealed||verify);save(d,'choice',choice,sealed||verify)
      const meta={b,chain,learning,n:history.length,model:digest(trained),decision:digest(choice),
        maps:src.queue.slice(from,from+36).map(t=>t.i)}
      // Commit a hash-only receipt first. If the producer crosses the
      // boundary before the second check, count the batch as historical.
      save(d,'commit',meta,sealed||verify)
      const tag=sealed?get(root,'ticket-'+b).tag:src.started(from)?'retrospective':'forward'
      assert.ok(Object.hasOwn(groups,tag))
      const ticket={...meta,tag}
      save(root,'ticket-'+b,ticket,sealed||verify)
      chain=digest(ticket)
      console.log(JSON.stringify({locked:b,tag,trained:past.length,chain}))
      if(b>1&&!await settle(b-1))return
    }
    if(!await settle(last))return
    const summary={chain,learning}
    for(const [tag,rows] of Object.entries(groups))if(rows.length)summary[tag]=inspect(rows)
    save(root,'report-'+last,summary,verify)
    if(last===30)save(root,'summary',summary,verify)
  }finally{release()}
}
if(import.meta.main){
  if(process.argv[2]==='--status')console.log(JSON.stringify(status()))
  else await run(Number(process.argv[2]),process.argv[3]?.replace(/^--/,'')??'run')
}
