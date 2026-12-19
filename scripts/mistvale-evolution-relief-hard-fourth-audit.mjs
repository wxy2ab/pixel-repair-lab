import {join} from 'node:path'
import assert from 'node:assert/strict'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,id} from './mistvale-evolution-relief-hard-games.mjs'
import {state} from './mistvale-evolution-relief-hard-snapshot.mjs'
import {run} from './mistvale-evolution-relief-hard-fourth.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-relief-hard-snapshot.mjs','mistvale-evolution-relief-hard-fourth.mjs'])
function cycle(M,job,data){
  const {seat,config}=job.proof.row,g=open(config),seen=new Set(),remnant=new Map(),cuts=[],shots=[]
  let turn
  try{
    for(const [offset,[k,r,a]]of data.trace.entries()){
      assert.equal(g.side,k);assert.equal(g.s.round,r)
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      if(!g.s.units.some(u=>!u.side&&u.type==='leader')&&remnant.get(k)!==r){
        g.remnantTurns[k]++;remnant.set(k,r)
      }
      let contact
      if(k===seat&&(r>=36&&r<=38)){
        const t=g.s.units.find(u=>u.id===a.target)
        const fire=a.kind==='attack'&&t?.type==='leader'
        if(turn!==r||fire||a.item==='tailwind'||a.kind==='order'||a.kind==='bond'){
          const v=g.view();v.config.seed=0
          cuts.push({offset,round:r,action:a,...state(M,v)})
        }
        turn=r
        if(fire){
          const f=M.preview(g.s,a.id,t.id,a.attack)
          contact={offset,r,unit:a.id,lord:t.id,hp:t.hp,damage:f.attacker.damage,strikes:f.attacker.strikes,
            chance:f.attacker.chance,aim:M.expected(f.attacker)}
          shots.push(contact)
        }
      }
      g.act(a)
      if(contact)contact.after=g.s.units.find(u=>u.id===contact.lord)?.hp??0
    }
    assert.deepEqual(g.result(),data.result)
  }finally{g.dispose()}
  return {cuts,shots}
}
export function report(verify=false){
  const batch=run({verify:true}),parent=batch.db.roots[id]
  const plan={revision,parent:parent.link,batch:batch.summary}
  const key=digest(plan),dir=join(home,'fourth',key)
  const M=runtime(),restore=installKnownForts(M),rows=[]
  write(dir,'plan',plan,verify)
  try{
    for(const t of batch.all){
      const {data,log,link}=packed(t.file),arm=t.task.arm
      const assigned=log.filter(e=>e.reason==='reserve-rim')
      const {shots,cuts}=cycle(M,t.job,data)
      const stop=cuts.find(q=>q.round===37)
      const attempts=shots.filter(e=>e.r===37)
      const first=attempts[0]?.lord
      const l=stop?.leaders.find(t=>t[0]===first)
      const willing=stop?.army.filter(u=>l&&u.mp>0&&!u.acted&&M.distance(u,{x:l[1],y:l[2],z:0})<=2*u.mp+u.reach)
        .map(u=>u.id)
      const row={arm,link,cuts,shots,assigned}
      write(dir,arm,row,verify)
      const result={arm,hash:digest(row),assigned:assigned.map(a=>a.action.id),willing,
        shooters:attempts.map(t=>t.unit),after:attempts.at(-1)?.after,split:batch.rows.find(t=>t.arm===arm).split,
        next:shots.filter(e=>e.r===38),result:data.result}
      rows.push(result)
      console.log(JSON.stringify([arm,result.assigned,willing,result.shooters,result.after,result.split?.offset]))
    }
  }finally{restore()}
  const summary={key,hash:digest(rows),...{batch:batch.summary}}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  assert.equal(read(join(dir,'summary.json')).hash,digest(rows))
  console.log(JSON.stringify(summary))
  return {rows,summary}
}
if(import.meta.main)report(process.argv.includes('--verify'))
