// An archived live route remains valid only when the two specialists have
// the same physical public prefix. Recompute the gate before using scores.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runtime,game,divergence,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {root as aim} from './mistvale-evolution-inlet-rung-loop.mjs'
import {root as move} from './mistvale-evolution-inlet-stance-space-train.mjs'
import {setup,control,store} from './mistvale-evolution-inlet-stance-play.mjs'
import {decide} from './mistvale-evolution-inlet-stance-space.mjs'
import {player,prefer,feature} from './mistvale-evolution-inlet-duet-policy.mjs'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-duet-loop.mjs')].sort())
export const root=join(home,'duet-loop',revision)
function descriptor(){
  const p=setup(),q=get(move,'plan')
  eq(q.split,'search')
  return {revision,split:'search',aim:p.source,move:digest(q),limit:p.limit,screened:5,
    protocol:'All Shoal. First actual retarget commits. Before that, allow one public decision to switch to formation. No same-map training.'}
}
export function train(history){
  const weights=history.length?ridge(history,16,r=>[r.delta])[0]:null
  return {weights,mix:history.length/(history.length+24)}
}
const map=(dir,j)=>join(dir,'map-'+j)
function prepare(j,state,check){
  const ctx=control(j,state.aim)
  const r=get(aim,'closed-'+j),s=get(move,'closed-'+j)
  const a=get(map(aim,j),'ticket'),b=get(map(move,j),'ticket')
  eq([r.ticket,s.ticket,s.j,s.chain,b.j,b.chain,b.m],[digest(a),digest(b),j,state.move,j,state.move,ctx.m])
  const weights={attack:a.weights.model,space:b.weights.model,gate:train(state.history)}
  const ticket={j,m:ctx.m,weights,chain:state.chain,aim:digest(r),move:digest(s)}
  save(map(root,j),'ticket',ticket,check)
  return {ctx,ticket,r,s}
}
// No target or outcome is used in choose(). The offset comparison simply
// reproduces the order of public calls: a tie belongs to the retargeter.
export function choose(gate,first,frame){
  if(!frame?.limit||first!==null&&first<=frame.e.offset)return {eligible:false,use:false}
  return {eligible:true,use:prefer(gate,frame.e,frame.z,frame.limit)}
}
function observe(j,data,rt){
  const {ctx:{ref,m},ticket,r,s}=data,rows=[],labels=[]
  const attacks=get(map(aim,j),'rows'),positions=get(map(move,j),'rows'),frames=get(map(move,j),'frames')
  eq([digest(attacks),digest(positions),digest(frames)],[r.rows,s.rows,s.frames])
  eq([attacks.map(t=>t.seat),positions.map(t=>t.seat)],[m.seats,m.seats])
  const key=digest(get(map(store,j),'ticket'))
  for(const seat of m.seats){
    const a=attacks[seat],b=positions[seat],frame=frames[seat]
    eq([a.b,b.b,a.control],[terminal(ref.one.data,seat),a.b,ref.link])
    const first=a.first?.offset??a.steps[0]?.trials.find(t=>t.live)?.offset??null
    const {eligible,use}=choose(ticket.weights.gate,first,frame)
    const live=a.steps.flatMap(t=>t.trials.filter(x=>x.live)).at(-1)
    const arm=live?.arm??(a.first?'single':null)
    const x=arm?verified(map(aim,j),r.ticket,m,seat,arm):ref
    eq([x.link,terminal(x.one.data,seat),divergence(ref.one.data,x.one.data,seat)],[a.link,a.end,first])
    const expected=frame?decide(ticket.weights.space,frame.e,frame.z)?.limit??0:0
    eq([frame?.limit??0,b.limit],[expected,expected])
    let y=ref
    if(expected){
      const p='p0-c0-x'
      y=verified(map(store,j),key,m,seat,p+4)
      if(expected===1&&y.link!==b.link)y=verified(map(store,j),key,m,seat,p+1)
      eq(divergence(ref.one.data,y.one.data,seat),frame.e.offset)
    }
    eq([y.link,terminal(y.one.data,seat)],[b.link,b.y])
    const pick=use?y:x
    if(eligible){
      const delta=+b.y.win-(+a.end.win)+.1*(+(a.end.win&&improves(a.end,b.y))-
        +(b.y.win&&improves(b.y,a.end)))
      labels.push({i:m.i,seat,v:feature(frame.e,frame.z,frame.limit),w:3/m.players,delta})
    }
    if(rt){
      const actual=game(rt,m,seat,player,ticket.weights)
      eq(digest(actual),digest(pick.one))
      eq(audit(rt,m,actual,seat),pick.receipt)
    }
    rows.push({seat,i:m.i,b:a.b,attack:a.end,space:b.y,first,position:frame?.e.offset??null,
      eligible,use,link:pick.link,y:terminal(pick.one.data,seat)})
  }
  return {rows,labels}
}

function update(rows,old={}){
  const t={seats:rows.length,control:0,attack:0,space:0,live:0,rescues:0,lost:0,
    better:0,worse:0,eligible:0,moved:0,changed:0}
  for(const {b,y,space,attack,eligible,use} of rows){
    t.control+=+b.win;t.attack+=+attack.win;t.space+=+space.win;t.live+=+y.win
    t.rescues+=+(!b.win&&y.win);t.lost+=+(b.win&&!y.win)
    t.better+=+(b.win&&improves(b,y));t.worse+=+(y.win&&improves(y,b))
    t.eligible+=+eligible;t.moved+=+use;t.changed+=+(b.hash!==y.hash)
  }
  for(const k of Object.keys(t))t[k]+=old[k]??0
  return t
}
function step(j,p,state,verify,rt){
  const dir=map(root,j),data=prepare(j,state,verify),{ticket}=data
  const {rows,labels}=observe(j,data,rt)
  save(dir,'rows',rows,verify);save(dir,'labels',labels,verify)
  state.history.push(...labels)
  if(state.history.length>4096)state.history.splice(0,state.history.length-4096)
  const gate=train(state.history)
  save(dir,'gate',gate,verify)
  state.total=update(rows,state.total)
  if(j>=p.screened)state.later=update(rows,state.later)
  const seal={j,chain:state.chain,aim:ticket.aim,move:ticket.move,ticket:digest(ticket),
    rows:digest(rows),labels:digest(labels),gate:digest(gate),total:state.total,later:state.later??null}
  save(root,'closed-'+j,seal,verify)
  state.chain=digest(seal);state.aim=ticket.aim;state.move=ticket.move
  return ticket.weights
}
const begin=p=>({aim:p.aim,move:p.move,chain:digest(p),history:[]})
// n completed training maps, before any action on the zero-based map n.
export function extract(n){
  const p=descriptor(),state=begin(p)
  assert.ok(Number.isSafeInteger(n)&&n>=0&&n<p.limit)
  save(root,'plan',p,true)
  for(let j=0;j<n;j++)step(j,p,state,true)
  return prepare(n,state,true).ticket.weights
}
export async function run(mode,n){
  const p=descriptor(),state=begin(p)
  assert.ok(['run','follow','verify','replay'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=p.limit)
  const verify=['verify','replay'].includes(mode),release=verify?()=>{}:lock(root)
  let rt
  try{
    save(root,'plan',p,verify)
    console.log(root)
    if(mode==='replay')rt=runtime()
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let j=0;j<n;j++){
      if(stop())return
      while(!existsSync(join(move,'closed-'+j+'.json'))){
        if(mode!=='follow')throw Error('Waiting for SEARCH '+j)
        if(stop())return
        await wait(30000)
      }
      step(j,p,state,verify||existsSync(join(root,'closed-'+j+'.json')),rt)
      console.log('closed',j,JSON.stringify(state.total))
    }
    if(n===p.limit)save(root,'summary',{chain:state.chain,total:state.total,later:state.later},verify)
  }finally{rt?.close();release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?setup().limit:1)))
}
