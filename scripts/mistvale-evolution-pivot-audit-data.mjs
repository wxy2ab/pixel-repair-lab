// Outcome-selected development cases. Never import this into a controller.
// Only two cases, four sealed input streams. No AI rolls, no RNG sampling.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {native,load,sealed} from './mistvale-evolution-detach-eval-control.mjs'
import {design,paired} from './mistvale-evolution-detach-eval-trial.mjs'

const cases=[[1825,0],[1781,1]]
function streams(){
  const env=design(),{db,key,dir}=env,control=sealed(db),seal=read(join(dir,'verified.json'))
  assert.equal(key,'bb1a92ea8c7b9b776fdd5543a55091da23c20299d750a318f5485d35623afbc1')
  assert.equal(seal.key,key)
  assert.deepEqual(seal.control,control.seal)
  const summary=read(join(dir,'summary.json')),index=read(join(dir,'rows.json'))
  assert.equal(digest(summary),seal.summary)
  assert.equal(digest(index),summary.hash)
  const jobs=cases.map(([i,seat])=>{
    const t=env.tasks.find(t=>t.i===i&&t.seat===seat),map=db.maps[t.j]
    const row=index.find(r=>r.i===i&&r.seat===seat)
    assert.equal(map.victory,'leaders')
    const staged=load(db,map),detach=packed(join(dir,'games',i+'-'+seat+'.json.gz'))
    assert.deepEqual(control.records[t.j],{i,link:staged.link})
    assert.equal(digest([key,t,map]),detach.request)
    assert.equal(digest([detach.request,detach.game]),detach.link)
    assert.equal(row.trial,detach.link)
    assert.equal(row.control,staged.link)
    assert.deepEqual(paired(map,staged.game.data,detach.game.data,seat),row.change)
    assert.equal(staged.game.data.result.winner,seat)
    assert.equal(detach.game.data.result.winner,null)
    return {map,seat,change:row.change,staged,detach}
  })
  const revision=version([import.meta.url,'mistvale-evolution-detach-eval-control.mjs','mistvale-evolution-detach-eval-trial.mjs','mistvale-free-for-all.mjs','mistvale-v138-ffa.mjs'])
  const plan={revision,trial:key,seal:digest(seal),selection:'retrospective-dev-only',
    inputs:jobs.map(({map:{i},seat,change,staged,detach})=>({i,seat,change,staged:staged.link,detach:detach.link}))}
  return {plan,jobs,dir:join(root,'training/mistvale/evolution/pivot-audit',digest(plan))}
}

function replay(M,{map,seat,change},{game}){
  const {data,orders}=game,{trace}=data,{config}=map,n=config.sides
  assert.equal(data.hash,traceHash(trace))
  const g=open(config),s=g.s
  const final=n-1 // physical last opponent in both arms of these two cases
  const owner=u=>(u.side+g.side)%n
  const units=k=>s.units.filter(u=>u.hp>0&&owner(u)===k)
  const lord=k=>units(k).find(u=>u.type==='leader')
  const byId=id=>s.units.find(u=>u.id===id)
  const label=u=>u?{id:u.id,seat:owner(u),x:u.x,y:u.y,type:u.type,hero:u.hero?.id??null,hp:u.hp,reach:M.stats(u).reach}:null
  const visible=(u)=>u&&(!s.fog||M.explored(s,u))
  function standings(){
    const r=g.result()
    return r.hp.map((hp,k)=>{
      const side=(k-g.side+n)%n,army=units(k),boss=lord(k),opponent=lord(k===seat?final:seat)
      const gaps=opponent?army.filter(u=>u.type!=='leader').map(u=>M.distance(u,opponent)):[]
      const near=army.filter(u=>u.type!=='leader'&&opponent&&M.distance(u,opponent)<=8)
      return {k,n:army.length,hp,leader:label(boss),gold:s.gold[side],losses:r.losses[k],
        villages:Object.values(s.villages).filter(v=>v===side).length,buildings:r.city[k].buildings,
        ownIncome:k===g.side?M.income(s,0):null,materials:{...s.eco.stocks[side]},
        nearest:gaps.length?Math.min(...gaps):null,at8:near.map(u=>u.id),hp8:near.reduce((v,u)=>v+u.hp,0),
        enemyLordSeen:k===g.side?!!visible(opponent):null}
    })
  }
  const turns=[],actions=[]
  const custom=new Map(orders.flat().map(t=>[t.offset,t.stage]))
  let turn
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),data.terrain)
    for(const [j,[k,r,a]] of trace.entries()){
      assert.ok(s.phase==='playing'&&g.side===k&&s.round===r)
      if(j<change.offset){assert.ok(g.act(a));continue}
      if(!turn||turn.r!==r||turn.k!==k){
        turn={r,k,j,before:standings()}
        turns.push(turn)
      }
      const unit=byId(a.id),victim=byId(a.target),boss=lord(final),priorGold=s.gold[0]
      const mark={j,r,k,a,stage:custom.get(j)??null,actor:label(unit),target:label(victim)}
      if(k===seat&&boss){
        mark.focusSeen=!!visible(boss)
        if(unit&&a.kind==='move')mark.approach=M.distance(unit,boss)-M.distance(a,boss)
      }
      if(k===seat&&a.kind==='attack'&&victim?.side){
        const own=M.v4Visible(g.view())
        const odds=M.preview(own,a.id,a.target,a.attack)
        if(odds){
          const {dealt,taken,kill,loss}=M.exchangeOdds(unit,victim,odds)
          mark.estimate={dealt,taken,kill,loss}
        }
      }
      const before=s.units.map(u=>[u,label(u)])
      assert.ok(g.act(a))
      if(k===g.side&&a.kind!=='end')mark.cost=priorGold-s.gold[0]
      mark.wounds=before.filter(([u,prior])=>u.hp<prior.hp).map(([u,prior])=>({...prior,damage:prior.hp-u.hp,down:!u.hp}))
      mark.added=s.units.filter(u=>!before.some(([old])=>old.id===u.id)).map(label)
      if(unit)mark.remaining=unit.hp
      if(victim)mark.targetHP=victim.hp
      actions.push(mark)
    }
    assert.deepEqual(g.result(),data.result)
    assert.ok(s.phase!=='playing')
    return {turns,actions,after:standings(),result:data.result,trace:data.hash,observations:game.observations}
  }finally{g.dispose()}
}

export function archive({verify=false,readOnly=false}={}){
  const {plan,jobs,dir}=streams()
  write(dir,'plan',plan,verify||readOnly)
  if(readOnly){
    const evidence=read(join(dir,'evidence.json')),index=read(join(dir,'verified.json'))
    assert.deepEqual(index,{plan:digest(plan),evidence:digest(evidence)})
    return {dir,evidence,index}
  }
  const M=native(),restore=installKnownForts(M)
  try{
    const evidence=jobs.map(job=>{
      const {map:{i,config},seat,change,staged,detach}=job
      return {i,seat,players:config.sides,fog:config.fog,limits:config.townLimits,change,
        staged:replay(M,job,staged),detach:replay(M,job,detach)}
    })
    const index={plan:digest(plan),evidence:digest(evidence)}
    write(dir,'evidence',evidence,verify)
    write(dir,'verified',index,verify)
    return {dir,evidence,index}
  }finally{restore()}
}
if(import.meta.main){
  const {dir,index}=archive({verify:process.argv.includes('--verify')})
  console.log({dir,index})
}
