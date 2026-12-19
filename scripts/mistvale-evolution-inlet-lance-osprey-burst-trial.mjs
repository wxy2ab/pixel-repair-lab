// Fixed SEARCH cohort. A manifest is written for the entire map before
// unrolling any alternative. No selection by death, winner or local outcome.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,save,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime,game,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {trial} from './mistvale-evolution-inlet-lance-panel.mjs'
import {life} from './mistvale-evolution-inlet-lance-osprey-trial.mjs'
import {spend} from './mistvale-evolution-inlet-lance-osprey-train.mjs'
import {driver,modes} from './mistvale-evolution-inlet-lance-osprey-burst-live.mjs'
import * as school from './mistvale-evolution-inlet-lance-osprey-burst-school.mjs'
import * as scan from './mistvale-evolution-inlet-lance-osprey-burst-scan.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-osprey-burst-trial.mjs')].sort())
export const root=join(home,'lance-osprey-burst-trial',revision)
export const plan={revision,split:'search',from:scan.plan.from,through:120,scan:digest(scan.plan),
  rule:'One chain per game at first affordable warning. Commit by public lobby before replay. Separate live and retrospective results, max twice control length for learning.'}
export const sealed=j=>existsSync(join(root,'closed-'+j+'.json'))
export function check(one,ref,seat,mode,t,offer){
  const {i,r,actions,type,price,probability}=offer
  eq([t.off,one.data.hash],[i,t.y.hash])
  eq(one.data.trace.slice(0,i),ref.data.trace.slice(0,i))
  eq(ref.data.trace[i],[seat,r,{kind:'end'}])
  const events=one.orders[seat].filter(e=>e.stage==='command/osprey-supply')
  eq(events.length,actions.length)
  for(const [index,action] of actions.entries()){
    const offset=i+index
    eq(events[index],{stage:'command/osprey-supply',round:r,mode,type,price,probability,index,action,offset})
    eq(one.data.trace[offset],[seat,r,action])
  }
  eq(one.data.trace[i+actions.length],ref.data.trace[i])
}
// A seat chooses a policy at the opening. Only the offline scheduler
// knows whether a specific policy ever fired on the baseline trajectory.
export function choose(table,c){
  let arm='keep',best=0
  for(const k of ['mist','vigor']){
    const s=table[c]?.[k],g=table.all?.[k]
    const mean=r=>r?(r.diff-.25*Math.sqrt(r.flips))/(r.n+6):0
    const z=mean(s)+mean(g)+(k==='mist'?.012:.008)
    if(z>best){arm=k;best=z}
  }
  return arm
}
export function learn(table,c,rows){
  for(const {paid,b,ys} of rows)for(const {k,complete} of paid.paid){
    if(!complete)continue
    const y=ys[k],diff=+y.win- +b.win
    for(const id of ['all',c]){
      const row=table[id]??={},a=row[k]??={diff:0,flips:0,n:0}
      a.n++;a.diff+=diff-.1*(+y.timeout- +b.timeout);a.flips+=Math.abs(diff)
    }
  }
}
function tally(total,arm,{b,offers,ys,paid,runs}){
  total.seats++;total.base+=+b.win;total.games+=Object.keys(offers).length
  total.paidFlips+=+(!b.win&&paid.win);total.cost+=paid.spent
  total.attainable+=+(!b.win&&Object.values(ys).some(y=>y.win))
  for(const name of [...modes,'auto']){
    const k=name==='auto'?arm:name,y=ys[k]??b
    const x=total[name]??={wins:0,edit:0,price:0,saved:0,harmed:0,gain:0,lost:0,timeout:0}
    x.wins+=+y.win;x.gain+=+(!b.win&&y.win);x.lost+=+(b.win&&!y.win);x.timeout+=+y.timeout
    if(!offers[k])continue
    const {before,after}=runs[k]
    x.edit++;x.price+=offers[k].price
    x.saved+=+(before.lost&&!after.lost);x.harmed+=+(!before.lost&&after.lost)
  }
}
export function run(mode,n){
  const verify=mode==='verify'||mode==='replay'
  assert.ok((verify||mode==='run')&&Number.isInteger(n)&&n>plan.from&&n<=plan.through&&scan.sealed(n-1))
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const model=school.build(),{net}=model
    eq([get(school.root,'model'),get(scan.root,'plan'),scan.plan.split],[model,scan.plan,plan.split])
    save(root,'plan',plan,verify);console.log(root)
    let chain=digest(plan),up=plan.scan
    const table={},total={seats:0,base:0,games:0,paidFlips:0,cost:0,attainable:0}
    for(let j=plan.from;j<n;j++){
      if(!verify&&existsSync(join(root,'STOP')))return
      const tag='closed-'+j,done=sealed(j),readonly=verify||done,d=join(root,'map-'+j)
      if(verify)assert.ok(done)
      const src=source(j),{m,stamp}=src,s=get(scan.root,tag)
      eq([s.j,s.chain,s.stamp,s.model],[j,up,stamp,digest(model)])
      up=digest(s)
      const c=m.players+'/'+m.config.victory,arm=choose(table,c)
      const order=arm==='mist'?['mist','vigor']:modes
      const ticket={j,chain,up,stamp,table:digest(table),arm,c,order},key=digest(ticket)
      save(d,'ticket',ticket,readonly)
      const rows=[]
      let ref
      for(const {b,seat} of src.rows){
        const offers=s.result.seats[seat],ys={keep:b},runs={}
        const queue=order.filter(k=>offers[k])
        for(const k of queue){
          rt??=runtime();ref??=control(src)
          const p=offers[k]
          if(!done)console.log('seat',j,seat,k,p.r,p.type,p.price)
          const t=trial(rt,d,key,m,ref,seat,k,driver,{mode:k,net},done&&!verify?'verify':mode)
          eq(t.b,b)
          const {one}=verified(d,key,m,seat,k)
          check(one,ref,seat,k,t,p)
          const before=life(m,ref.data,seat,t.off),after=life(m,one.data,seat,t.off)
          eq(before.id,after.id)
          runs[k]={link:t.link,before,after}
          ys[k]=t.y
          if(!done)console.log('battle',j,seat,k,+before.lost,+after.lost,+b.win,+t.y.win,t.y.actions)
        }
        if(mode==='replay'&&j===n-1&&arm!=='keep'){
          rt??=runtime()
          const one=game(rt,m,seat,driver,{mode:arm,net})
          eq([one.data.hash,audit(rt,m,one,seat).repairs],[(ys[arm]??b).hash,0])
        }
        const row={seat,b,offers,ys,runs,paid:spend(b,ys,queue)}
        rows.push(row);tally(total,arm,row)
      }
      learn(table,c,rows)
      const item={j,key,chain,up,rows,table,total}
      save(root,tag,item,readonly)
      chain=digest(item)
      if(!done)console.log('closed',j,chain,total.seats,total.games,total.base,total.auto.wins,total.attainable)
    }
    if(n===plan.through)save(root,'summary',{chain,total,table},verify)
    console.log(n,JSON.stringify(total))
  }finally{rt?.close();unlock()}
}
if(import.meta.main)run(process.argv[2]?.slice(2),Number(process.argv[3]))
