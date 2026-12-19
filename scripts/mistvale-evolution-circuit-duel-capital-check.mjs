// A policy choosing between two previously played trajectories can be
// scored exactly only if both trajectories match up to the first edit.
// Re-evaluate every menu on the chosen trajectory, then optionally run
// the online driver on the triggered seats with no accelerators.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {load,setup} from './mistvale-evolution-routing-games.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {groups} from './mistvale-evolution-circuit-duel-fit.mjs'
import {prepare,unpack} from './mistvale-evolution-circuit-duel-capital-games.mjs'
import {gate,driver,candidate,dir as home,frozen,summary,modes} from './mistvale-evolution-circuit-duel-capital.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['circuit-duel-capital','circuit-duel-capital-games','reactive-play','rescue'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const folder=join(home,'forward',revision)
const same=(a,b)=>digest(a)===digest(b)
const n=(a,f)=>a.filter(f).length

export function causal(data,pick,seat,select){
  const {base}=data,other=data.shared??base
  for(const t of [base,other]){
    assert.equal(t.hash,traceHash(t.trace))
    assert.equal(t.win,t.result.winner===seat)
    assert.deepEqual([t.combat,t.terrain],[base.combat,base.terrain])
  }
  const first=base.menus.findIndex(m=>select(m.kind,m.plans)!==0)
  assert.equal(first!==-1,!!data.shared)
  const changed=first===-1?null:base.menus[first]
  const choice=changed?select(changed.kind,changed.plans):0
  let offset=null,round=null,diverged=null
  if(changed){
    offset=changed.offset
    round=changed.round
    assert.deepEqual([seat,round],base.trace[offset].slice(0,2))
    assert.deepEqual(other.menus[first],{...changed,choice})
    assert.deepEqual(base.menus.slice(0,first),other.menus.slice(0,first))
    assert.equal(traceHash(base.trace.slice(0,offset)),traceHash(other.trace.slice(0,offset)))
    const end=Math.min(base.trace.length,other.trace.length)
    for(let j=offset;j<end;j++)if(!same(base.trace[j],other.trace[j])){diverged=j;break}
    if(diverged===null&&base.trace.length!==other.trace.length)diverged=end
    if(changed.kind==='edit-capital'){
      assert.equal(diverged,offset)
      assert.deepEqual(base.trace[offset],[seat,round,changed.plans[0].plan.actions[0]])
      assert.deepEqual(other.trace[offset],[seat,round,changed.plans[choice].plan.actions[0]])
    }
  }
  const chosen={}
  for(const mode of modes){
    const events=[]
    const arm=pick.picks[mode],trajectory=arm==='base'?base:other
    const live=gate(select,mode,t=>events.push(t))
    for(const [j,m] of trajectory.menus.entries()){
      assert.equal(live(m.kind,m.plans),m.choice,'Choice mismatch '+mode+' menu '+j)
    }
    if(!changed)assert.deepEqual(events,[])
    else assert.deepEqual(events,[{kind:changed.kind,j:choice,disabled:arm==='base'}])
    assert.equal(Number(trajectory.win),pick.wins[mode])
    chosen[mode]={arm,hash:trajectory.hash,menus:trajectory.menus.length}
  }
  return {first,kind:changed?.kind??null,choice,offset,round,diverged,chosen}
}
function original(index,spec){
  const env=setup('search',index,true),file=k=>read(join(env.folder,k+'.json'))
  assert.equal(digest(env.config.policy),spec.policy)
  assert.deepEqual(env.config,file('config'))
  const book=file('outcomes')
  assert.equal(env.key,book.key)
  assert.equal(digest(book.rows),book.hash)
  const matches=env.input.tasks.flatMap((task,k)=>task.players===2?[{
    env,index,task,proof:env.input.load(task),source:book.rows[k],read:()=>load(env,task)
  }]:[])
  return {matches,receipt:{index,key:env.key,book:book.hash}}
}
function privatePanel(index,spec){
  const db=prepare()
  const file=k=>read(join(db.dir,k+'.json'))
  const book=file('rows'),summary=file('summary')
  assert.deepEqual(file('plan'),db.plan)
  assert.equal(summary.id,db.id)
  assert.equal(summary.hash,digest(book))
  const matches=db.tasks.flatMap((t,j)=>t.index===index?[{...t,source:book[j],read:()=>unpack(t)}]:[])
  assert.ok(matches.every(t=>digest(t.env.config.policy)===spec.policy))
  return {matches,receipt:{index,key:db.id,book:summary.hash}}
}
function analyze(t){
  const {index,env,task,source,proof}=t
  const {row,data}=t.read()
  assert.deepEqual(source,row)
  assert.equal(task.players,2)
  assert.deepEqual([proof.row.rival,proof.row.split,proof.row.terrain],['v1312','search',row.terrain])
  const pick=candidate({...row,index})
  const evidence=causal(data,pick,row.seat,shared(env.config.policy))
  return {...pick,...evidence,link:row.link,identical:data.base.hash===(data.shared??data.base).hash}
}
function repeatLive(t,record){
  const {env,proof}=t,{data}=t.read(),arm=modes.filter(k=>record.picks[k]==='base')
  // Both rules take the identical branch on citadel->haven. Recompute
  // one controller in the engine and match the other on every live menu.
  assert.equal(arm[0],'capital')
  const policy=env.config.policy,primary=driver(policy,'capital')
  const other=arm.length===2?driver(policy,'keepCitadel'):null
  const logged=playRules(proof,0,(kind,plans)=>{
    const choice=primary(kind,plans)
    if(other)assert.equal(other(kind,plans),choice)
    return choice
  })
  // Live axis menus carry plan: undefined. Match the exact JSON wire
  // format of the archived game and independently verify every order.
  assert.equal(digest(logged),digest(data.base))
  assert.equal(traceHash(logged.trace),data.base.hash)
  assert.deepEqual(JSON.parse(JSON.stringify(logged)),data.base)
  return {i:record.i,seat:record.seat,arm,link:record.link,hash:logged.hash,choices:digest(logged.menus)}
}
export function run({through=13,verify=false,repeat=false}={}){
  assert.ok(Number.isInteger(through)&&through>=10&&through<=13)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,plan}=frozen()
  const undo=repeat?installKnownForts(runtime()):()=>{}
  try{
    const rows=[],panels=[],rechecks=[]
    for(const index of plan.forward.filter(k=>k<=through)){
      const {matches,receipt}=index<=11?original(index,plan):privatePanel(index,plan)
      assert.equal(matches.length,24)
      const cases=matches.map(analyze)
      assert.equal(groups(cases).length,12)
      for(const t of cases)assert.ok(!plan.prior.includes(t.terrain))
      const dir=join(folder,String(index))
      const stats=summary(cases)
      const report={revision,key,receipt,stats,exact:n(cases,t=>t.diverged===t.offset&&t.offset!==null),
        changed:n(cases,t=>t.first!==-1),capital:n(cases,t=>t.change!==null)}
      write(dir,'cases',cases,verify)
      write(dir,'report',report,verify)
      console.log(index,JSON.stringify(stats.all))
      panels.push(digest(report))
      rows.push(...cases)
      if(repeat||verify){
        const verified=matches.flatMap((t,j)=>{
          const r=cases[j]
          if(!r.change)return []
          const name=r.i+'-'+r.seat,path=join(dir,'online',name+'.json')
          if(repeat&&!existsSync(path)&&!verify)write(join(dir,'online'),name,repeatLive(t,r))
          const checked=read(path),{data}=t.read()
          assert.deepEqual(checked,{i:r.i,seat:r.seat,arm:modes.filter(k=>r.picks[k]==='base'),
            link:r.link,hash:r.chosen.capital.hash,choices:digest(data.base.menus)})
          return [checked]
        })
        rechecks.push(...verified)
        write(dir,'repeated',{data:digest(report),verified},verify)
      }
    }
    assert.equal(groups(rows).length,12*panels.length)
    if(through===13){
      assert.deepEqual([rows.length,groups(rows).length],[plan.seats,plan.maps])
      const report={revision,key,panels,stats:summary(rows),edits:n(rows,t=>!!t.change),
        switchedAtCommand:n(rows,t=>!!t.change&&t.offset===t.diverged)}
      assert.equal(report.edits,report.switchedAtCommand)
      write(folder,'cases',rows,verify)
      write(folder,'summary',report,verify)
      if(repeat||verify){
        assert.equal(report.edits,rechecks.length)
        write(folder,'repeated',{report:digest(report),n:rechecks.length,hash:digest(rechecks)},verify)
      }
      console.log(JSON.stringify({folder,edits:report.edits,stats:report.stats.all,online:rechecks.length}))
      return {rows,report}
    }
  }finally{undo()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'},through:{type:'string'}}})
  run({...v,through:Number(v.through??13)})
}
