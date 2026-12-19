// Reprice the paired trials without conditioning the on-board choice on
// their outcomes. Stream the first public opportunity once per seat. Only
// after every choice is fixed may this map's outcomes enter the fit.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,save,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {runtime,game,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {store,setup,control,inspect} from './mistvale-evolution-inlet-stance-play.mjs'
import {root as input} from './mistvale-evolution-inlet-stance-loop.mjs'
import {compareCells,enrich,estimate,decide,player} from './mistvale-evolution-inlet-stance-space.mjs'
import {offers,choices,dot,driver} from './mistvale-evolution-inlet-stance-policy.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {canonical} from './mistvale-evolution-inlet-stance-canonical.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-stance-space-train.mjs')].sort())
export const root=join(home,'stance-space',revision)
export function fit(history,bad){
  const heads=history.length?ridge(history,24,t=>t.labels):null
  const ranks=[false,true].map(win=>{
    const examples=history.filter(t=>t.win===win)
    return examples.length?ridge(examples,20,t=>[t.hit,Math.min(3,t.cost)]):null
  })
  return {model:{heads,margin:bad>=2?.045:0,penalty:bad>=2?2:1.25,mix:history.length/(history.length+40)},ranks}
}
function project(rt,ctx,model){
  const {m,ref}=ctx,frames=m.seats.map(()=>null)
  replay(rt.M,rt.mask,m,ref.one.data,(k,r,a)=>a.kind==='attack'&&!frames[k],(v,a,offset,k)=>{
    const e=offers(rt.M,v,a)
    if(!e)return
    const z=compareCells(rt.M,v,e)
    const pair=choices(e).slice(0,2).map(t=>enrich(t,z))
    const action=decide(model,e,z)
    frames[k]=canonical({e:{...e,offset},z,estimate:estimate(z),pair,limit:action?.limit??0})
  })
  return frames
}
// Check the altered shot after EVERY move. If a notification is missing,
// regenerate its exact originally requested intervention and compare.
export function shots(data,orders,seat){
  const edits=orders.filter(t=>t.stage==='command/stance')
  const fires=orders.filter(t=>t.stage==='command/stance-fire')
  for(const [i,z] of edits.entries()){
    const {offset,round,shot,prior}=z
    eq([shot.id,shot.target,shot.kind],[prior.id,prior.target,'attack'])
    if(prior.attack!==undefined)eq(shot.attack,prior.attack)
    eq(data.trace[offset],[seat,round,z.action])
    if(!fires[i]||fires[i].offset!==offset+1)return false
    eq(fires[i].action,shot)
    eq(data.trace[offset+1],[seat,round,shot])
  }
  eq(fires.length,edits.length)
  return true
}
export function order(ranks,b,pair){
  const w=ranks[+b.win]
  const score=t=>w?dot(t.v,w[0])-.08*dot(t.v,w[1]):0
  return score(pair[0])>score(pair[1])?[4,1]:[1,4]
}
export function paid(b,order,read){
  let left=2*b.actions,hit=null,paid=0
  for(const limit of order){
    if(!left)break
    const t=read(limit)
    const cost=Math.min(t.actions,left)
    paid+=cost;left-=cost
    if(cost<t.actions)break
    if(improves(b,t)){hit=limit;break}
  }
  return {hit,paid}
}
const result=(b,y)=>[+(!b.win&&y.win),+(b.win&&!y.win),+(b.win&&improves(b,y)),+(y.win&&improves(y,b))]

function score(rt,j,ctx,frames,weights,seal,mode){
  const {m,ref}=ctx,rows=[],labels=[]
  const dataDir=join(store,'map-'+j),trainDir=join(input,'map-'+j)
  const events=get(dataDir,'events'),origin=get(trainDir,'rows')
  const key=digest(get(dataDir,'ticket'))
  eq([digest(origin),digest(events),origin.map(t=>t.seat)],[seal.rows,seal.events,m.seats])
  for(const seat of m.seats){
    const frame=frames[seat],sample=origin[seat],b=terminal(ref.one.data,seat)
    eq([frame?.e??null,b,sample.control],[events[seat][0]??null,sample.b,ref.link])
    const r={seat,b,y:b,prior:sample.y,limit:frame?.limit??0,link:ref.link}
    let expected=ref
    if(frame){
      const ranked=order(weights.ranks,b,frame.pair)
      const seen={}
      for(const [i,c] of frame.pair.entries()){
        const t=sample.trials[i]
        eq([t.kind,t.position,t.index,t.limit,t.v],['pair',0,0,c.limit,c.v.slice(0,34)])
        const arm='p0-c0-x'+(t.alias?4:t.limit)
        eq(t.arm,arm)
        const item=verified(dataDir,key,m,seat,arm)
        const {one}=item
        eq([item.link,terminal(one.data,seat)],[t.link,t.y])
        eq(inspect(ref.one.data,one,seat,frame.e,t),t.edits)
        if(t.alias)eq([i,t.link,t.edits.length],[1,sample.trials[0].link,1])
        if(!shots(one.data,one.orders[seat],seat)){
          const again=game(rt,m,seat,build=>driver(build,null,{position:0,index:0,limit:c.limit}),null)
          eq(digest(again),digest(one))
        }
        if(mode==='verify'||mode==='replay')eq(audit(rt,m,one,seat),item.receipt)
        labels.push({v:c.v,labels:result(b,t.y),w:1.5/m.players,win:b.win,
          hit:+improves(b,t.y),cost:t.y.actions/b.actions})
        seen[c.limit]=t.y
        if(c.limit===frame.limit){
          expected=item;r.y=t.y;r.link=t.link
        }
      }
      r.single=seen[1];r.repeat=seen[4]
      r.ranked=paid(b,ranked,k=>seen[k])
      r.first=paid(b,[1,4],k=>seen[k])
    }
    if(mode==='replay'){
      const played=game(rt,m,seat,player,weights.model)
      eq(digest(played),digest(expected.one))
      eq(audit(rt,m,played,seat),expected.receipt)
    }
    rows.push(r)
  }
  return {rows,labels}
}

export function summary(rows,old={}){
  const r={seats:rows.length,active:0,eligible:0,base:0,prior:0,live:0,gain:0,loss:0,better:0,
    worse:0,found:0,missed:0,first:0,ranked:0,firstPaid:0,rankedPaid:0}
  for(const t of rows){
    const {b,y,single,repeat}=t
    r.base+=+b.win;r.live+=+y.win;r.prior+=+t.prior.win
    r.active+=+(t.limit>0)
    if(!single)continue
    r.eligible++
    const [gain,loss,better,worse]=result(b,y)
    r.gain+=gain;r.loss+=loss;r.better+=better;r.worse+=worse
    if(improves(b,single)||improves(b,repeat)){
      r.found++;r.missed+=+!improves(b,y)
    }
    for(const name of ['first','ranked']){
      r[name]+=+!!t[name].hit
      r[name+'Paid']+=t[name].paid
    }
  }
  for(const k in r)r[k]+=old[k]??0
  return r
}

export async function run(mode,n){
  const p=setup(),up=get(input,'plan')
  eq([up.split,up.input],['search',digest(p)])
  assert.ok(['run','follow','verify','replay'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=p.limit)
  const plan={revision,source:digest(up),split:'search',diagnostic:2,
    protocol:'Shoal. First stance opportunity. Compare no move, one, up to four. Historical diagnostic and later stream separate.'}
  const verify=mode==='verify'||mode==='replay'
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    let prev=p.source,source=plan.source,chain=digest(plan),total,later,bad=0
    const history=[],seen=new Set()
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let j=0;j<n;j++){
      if(stop())return
      while(!existsSync(join(input,'closed-'+j+'.json'))){
        if(mode!=='follow')throw Error('Missing stance trials '+j)
        if(stop())return
        await wait(30000)
      }
      const ctx=control(j,prev)
      const seal=get(input,'closed-'+j),dir=join(root,'map-'+j)
      eq([seal.j,seal.chain,seal.source],[j,source,ctx.source])
      assert.ok(!seen.has(ctx.m.config.seed)&&!seen.has(ctx.m.terrain))
      seen.add(ctx.m.config.seed);seen.add(ctx.m.terrain)
      const archived=existsSync(join(root,'closed-'+j+'.json'))
      if(verify)assert.ok(archived)
      const check=archived||verify,weights=fit(history,bad)
      const ticket={j,chain,source:digest(seal),weights,m:ctx.m}
      save(dir,'ticket',ticket,check)
      rt??=runtime()
      const frames=archived&&!verify?get(dir,'frames'):project(rt,ctx,weights.model)
      save(dir,'frames',frames,check)
      const {rows,labels}=score(rt,j,ctx,frames,weights,seal,mode)
      save(dir,'rows',rows,check)
      save(dir,'labels',labels,check)
      const now=summary(rows)
      total=summary(rows,total)
      if(j>=plan.diagnostic)later=summary(rows,later)
      if(now.active)bad=now.loss>now.gain?bad+1:0
      history.push(...labels)
      if(history.length>4096)history.splice(0,history.length-4096)
      const model=fit(history,bad)
      save(dir,'model',model,check)
      const item={j,chain,source:digest(seal),ticket:digest(ticket),frames:digest(frames),
        rows:digest(rows),labels:digest(labels),model:digest(model),total,later:later??null,bad}
      save(root,'closed-'+j,item,check)
      chain=digest(item);source=item.source;prev=ctx.source
      console.log('closed',j,JSON.stringify(total))
    }
    if(n===p.limit)save(root,'summary',{chain,total,later},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?setup().limit:1)))
}
