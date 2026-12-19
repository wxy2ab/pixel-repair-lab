// Restrict this experiment to the ten pre-audited dormant seats and two
// search-only trials. Replays and --verify do not run the policy to completion.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {environment} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {position} from './mistvale-evolution-inlet-revisit-policy.mjs'
import {rootOf,verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {patrol,post,planPost,standard} from './mistvale-evolution-inlet-dormant-policy.mjs'

const eq=assert.deepEqual
const anchor='de92197a5bac747be877d0c919fecae5c9607deb22519b65a5718d97ddb5ebde'
const source=join(home,'pending-wave','0041cb4ab9422852864b5182af6068d831b709a56262e7a3e39f3f8e4ed1ce18')
const root=join(home,'..','inlet-dormant')
const fingerprint=digest([import.meta.url,'./mistvale-evolution-inlet-dormant-policy.mjs']
  .map(k=>readFileSync(new URL(k,import.meta.url),'utf8').replaceAll('\r\n','\n')))
const selected=[40,131],label='post'
function cohort(){
  const refs=get(join(home,'..','inlet-pending-audit',anchor),'unchanged-receipts')
  eq(digest(refs),'19807a6f3ef289f5bb69958a3fff9ce6ceac2e013d0d21a0a1660fd83da4d35a')
  const plan=get(source,'plan')
  eq([plan.split,plan.anchor,plan.jobs.length,plan.engine,plan.opponent],['search',anchor,410,environment(),opponent])
  return refs.rows.map(t=>{
    const job=plan.jobs.find(j=>j.i===t.i&&j.seat===t.seat)
    eq([job.source,job.evidence.level,job.hashes],['prospect-replica','unchanged',[t.hash]])
    assert.ok(![...job.arms,...job.alternate].includes(label))
    const dir=join(rootOf(job.source),String(job.i)),p=get(dir,'plan')
    eq([p.map,p.split],[job.map,'search'])
    const base=verified(dir,digest(p),job.map,null,'base')
    eq([base.link,base.one.data.hash,terminal(base.one.data,job.seat)],[job.base.link,t.hash,job.base.y])
    verifyTrace(base.one.data)
    for(const e of t.evidence.filter(a=>a.label!=='base')){
      const {one,link}=verified(dir,digest(p),job.map,job.seat,e.label)
      eq([link,one.data.hash,one.orders[job.seat]],[e.link,t.hash,[]])
      verifyTrace(one.data)
    }
    return {job,data:base.one.data}
  })
}
export function firstHit(trace,seat,chiefId){
  const offset=trace.findIndex(([s,,a])=>s!==seat&&a.kind==='attack'&&a.target===chiefId)
  if(offset<0)return null
  const [side,round,{id}]=trace[offset]
  const same=trace.slice(0,offset).filter(([s,r,a])=>s===side&&r===round&&a.id===id).map(t=>t[2])
  return {round,side,id,offset,moves:same.filter(a=>a.kind==='move').length,
    items:same.filter(a=>a.kind==='use').map(a=>a.item),orders:same.filter(a=>a.kind==='order').map(a=>a.order)}
}
function scan(M,mask,job,data){
  const {map,seat,i}=job,g=open(map.config),P=masked(visible(M)),turns=[]
  try{
    eq(g.s.rng>>>0,data.combat)
    let chiefId
    for(const [offset,[s,round,a]] of data.trace.entries()){
      eq([g.side,g.s.round],[s,round])
      const first=turns.at(-1)?.round!==round
      if(s===seat&&(first||a.kind==='end')){
        const live=g.view()
        live.config.seed=0
        const sample=mask.wrap(v=>({next(){
          const b=P.v4Visible(v),{chief,own,foes,x}=position(P,b)
          chiefId??=chief?.id
          const distance=chief?Math.min(...foes.map(t=>P.distance(t,chief))):Infinity
          const detail={offset,visible:foes.length,nearest:Number.isFinite(distance)?distance:null,
            targets:x.targets,pairs:x.pairs,wounded:own.filter(t=>t!==chief&&t.hp<=.7*P.stats(t).hp).length,
            leader:chief?{id:chief.id,hp:chief.hp,x:chief.x,y:chief.y}:null,
            adjacent:chief?own.filter(t=>t!==chief&&P.distance(t,chief)===1).map(t=>[t.id,P.formation(t)]):[],
            fixed:post(P,b)?.fixed??{}}
          if(a.kind==='end')detail.proposal=planPost(P,v)??null
          return detail
        }}))(live).next(live)
        if(first)turns.push({round,start:sample})
        if(a.kind==='end')turns.at(-1).end=sample
      }
      assert.ok(g.act(a))
    }
    eq([g.winner,g.result().losses,g.s.round],[data.result.winner,data.result.losses,data.result.rounds])
    const hit=firstHit(data.trace,seat,chiefId)
    const before=turns.filter(t=>!hit||t.start.offset<hit.offset)
    const evaluated=before.filter(t=>t.round>=5)
    return {i,seat,rank:job.rank,group:job.group,hash:data.hash,hit,
      starts:evaluated.length,blind:evaluated.filter(t=>!t.start.visible).length,
      targets:evaluated.filter(t=>t.start.targets).length,pairs:evaluated.filter(t=>t.start.pairs).length,
      injured:evaluated.filter(t=>t.start.wounded).length,opportunities:before.filter(t=>t.end?.proposal).length,
      last:before.at(-1)?.end?.fixed??{},turns}
  }finally{g.dispose()}
}
function testSeat(M,mask,dir,key,{job,data},baseline,verify){
  const {map,seat,i}=job
  const {one,link}=runOne(M,mask,map,seat,label,dir,key,patrol,verify,false)
  verifyTrace(one.data)
  eq([one.data.combat,one.data.repairs],[data.combat,[]])
  const orders=one.orders[seat]
  for(const t of orders)eq(one.data.trace[t.offset],[seat,t.round,t.action])
  for(const row of Map.groupBy(orders,t=>t.round).values()){
    assert.ok(row.length<=standard.limit)
    eq(new Set(row.map(t=>t.duty)).size,row.length)
  }
  const changed=data.trace.findIndex((t,n)=>JSON.stringify(t)!==JSON.stringify(one.data.trace[n]))
  assert.ok(changed>=0&&one.data.trace[changed][0]===seat&&orders.length)
  const follow=scan(M,mask,job,one.data)
  const result={i,seat,link,rank:job.rank,orders:orders.length,changed,
    first:one.data.trace[changed],old:job.base.y,y:terminal(one.data,seat),
    previous:baseline.hit,hit:follow.hit,fixed:follow.last,held:one.observations.map(t=>t.value)}
  save(dir,'after-'+job.rank,follow,verify)
  save(dir,'trial-'+job.rank,result,verify)
  return result
}
export function run(mode){
  assert.ok(['--scan','--run','--verify'].includes(mode))
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const cases=cohort(),verify=mode==='--verify'
    const plan={fingerprint,opponent,engine:environment(),split:'search',anchor,budget:standard,
      jobs:cases.map(t=>t.job),selected,label}
    const key=digest(plan),dir=join(root,key)
    const before=cases.map(({job,data})=>scan(M,mask,job,data))
    const focus=before.filter(t=>t.group.startsWith('leaders/'))
    const summary={key,leaders:focus.length,scanned:digest(before),
      counts:focus.map(({i,seat,starts,blind,targets,pairs,injured,opportunities,hit})=>
        [i,seat,starts,blind,targets,pairs,injured,opportunities,hit?.round,hit?.moves])}
    console.log(JSON.stringify(summary))
    if(mode==='--scan')return
    save(dir,'plan',plan,verify)
    save(dir,'before',before,verify)
    const trials=[]
    for(const rank of selected){
      const j=cases.findIndex(t=>t.job.rank===rank)
      const result=testSeat(M,mask,dir,key,cases[j],before[j],verify)
      trials.push(result)
      const {held,...text}=result
      console.log(JSON.stringify(text))
    }
    save(dir,'summary',{...summary,trials:digest(trials)},verify)
  }finally{mask.close();undo()}
}
if(import.meta.main)run(process.argv[2]??'--scan')
