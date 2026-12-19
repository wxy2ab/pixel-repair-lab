// Retrospective training diagnosis. Restore actions through the terminal
// game without a controller. Do not provide future observations to a policy.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {home as council} from './mistvale-evolution-council-games.mjs'
import {home as compass} from './mistvale-evolution-compass-games.mjs'
import {home,proofOf} from './mistvale-evolution-beacon-transfer.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['beacon-transfer','beacon-transfer-audit','known-forts','runtime','fork-play'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const source='ee7329ad5fd52a5adf3a4c1af977273935511a2b0bb485bb3bea3b1852ea3fad',audit='f805005f2f22639472f0c8db57ae19134fe84c8acd4e60f5e5cdbc1fe3f9b905'
const opponents=['v1312','shared'],period=6
const sum=(xs,f)=>xs.reduce((s,t)=>s+Number(f(t)),0)
const readAt=(dir,name)=>read(join(dir,name+'.json'))
const packedAt=(dir,name)=>packed(join(dir,name+'.json.gz'))
const label=t=>t.i+'-'+t.seat
const attack=(M,a)=>a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'
const ready=u=>u.hp>0&&!u.side&&!u.guard&&!u.transport&&!u.z
export function snapshot(M,units,id){
  const own=units.filter(ready),u=own.find(t=>t.id===id)
  if(!u)return null
  const others=own.filter(t=>t!==u)
  const guards=others.filter(t=>t.type!=='leader'&&['line','armor'].includes(M.formation(t)))
  return {id,x:u.x,y:u.y,hp:u.hp,type:u.type,formation:M.formation(u)??null,
    guard:guards.length?Math.min(...guards.map(t=>M.distance(t,u))):null,
    nearby:sum(others,t=>M.distance(t,u)<=2)}
}
export function observe(M,config,seat,data,initial,moves){
  const game=open(config),s=game.s,seen=new Set(),windows=[],commands=[],roles=new Map()
  const changed=new Map(data.events.map(t=>[t.offset,t.stage]))
  for(const t of moves)if(!roles.has(t.action.id))roles.set(t.action.id,t.role)
  const {offset,round}=initial
  assert.deepEqual(data.trace[offset].slice(0,2),[seat,round])
  let remnant=false,response,roster
  const end=()=>{
    if(!response)return
    for(const u of response.positions){
      const unit=s.units.find(t=>t.id===u.id&&t.hp>0)
      u.afterHp=unit?.hp??0
      u.lost=!unit
    }
    response.losses=game.result().losses[seat]-response.count
    response=undefined
  }
  try{
    assert.equal(s.rng=s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(game.view()).tiles),data.terrain)
    for(const [j,[k,r,a]] of data.trace.entries()){
      assert.equal(game.side,k)
      assert.equal(s.round,r)
      if(!seen.has(k)){
        const v=game.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(!remnant&&!s.units.some(u=>!u.side&&u.type==='leader')){
        remnant=true
        game.remnantTurns[k]++
      }
      if(k===seat)end()
      if(j===offset){
        roster=[...roles].filter(([id])=>s.units.some(t=>!t.side&&t.id===id&&t.hp>0))
          .map(([id,role])=>({id,role}))
        assert.ok(roster.some(t=>t.id===initial.action.id))
      }
      if(k===seat&&j>=offset&&r<round+period){
        if(roster.some(t=>t.id===a.id)){
          const stage=changed.get(j)??'fallback'
          commands.push({j,r,a,stage,attack:attack(M,a)})
        }
        if(a.kind==='end'){
          const positions=roster.flatMap(({id,role})=>{
            const entry=snapshot(M,s.units,id)
            return entry?[{...entry,role,replies:[]}]:[]
          })
          response={round:r,positions,count:game.result().losses[seat]}
          windows.push(response)
        }
      }else if(response&&attack(M,a)){
        const u=response.positions.find(t=>t.id===a.target)
        if(u)u.replies.push({offset:j,round:r,side:k,action:a})
      }
      game.act(structuredClone(a))
      if(a.kind==='end'||game.side!==k)remnant=false
    }
    end()
    assert.deepEqual(game.result(),data.result)
    return {offset,round,roster,windows,commands}
  }finally{game.dispose()}
}
export function measures(data){
  const positions=data.windows.flatMap(t=>t.positions)
  const nearest=t=>t.guard!==null&&t.guard<=1
  const shots=t=>t.replies.length
  return {orders:data.commands.length,attacks:sum(data.commands,t=>t.attack),
    fallbackMoves:sum(data.commands,t=>t.a.kind==='move'&&t.stage==='fallback'),
    fallbackMoved:!!data.commands.find(t=>t.a.kind==='move'&&t.stage==='fallback'),
    windows:data.windows.length,exposures:positions.length,hits:sum(positions,shots),
    focused:sum(positions,t=>shots(t)>=2),lost:sum(positions,t=>t.lost),
    alone:sum(positions,t=>t.nearby===0),guardNear:sum(positions,nearest),
    teamLost:sum(data.windows,t=>t.losses)}
}
export function diagnose(rows){
  const out={}
  for(const key of opponents){
    const both=rows.filter(t=>t[key].moves.length)
    const totals=arm=>{
      const stats=both.map(t=>measures(t[key][arm]))
      return Object.fromEntries(Object.keys(stats[0]).map(k=>[k,sum(stats,t=>t[k])]))
    }
    const changes=both.map(t=>({before:measures(t[key].before),after:measures(t[key].after)}))
    const votes=k=>({more:sum(changes,t=>t.after[k]>t.before[k]),less:sum(changes,t=>t.after[k]<t.before[k])})
    out[key]={before:totals('before'),after:totals('after'),n:both.length,hits:votes('hits'),
      losses:votes('teamLost'),focus:votes('focused')}
  }
  return out
}
export function strata(rows){
  const result={}
  for(const a of [false,true])for(const b of [false,true]){
    const group=rows.filter(t=>t.v1312.before.win===a&&t.shared.before.win===b)
    result[(a?'win':'nonwin')+'-'+(b?'win':'nonwin')]={n:group.length,both:sum(group,t=>!!t.start),
      swings:Object.fromEntries(opponents.map(k=>[k,group.filter(t=>t[k].before.win!==t[k].after.win).map(label)]))}
  }
  return result
}
function inputs(t,sourcePlan){
  const board=trainingBoards(t.index,{worker:true})
  const proof=proofOf(board,t)
  assert.equal(digest(proof),t.proof)
  const shared=packedAt(join(home,source,'games'),label(t))
  assert.equal(shared.link,t.shared.link)
  const {key}=sourcePlan.sources.find(q=>q.index===t.index)
  const legacy=join(compass,'muster',key),plan=readAt(legacy,'plan')
  assert.equal(digest(plan),key)
  const prev=readAt(join(compass,'games',plan.base),'plan')
  assert.equal(digest(prev),plan.base)
  const control=packedAt(join(council,'games',prev.source,'games'),label(t))
  const proposed=packedAt(join(legacy,'games'),label(t))
  assert.equal(proposed.link,t.v1312.link)
  return {config:proof.row.config,shared:[shared.base,shared.trial],v1312:[control.data,proposed.data]}
}
export function replay(M,t,sourcePlan){
  const record=inputs(t,sourcePlan),out={i:t.i,index:t.index,seat:t.seat}
  for(const name of opponents){
    const [before,after]=record[name],ref=t[name]
    assert.deepEqual(terminal(before,t.seat),ref.before)
    assert.deepEqual(terminal(after,t.seat),ref.after)
    for(const game of [before,after]){
      assert.equal(game.combat,t.combat)
      assert.equal(game.terrain,t.terrain)
    }
    const first=after.events.find(e=>e.stage==='muster')
    assert.ok(first)
    assert.deepEqual(first.action,ref.moves[0].action)
    const watch=g=>observe(M,record.config,t.seat,g,first,ref.moves)
    out[name]={before:watch(before),after:watch(after),moves:ref.moves}
    assert.deepEqual(out[name].before.roster,out[name].after.roster)
  }
  return out
}
export function run(verify=false){
  const parent=join(home,source,'audit',audit),sourcePlan=readAt(parent,'plan')
  assert.equal(digest(sourcePlan),audit)
  const cohort=readAt(parent,'rows')
  assert.equal(digest(cohort),readAt(parent,'summary').hash)
  const jobs=cohort.filter(t=>t.start)
  assert.equal(jobs.length,23)
  const plan={revision,audit,source,period,jobs:jobs.map(t=>[label(t),digest(t)])}
  const key=digest(plan),dir=join(parent,'response',key)
  const sealed=verify||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,sealed)
  console.log(JSON.stringify({dir,n:jobs.length}))
  const M=runtime()
  installKnownForts(M)
  const records=jobs.map((t,j)=>{
    const file=join(dir,label(t)+'.json.gz'),id=digest([key,t])
    if(!sealed&&!existsSync(file)){
      const data=replay(M,t,sourcePlan)
      compress(file,{id,data,link:digest([id,data])})
    }
    const sample=packed(file)
    assert.equal(sample.id,id)
    assert.equal(sample.link,digest([id,sample.data]))
    if((j+1)%5===0)console.log(j+1,jobs.length)
    return sample.data
  })
  const result={key,hash:digest(records),strata:strata(cohort),stats:diagnose(records)}
  write(dir,'summary',result,sealed)
  console.log(JSON.stringify(result))
  return {result,records,dir}
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
