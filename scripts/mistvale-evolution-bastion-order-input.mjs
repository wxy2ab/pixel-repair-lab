// The precommit pass opens only the schedule and each first attempt.
 // The reveal pass is the first caller with access to paired branch outcomes.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readdirSync} from 'node:fs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {panel} from './mistvale-evolution-pivot-direction.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {intentions} from './mistvale-evolution-maneuver-intent.mjs'
import {approach,local} from './mistvale-evolution-maneuver-stage.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'

const training=join(root,'training/mistvale/evolution')
export const home=join(training,'bastion-order')
const dir=join(training,'pivot/direction')
const get=(d,n)=>read(join(d,n+'.json'))
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['pivot-direction','pivot-zero','detach-cycle','routing-games','council-games','maneuver-stage','maneuver-intent',
    'rendezvous-sight','fork-play','known-forts','relief-mask'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const basis='3afd5fe9b276d250742cafc557b66bda180cf2a3dcc262d172a87425c849835d'
export function schedule(index){
  assert.ok(Number.isInteger(index)&&index>=39)
  const ids=readdirSync(dir).filter(key=>{
    const p=join(dir,key)
    if(!existsSync(join(p,'plan.json'))||!existsSync(join(p,'summary.json')))return false
    const plan=get(p,'plan')
    return plan.revision===basis&&plan.blocks.some(t=>t.index===index)
  })
  if(!ids.length)return null
  assert.equal(ids.length,1)
  const [key]=ids,source=join(dir,key),plan=get(source,'plan')
  assert.equal(digest(plan),key)
  assert.deepEqual(plan.names,['counter','weak','muster'])
  const block=plan.blocks.find(t=>t.index===index)
  const cycle=join(training,'detach/cycle',block.cycle),ref=get(cycle,'plan')
  assert.equal(block.cycle,digest(ref))
  assert.equal(ref.index,index)
  const terrain=new Set(),tasks=ref.boards.flat()
  for(const team of ref.boards){
    const {terrain:map,players,i}=team[0]
    assert.ok(!terrain.has(map)&&[2,3,4].includes(players))
    terrain.add(map)
    assert.equal(team.length,players)
    team.forEach((t,k)=>assert.deepEqual([t.i,t.players,t.terrain,t.seat,t.index],[i,players,map,k,index]))
  }
  assert.equal(terrain.size,18)
  assert.equal(tasks.length,54)
  return {key,block,ref,tasks,cycle,source,index}
}
function game(env,t,arm,src){
  const cycle=['staged','pressure','flank'].includes(arm)
  const path=join(cycle?env.cycle:env.source,arm,t.i+'-'+t.seat+'.json.gz')
  const {request,game:g,link}=packed(path)
  assert.equal(request,digest([cycle?env.block.cycle:env.key,src.proof,src.env.config.policy,arm]))
  assert.equal(link,digest([request,g]))
  assert.equal(g.data.terrain,t.terrain)
  return {g,link,score:terminal(g.data,t.seat)}
}
// Reconstruct the directional window independently of all variant logs.
// Stop at the first confirmed trigger, first contact or turn 13. No AI play.
function scene(M,intent,source,record,score){
  const {config,seat}=source.proof.row,{trace,events,result,combat}=record.data
  const live=open(config),history=[],P=masked(M)
  let cut=null,contact=null,pressure=0,gap=0,seen=0,healthy=0,count=0,start=true
  try{
    assert.equal(live.s.rng=live.s.rng>>>0,combat)
    for(const [k,r,a] of trace){
      if(r>12)break
      assert.ok(live.side===k&&live.s.round===r)
      if(k===seat&&start){
        const v=live.view()
        v.config.seed=0
        const frame=sighting(M,v)
        history.push(frame)
        if(history.length>3)history.shift()
        if(r>=3){
          if(local(P,v)){contact=r;break}
          const teams=intentions(intent,history)
          if(approach(teams).length){
            cut=r
            pressure=teams[0].press
            gap=pressure-teams.at(-1).press
            seen=teams.filter(t=>t.seen>0).length
            const army=frame.units.filter(t=>!t.side&&t.type!=='leader')
            healthy=army.filter(u=>u.hp>.45*u.maxHp).length
            count=army.length
            break
          }
        }
      }
      assert.ok(live.act(a))
      start=k!==live.side||a.kind==='end'
    }
  }finally{live.dispose()}
  const own=trace.filter(([k])=>k===seat).map(t=>t[2])
  assert.equal(result.commands[seat],own.length)
  return {players:config.sides,fog:config.fog!=='off',limited:!!config.townLimits?.actions,timeout:score.timeout,
    rounds:score.rounds,losses:score.losses,ownActions:own.length,salvo:events.some(e=>e.stage.startsWith('salvo-')),
    attacks:own.filter(a=>a.kind==='attack').length,buys:own.filter(a=>a.kind==='hireHero'||a.kind==='recruit').length,
    wind:own.filter(a=>a.kind==='use'&&a.item==='tailwind').length,cut,contact,pressure,gap,seen,healthy,count}
}
export function observe(M,env,verify=false){
  const getSource=input(),intent=frozen()
  assert.equal(intent.seal.key,env.ref.intent)
  const plan={revision,index:env.index,cycle:env.block.cycle,direction:env.key,intent:intent.seal.key}
  const key=digest(plan),folder=join(home,'observations',key)
  write(folder,'plan',plan,verify)
  const rows=env.tasks.map(t=>{
    const src=getSource(t),r=src.proof.row
    assert.deepEqual([src.env.key,r.split,r.rival,r.config.victory,r.terrain,r.seat],
      [env.ref.board,'search','v1312','leaders',t.terrain,t.seat])
    const {g,link,score}=game(env,t,'staged',src)
    return {...t,link,score,scene:score.win?null:scene(M,intent.model.x,src,g,score)}
  })
  const receipt={key,hash:digest(rows)}
  write(folder,'rows',rows,verify)
  write(folder,'receipt',receipt,verify)
  return {rows,receipt}
}
export function observations(env){
  const plan={revision,index:env.index,cycle:env.block.cycle,direction:env.key,intent:env.ref.intent}
  const key=digest(plan),folder=join(home,'observations',key)
  const rows=get(folder,'rows'),receipt=get(folder,'receipt')
  assert.deepEqual(get(folder,'plan'),plan)
  assert.deepEqual(receipt,{key,hash:digest(rows)})
  assert.deepEqual(rows.map(({link,score,scene,...t})=>t),env.tasks)
  return {rows,receipt}
}
export function reveal(env,parents,freeze){
  // Check the on-disk decision receipt before opening any outcome archive.
  assert.deepEqual(get(freeze.dir,'predictions'),freeze.predictions)
  assert.deepEqual(get(freeze.dir,'commit'),{plan:freeze.key,predictions:digest(freeze.predictions)})
  const ref=get(env.cycle,'summary'),raw=get(env.cycle,'rows')
  assert.equal(digest(ref),env.block.summary)
  assert.equal(ref.key,env.block.cycle)
  assert.equal(digest(raw),ref.hash)
  assert.equal(raw.length,parents.length)
  const summary=get(env.source,'summary'),rows=get(env.source,'rows'),trials=get(env.source,'trials')
  assert.equal(summary.key,env.key)
  assert.equal(digest(rows),summary.hash)
  assert.equal(digest(trials),summary.trials)
  const sub=rows.filter(t=>t.index===env.index),jobs=trials.filter(t=>env.tasks.some(u=>u.i===t.i))
  assert.deepEqual(panel(raw,jobs).rows,sub)
  const fetch=input(),labels=[]
  for(const [j,t] of env.tasks.entries()){
    const row=sub[j],parent=parents[j],src=fetch(t)
    for(const r of [row,parent,raw[j]])for(const name of ['i','seat','players','terrain','index'])assert.equal(t[name],r[name])
    const initial=game(env,t,'staged',src)
    assert.equal(parent.link,initial.link)
    assert.equal(raw[j].links.staged,initial.link)
    assert.deepEqual(initial.score,parent.score)
    assert.deepEqual(initial.score,row.results.stay)
    if(parent.scene)assert.equal(row.cut,parent.scene.cut)
    const results={}
    for(const arm of ['pressure','flank','counter','weak','muster']){
      if(t.players===2&&(arm==='flank'||arm==='weak'))continue
      const origin=game(env,t,arm,src)
      const {score,link,g}=origin
      assert.equal(g.data.combat,initial.g.data.combat)
      if(arm==='pressure'||arm==='flank'){
        assert.equal(raw[j].links[arm],link)
        assert.deepEqual(raw[j].results[arm],score)
      }else{
        const rec=jobs.find(v=>v.i===t.i&&v.seat===t.seat&&v.arm===arm)
        assert.equal(link,rec.link)
        assert.equal(g.log[0]?.round??null,row.cut)
        if(!row.cut)assert.equal(initial.score.hash,score.hash)
        else{
          const offset=initial.g.data.trace.findIndex(([k,r])=>k===t.seat&&r===row.cut)
          assert.ok(offset>=0)
          assert.deepEqual(g.data.trace.slice(0,offset),initial.g.data.trace.slice(0,offset))
        }
        assert.deepEqual(score,row.results[arm])
      }
      results[arm]={score,link}
    }
    labels.push({i:t.i,seat:t.seat,results})
  }
  return {labels,source:digest(summary)}
}
