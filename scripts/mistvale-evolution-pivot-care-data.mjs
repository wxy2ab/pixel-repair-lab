// Training-only search. Eligibility is evaluated before reading the score.
// Every old command through the first proposal is verified in the engine.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {opening} from './mistvale-evolution-detach-policy.mjs'
import {roster,care} from './mistvale-evolution-pivot-care.mjs'
const home=join(root,'training/mistvale/evolution')
const folder=join(home,'detach/cycle')
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['detach-cycle','pivot-care','detach-policy','detach-lanes','maneuver-stage','maneuver-intent-fit','relief-mask',
    'contact-field','council-games','rendezvous-play','beacon-orders','runtime','known-forts','fork-play'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export function setup(index){
  assert.ok([33,34,35,36].includes(index))
  const keys=readdirSync(folder).filter(k=>existsSync(join(folder,k,'summary.json'))&&read(join(folder,k,'plan.json')).index===index)
  assert.equal(keys.length,1,'Need a unique sealed training batch '+index)
  const [key]=keys,dir=join(folder,key),plan=read(join(dir,'plan.json')),stats=read(join(dir,'summary.json'))
  assert.equal(key,digest(plan))
  assert.equal(stats.key,key)
  const rows=read(join(dir,'rows.json')),intent=frozen()
  assert.equal(plan.intent,intent.seal.key)
  assert.equal(stats.hash,digest(rows))
  assert.equal(rows.length,54)
  const tasks=plan.boards.flat()
  assert.equal(new Set(tasks.map(t=>t.terrain)).size,18)
  assert.equal(tasks.length,rows.length)
  tasks.forEach((t,j)=>{
    for(const field of Object.keys(t))assert.deepEqual(t[field],rows[j][field])
    assert.equal(t.index,index)
  })
  for(const group of Map.groupBy(tasks,t=>t.terrain).values())
    assert.deepEqual(group.map(t=>t.seat),Array.from({length:group[0].players},(_,j)=>j))
  const get=input()
  function load(j){
    const t=tasks[j],row=rows[j],src=get(t),{proof,env}=src
    assert.deepEqual([proof.row.split,proof.row.rival,proof.row.terrain,proof.row.config.victory,env.key],
      ['search','v1312',t.terrain,'leaders',plan.board])
    const record=packed(join(dir,'staged',t.i+'-'+t.seat+'.json.gz'))
    const {request,game,link}=record
    assert.equal(request,digest([key,proof,env.config.policy,'staged']))
    assert.equal(link,digest([request,game]))
    assert.equal(link,row.links.staged)
    assert.deepEqual(terminal(game.data,t.seat),row.results.staged)
    return {t,src,game,link}
  }
  return {load,tasks,key,intent:intent.model.x,summary:digest(stats),index}
}
export function first(M,{t,game,src}){
  const {data,salvo}=game
  const event=data.events.find(e=>e.stage.startsWith('salvo-'))
  if(!event){
    assert.equal(salvo.length,0)
    return null
  }
  const g=open(src.proof.row.config)
  let old=new Set(),previous=new Set(),start=true
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),data.terrain)
    for(let j=0;j<=event.offset;j++){
      const [k,r,a]=data.trace[j]
      assert.ok(g.s.phase==='playing'&&g.side===k&&g.s.round===r)
      if(k===t.seat&&(start||j===event.offset)){
        const v=g.view()
        v.config.seed=0
        if(start){old=previous;previous=roster(M,v)}
        if(j===event.offset){
          assert.deepEqual([k,r,a],[t.seat,event.round,event.action])
          const {plan,target,hp}=opening(M,M.v4Visible(v)),{id,p,kill}=plan.first
          const point={round:r,id,target,hp,damage:plan.damage,slots:plan.slots,staticSlots:plan.staticSlots,x:p.x,y:p.y,kill}
          assert.deepEqual(salvo[0],point)
          return {offset:j,probe:{first:point,original:a,...care(M,v,point,old)}}
        }
      }
      assert.ok(g.act(a))
      start=k!==g.side||a.kind==='end'
    }
    throw Error('Salvo seat mismatch')
  }finally{g.dispose()}
}
export function scan(M,index,verify=false){
  const db=setup(index)
  const plan={revision,index,parent:db.key,summary:db.summary,tasks:db.tasks,
    eligible:'first salvo only; previous friendly turn, HP <=60%, effective heal >=8; public action and known routes only',
    retain:'same committed leader, damage >=90% of proposal, lose <=1 slot; re-evaluate after healing'}
  const key=digest(plan),dir=join(home,'pivot-care',key)
  write(dir,'plan',plan,verify)
  const points=[]
  for(let j=0;j<db.tasks.length;j++){
    const source=db.load(j),{link,t}=source
    const name=t.i+'-'+t.seat
    const path=join(dir,'points',name+'.json')
    const record=!verify&&existsSync(path)?read(path):{j,link,point:first(M,source)}
    assert.equal(record.j,j)
    assert.equal(record.link,link)
    write(join(dir,'points'),name,record,verify)
    points.push(record)
    if(record.point?.probe.choice)console.log('eligible',index,name,record.point.offset)
  }
  const stats={key,index,seats:points.length,active:points.filter(t=>t.point).length,
    wounded:points.filter(t=>t.point?.probe.wounded).length,legal:points.filter(t=>t.point?.probe.legal).length,
    eligible:points.filter(t=>t.point?.probe.choice).length,hash:digest(points)}
  write(dir,'scan',stats,verify)
  return {db,key,dir,points,stats}
}
if(import.meta.main){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {runtime}=await import('./mistvale-evolution-runtime.mjs')
  const {installKnownForts}=await import('./mistvale-evolution-known-forts.mjs')
  const M=runtime(),undo=installKnownForts(M)
  try{
    for(const index of process.argv.slice(2).filter(t=>/^\d+$/.test(t)).map(Number)){
      const {dir,stats}=scan(M,index,process.argv.includes('--verify'))
      console.log({dir,stats})
    }
  }finally{undo()}
}
