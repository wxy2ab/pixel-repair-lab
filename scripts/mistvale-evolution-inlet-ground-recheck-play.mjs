import assert from 'node:assert/strict'
import {join} from 'node:path'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne,opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {menu,controller} from './mistvale-evolution-inlet-ground-recheck-plan.mjs'

const eq=assert.deepEqual
const prior='ccaf6d7bc0a8a6b70bc4a903ca98c02e941516d667fd68efeee9918c0693e3be'
const dir=join(home,'../inlet-ground-index',prior)
export const root=join(home,'../inlet-ground-recheck')
export const targets=[432505,432591,432579]
export function source(){
  const p=get(dir,'plan'),rows=get(dir,'records')
  eq([digest(p),p.split,p.records],[prior,'search',digest(rows)])
  const jobs=targets.map(i=>rows.find(t=>t.i===i))
  validate(jobs.map(t=>t.map),'search')
  eq(jobs.map(t=>t.seat),[2,1,1])
  const ref=get(join(home,'ground-play',p.proof.revisions.play),'plan')
  eq([digest(ref),ref.split,ref.opponent,ref.engine],[p.proof.plans.play,'search',opponent,environment()])
  for(const r of jobs){
    eq([r.frontier,r.map.seat,r.attempts.length],[[],r.seat,9])
    assert.ok(r.traces.every(y=>!y.win))
  }
  return jobs
}
export function read(r,t){
  const {actor,key,file}=t.replay
  const {one,link}=verified(join(home,file,'../..'),key,r.map,actor,t.arm)
  eq([link,terminal(one.data,r.seat)],[t.link,r.traces.find(y=>y.hash===t.hash)])
  verifyTrace(one.data)
  return one
}

export function batch({script='mistvale-evolution-inlet-ground-recheck-play.mjs',offers=menu,drive=controller,
  title='initial',extra={}},flags=process.argv.slice(2)){
  const [mode,id,num]=flags
  assert.ok(['--run','--verify'].includes(mode)&&targets.includes(Number(id))&&flags.length===3)
  const verify=mode==='--verify',limit=Number(num)
  const r=source().find(t=>t.i===Number(id)),{map,i,seat}=r
  const revision=version([...sources(script)]),arms=offers(map.players)
  assert.ok(Number.isSafeInteger(limit)&&limit>0&&limit<=arms.length)
  const main=read(r,r.attempts[0]).data
  const plan={revision,title,split:'search',prior,opponent,engine:environment(),map,seat,arms,
    combat:main.combat,base:r.attempts[0].link,hashes:r.traces.map(y=>y.hash),extra}
  const key=digest(plan),out=join(root,revision,String(i))
  save(out,'plan',plan,verify)
  const seen=new Set(plan.hashes),rows=[]
  console.log('source',out)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    for(const [j,q] of arms.slice(0,limit).entries()){
      const arm=title+'-'+j,driver=drive(q)
      const play=(check,recompute)=>runOne(M,mask,map,seat,arm,out,key,driver,check,recompute)
      const {one,link}=play(verify,false)
      const {data,observations,orders}=one
      eq(data.combat,main.combat)
      verifyTrace(data)
      for(const o of orders[seat])eq(data.trace[o.offset],[seat,o.round,o.action])
      const y=terminal(data,seat),diff=difference(data.trace,main.trace),novel=!seen.has(y.hash)
      if(diff)eq(diff.now[0],seat)
      const first=observations.find(t=>t.value.ready)??null
      if(first&&diff)assert.ok(diff.offset>=first.offset||q.hold)
      if(y.win)eq(play(true,true).link,link)
      const row={i,seat,arm,q,y,link,novel,diff,first,orders:orders[seat].length,
        observations:digest(observations),outAt:data.result.outAt,recomputed:y.win}
      save(out,arm,row,verify)
      rows.push(row)
      seen.add(y.hash)
      console.log(JSON.stringify({i,arm,win:y.win,rounds:y.rounds,losses:y.losses,novel,
        start:first?.value.round,changed:diff?.now[1],out:row.outAt,orders:row.orders,recomputed:y.win}))
    }
    const summary={key,limit,unique:seen.size,rows}
    const closed='sealed-'+limit
    save(out,closed,summary,verify)
    return summary
  }finally{mask.close();undo()}
}
if(import.meta.main)batch({})
