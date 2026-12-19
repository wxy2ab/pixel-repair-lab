// Search beyond economies that have not yet solved a particular seat.
// Freeze the ranker for the entire map. Inspect only complete SEARCH games.
import assert from 'node:assert/strict'
import {existsSync,statfsSync} from 'node:fs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version,compress} from './mistvale-evolution-jobs.mjs'
import {digest,get,home,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified,path} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runtime,release,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {opportunity} from './mistvale-evolution-inlet-rung-policy.mjs'
import {root as rung} from './mistvale-evolution-inlet-rung-loop.mjs'
import {root as market} from './mistvale-evolution-inlet-lance-pair-direct.mjs'
import {source,start,limit} from './mistvale-evolution-inlet-lance-control.mjs'
import {auditMarket} from './mistvale-evolution-inlet-lance-market-game.mjs'
import {branch} from './mistvale-evolution-inlet-lance-fork-game.mjs'
import {update} from './mistvale-evolution-inlet-lance-market-learn.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-lance-fork.mjs')].sort())
export const root=join(home,'lance-fork',revision)
const dot=(v,w)=>v.reduce((s,q,j)=>s+q*w[j],0)
export function setup(){
  const prior=get(market,'plan'),early=get(join(rung,'map-'+(start-1)),'ticket')
  eq([prior.split,prior.release,prior.start],['search',release,start])
  eq(get(rung,'closed-'+(start-1)).ticket,digest(early))
  const w=early.weights.rescue
  assert.ok(w.length===59&&w.every(Number.isFinite))
  return {revision,release,split:'search',parent:digest(prior),start,limit,prior:w,
    protocol:'Per unsolved seat, first tried non-identical economic plan in predicted order. Compare highest-scoring attack edit and a distinct execution. No live claims.'}
}
export function candidates(row,log,seen){
  const {seat,ranking}=row
  if(Object.values(seen).some(y=>y.win))return []
  const known=log.filter(t=>t.seat===seat&&t.off!==null)
  return ranking.map(t=>known.find(k=>k.arm===t.arm)).filter(Boolean)
}
export function shortlist(events,b,weights){
  const offers=events.flatMap(({round,prior,offset,options},position)=>options.map(({k,v,action})=>{
    const x=[...v,round/b.rounds,b.rounds/40,Math.min(2,b.losses/50),+b.timeout]
    assert.ok(x.length===weights.length&&x.every(Number.isFinite))
    return {round,position,prior,offset,k,action,x,score:dot(x,weights)}
  }))
  if(!offers.length)return []
  offers.sort((a,b)=>b.score-a.score)
  const top=offers[0]
  const other=offers.find(t=>t.k!==top.k&&t.position!==top.position&&Math.abs(t.round-top.round)>=2)??
    offers.find(t=>Math.abs(t.round-top.round)>=2)??offers[1]
  return other?[top,other]:[top]
}
function scan(rt,m,one,seat){
  const events=[]
  replay(rt.M,rt.mask,m,one.data,(k,r,a)=>k===seat&&a.kind==='attack',(v,a,offset)=>{
    const e=opportunity(rt.M,v,a,null,1)
    if(e)events.push({...e,offset})
  })
  return events
}
function fork(rt,m,file,key,parent,t,mode){
  const {seat,arm}=parent,label=arm+'-'+t.position+'-'+t.k
  const name=path(file,m,seat,label),fresh=!existsSync(name)
  const play=()=>branch(rt,m,seat,arm,{position:t.position,k:t.k})
  if(fresh){
    assert.ok(!['verify','replay'].includes(mode))
    const disk=statfsSync(file)
    assert.ok(disk.bavail*disk.bsize>=5*1024**3)
    const one=play(),receipt=auditMarket(rt,m,one,seat,arm)
    const request=digest([key,m.i,m.terrain,seat,label])
    compress(name,{one,receipt,request,link:digest([request,one,receipt])})
  }
  const {one,receipt,link}=verified(file,key,m,seat,label)
  if(!fresh)eq(auditMarket(rt,m,one,seat,arm),receipt)
  if(mode==='replay')eq(digest(play()),digest(one))
  eq(receipt.repairs,0)
  eq(one.market,parent.one.market)
  eq(divergence(parent.one.data,one.data,seat),t.offset)
  eq([parent.one.data.trace[t.offset],one.data.trace[t.offset]],[[seat,t.round,t.prior],[seat,t.round,t.action]])
  const changes=one.orders[seat].filter(e=>e.stage==='command/watchtower')
  eq(changes.map(e=>[e.offset,e.why,e.action]),[[t.offset,t.k,t.action]])
  const y=terminal(one.data,seat)
  if(fresh)console.log('attack',m.i,seat,arm,t.round,t.k,+y.win,y.rounds)
  return {label,link,y}
}
export async function run(mode,n=limit){
  assert.ok(['verify','run','follow','replay'].includes(mode)&&Number.isSafeInteger(n)&&n>start&&n<=limit)
  const verify=['verify','replay'].includes(mode)
  const plan=setup(),unlock=verify?()=>{}:lock(root)
  const model={w:plan.prior.slice(),C:plan.prior.map((_,i)=>plan.prior.map((_,j)=>i===j?1/36:0)),count:0}
  const stop=()=>!verify&&existsSync(join(root,'STOP'))
  let rt
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    rt=runtime()
    let chain=digest(plan),up=plan.parent
    const total={unsolved:0,edited:0,attempts:0,ranked:0,other:0,recovered:0,actions:0}
    for(let j=start;j<n;j++){
      const tag='closed-'+j
      if(stop())return
      while(!existsSync(join(market,tag+'.json'))){
        if(mode!=='follow')throw Error('Waiting for '+j)
        await wait(25000)
        if(stop())return
      }
      const s=get(market,tag),src=source(j),{m}=src
      eq([s.chain,s.stamp,s.j],[up,src.stamp,j])
      up=digest(s)
      const read=existsSync(join(root,tag+'.json'))||verify
      const rows=[]
      if(m.config.townLimits?.actions){
        const folder=join(market,'map-'+j),dir=join(root,'map-'+j)
        const old=get(folder,'rows'),ticket=get(folder,'ticket')
        eq([digest(old),digest(ticket),ticket.m],[s.data.rows,s.data.key,m])
        const proof={j,m,up,chain,weights:model.w.slice(),state:digest(model)}
        save(dir,'ticket',proof,read)
        for(const seat of m.seats){
          const menu=candidates(old.inputs[seat],old.log,old.seen[seat])
          if(Object.values(old.seen[seat]).some(y=>y.win))continue
          total.unsolved++
          const row={seat,checked:[],trials:[]}
          rows.push(row)
          for(const choice of menu){
            if(stop())return
            const {arm}=choice
            const {one,link}=verified(folder,s.data.key,m,seat,arm)
            eq([link,terminal(one.data,seat)],[choice.link,choice.y])
            const events=scan(rt,m,one,seat)
            const todo=shortlist(events,choice.y,model.w)
            row.checked.push({arm,link,events:digest(events),opportunities:events.length})
            if(!todo.length)continue
            total.edited++
            const p={key:digest(proof),seat,arm,link,todo}
            save(dir,'seat-'+seat,p,read)
            for(const t of todo){
              if(stop())return
              const trial=fork(rt,m,dir,digest(p),{one,seat,arm},t,read&&!verify?'verify':mode)
              row.trials.push({...t,...trial})
              total.attempts++;total.actions+=trial.y.actions
            }
            total.ranked+=+row.trials[0].y.win
            total.other+=+(row.trials[1]?.y.win??false)
            total.recovered+=+row.trials.some(t=>t.y.win)
            break
          }
        }
        for(const r of rows)for(const t of r.trials)update(model,t.x,+t.y.win,1)
        save(dir,'model',model,read)
      }else eq(s.data,null)
      const record={j,up,chain,rows,state:digest(model),total}
      save(root,tag,record,read)
      chain=digest(record)
      console.log('closed',j,JSON.stringify(total))
    }
    if(n===limit)save(root,'summary',{chain,total},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.slice(2),Number(process.argv[3]??limit))
}
