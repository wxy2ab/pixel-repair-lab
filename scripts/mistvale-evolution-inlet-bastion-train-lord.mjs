// A narrow economic intervention for a full garrison. No changes to
// movement, target selection, orders, equipment or visibility rules.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {readIndex,replay} from './mistvale-evolution-inlet-bastion-index.mjs'

const eq=assert.deepEqual
const anchor='de1c13f14150b53b94aed1d37035def59e040996348889d3d4c2b5ec6f8b3b7e'
const revision=version([...sources('mistvale-evolution-inlet-bastion-train-lord.mjs')])
const arms=['vigor','vigor-temper']
const window={first:4,last:10,capital:3,adjacent:6}
export function probe(M,v,type){
  const lord=v.units.find(u=>!u.side&&u.type==='leader'&&u.hp>0)
  if(!lord)return {why:'absent'}
  const adjacent=v.units.filter(u=>!u.side&&!u.guard&&!u.z&&u.hp>0&&M.distance(lord,u)===1).length
  const {round}=v,E=M.economy,stock=M.ecoStock(v,0)
  const x={round,adjacent,capital:M.capitalLevel(v,0),gear:lord.gear??null,
    academy:!!E.has(v,0,'academy'),forge:!!E.has(v,0,'forge'),
    stone:stock.stone,gem:stock.gem,metal:stock.metal,crystal:stock.crystal,
    hp:lord.hp,max:M.stats(lord).hp,evade:M.evasion(v,lord),points:v.commands[0].points}
  if(adjacent<window.adjacent)return {why:'space',x}
  if(x.capital<window.capital)return {why:'capital',x}
  if(x.gear!=='cloak'||!x.academy||!x.forge)return {why:'equipment',x}
  const action={kind:'economy',op:'train',type,id:lord.id}
  const q=E.quote(v,action)
  if(!q)return {why:'unavailable',x}
  return {why:'train',x,action,cost:q.cost}
}
export function driver(arm){
  if(!arms.includes(arm))throw Error('Unknown intervention')
  return (M,ctx,base,record)=>{
    let bought=0
    const courses=arm.split('-')
    return live=>{
      if(live.config.sides!==2||live.config.victory!=='leaders'||!live.config.townLimits?.actions||
        live.round<window.first||live.round>window.last||bought>=courses.length)return base(live)
      const type=courses[bought],pick=probe(M,live,type)
      record({stage:'quote',round:live.round,type,...pick})
      if(!pick.action)return base(live)
      let issued=false,normal
      return {next(v=live){
        if(!issued){
          assert.ok(M.economy.quote(v,pick.action))
          issued=true;bought++
          ctx.notify({stage:'train-lord',action:pick.action,round:v.round,type})
          return pick.action
        }
        if(!normal){
          const u=v.units.find(t=>!t.side&&t.id===pick.action.id)
          const after={stage:'trained',type,round:v.round,hp:u.hp,max:M.stats(u).hp,
            evade:M.evasion(v,u),points:v.commands[0].points}
          const hp=type==='vigor'?8:0,evade=type==='temper'?5:0
          eq([after.hp,after.max,after.evade,after.points],
            [pick.x.hp+hp,pick.x.max+hp,pick.x.evade+evade,pick.x.points])
          record(after)
          normal=base(v)
        }
        return normal.next(v)
      }}
    }
  }
}
export function setup(){
  const idx=readIndex(2,anchor)
  eq(idx.plan.split,'search')
  const jobs=idx.records.filter(r=>!r.frontier.length).map(r=>{
    const {i,seat,map}=r,prior=r.attempts[0]
    eq([prior.ref.arm,prior.ref.actor],['base',null])
    const one=replay(r,prior)
    eq(terminal(one.data,seat),r.traces[0])
    assert.ok(!r.traces.some(t=>t.win))
    return {i,seat,map,base:r.traces[0],prior,known:r.traces.map(t=>t.hash)}
  })
  eq(jobs.map(j=>[j.i,j.seat]),idx.summary.unresolved)
  assert.equal(jobs.length,7)
  const plan={split:'search',usage:'diagnostic-only',anchor,revision,engine:environment(),
    opponent,arms,window,jobs}
  const key=digest(plan)
  return {plan,key,dir:join(home,'bastion-lord',key),idx}
}
export function run(mode){
  assert.ok(['--run','--verify','--rerun'].includes(mode))
  const {plan,key,dir,idx}=setup(),verify=mode!=='--run'||existsSync(join(dir,'summary.json'))
  const release=verify?()=>{}:lock(dir)
  const rows=[]
  let undo,mask,chain=key
  try{
    save(dir,'plan',plan,verify)
    console.log(dir)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    for(const j of plan.jobs){
      const {map,i,seat,base,prior}=j,origin=replay(idx.seat(i,seat),prior)
      const results=[],seen=new Set(j.known)
      for(const arm of arms){
        const call=(check,again)=>runOne(M,mask,map,seat,arm,dir,key,driver(arm),check,again)
        const {one,link,receipt}=call(verify,mode==='--rerun'),{data,orders,observations}=one
        verifyTrace(data)
        const y=terminal(data,seat),diff=difference(data.trace,origin.data.trace)
        eq([data.combat,receipt.repairs,receipt.hash,receipt.n],[origin.data.combat,0,y.hash,data.trace.length])
        const paid=orders[seat],probes=observations.filter(t=>t.value.stage==='quote').map(t=>t.value)
        const effects=observations.filter(t=>t.value.stage==='trained').map(t=>t.value)
        eq(paid.length,effects.length)
        eq(paid.map(e=>e.type),arm.split('-').slice(0,paid.length))
        for(const o of paid){
          eq(o.stage,'command/train-lord')
          eq(data.trace[o.offset],[seat,o.round,o.action])
        }
        if(paid.length)eq([diff.offset,diff.now],[paid[0].offset,[seat,paid[0].round,paid[0].action]])
        else eq([diff,y],[null,base])
        const novel=!seen.has(y.hash)
        seen.add(y.hash)
        if(y.win&&!verify)eq(call(true,true).link,link)
        results.push({arm,link,y,novel,diff,paid,effects,probes,recomputed:y.win})
        console.log(JSON.stringify({i,seat,arm,novel,trained:effects,win:y.win,rounds:y.rounds,losses:y.losses}))
      }
      const row={chain,key,i,seat,base,results}
      rows.push(row)
      save(dir,'seat-'+rows.length,row,verify)
      chain=digest(row)
    }
    const all=rows.flatMap(r=>r.results)
    const summary={chain,key,seats:rows.length,attempts:all.length,
      activated:rows.filter(r=>r.results.some(t=>t.paid.length)).map(r=>[r.i,r.seat]),
      rescues:rows.filter(r=>r.results.some(t=>t.y.win)).map(r=>[r.i,r.seat]),
      novel:all.filter(t=>t.novel).length,unchanged:all.filter(t=>!t.diff).length,
      wins:all.filter(t=>t.y.win).length,full:all.filter(t=>t.paid.length===2).length}
    save(dir,'summary',summary,verify)
    eq(get(dir,'summary'),summary)
    console.log(JSON.stringify(summary))
    return {dir,rows,summary}
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(process.argv[2])
