// Read only sealed archives. Re-evaluate the contact detector on each
// actual turn that called staged(), without rolling any new policy.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs,isDeepStrictEqual} from 'node:util'
import {open} from './mistvale-v138-ffa.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {local} from './mistvale-evolution-maneuver-stage.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {native,setup,sealed,load} from './mistvale-evolution-detach-eval-control.mjs'
import {design} from './mistvale-evolution-detach-eval-trial.mjs'
import {home} from './mistvale-evolution-detach-eval-maps.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'

export function detector(M){
  let first=null
  return live=>{
    const r=live.round
    if(r<4||r>30||first!==null&&r>=first+4||live.side||!live.units.some(u=>!u.side&&u.type==='leader'))return
    const actual=local(M,live)
    if(actual)first??=r
    const projected=local(masked(M,live),live)
    const kind=!!actual!==!!projected?'boolean':isDeepStrictEqual(actual,projected)?'same':'identity'
    return {kind,actual,projected,first}
  }
}

export function inspect(M,map,record,candidate=null){
  const {game,link}=record,{data,orders}=game
  const seats=orders.map((_,seat)=>({seat,controller:candidate===seat?'detach':'staged',turns:0,contact:0,fog:0,changed:[]}))
  const query=orders.map(()=>detector(M))
  const g=open(map.config)
  let start=true,orphan=false
  try{
    assert.equal(data.hash,traceHash(data.trace))
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),map.terrain)
    for(const [offset,[k,r,a]] of data.trace.entries()){
      assert.ok(g.s.phase==='playing'&&g.side===k&&g.s.round===r)
      const absent=!g.s.units.some(u=>!u.side&&u.type==='leader')
      if(absent&&!orphan){g.remnantTurns[k]++;orphan=true}
      if(start&&!absent){
        const v=g.view()
        v.config.seed=0
        const hit=query[k](v)
        if(hit){
          const stats=seats[k]
          stats.turns++
          stats.contact+=Number(!!hit.actual)
          stats.fog+=Number(!!v.fog)
          if(hit.kind!=='same'){
            assert.ok(v.fog)
            stats.changed.push({offset,round:r,...hit,firstAction:a,
              firstStage:orders[k].find(t=>t.offset===offset)?.stage??null})
          }
        }
      }
      assert.ok(g.act(a))
      start=g.side!==k||a.kind==='end'
      if(start)orphan=false
    }
    assert.notEqual(g.s.phase,'playing')
    assert.deepEqual(g.result(),data.result)
    return {link,i:map.i,candidate,victory:map.victory,seats}
  }finally{g.dispose()}
}
export function totals(rows){
  const seats=rows.flatMap(t=>t.seats)
  const changes=seats.flatMap(t=>t.changed)
  const sum=k=>seats.reduce((n,s)=>n+s[k],0)
  const flipped=s=>s.changed.some(t=>t.kind==='boolean')
  return {games:rows.length,maps:new Set(rows.map(r=>r.i)).size,seats:seats.length,turns:sum('turns'),
    contact:sum('contact'),fog:sum('fog'),changed:changes.length,
    boolTurns:changes.filter(t=>t.kind==='boolean').length,boolSeats:seats.filter(flipped).length,
    boolMaps:new Set(rows.filter(r=>r.seats.some(flipped)).map(r=>r.i)).size}
}
export function audit({trial=false,verify=false}={}){
  const env=trial?design():null,db=env?.db??setup(),control=sealed(db)
  let references,seal=control.seal
  if(trial){
    seal=read(join(env.dir,'verified.json'))
    assert.equal(seal.key,env.key)
    assert.deepEqual(seal.control,control.seal)
    write(env.dir,'plan',env.plan,true)
    const index=read(join(env.dir,'summary.json'))
    assert.equal(digest(index),seal.summary)
    const rows=read(join(env.dir,'rows.json'))
    assert.equal(digest(rows),index.hash)
    references=rows.filter(t=>t.victory==='leaders').map(({i,seat,trial})=>({i,seat,trial}))
    assert.equal(references.length,env.tasks.length)
  }
  const source=version([import.meta.url,...['maneuver-stage','contact-field','relief-mask','detach-eval-control','detach-eval-trial'].map(n=>'mistvale-evolution-'+n+'.mjs')])
  const key=digest({source,seal}),dir=join(home,'..','detach-audit',key)
  const M=native(),undo=installKnownForts(M)
  try{
    const items=trial?env.tasks:db.maps
    const rows=items.map((t,j)=>{
      const map=trial?db.maps[t.j]:t
      const record=trial?packed(join(env.dir,'games',t.i+'-'+t.seat+'.json.gz')):load(db,map)
      if(trial){
        assert.equal(record.request,digest([env.key,t,map]))
        assert.equal(record.link,digest([record.request,record.game]))
        assert.deepEqual(references[j],{i:t.i,seat:t.seat,trial:record.link})
      }else assert.deepEqual(control.records[j],{i:t.i,link:record.link})
      return inspect(M,map,record,trial?t.seat:null)
    })
    const stats={all:totals(rows),leaders:totals(rows.filter(t=>t.victory==='leaders'))}
    if(trial)stats.candidates=totals(rows.map(t=>({...t,seats:[t.seats[t.candidate]]})))
    const summary={key,source,seal,trial,stats,rows}
    write(dir,'summary',summary,verify)
    return {dir,stats,changed:rows.flatMap(t=>t.seats.filter(u=>u.changed.length).map(u=>({i:t.i,candidate:t.candidate,...u})))}
  }finally{undo()}
}
if(import.meta.main){
  const {values}=parseArgs({options:{trial:{type:'boolean'},verify:{type:'boolean'}}})
  console.log(JSON.stringify(audit(values)))
}
