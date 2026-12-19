// Native one-process replay of every intervention. Other seats inherit
// the exact sealed parent, including losses. No second chance selection.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {parent} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {careDriver} from './mistvale-evolution-pivot-care.mjs'
import {scan} from './mistvale-evolution-pivot-care-data.mjs'

function play(M,{proof,env},intent){
  const log={salvo:[]},repairs=[]
  const data=match(M,proof,ctx=>{
    const team=parent(ctx,env.config.policy)
    return checked(M,team,careDriver(M,team,intent,log),t=>repairs.push(t))
  })
  return {data,log,repairs}
}
function replay(M,proof,data){
  const g=open(proof.row.config)
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),data.terrain)
    for(const [k,r,a] of data.trace){
      assert.ok(g.s.phase==='playing'&&g.side===k&&g.s.round===r)
      assert.ok(g.act(a))
    }
    assert.notEqual(g.s.phase,'playing')
    assert.deepEqual(g.result(),data.result)
  }finally{g.dispose()}
}
export function checkPrefix(old,data,point,seat){
  const {offset,probe}=point
  assert.equal(old.combat,data.combat)
  assert.equal(old.terrain,data.terrain)
  assert.deepEqual(data.trace.slice(0,offset),old.trace.slice(0,offset))
  const {move,heal}=probe.choice,r=probe.first.round
  assert.deepEqual(old.trace[offset],[seat,r,probe.original])
  assert.deepEqual(data.trace[offset],[seat,r,move??heal])
  assert.notDeepEqual(data.trace[offset],old.trace[offset])
  assert.deepEqual(data.events.filter(e=>e.offset<offset),old.events.filter(e=>e.offset<offset))
  for(const {offset:j,round,action} of data.events)assert.deepEqual(data.trace[j],[seat,round,action])
  const custom=data.events.filter(e=>e.stage.startsWith('care-'))
  assert.deepEqual(custom[0],{offset,round:r,stage:move?'care-move':'care-heal',action:move??heal})
  assert.equal(custom.length,move?2:1)
  assert.deepEqual(custom.at(-1),{offset:offset+Number(!!move),round:r,stage:'care-heal',action:heal})
  return digest(old.trace.slice(0,offset))
}
export function totals(rows){
  const n=f=>rows.filter(f).length,sum=f=>rows.reduce((a,t)=>a+f(t),0)
  return {seats:rows.length,maps:new Set(rows.map(r=>r.terrain)).size,
    triggered:n(t=>!!t.proof),moved:n(t=>t.proof?.moved),resumed:n(t=>t.proof?.resumed),
    sameTarget:n(t=>t.proof?.sameTarget),staged:n(t=>t.before.win),care:n(t=>t.after.win),
    gains:n(t=>!t.before.win&&t.after.win),losses:n(t=>t.before.win&&!t.after.win),
    timeoutDelta:sum(t=>Number(t.after.timeout)-Number(t.before.timeout)),
    lossDelta:sum(t=>t.after.losses-t.before.losses),roundDelta:sum(t=>t.after.rounds-t.before.rounds),
    commandDelta:sum(t=>t.after.actions-t.before.actions)}
}
export function run(M,index,{verify=false,repeat=false}={}){
  const {db,key,dir,points,stats}=scan(M,index,verify)
  const plan={revision:version([import.meta.url,'mistvale-evolution-pivot-care.mjs','mistvale-evolution-pivot-care-data.mjs']),
    key,stats,mode:'all triggered seats, fresh native V13.12 games; archive every cost and outcome',
    order:points.filter(p=>p.point?.probe.choice).map(t=>t.j)}
  const output=join(dir,'games',digest(plan))
  console.log(JSON.stringify({index,output,stats,pid:process.pid}))
  const release=verify?()=>{}:lock(output)
  try{
    write(output,'plan',plan,verify)
    const rows=[]
    for(const {j,link,point} of points){
      const {t,src,game}=db.load(j),{i,seat,players,terrain}=t
      const old=game.data,before=terminal(old,seat)
      const row={index,i,seat,players,terrain,link,before,after:before,proof:null}
      if(point?.probe.choice){
        const file=join(output,'traces',i+'-'+seat+'.json.gz')
        const request=digest([digest(plan),j,link,point])
        const missing=!existsSync(file)
        if(missing){
          assert.ok(!verify)
          const trial=play(M,src,db.intent)
          assert.deepEqual(trial.log.probe,point.probe)
          checkPrefix(old,trial.data,point,seat)
          compress(file,{request,trial,link:digest([request,trial])})
        }
        const record=packed(file),{trial}=record,{log,data}=trial
        assert.equal(request,record.request)
        assert.equal(record.link,digest([request,trial]))
        assert.deepEqual(log.probe,point.probe)
        const prefix=checkPrefix(old,data,point,seat)
        replay(M,src.proof,data)
        if(repeat&&!missing)assert.deepEqual(play(M,src,db.intent),trial)
        row.after=terminal(data,seat)
        const first=point.probe.first,next=log.salvo[0]
        row.proof={prefix,offset:point.offset,link:record.link,choice:point.probe.choice,
          moved:!!point.probe.choice.move,resumed:next?.round===first.round,
          sameTarget:next?.round===first.round&&next.target===first.target,repairs:trial.repairs.length}
        console.log(JSON.stringify({i,seat,index,before:before.win,after:row.after.win,delta:row.after.losses-before.losses,
          resumed:row.proof.sameTarget,hash:data.hash}))
      }
      write(join(output,'seats'),i+'-'+seat,row,verify)
      rows.push(row)
    }
    const summary={plan:digest(plan),rows:digest(rows),all:totals(rows),
      amongTriggered:totals(rows.filter(r=>r.proof)),
      byPlayers:[2,3,4].map(players=>({players,...totals(rows.filter(t=>t.players===players))}))}
    assert.equal(summary.all.triggered,stats.eligible)
    write(output,'rows',rows,verify)
    write(output,'summary',summary,verify)
    console.log(JSON.stringify({index,summary}))
    return {summary,output}
  }finally{release()}
}
if(import.meta.main){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const M=runtime(),undo=installKnownForts(M)
  try{
    for(const index of process.argv.slice(2).filter(t=>/^\d+$/.test(t)).map(Number))
      run(M,index,{verify:process.argv.includes('--verify'),repeat:process.argv.includes('--repeat')})
  }finally{undo()}
}
