// Independent real-engine replay. Only emitted commands are sent to the
// game. At each observed shot we compare the live public forecast with
// the prior planning log. Lookups of future commands here only label data.
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {run as lanes,home,id} from './mistvale-evolution-detach-hard-salvo.mjs'
import {run as assignments} from './mistvale-evolution-detach-hard-matching.mjs'
import {plan} from './mistvale-evolution-detach-hard-planner.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['salvo','matching','planner']
  .map(t=>'mistvale-evolution-detach-hard-'+t+'.mjs')])
function replay(M,job,data,arm){
  const {seat,config}=job.proof.row,g=open(config),seen=new Set(),remnant=new Map(),menus=[],shots=[]
  let next
  try{
    for(const [offset,[k,r,a]]of data.trace.entries()){
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      if(!g.s.units.some(u=>!u.side&&u.type==='leader')&&remnant.get(k)!==r){
        g.remnantTurns[k]++;remnant.set(k,r)
      }
      let current
      if(k===seat&&r===37){
        const v=g.view();v.config.seed=0
        const s=M.v4Visible(v),lord=s.units.find(t=>t.side>0&&t.type==='leader')
        if(lord&&a.kind==='use'&&a.item==='tailwind')next=lord.id
        if(lord&&lord.id===next&&a.kind==='move'){
          const {choice,...menu}=plan(M,v,s,lord,2,60,arm==='reach')
          const events=data.events.filter(t=>t.stage==='sentry'&&t.reason==='reserve-slot'&&t.offset===offset)
          if(arm==='reach'||arm==='output'){
            assert.equal(events.length,1)
            assert.equal(choice.u.id,a.id)
            assert.equal(choice.from.x,a.x)
            assert.equal(choice.from.y,a.y)
            for(const key of Object.keys(menu))assert.deepEqual(events[0][key],menu[key])
          }
          menus.push({offset,action:a,goal:lord.id,hp:lord.hp,...menu})
          if(!choice)next=null
        }
        if(lord&&a.kind==='attack'&&a.target===lord.id){
          const u=s.units.find(t=>t.id===a.id)
          const f=M.preview(s,a.id,a.target,a.attack)
          assert.ok(f)
          current={offset,r,id:u.id,x:u.x,y:u.y,target:lord.id,hp:lord.hp,attack:a.attack,
            position:M.mapOf(s).tiles[u.y][u.x],mp:u.mp,expected:M.expected(f.attacker),
            damage:f.attacker.damage,chance:f.attacker.chance,strikes:f.attacker.strikes}
          shots.push(current)
        }
      }
      g.act(a)
      if(current)current.after=g.s.units.find(u=>u.id===current.target)?.hp??0
    }
    assert.deepEqual(g.result(),data.result)
  }finally{g.dispose()}
  return {menus,shots}
}
export function audit(verify=false){
  const A=lanes({verify:true}),B=assignments({verify:true}),original=A.db.roots[id]
  assert.equal(original.link,B.db.roots[id].link)
  const spec={revision,parent:original.link,sources:[A.summary,B.summary]}
  const key=digest(spec),dir=join(home,'audit',key)
  write(dir,'plan',spec,verify)
  const M=runtime(),restore=installKnownForts(M),rows=[]
  try{
    const sources=[{arm:'archer',data:original.data,link:original.link,split:null}]
    for(const batch of [A,B])for(const [i,t] of batch.all.entries()){
      const {data,link}=packed(t.file),row=batch.rows[i]
      assert.equal(row.link,link)
      const {offset,before,after}=row.split
      assert.deepEqual(data.trace.slice(0,offset),original.data.trace.slice(0,offset))
      assert.deepEqual(original.data.trace[offset],before)
      assert.deepEqual(data.trace[offset],after)
      if(row.actual.result.win)assert.deepEqual(read(join(batch.db.dir,'proof-'+t.task.arm+'-'+id+'.json')),{key:t.key,link})
      sources.push({arm:t.task.arm,split:row.split,data,link})
    }
    for(const {arm,split,link,data} of sources){
      const detail=replay(M,original.job,data,arm)
      const row={arm,split,link,commands:data.hash,outcome:data.result,...detail}
      write(dir,arm,row,verify)
      rows.push({arm,hash:digest(row),link,commands:data.hash,first:split?.offset??null,
        shooters:detail.shots.map(t=>t.id),residual:detail.shots.map(t=>t.after),
        won:data.result.winner===original.job.proof.row.seat,rounds:data.result.rounds})
    }
    const byArm=name=>sources.find(t=>t.arm===name).data
    assert.deepEqual(byArm('reach').trace,byArm('narrow').trace)
    assert.deepEqual(byArm('reach').result,byArm('narrow').result)
  }finally{restore()}
  const trials=rows.slice(1),wins=trials.filter(t=>t.won)
  const summary={key,hash:digest(rows),trials:trials.length,wins:wins.length,
    unique:new Set(trials.map(t=>t.commands)).size,uniqueWins:new Set(wins.map(t=>t.commands)).size}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  assert.equal(read(join(dir,'summary.json')).hash,digest(rows))
  console.log(JSON.stringify(summary))
  return {rows,summary}
}
if(import.meta.main)audit(process.argv.includes('--verify'))
