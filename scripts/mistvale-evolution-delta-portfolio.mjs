// Receding-horizon branch scheduling. Select a set whose members solved
// *different* prior failures, then spend just one attempt and replan.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {leader} from './mistvale-evolution-bay-schedule.mjs'
import {improved} from './mistvale-evolution-harbor-rerank.mjs'
import {home,key as parent,saved} from './mistvale-evolution-delta-rank-search.mjs'
import {all,bay,measure} from './mistvale-evolution-delta-rank-policy.mjs'
const revision=version([import.meta.url,...['delta-rank-search','delta-rank-policy','bay-schedule',
  'harbor-rerank','campaign-stats'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const sum=(xs,f)=>xs.reduce((s,t)=>s+Number(f(t)),0)
export function covers(history,now,domain){
  const {done}=now,top=leader(done),a=now.four??now.one
  const rows=[]
  for(const h of history){
    assert.ok(h.index<now.index)
    if(h.byArm.base.win!==done[0].win)continue
    const b=h.four??h.one
    const seen=done.map(e=>h.byArm[e.arm]),best=leader(seen)
    const near=(k,d)=>Math.max(.45,1-.35*Math.abs(a[k]-b[k])/d)
    let w=(h.players===now.players?1:.12)*(best.win===top.win?1:.12)*
      (a.fog===b.fog?1:.8)*near('contact',10)*near('doses',3)*near('cash',120)*near('pairs',3)
    for(const [j,t] of done.entries()){
      const s=seen[j]
      const likelihood=(s.win===t.win?1:.15)*(s.signal===t.signal?1:.4)*
        (s.early===t.early?1:.85)*(s.exposed===t.exposed?1:.84)
      w*=likelihood**(1/Math.sqrt(done.length))
    }
    const mask=domain.reduce((m,k,j)=>m|(improved(best,h.byArm[k])?1<<j:0),0)
    if(mask)rows.push({mask,w})
  }
  return rows
}
// Keep alternative partial portfolios until their *union* can be scored.
// Discount is for the order of attempts, not for the final accepted win.
export function plan(history,now,budget,domain=all){
  const pool=domain.filter(k=>!now.done.some(t=>t.arm===k))
  assert.ok(pool.length>=budget&&budget>0&&pool.length<31)
  const rows=covers(history,now,pool)
  let beam=[{mask:0,path:[],value:0,coverage:0}]
  for(let n=0;n<budget;n++){
    const candidates=new Map()
    for(const p of beam){
      const live=rows.filter(r=>!(p.mask&r.mask))
      for(let i=0;i<pool.length;i++){
        const bit=1<<i
        if(p.mask&bit)continue
        const mask=p.mask|bit
        let gain=0
        for(const t of live)if(t.mask&bit)gain+=t.w
        const value=p.value+(.89**n)*gain
        if(!candidates.has(mask)||candidates.get(mask).value<value)
          candidates.set(mask,{mask,path:[...p.path,pool[i]],value,coverage:p.coverage+gain})
      }
    }
    beam=[...candidates.values()].sort((a,b)=>b.value-a.value).slice(0,24)
  }
  const {path,value,coverage}=beam[0]
  return {arm:path[0],path,value,coverage}
}
export function schedule(history,t,n,domain=all){
  const {one,four,players,index,byArm}=t
  const now={one,four,players,index,done:[byArm.base]},path=[]
  for(let j=0;j<n;j++){
    const q=plan(history,now,n-j,domain)
    path.push(q)
    now.done.push(byArm[q.arm])
  }
  return path
}
function summary(rows,labels){
  const counts=Object.fromEntries(labels.map(k=>[k,Object.fromEntries(
    ['improved','rescued','preserved','repeated','duplicates','trialActions','timeouts'].map(v=>[v,sum(rows,r=>r.methods[k][v])]))]))
  // Reuse whole-map paired binary intervals. Indicator is improvement, not win.
  const outcomes=rows.map(t=>({...t,results:Object.fromEntries(labels.map(k=>[k,
    {win:!!t.methods[k].improved,hash:k,timeout:false}]))}))
  const pairs=report(outcomes,labels).all.pairs
  return {counts,pairs,windows:[52,55,58,61].map(k=>Object.fromEntries(labels.map(a=>[a,
    sum(rows.filter(t=>t.index>=k&&t.index<k+3),r=>r.methods[a].improved)])))}
}
export function run(verify=false){
  const batches=Array.from({length:21},(_,k)=>saved(k+43))
  const spec={revision,parent,hashes:batches.map(t=>t.hash),from:52,last:63,split:'exploratory search retrospective',
    budgets:[3,6],width:24,discount:.89}
  const key=digest(spec),dir=join(home,'portfolio',key)
  const closed=verify||existsSync(join(dir,'summary.json')),hist=[],records=[],scores={}
  write(dir,'plan',spec,closed)
  const labels=['adaptive','rank18','spread','short','full']
  const csv=[['batch','map','seat','players','budget','policy','improved','rescued','refined','repeated','path','accepted']]
  for(const b of batches){
    if(b.index>=52)for(const r of b.rows)for(const n of spec.budgets){
      const {i,seat,index,players,record:t}=r
      const paths={short:schedule(hist,t,n,bay),full:schedule(hist,t,n)}
      const methods={}
      for(const k of labels){
        const p=paths[k]??r.paths[k].path.slice(0,n)
        const v=methods[k]=measure(t.byArm,p)
        assert.equal(v.paid,n)
        csv.push([index,i,seat,players,n,k,v.improved,v.rescued,v.preserved,v.repeated,
          p.map(t=>t.arm).join('|'),v.accepted.join('|')])
      }
      records.push({index,i,seat,players,n,paths,methods})
    }
    hist.push(...b.rows.map(t=>t.record))
  }
  for(const n of spec.budgets)scores[n]=summary(records.filter(t=>t.n===n),labels)
  const result={key,hash:digest(records),csv:table(dir,'paths',csv,closed),scores}
  for(const [k,v] of Object.entries({records,summary:result}))write(dir,k,v,closed)
  console.log(JSON.stringify({key,counts:spec.budgets.map(n=>scores[n].counts)}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
