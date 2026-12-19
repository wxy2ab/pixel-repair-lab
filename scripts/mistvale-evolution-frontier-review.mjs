// Retrospective on the frozen 28 training maps. No policy or search runs.
// Contrast each arm's first contact with a fixed calendar from its own control.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup,jobsFor,inspect,tally,variants} from './mistvale-evolution-frontier-games.mjs'
import {owner,replay,windowTotals} from './mistvale-evolution-frontier-autopsy.mjs'

const original='3e468e9423475d608415d01f92abd77d5f5927e24e178dfb4f8c53857a667532'
const experiment='ba7d2ecde51289dc9543beb1629c8a9cbd3494a7e81f4b6026f407e3b1c35482'
const revision=version([import.meta.url,'mistvale-free-for-all.mjs','mistvale-v136-forks.mjs','mistvale-v138-ffa.mjs',
  ...['frontier-autopsy','frontier-games','runtime','known-forts','rescue'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const folder=join(root,'training/mistvale/evolution')
const arms=Object.keys(variants)
const sum=(a,f)=>a.reduce((s,t)=>s+f(t),0)
const count=(a,f)=>a.filter(f).length
const values=a=>sum(Object.values(a),x=>x)
const brief=u=>({id:u.id,type:u.type,x:u.x,y:u.y,z:u.z??0,hp:u.hp})

// First pass stops before the first hostile command. Its locations define
// the fixed six-hex reference region used in the full independent replay.
function firstHit(M,job){
  const {base,proof:{row:{config,seat}}}=job
  const g=open(config),{s}=g,seen=new Set()
  try{
    for(const [offset,[k,round,a]] of base.trace.entries()){
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'){
        const u=s.units.find(t=>t.id===a.target),to=owner(u,k,config.races.length)
        if(to!==null&&to!==k&&(seat===k||seat===to)){
          return {offset,k,round,order:a,actor:brief(s.units.find(t=>t.id===a.id)),target:brief(u)}
        }
      }
      g.act(a)
    }
    throw Error('No contact in '+job.id)
  }finally{g.dispose()}
}
function analyze(M,t,meta){
  const {data,log,link}=packed(t.file)
  assert.equal(link,meta.link)
  assert.equal(link,digest([t.key,data,log]))
  const job={...t.job,base:data}
  const {id,proof:{row:{seat,config}}}=job
  const {hash,result}=data
  const prior={id,seat,players:config.races.length,hash,winner:result.winner,outAt:result.outAt[seat],
    first:firstHit(M,job),death:{k:null,round:null}}
  const r=replay(M,job,prior)
  // Death belongs to the preceding full round if absent on next opening.
  // For the final round consult the terminal state. Never posit a slayer.
  const gone=r.curve.find(c=>c.teams[seat].lord===0)
  r.death=gone?gone.round-1:result.lordHP[seat]===0?result.rounds:null
  delete r.killer
  return {...r,arm:t.task.arm,link,firstEdit:data.events[0]??null,actual:meta.actual}
}

// Both endpoints must have genuine round openings. An eliminated player
// can have zero troops before the other players finish the game.
export function period(row,first,start,end){
  const round=d=>row.curve.find(t=>t.round===first+d)
  const a=round(start),b=round(end),seat=row.seat
  if(!a||!b)return null
  const f=windowTotals(row,seat,a.delta,b.delta)
  assert.equal(f.rounds,end-start)
  const u=a.teams[seat],v=b.teams[seat]
  assert.equal(v.n-u.n,f.net)
  assert.equal(v.losses-u.losses,f.losses)
  return {n0:u.n,n:v.n,hp0:u.hp,hp:v.hp,losses:f.losses,added:f.added,net:f.net,
    attacks:f.attacks,incoming:values(f.incoming),outgoingSides:Object.keys(f.shots).length,
    incomingSides:Object.keys(f.incoming).length,alive:+!!v.lord,shots:f.shots,received:f.incoming}
}
export function paired(rows,clock,start,end){
  assert.ok(['contact','calendar'].includes(clock)&&end>start)
  const pairs=rows.map(({base,alt})=>{
    const a=period(base,base.first.round,start,end)
    const b=period(alt,clock==='contact'?alt.first.round:base.first.round,start,end)
    return {id:base.id,a,b}
  })
  const valid=pairs.filter(t=>t.a&&t.b)
  const totals=side=>{
    const a=valid.map(t=>t[side])
    const keys=['n0','n','hp0','hp','losses','added','net','attacks','incoming','alive']
    return {...Object.fromEntries(keys.map(k=>[k,sum(a,t=>t[k])])),multipleIncoming:count(a,t=>t.incomingSides>=2),
      multipleOutgoing:count(a,t=>t.outgoingSides>=2),noAttacks:count(a,t=>!t.attacks&&!t.incoming)}
  }
  return {clock,start,end,n:valid.length,missing:pairs.filter(t=>!t.a||!t.b).map(t=>t.id),
    base:totals('a'),alt:totals('b'),fewerLosses:count(valid,t=>t.a.losses>t.b.losses),
    moreLosses:count(valid,t=>t.a.losses<t.b.losses),moreSurvivors:count(valid,t=>t.a.n<t.b.n),
    fewerSurvivors:count(valid,t=>t.a.n>t.b.n),
    reducedFronts:valid.filter(t=>t.a.incomingSides>=2&&t.b.incomingSides<2).map(t=>t.id),
    newFronts:valid.filter(t=>t.a.incomingSides<2&&t.b.incomingSides>=2).map(t=>t.id)}
}
export function review(base,alt){
  assert.deepEqual(base.map(t=>t.id),alt.map(t=>t.id))
  assert.equal(base.length,new Set(base.map(t=>t.id)).size)
  const pairs=base.map((t,j)=>{
    const u=alt[j]
    assert.deepEqual([t.seat,t.players,t.terrain],[u.seat,u.players,u.terrain])
    return {base:t,alt:u}
  })
  const n=f=>count(pairs,({base:a,alt:b})=>f(a,b))
  return {count:base.length,delayed:n((a,b)=>a.first.round<b.first.round),earlier:n((a,b)=>a.first.round>b.first.round),
    changedFoe:n((a,b)=>a.foe!==b.foe),started:n((a,b)=>b.first.k===b.seat),
    noLordLoss:n((a,b)=>b.death===null),laterLordLoss:n((a,b)=>b.death!==null&&b.death>a.death),
    earlierLordLoss:n((a,b)=>b.death!==null&&b.death<a.death),
    windows:['calendar','contact'].flatMap(k=>[[0,1],[1,3],[0,3],[3,5],[0,5]].map(([x,y])=>paired(pairs,k,x,y))),
    wins:pairs.filter(t=>t.alt.winner===t.alt.seat).map(t=>t.alt.id)}
}

export function inputs(){
  const db=setup()
  assert.equal(db.key,experiment)
  const {dir,key,plan}=db,all=jobsFor(db)
  const json=(dir,name)=>read(join(dir,name+'.json'))
  const sealed=json(dir,'summary')
  assert.deepEqual(plan,json(dir,'plan'))
  const meta=all.map(inspect)
  assert.equal(meta.length,56)
  assert.deepEqual(meta,json(dir,'rows'))
  assert.deepEqual(sealed,{key,hash:digest(meta),unique:new Set(meta.map(t=>t.actual.result.hash)).size,
    results:Object.fromEntries(arms.map(k=>[k,tally(plan.targets,meta.filter(t=>t.arm===k))]))})
  const location=join(folder,'frontier-autopsy',original)
  const old=json(location,'plan'),base=json(location,'rows'),summary=json(location,'summary')
  assert.equal(digest(old),original)
  assert.equal(old.hard,plan.source)
  assert.equal(summary.key,original)
  assert.equal(digest(base),summary.hash)
  assert.deepEqual(old.tasks,plan.targets.map(t=>[t.id,t.proof,t.hash]))
  assert.deepEqual(base.map(r=>[r.id,r.seat,r.hash]),plan.targets.map(t=>[t.id,t.seat,t.hash]))
  return {base,meta,all,plan:{revision,original,rows:summary.hash,experiment,summary:digest(sealed)}}
}
export function report(verify=false){
  const {base,all,meta,plan}=inputs()
  const key=digest(plan),dir=join(folder,'frontier-review',key)
  const M=runtime(),restore=installKnownForts(M)
  try{
    const rows=all.map((t,j)=>analyze(M,t,meta[j]))
    const summary={key,hash:digest(rows)}
    for(const arm of arms)summary[arm]=review(base,rows.filter(t=>t.arm===arm))
    for(const [k,v] of Object.entries({plan,rows,summary}))write(dir,k,v,verify)
    return {dir,key,hash:summary.hash,wins:arms.map(k=>[k,summary[k].wins])}
  }finally{restore()}
}
if(import.meta.main)console.log(JSON.stringify(report(process.argv.includes('--verify'))))
