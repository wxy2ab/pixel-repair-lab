// Choose by the model action, availability of an unobstructed public view
// and a short prefix. No terminal scores are used for fixture selection.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {baseline} from './mistvale-evolution-pivot-source.mjs'
import {book,validate} from './mistvale-evolution-ledger-games.mjs'
import {select} from './mistvale-evolution-ledger-policy.mjs'
export function fixtures(weights){
 const pick=new Map(),get=input()
 for(const n of [35,34,33]){
   const b=book(n)
   for(const [j,t] of b.rows.entries()){
     const p=t.point?.proposal
     if(!p||p.board.fog)continue
     const mode=select(weights.player,p)
     if(mode!=='base'&&(!t.trials[mode]||t.trials[mode].repairs))continue
     const prev=pick.get(mode)
     if(prev&&prev.t.point.offset<=t.point.offset)continue
     pick.set(mode,{mode,b,t,src:b.db.tasks[j]})
   }
 }
 const rows=[]
 for(const mode of ['save','draft','base','supply']){
   const chosen=pick.get(mode)
   if(mode==='supply'&&!chosen)continue
   assert.ok(chosen,'Missing non-fog training case for '+mode)
   const {t,b,src}=chosen,job=get(src),{proof,env}=job
   assert.equal(proof.row.split,'search')
   assert.equal(proof.row.config.fog,'off')
   assert.deepEqual(env.config.policy,weights.shared)
   const old=baseline(src,job).data
   let data=old,link=src.link
   if(mode!=='base'){
     const row=packed(join(b.dir,mode,t.i+'-'+t.seat+'.json.gz'))
     const request=digest([b.key,src,proof,env.config.policy,mode,t.point])
     assert.equal(row.request,request)
     assert.equal(row.link,t.trials[mode].link)
     assert.equal(row.link,digest([request,row.game]))
     assert.deepEqual(validate(src,old,t.point,mode,row.game),t.results[mode])
     assert.deepEqual(row.game.repairs,[])
     data=row.game.data;link=row.link
   }
   assert.equal(data.hash,t.results[mode].hash)
   const until=t.point.round,events=data.events.filter(t=>t.round<=until)
   rows.push({proof,t,data,events,arm:mode,until,link,book:b.key})
 }
 return rows
}
