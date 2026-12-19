// Narrow SEARCH-only execution audit. Select by a real verdict on a
// non-baseline opening. Do not condition the fixture on either winner.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {digest,get,home,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {trigger} from './mistvale-evolution-inlet-crown-match.mjs'
import {combined} from './mistvale-evolution-inlet-crown-combined.mjs'
import {root as forecast} from './mistvale-evolution-inlet-crown-forecast.mjs'
import {frozen} from './mistvale-evolution-inlet-crown-guard.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-crown-compose-audit.mjs')])
export const root=join(home,'..','inlet-crown-compose-audit',revision)
const priority=[[7527,1],[7411,1],[7410,0],[7417,2],[7593,0],[7567,1],[7470,0],[7420,2],[7404,1],[7473,1],[7482,1],[7396,0],[7403,0]]
const openings=['guild','line','caravan','foundry']
function setup(){
  const groups=stages(205,210),jobs=[]
  for(const s of groups){
    eq(s.plan.config.split,'search')
    for(const [j,row] of s.rows.entries()){
      if(!row.group.startsWith('leaders/limited/'))continue
      const {i,seat,players}=row,map=s.plan.maps.find(m=>m.i===i)
      for(const arm of openings){
        const rank=priority.findIndex(([n,k])=>n===i&&k===seat)
        jobs.push({s,j,map,i,seat,players,arm,rank:rank<0?999:rank,n:row.results[arm].actions})
      }
    }
  }
  jobs.sort((a,b)=>a.rank-b.rank||a.n-b.n)
  const tickets={}
  for(const n of [2,3,4]){
    const d=join(forecast,String(n)),ticket=get(d,'ticket-205')
    eq(ticket.chain,digest(get(forecast,'plan')))
    tickets[n]=digest(ticket)
  }
  const plan={revision,split:'search',purpose:'Branch equivalence only. First eligible allow and veto.',
    grids:groups.map(s=>s.grid),tickets,priority,openings,threshold:.04}
  return {jobs,plan,key:digest(plan)}
}

function compare(M,mask,job,key,head,ref,q,verify){
  const {s,j,map,i,seat,players,arm}=job,allow=q.rule.allow
  const dir=join(root,allow?'allow':'veto')
  const opening=actor(s.rows[j].group,arm,s.plan.config)
  const play=(tag,driver)=>runOne(M,mask,map,seat,tag,dir,key,driver,verify,verify)
  eq(check(M,map,ref.one,seat),ref.receipt)
  const alt=play('rush',combined(opening))
  const live=play('actual',combined(opening,head))
  const expected=allow?alt:ref
  const a=ref.one.data,b=alt.one.data,c=live.one.data
  const prior=a.trace[q.offset],intervention=[seat,q.round,q.mark.action]
  eq(prior,[seat,q.round,q.mark.prior])
  assert.notDeepEqual(prior,intervention)
  eq(b.trace.slice(0,q.offset),a.trace.slice(0,q.offset))
  eq(b.trace[q.offset],intervention)
  eq(c.trace[q.offset],allow?intervention:prior)
  eq(live.one.observations.filter(t=>t.value.stage==='veto'),[
    {offset:q.offset,value:{stage:'veto',round:q.round,...q.rule,proposed:q.mark}}])
  const marks=t=>t.one.observations.filter(e=>e.value.stage==='crown')
  eq(marks(alt),[{offset:q.offset,value:{stage:'crown',arm:'rush',round:q.round,mark:q.mark}}])
  eq(marks(live),allow?marks(alt):[])
  for(const t of [ref,alt,live]){
    eq([t.one.data.combat,t.receipt.hash,t.receipt.repairs,t.one.data.repairs],[a.combat,t.one.data.hash,0,[]])
    for(const e of t.one.orders[seat])eq(t.one.data.trace[e.offset],[seat,e.round,e.action])
  }
  eq(c,expected.one.data)
  eq(live.receipt,expected.receipt)
  eq(live.one.orders,expected.one.orders)
  return {i,index:map.index,players,seat,arm,allow,grid:s.grid,head:digest(head),round:q.round,offset:q.offset,
    raw:q.x.topProb,retained:q.rule.retained,original:prior[2],replacement:q.mark.action,
    prefix:digest(a.trace.slice(0,q.offset)),openingOrders:ref.one.orders[seat].filter(e=>e.offset<q.offset).length,
    traces:Object.fromEntries(Object.entries({ref,alt,live}).map(([k,t])=>[k,{link:t.link,hash:t.receipt.hash,n:t.receipt.n}]))}
}
export function run(verify=false){
  const {jobs,plan,key}=setup(),release=verify?()=>{}:lock(root)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const models={},cases=[],attempts=[]
    const old=existsSync(join(root,'summary.json'))?get(root,'summary'):null
    const list=old?old.cases.map(c=>jobs.find(j=>j.i===c.i&&j.seat===c.seat&&j.arm===c.arm)):jobs
    for(const job of list){
      const {s,j,map,i,seat,players:n,arm}=job,ref=artifact(s,j,arm)
      eq(ref.link,s.rows[j].links[arm])
      const {model,seen}=models[n]??=frozen(n)
      assert.ok(!seen.has(map.terrain))
      const q=trigger(M,mask,map,seat,ref,model.context)
      const active=q&&ref.one.orders[seat].some(e=>e.offset<q.offset)
      attempts.push({i,seat,arm,allow:q?.rule.allow??null,active:!!active})
      if(attempts.length%10===0)console.log('checked',attempts.length)
      if(!active||cases.some(c=>c.allow===q.rule.allow))continue
      const entry=compare(M,mask,job,key,model.context,ref,q,verify)
      cases.push(entry)
      console.log(JSON.stringify(entry))
      if(cases.length===2)break
    }
    eq(cases.map(t=>t.allow).sort(),[false,true])
    const log=old?get(root,'attempts'):attempts
    save(root,'attempts',log,verify)
    save(root,'summary',{key,cases,attempts:digest(log)},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  run(process.argv.includes('--verify'))
}
