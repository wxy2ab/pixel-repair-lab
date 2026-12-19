// Extend the rotating all-arm Shoal panel after its original 96 maps.
// The earlier transfer subset is used for training and is not scored again.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {setPriority,constants} from 'node:os'
import {version,compress} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {source,control,limit} from './mistvale-evolution-inlet-lance-control.mjs'
import {root as pair} from './mistvale-evolution-inlet-lance-pair-direct.mjs'
import {marketGame,auditMarket} from './mistvale-evolution-inlet-lance-market-game.mjs'
import {runtime,audit,release,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {first} from './mistvale-evolution-inlet-shoal-board.mjs'
import {views} from './mistvale-evolution-inlet-shoal-window.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {rotate,common,paid,root as fill} from './mistvale-evolution-inlet-lance-harbor-fill.mjs'
import {menu} from './mistvale-evolution-inlet-lance-kestrel-policy.mjs'
import {weights,strong} from './mistvale-evolution-inlet-lance-kestrel-source.mjs'
import {root as relay} from './mistvale-evolution-inlet-lance-kestrel-relay.mjs'
import {prepare,opening,close} from './mistvale-evolution-inlet-lance-kestrel-choice.mjs'
import {create,admit,order,tally,update} from './mistvale-evolution-inlet-lance-kestrel-trust.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-kestrel-transfer.mjs')].sort())
export const root=join(home,'lance-kestrel-transfer',revision)
const sealed=(d,j)=>existsSync(join(d,'closed-'+j+'.json'))
const dir=(d,j)=>join(d,'map-'+j)
function trial(rt,m,seat,arm,file,key,readonly){
  const dest=path(file,m,seat,arm),fresh=!existsSync(dest)
  if(fresh){
    assert.ok(!readonly,'Missing paid game '+dest)
    const disk=statfsSync(file)
    assert.ok(disk.bavail*disk.bsize>=5*1024**3,'Insufficient space for SEARCH trials')
    const one=marketGame(rt,m,seat,arm),receipt=auditMarket(rt,m,one,seat,arm)
    const request=digest([key,m.i,m.terrain,seat,arm])
    compress(dest,{request,one,receipt,link:digest([request,one,receipt])})
  }
  const item=verified(file,key,m,seat,arm)
  if(!fresh)eq(auditMarket(rt,m,item.one,seat,arm),item.receipt)
  eq(item.receipt.repairs,0)
  return item
}

function start(policy,map,state,v,b){
  const ctx=prepare(map,v),method=policy.active[v.c.n],a=opening(policy,v,ctx,method)
  return {method,first:a,accept:admit(state,v.c,v.incumbent,a),
    queue:order(state,v.c,b,v.incumbent,ctx.pred,a)}
}
function train(policy,map){
  const s=create()
  for(const {view:v,results:ys} of strong()){
    const p=start(policy,map,s,v,ys[v.incumbent])
    update(s,v.c,v.incumbent,p.first,close(policy,v,p.first,p.method),ys,p.queue)
  }
  return s
}
function panel(rt,u,src,seat,ticket,verify,stop){
  const {j}=u,{m}=src,file=dir(root,j),parent=dir(pair,j)
  const t=get(parent,'ticket'),rows=get(parent,'rows')
  eq([digest(t),digest(rows),t.m,t.stamp,t.chain],[u.data.key,u.data.rows,m,src.stamp,u.chain])
  const ref=control(src),r=src.rows[seat],{c,x,incumbent}=t.views[seat]
  eq([audit(rt,m,ref).repairs,scene(m.config,seat),pick(rt.weights,c),ref.openings[seat]],[0,c,incumbent,incumbent])
  const entry=first(rt.M,rt.mask,m,ref.data).get(seat)
  eq(t.views[seat],{c,incumbent,...entry})
  const reuse=paid(true,rows,seat,incumbent,r),key=digest(ticket),games={},proof={},ys={}
  for(const a of [incumbent,...ticket.queue]){
    if(stop())return
    let data,link,origin
    if(a===incumbent){data=ref.data;link=r.control;origin='control'}
    else{
      const old=reuse[a],q=old?trial(rt,m,seat,a,parent,u.data.key,true):trial(rt,m,seat,a,file,key,verify)
      eq(q.one.market,{seat,c,x,arm:a,incumbent})
      data=q.one.data;link=q.link;origin=old?'prior':'fresh'
    }
    const off=divergence(ref.data,data,seat),y=terminal(data,seat)
    if(reuse[a])eq(reuse[a],{arm:a,y,link,off})
    games[a]=data;ys[a]=y;proof[a]={origin,link,off}
  }
  const w=views(rt.M,rt.mask,m,games.base,[seat],[5]).get(seat+'/5')
  const {point,now}=common(games,seat,entry,w)
  return {view:{c,x,incumbent,now},point,ys,proof}
}

export async function run(mode,n){
  const verify=mode==='verify'
  assert.ok(['follow','run','verify'].includes(mode)&&Number.isInteger(n)&&n>96&&n<=limit)
  const old=get(fill,'summary'),controlPlan=get(pair,'plan'),policy=get(relay,'policy-10'),map=weights()
  eq([controlPlan.release,controlPlan.split,get(fill,'plan').pair,digest(policy)],
    [release,'search',digest(controlPlan),'ebb3ec1e4fb82aa68f210f92c062836b100887d1936c571f015abcaff5280018'])
  const state=train(policy,map)
  const plan={revision,split:'search',release,prior:digest(old),parent:digest(controlPlan),player:digest(policy),
    warm:digest(state),start:96,limit,rule:'Continuation of Shoal rotation. Receipt reuse plus fresh completions. All five branches charged offline. Choose before updating; strict improvement diagnostic with two parent budgets.'}
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    let chain=digest(plan),up=digest(get(pair,'closed-95')),counts=old.counts
    const totals={seats:0,keep:0,direct:0,auto:0,accepted:0,fresh:0,reused:0,fixed:0,learned:0,orders:0}
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let j=96;j<n;j++){
      if(stop())return
      const done=sealed(root,j),readonly=done||verify
      if(verify)assert.ok(done)
      while(!sealed(pair,j)){
        if(readonly||mode!=='follow')throw Error('Unsealed parent '+j)
        await wait(40000)
        if(stop())return
      }
      const u=get(pair,'closed-'+j),src=source(j),{m,stamp}=src
      eq([u.j,u.chain,u.stamp,!!u.data],[j,up,stamp,!!m.config.townLimits?.actions])
      up=digest(u)
      const r=rotate(counts,m),seat=r.seat
      counts=r.counts
      let result=null
      if(seat!==null){
        const d=dir(root,j),t=get(dir(pair,j),'ticket'),v=t.views[seat]
        eq([digest(t),t.m],[u.data.key,m])
        const b=src.rows[seat].b,p=start(policy,map,state,v,b)
        const ticket={chain,j,stamp,up,seat,policy:digest(state),...p}
        save(d,'ticket',ticket,readonly)
        let q
        if(done&&!verify)q=get(d,'panel')
        else{
          rt??=runtime()
          q=panel(rt,u,src,seat,ticket,readonly,stop)
          if(!q)return
        }
        save(d,'panel',q,readonly)
        const {view,ys,proof}=q
        eq([view.c,view.x,view.incumbent,ys[v.incumbent]],[v.c,v.x,v.incumbent,b])
        const arm=close(policy,view,p.first,p.method),score=tally(state,view,p.first,arm,ys,p.queue)
        eq(score.accept,p.accept)
        update(state,v.c,v.incumbent,p.first,arm,ys,p.queue)
        const fresh=menu.filter(a=>proof[a].origin==='fresh')
        totals.seats++;totals.keep+=+b.win;totals.direct+=+score.trial.win;totals.auto+=+score.selected.win
        totals.accepted+=+(score.accept&&arm!==v.incumbent)
        totals.fresh+=fresh.length;totals.reused+=4-fresh.length
        totals.orders+=fresh.reduce((s,a)=>s+ys[a].actions,0)
        for(const k of ['fixed','learned'])totals[k]+=+(score.attempts[k].hits>0)
        result={ticket:digest(ticket),panel:digest(q),prior:v.incumbent,b,first:p.first,arm,...score}
        if(!done)console.log(j,seat,p.first,arm,JSON.stringify(totals))
        save(d,'model',state,readonly)
      }
      const item={chain,j,up,stamp,counts,result,seat,model:digest(state),totals}
      save(root,'closed-'+j,item,readonly)
      chain=digest(item)
    }
    if(n===limit)save(root,'summary',{chain,totals,counts,policy:digest(state)},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  await run(process.argv[2]?.slice(2),Number(process.argv[3]??limit))
}
