import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,save,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime,game,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {trial} from './mistvale-evolution-inlet-lance-panel.mjs'
import {life} from './mistvale-evolution-inlet-lance-osprey-trial.mjs'
import {batch,plan as school} from './mistvale-evolution-inlet-lance-osprey-burst-school.mjs'
import {fit} from './mistvale-evolution-inlet-lance-osprey-risk.mjs'
import {features} from './mistvale-evolution-inlet-lance-osprey-burst.mjs'
import {modes,risk} from './mistvale-evolution-inlet-lance-osprey-burst-live.mjs'
import {supply} from './mistvale-evolution-inlet-lance-osprey-supply.mjs'
import {preparation} from './mistvale-evolution-inlet-lance-osprey-match.mjs'
import {fresh,schedule,step} from './mistvale-evolution-inlet-lance-osprey-pool.mjs'
import {driver,arms,active} from './mistvale-evolution-inlet-lance-osprey-timing.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-osprey-timing-run.mjs')].sort())
export const root=join(home,'lance-osprey-timing',revision)
export const plan={revision,split:'search',from:120,limit:168,arms,
  rule:'Train once on [0,120). All seats of [120,168). Opening choice uses past paid wins only. On R4 to R8 either check at start or before end. Unused search credit carries forward.'}
export function inspect(rt,m,ref,net){
  const seats=m.seats.map(()=>({early:0,late:0,items:{}}))
  replay(rt.M,rt.mask,m,ref.data,(k,r,a,start)=>active(r)&&(start||a.kind==='end'),(v,a,i,k,r)=>{
    const probability=risk(rt.M,v,net)
    if(probability===null)return
    const atStart=!i||ref.data.trace[i-1][0]!==k||ref.data.trace[i-1][1]!==r
    for(const when of ['early','late']){
      if(when==='early'?!atStart:a.kind!=='end')continue
      seats[k][when]++
      for(const mode of modes){
        const arm=when+'-'+mode
        if(seats[k].items[arm])continue
        const p=supply(rt.M,v,mode)
        if(p)seats[k].items[arm]={...p,probability,r,i}
      }
    }
  })
  return seats
}
export function check(one,ref,seat,arm,t,p){
  const {i,r,actions,type,price,probability}=p,[when,mode]=arm.split('-')
  eq(one.data.trace.slice(0,i),ref.data.trace.slice(0,i))
  eq(t.y.hash,one.data.hash)
  assert.ok(t.off===null||t.off>=i)
  eq(ref.data.trace[i].slice(0,2),[seat,r])
  if(when==='early')assert.notDeepEqual(ref.data.trace[i-1]?.slice(0,2),[seat,r])
  else{
    eq(ref.data.trace[i][2].kind,'end')
    eq(one.data.trace[i+actions.length],ref.data.trace[i])
  }
  const events=one.orders[seat].filter(e=>e.stage==='command/osprey-supply')
  eq(events.length,actions.length)
  for(const [index,action] of actions.entries()){
    eq(events[index],{stage:'command/osprey-supply',round:r,mode,type,price,probability,index,action,offset:i+index})
    eq(one.data.trace[i+index],[seat,r,action])
  }
}
export function select(model,c){
  const score=r=>r?(r.diff-.2*Math.sqrt(r.flips))/(6+r.n):0
  let arm='keep',best=0
  for(const k of arms){
    const s=score(model.all?.[k])+score(model[c]?.[k])
    if(s>best){best=s;arm=k}
  }
  return arm
}
export function learn(model,rows,c,log){
  for(const {seat,k,complete} of log.receipts){
    if(!complete)continue
    const {b,ys}=rows[seat],y=ys[k],d=+y.win- +b.win
    for(const key of ['all',c]){
      const row=model[key]??={},a=row[k]??={n:0,diff:0,flips:0}
      a.n++;a.diff+=d;a.flips+=Math.abs(d)
    }
  }
}
function tally(total,row,selected,best){
  const {b,ys,scan,runs}=row
  total.seats++;total.base+=+b.win;total.games+=row.offers.length
  total.attainable+=+(!b.win&&Object.values(ys).some(t=>t.win))
  total.paid+=+(!b.win&&best.win)
  const early=modes.some(k=>scan.items['early-'+k]),late=modes.some(k=>scan.items['late-'+k])
  total.earlyOnly+=+(early&&!late);total.lateOnly+=+(late&&!early);total.both+=+(early&&late)
  for(const name of [...arms,'auto']){
    const k=name==='auto'?selected:name,y=ys[k]??b
    const a=total[name]??={wins:0,gain:0,lost:0,timeout:0,orders:0,price:0,saved:0,harmed:0}
    a.wins+=+y.win;a.gain+=+(!b.win&&y.win);a.lost+=+(b.win&&!y.win);a.timeout+=+y.timeout
    if(!runs[k])continue
    const {before,after}=runs[k]
    a.orders++;a.price+=scan.items[k].price
    a.saved+=+(before.lost&&!after.lost);a.harmed+=+(!before.lost&&after.lost)
  }
}
export function run(mode,n){
  const verify=mode==='verify'||mode==='replay'
  assert.ok((verify||mode==='run')&&Number.isInteger(n)&&n>plan.from&&n<=plan.limit)
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    eq(school.split,plan.split)
    const train=batch(0,plan.from,school.up)
    const net=fit(train.rows.map(t=>({x:features(t),y:t.y})))
    const header={plan,train:train.up,size:train.rows.length,net:digest(net)}
    save(root,'plan',header,verify);save(root,'net',net,verify)
    console.log(root,header.size,header.net)
    let chain=digest(header)
    const state=fresh(),model={},total={seats:0,base:0,games:0,attainable:0,paid:0,earlyOnly:0,lateOnly:0,both:0}
    for(let j=plan.from;j<n;j++){
      if(!verify&&existsSync(join(root,'STOP')))return
      const tag='closed-'+j,d=join(root,'map-'+j),done=existsSync(join(root,tag+'.json'))
      const src=source(j),{m,stamp}=src,ref=control(src),c=m.players+'/'+m.config.victory
      const arm=select(model,c)
      rt??=runtime()
      const seats=done&&!verify?get(d,'ticket').seats:inspect(rt,m,ref,net)
      const rows=src.rows.map(({seat,b})=>{
        const scan=seats[seat],offers=[]
        for(const k of arms){
          const t=scan.items[k]
          if(t)offers.push({k,i:t.i,f:{...preparation(m.players,m.config.victory,t.r,t),kind:k,phase:k.split('-')[0]}})
        }
        return {seat,b,scan,offers,runs:{},ys:{keep:b}}
      })
      const queue=schedule(state,rows,true)
      const ticket={chain,j,stamp,seats,model:digest(model),state:digest(state),arm,queue}
      save(d,'ticket',ticket,verify||done)
      const key=digest(ticket)
      for(const {seat,k} of queue){
        if(!verify&&existsSync(join(root,'STOP')))return
        const row=rows[seat],p=row.scan.items[k]
        if(!done)console.log('seat',j,seat,k,p.r,p.price)
        const t=trial(rt,d,key,m,ref,seat,k,driver,{arm:k,net},done&&!verify?'verify':mode)
        const {one}=verified(d,key,m,seat,k)
        eq(t.b,row.b);check(one,ref,seat,k,t,p)
        const before=life(m,ref.data,seat,p.i),after=life(m,one.data,seat,p.i)
        eq(before.id,after.id)
        row.ys[k]=t.y;row.runs[k]={link:t.link,before,after}
        if(!done)console.log('battle',j,seat,k,+before.lost,+after.lost,+t.b.win,+t.y.win,t.y.actions)
      }
      if(mode==='replay'&&j===n-1)for(const {seat,ys,b} of rows){
        const one=game(rt,m,seat,driver,{arm,net})
        eq([one.data.hash,audit(rt,m,one,seat).repairs],[(ys[arm]??b).hash,0])
      }
      const log=step(state,rows,'ranked')
      eq(log.queue,queue)
      for(const row of rows)tally(total,row,arm,log.best[row.seat])
      learn(model,rows,c,log)
      const item={chain,j,key,arm,rows,model,state,log,total}
      save(root,tag,item,done||verify)
      chain=digest(item)
      if(!done)console.log('closed',j,chain,total.seats,total.games,total.base,total.auto.wins,total.paid)
    }
    if(n===plan.limit)save(root,'summary',{chain,total,model},verify)
    console.log(n,JSON.stringify(total))
  }finally{rt?.close();unlock()}
}
if(import.meta.main)run(process.argv[2]?.slice(2),Number(process.argv[3]))
