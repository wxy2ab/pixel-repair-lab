// Offline timing check, restricted to the no-finish cases. Would
// reevaluating a newly exposed leader before a chief command pass the
// same frozen volley threshold? We do not issue the hypothetical order.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {setup,inspect} from './mistvale-evolution-detach-route-extra.mjs'
import {id,source} from './mistvale-evolution-detach-route-games.mjs'
import {opening} from './mistvale-evolution-detach-policy.mjs'
import {run} from './mistvale-evolution-detach-route-extra-archive.mjs'

const revision=version([import.meta.url,...['detach-policy','detach-lanes','known-forts','runtime',
  'detach-route-extra-archive'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function later(before,seat,round){
  if(!before||before[0]!==seat||before[1]!==round)return false
  const a=before[2]
  return !(a.kind==='use'&&['tailwind','elixir'].includes(a.item))
}
function opportunity(M,view){
  const s=M.v4Visible(view),offer=opening(M,s)
  if(!offer)return
  const {target,hp,plan:{first,damage,slots}}=offer,{p,id,attack}=first,pool=s.commands[0]
  const proposed=!pool.used&&pool.points>=3&&M.recipients(view,id,'charge').length
    ?{kind:'order',id,order:'charge'}
    :p.hold?{kind:'attack',id,target,attack}:{kind:'move',id,x:p.x,y:p.y,z:0}
  if(proposed.kind==='attack'&&!M.preview(s,id,target,attack))return
  return {target,hp,damage,slots,proposed}
}
function check(M,proof,data){
  const g=open(proof.row.config),seat=proof.row.seat
  const chief=new Map(data.events.filter(t=>t.stage==='chief').map(t=>[t.offset,t]))
  const offers=[]
  let checked=0
  try{
    const combat=g.s.rng=g.s.rng>>>0
    assert.equal(combat,data.combat)
    const last=Math.max(-1,...chief.keys())
    for(let offset=0;offset<=last;offset++){
      const [actor,round,a]=data.trace[offset],prev=data.trace[offset-1]
      assert.equal(g.side,actor);assert.equal(g.s.round,round)
      if(chief.has(offset)&&later(prev,seat,round)){
        assert.equal(actor,seat)
        assert.deepEqual(a,chief.get(offset).action)
        checked++
        const v=g.view()
        v.config.seed=0
        const offer=opportunity(M,v)
        if(offer)offers.push({...offer,offset,round,original:a,previous:prev[2].kind,
          different:!isDeepStrictEqual(a,offer.proposed)})
      }
      g.act(a)
    }
    return {chief:chief.size,checked,offers}
  }finally{g.dispose()}
}
export function describe(rows){
  const n=f=>rows.filter(f).length
  const offers=rows.flatMap(t=>t.offers)
  return {n:rows.length,eligible:n(t=>t.checked>0),commands:rows.reduce((s,t)=>s+t.checked,0),
    passed:offers.length,seats:n(t=>t.offers.length>0),different:n(t=>t.offers.some(a=>a.different)),
    combined:n(t=>t.offers.some(a=>a.different&&a.slots>=2))}
}
export function report(verify){
  const ledger=run(['pressure-0-40','pressure-40-60','pressure-60-76'],true)
  const M=runtime(),undo=installKnownForts(M)
  try{
    const db=setup(),get=input(),jobs=new Map(db.jobs.map(t=>[id(t),t])),rows=[]
    for(const r of ledger.attempts.filter(t=>!t.fire)){
      const job=jobs.get(r.id),src=source(get,job),{game,row}=inspect(db,job,src,r.k)
      assert.equal(row.salvo,0)
      rows.push({id:r.id,players:r.players,...check(M,src.proof,game.data)})
    }
    const plan={revision,source:ledger.key,attempts:ledger.stats.attempts}
    const key=digest(plan),dir=join(db.dir,'windows',key)
    const summary={key,source:ledger.key,hash:digest(rows),all:describe(rows),
      byPlayers:[2,3,4].map(n=>({players:n,...describe(rows.filter(t=>t.players===n))}))}
    const locked=verify||existsSync(join(dir,'summary.json'))
    for(const [k,v] of Object.entries({plan,rows,summary}))write(dir,k,v,locked)
    return {dir,summary}
  }finally{undo()}
}
if(import.meta.main)console.log(JSON.stringify(report(process.argv.includes('--verify'))))
