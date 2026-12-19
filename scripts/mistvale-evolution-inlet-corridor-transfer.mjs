// Blinded to the rolling study. All four choices share a decision point
// and act only after the normal driver first ends round 7. Precommit the
// two candidate search orders before selecting on an offline result.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {trial} from './mistvale-evolution-inlet-corridor-pilot.mjs'
import {shield} from './mistvale-evolution-inlet-corridor-close.mjs'
import {replayEnds} from './mistvale-evolution-inlet-corridor-round.mjs'
import {observe} from './mistvale-evolution-inlet-corridor-view.mjs'
import {route,summarize} from './mistvale-evolution-inlet-corridor-pairs.mjs'
import {decide} from './mistvale-evolution-inlet-corridor-hold.mjs'
import {reserve} from './mistvale-evolution-inlet-corridor-reserve.mjs'
const revision=version([...sources('mistvale-evolution-inlet-corridor-transfer.mjs')])
export const root=join(home,'corridor-transfer',revision)
const eq=assert.deepEqual
export function choose(spec,x){
  const {tryWin,tryLose}=route(spec.search,x)
  return {arm:decide(spec.player,x),raw:route(spec.player.model,x).arm,tryWin,tryLose}
}
export function totals(rows){
  const report=key=>summarize(rows,rows.map(t=>({...t.pick,arm:t.pick[key]})))
  const reference=summarize(rows,rows.map(()=>({arm:'base',tryWin:['roam','ring'],tryLose:['roam','ring']})))
  const cluster=Array.from(Map.groupBy(rows,r=>r.i),([i,seats])=>{
    assert.equal(seats.length,2)
    return {i,margin:seats.reduce((s,r)=>s+(+r[r.pick.arm].win)-(+r.base.win),0)}
  })
  return {n:rows.length,primary:report('arm'),raw:report('raw'),reference,cluster}
}
function play(M,mask,spec,m,d,key,again){
  const ref=runOne(M,mask,m,null,'base',d,key,null,again,again)
  const {data}=ref.one,points=replayEnds(M,mask,m,data,(P,v)=>choose(spec,observe(P,v)),7,7)
  const plans=m.seats.map(seat=>{
    const p=points.find(t=>t.seat===seat)
    return {seat,pick:p?.x??choose(spec,null),offset:p?.offset??null}
  })
  save(d,'choices',plans,again)
  return plans.map(({seat,pick,offset})=>{
    const folder=join(d,'seat-'+seat)
    const t={i:m.i,seat,base:terminal(data,seat),pick,offset,links:{base:ref.link}}
    for(const a of spec.modes){
      const r=trial(M,mask,m,seat,a,folder,key,shield(a),ref,again)
      if(r.diff)assert.ok(offset!==null&&r.diff.offset>=offset)
      t[a]=r.y;t.links[a]=r.link
    }
    return t
  })
}
export function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=40&&['--run','--verify','--again'].includes(mode))
  const {spec,before}=reserve(),verify=mode!=='--run',again=mode==='--again'
  const release=verify?()=>{}:lock(root)
  let M,mask,undo
  try{
    const plan={revision,before},all=[]
    save(root,'plan',plan,verify)
    let chain=digest(plan)
    console.log(root)
    for(const [j,m] of spec.maps.slice(0,limit).entries()){
      const d=join(root,'map-'+(j+1)),done=existsSync(join(d,'done.json'))
      if(verify&&!done)throw Error('Unsealed map')
      if(!done&&existsSync(join(root,'STOP')))return
      const ticket={j,i:m.i,chain,terrain:m.terrain},key=digest(ticket)
      save(d,'plan',ticket,verify||done)
      if((!done||again)&&!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
      const rows=done&&!again?get(d,'done').rows:play(M,mask,spec,m,d,key,again)
      eq(rows.map(r=>[r.i,r.seat]),[[m.i,0],[m.i,1]])
      eq(rows.map(({seat,pick,offset})=>({seat,pick,offset})),get(d,'choices'))
      const page={key,rows}
      save(d,'done',page,verify||done)
      chain=digest(page);all.push(...rows)
      if(!done||j+1===limit)console.log(JSON.stringify({maps:j+1,chain}))
    }
    if(limit===40){
      const summary={chain,before,stats:totals(all)}
      save(root,'summary',summary,verify)
      console.log(JSON.stringify(summary))
    }
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(Number(process.argv[2]??40),process.argv[3]??'--run')
