// Use completed SEARCH games where all seats were controlled by Shoal.
// The tested seat retains its R1 and can change orders starting on R2.
import assert from 'node:assert/strict'
import {existsSync,statfsSync} from 'node:fs'
import {join,basename} from 'node:path'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version,compress} from './mistvale-evolution-jobs.mjs'
import {get,digest,home,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {runtime,game,release,audit,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {root as teacher} from './mistvale-evolution-inlet-rung-loop.mjs'
import {variants,player} from './mistvale-evolution-inlet-lance-policy.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-panel.mjs')].sort())
export const root=name=>join(home,'lance-panel',revision,name)
export const eligible=(m,rule)=>m.config.victory===rule&&!!m.config.townLimits?.actions
export const rules=['leaders','eliminate']
export function order(rule){
  const xs=Array.from({length:360},(_,j)=>j)
  // A small pilot from each player count first. No future map is trained
  // on these control labels. Comparisons beyond the pilot follow source order.
  const first=rule==='leaders'?[9,10,14]:[0,2,7]
  return [...first,...xs.filter(j=>!first.includes(j))]
}
export function setup(name,rule){
  const src=get(teacher,'plan')
  eq([src.revision,src.split,src.release],[basename(teacher),'search',release])
  assert.ok(rules.includes(rule)&&Object.hasOwn(variants,name))
  const plan={revision,split:'search',release,parent:digest(src),name,rule,settings:variants[name],
    forward:36,order:order(rule),protocol:'All limited slots. Each seat gets one match against frozen Shoal. Same R1, no unseen opponent or board data. Timeout is no win.'}
  return {plan,dir:join(root(name),rule)}
}
export function source(j){
  const file=join(teacher,'map-'+j),ticket=get(file,'ticket'),{m}=ticket,rows=get(file,'rows')
  const s=get(teacher,'closed-'+j),key=digest(ticket)
  eq([s.j,s.ticket,s.rows,ticket.j,s.chain],[j,key,digest(rows),j,digest(get(teacher,j?'closed-'+(j-1):'plan'))])
  eq([m.i,m.seats],[468000+j,rows.map(t=>t.seat)])
  assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
  return {m,rows,key,file,stamp:digest(s)}
}
export function control(src){
  const {m,key,file,rows}=src
  const q=verified(file,key,m,null,'control'),d=q.one.data
  eq([d.terrain,d.repairs,q.receipt.repairs],[m.terrain,[],0])
  for(const r of rows)eq([r.control,r.b],[q.link,terminal(d,r.seat)])
  return q.one
}
export function trial(rt,d,key,m,ref,seat,name,adapter,model,mode){
  const file=path(d,m,seat,name),fresh=!existsSync(file)
  const roll=()=>game(rt,m,seat,adapter,model)
  if(fresh){
    assert.ok(!['verify','replay'].includes(mode))
    const fs=statfsSync(d)
    assert.ok(fs.bavail*fs.bsize>=5*1024**3)
    const one=roll(),receipt=audit(rt,m,one,seat),request=digest([key,m.i,m.terrain,seat,name])
    compress(file,{request,one,receipt,link:digest([request,one,receipt])})
  }
  const {link,one,receipt}=verified(d,key,m,seat,name)
  if(!fresh)eq(audit(rt,m,one,seat),receipt)
  if(mode==='replay')eq(digest(roll()),digest(one))
  const data=one.data,y=terminal(data,seat),b=terminal(ref.data,seat)
  eq([one.openings,receipt.repairs],[ref.openings,0])
  const off=divergence(ref.data,data,seat)
  if(off!==null)assert.ok(data.trace[off][1]>=2)
  const events=one.orders[seat].filter(e=>e.stage==='command/lance')
  for(const t of events)eq(data.trace[t.offset],[seat,t.round,t.action])
  const shot=events.filter(t=>t.why==='fire')
  const actions=events.filter(t=>t.why==='wind').length
  return {seat,b,y,link,off,actions,issued:events.length,first:shot[0]?.round??null,
    fires:shot.length,focus:shot[0]?.focus??null,rerouted:new Set(shot.map(t=>t.focus)).size>1}
}
export async function run(mode,name,rule,n=360){
  assert.ok(['verify','follow','run','replay'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=360)
  const verify=['verify','replay'].includes(mode),{plan,dir}=setup(name,rule)
  const unlock=verify?()=>{}:lock(dir)
  let rt
  try{
    save(dir,'plan',plan,verify)
    rt=runtime()
    const stop=()=>!verify&&existsSync(join(dir,'STOP'))
    let chain=digest(plan),count=0
    console.log(dir)
    for(let i=0;i<n;i++){
      const j=plan.order[i],tag='closed-'+i,closed=existsSync(join(dir,tag+'.json'))
      if(verify)assert.ok(closed)
      while(!existsSync(join(teacher,'closed-'+j+'.json'))){
        if(stop())return
        if(mode!=='follow')throw Error('Source pending '+j)
        await wait(25000)
      }
      if(stop())return
      const src=source(j),{m,stamp}=src,d=join(dir,'map-'+j)
      let key=null,rows=[]
      if(eligible(m,rule)){
        const ticket={j,i,m,stamp,chain,name}
        save(d,'ticket',ticket,closed||verify)
        key=digest(ticket)
        const ref=control(src)
        eq(audit(rt,m,ref).repairs,0)
        for(const seat of m.seats){
          if(stop())return
          const row=trial(rt,d,key,m,ref,seat,name,player,variants[name],closed&&!verify?'verify':mode)
          rows.push(row)
          if(!closed)console.log('seat',j,seat,+row.b.win,+row.y.win,row.y.rounds,row.y.losses,row.first,row.actions,row.fires)
        }
        count+=rows.length
        console.log('closed',j,count)
      }
      const z={j,i,stamp,chain,key,rows,count}
      save(dir,tag,z,closed||verify)
      chain=digest(z)
    }
    if(n===360)save(dir,'summary',{chain,count},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const [mode,name,rule,count]=process.argv.slice(2)
  await run(mode?.slice(2),name,rule,count?Number(count):undefined)
}
