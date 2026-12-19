// Frozen follow-up on SEARCH only. These boards have appeared in other
// experiments. No DEV claim, model selection or online fit in this run.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import {basename,join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runtime,game,audit,release,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {source,control,root as controls} from './mistvale-evolution-inlet-lance-control.mjs'
import {player} from './mistvale-evolution-inlet-duet-policy.mjs'
import {root as teacher,extract} from './mistvale-evolution-inlet-duet-loop.mjs'
import {publicModel} from './mistvale-evolution-inlet-duet-web.mjs'

const eq=assert.deepEqual,arm='duet'
const script='mistvale-rl-duet-check.mjs'
const id=createHash('sha256').update(readFileSync(new URL(import.meta.url))).digest('hex')
export const root=join(home,'../rl','duet-check-'+id)
export const indices=Array.from({length:12},(_,i)=>43+3*i)
const pinned='ad80d9c7f0d3c6c5fcef1284616d3365780df711345f1ad7fb22653cbe88a948'

function freeze(){
  // extract(42) rebuilds and validates the first 42 complete maps, 0..41.
  // The pre-play ticket for 42 is used, never its fitted successor.
  const model=publicModel(extract(42)),ticket=get(join(teacher,'map-42'),'ticket')
  const boundary=get(teacher,'closed-42'),prior=digest(get(teacher,'closed-41'))
  eq([boundary.ticket,ticket.chain,digest(model),publicModel(ticket.weights)],
    [digest(ticket),prior,pinned,model])
  eq([get(teacher,'plan').split,get(controls,'plan').split],['search','search'])
  const terrain=new Set(Array.from({length:43},(_,j)=>get(join(teacher,'map-'+j),'ticket').m.terrain))
  const maps=indices.map(j=>{
    const {m,stamp,key}=source(j)
    eq([m.i,m.players,m.config.sides,m.seats],[468000+j,3,3,[0,1,2]])
    assert.ok(!terrain.has(m.terrain),'Repeated terrain '+j)
    terrain.add(m.terrain)
    return {j,m,stamp,key}
  })
  const plan={id,revision:version([...sources(script)].sort()),engine:environment(),
    split:'search',promotion:false,release,controls:basename(controls),arm,
    training:{source:basename(teacher),through:41,prior,prePlay:42,ticket:boundary.ticket,model:pinned},
    protocol:'Every three-player SEARCH map 43..78. Fixed Duet on one seat vs two Shoal. All seats, no updates. Reuse audited all-Shoal control. Timeouts are non-wins.',
    maps}
  return {plan,model}
}

export function totals(rows){
  const sum=f=>rows.reduce((a,r)=>a+Number(f(r)),0)
  const byMap=Object.values(Object.groupBy(rows,r=>r.j))
  const delta=byMap.map(group=>group.reduce((s,r)=>s+Number(r.y.win)-Number(r.b.win),0))
  const base=sum(t=>t.b.win),wins=sum(t=>t.y.win)
  return {maps:byMap.length,seats:rows.length,base,wins,net:wins-base,
    gained:sum(t=>!t.b.win&&t.y.win),lost:sum(t=>t.b.win&&!t.y.win),
    changed:sum(t=>t.off!==null),retargeted:sum(t=>!!t.attack),repositioned:sum(t=>!!t.move),
    timeouts:[sum(t=>t.b.timeout),sum(t=>t.y.timeout)],commands:sum(t=>t.y.actions),
    mapsUp:delta.filter(n=>n>0).length,mapsDown:delta.filter(n=>n<0).length}
}

function seatResult(rt,dir,key,m,seat,model,ref,verify){
  const file=path(dir,m,seat,arm),fresh=!existsSync(file)
  if(fresh){
    assert.ok(!verify,'Missing match '+file)
    const one=game(rt,m,seat,player,model),receipt=audit(rt,m,one,seat)
    const request=digest([key,m.i,m.terrain,seat,arm])
    compress(file,{request,one,receipt,link:digest([request,one,receipt])})
  }
  const {link,one,receipt}=verified(dir,key,m,seat,arm)
  if(!fresh)eq(audit(rt,m,one,seat),receipt)
  eq([receipt.repairs,one.data.repairs,one.openings],[0,[],ref.openings])
  const b=terminal(ref.data,seat),y=terminal(one.data,seat),off=divergence(ref.data,one.data,seat)
  const events=one.orders[seat].filter(e=>['command/rung','command/stance','command/stance-fire'].includes(e.stage))
  for(const e of events)eq(one.data.trace[e.offset],[seat,e.round,e.action])
  const attack=events.filter(e=>e.stage==='command/rung').length
  const move=events.filter(e=>e.stage==='command/stance').length
  assert.ok(!attack||!move)
  const first=off===null?null:{round:one.data.trace[off][1],prior:ref.data.trace[off][2],action:one.data.trace[off][2]}
  return {j:m.i-468000,seat,b,y,off,first,attack,move,link,proof:digest(receipt)}
}

export function run(mode){
  assert.ok(['--run','--verify'].includes(mode))
  const verify=mode==='--verify',unlock=verify?()=>{}:lock(root)
  let rt
  try{
    console.log(JSON.stringify({pid:process.pid,root,mode}))
    const {plan,model}=freeze()
    save(root,'plan',plan,verify)
    save(root,'model',model,verify)
    rt=runtime()
    const all=[],stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan)
    for(const {j,m,stamp,key} of plan.maps){
      if(stop())return
      const src=source(j)
      eq([src.m,src.stamp,src.key],[m,stamp,key])
      const ref=control(src),controlProof=audit(rt,m,ref,null)
      const dir=join(root,'map-'+j),closed='closed-'+j
      const strict=verify||existsSync(join(root,closed+'.json'))
      const ticket={j,chain,m,stamp,key,model:pinned,control:src.rows[0].control,controlProof}
      save(dir,'ticket',ticket,strict)
      const rows=[]
      for(const seat of m.seats){
        if(stop())return
        const row=seatResult(rt,dir,digest(ticket),m,seat,model,ref,strict)
        eq(row.b,src.rows[seat].b)
        save(dir,'seat-'+seat,row,strict)
        console.log(JSON.stringify({j,seat,original:row.b.win,frozen:row.y.win,offset:row.off,
          rounds:row.y.rounds,commands:row.y.actions,link:row.link}))
        rows.push(row)
      }
      all.push(...rows)
      const seal={j,chain,ticket:digest(ticket),rows:digest(rows),now:totals(rows),total:totals(all)}
      save(root,closed,seal,strict)
      chain=digest(seal)
      console.log(JSON.stringify({closed:j,chain,total:seal.total}))
    }
    eq([all.length,digest(model)],[36,pinned])
    const summary={plan:digest(plan),chain,total:totals(all),decisions:all.filter(t=>t.y.win!==t.b.win)}
    save(root,'summary',summary,verify)
    return summary.total
  }finally{try{rt?.close()}finally{unlock()}}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  console.log(run(process.argv[2]))
}
