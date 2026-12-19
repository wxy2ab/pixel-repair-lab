import assert from 'node:assert/strict'
import {join} from 'node:path'
import {statfsSync,existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,save,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as source} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {has,initial,read} from './mistvale-evolution-inlet-ladder-source.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {player} from './mistvale-evolution-inlet-refuge-counter.mjs'
import {root as earlier} from './mistvale-evolution-inlet-refuge-run.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {defense,vector,select as decide,controller} from './mistvale-evolution-inlet-refuge-all-live.mjs'
import {fit as train,queue,summary} from './mistvale-evolution-inlet-refuge-all-learn.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-refuge-all.mjs')].sort())
export const root=join(home,'refuge-all',revision)
const eq=assert.deepEqual
function trial(M,mask,t,dir,ref,job,verify,again){
  const {m}=t,{seat,order,live}=job,key=digest(t),arms={}
  const prev=join(earlier,'map-'+t.j),previous=get(prev,'rows'),proof=get(earlier,'closed-'+t.j)
  eq([proof.link,proof.source,proof.rows,digest(proof),previous[seat].b],
    [digest(get(prev,'ticket')),t.base,digest(previous),t.defense,job.b])
  for(const name of order){
    if(defense.includes(name)){
      const q=verified(prev,proof.link,m,seat,name),prior=previous[seat].arms[name]
      eq([q.link,terminal(q.one.data,seat),q.receipt.repairs,q.one.data.combat],[prior.link,prior.y,0,ref.combat])
      arms[name]=prior
      continue
    }
    const q=runOne(M,mask,m,seat,name,dir,key,player(name),verify,again)
    const data=q.one.data,commands=q.one.orders[seat],y=terminal(data,seat)
    eq([q.receipt.repairs,data.combat,data.terrain],[0,ref.combat,m.terrain])
    if(!commands.length)eq(data,ref)
    else{
      const offset=commands[0].offset
      eq(data.trace.slice(0,offset),ref.trace.slice(0,offset))
      for(const p of commands){
        assert.ok(p.round>=4&&p.round<=6&&p.style===name)
        eq(data.trace[p.offset],[seat,p.round,p.action])
      }
    }
    if(!verify&&improves(job.b,y))eq(digest(game(M,mask,m,seat,player(name))),digest(q.one))
    arms[name]={y,link:q.link,count:commands.length,first:commands[0]??null}
    if(!verify)console.log('arm',m.i,seat,name,commands.length,+job.b.win,+y.win,y.rounds,y.losses)
  }
  // A fresh live decision on this board must reproduce the exact trajectory
  // of the arm chosen before we ran the alternatives.
  if(live!=='base'||again){
    const one=game(M,mask,m,seat,controller(t.model))
    eq(terminal(one.data,seat),live==='base'?job.b:arms[live].y)
  }
  return {i:m.i,n:m.players,...job,arms}
}
export async function run(mode,n){
  const verify=['verify','replay'].includes(mode)
  const plan={revision,split:'search',source:initial(),limit:360,unseen:72,
    rule:'All seats of every open leader SEARCH board. Rotate vs V13.12. Select live on round four. Learn after every complete map. Compare three assault and three defense plans. Prior outcomes enter search ordering only.'}
  n??=plan.limit
  assert.ok(['run','verify','replay','follow'].includes(mode)&&Number.isInteger(n)&&n>0&&n<=plan.limit)
  const unlock=verify?()=>{}:lock(root)
  let undo,mask
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=digest(plan),prev=plan.source
    const history=[],later=[],seen=new Set(),stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let j=0;j<n;j++){
      while(!has(j)||!existsSync(join(earlier,'closed-'+j+'.json'))){
        if(stop())return
        if(mode!=='follow')throw Error('Missing source map '+j)
        await wait(30000)
      }
      if(stop())return
      const base=get(source,'closed-'+j),header=get(join(source,'map-'+j),'ticket')
      eq([base.j,base.chain,base.ticket],[j,prev,digest(header)])
      const {m}=header
      assert.ok(!seen.has(m.terrain)&&m.config.seed>0&&m.config.seed<0x80000000)
      seen.add(m.terrain)
      const dir=join(root,'map-'+j),file='closed-'+j,closed=existsSync(join(root,file+'.json'))
      if(verify)assert.ok(closed)
      let link=null
      const rows=[]
      if(m.config.victory==='leaders'&&!m.config.townLimits?.actions){
        const s=read(j,prev),ref=s.ref.one.data,model=train(history.slice(-768))
        const views=m.seats.map(()=>null)
        replay(M,mask,m,ref,(_seat,r,a,start)=>r===4&&start,(v,_a,_off,seat)=>{
          views[seat]=vector(M,v)??null
          return views.every(Boolean)
        })
        const jobs=s.rows.map(({seat,b})=>({seat,b,v:views[seat],
          live:decide(model,views[seat]),order:queue(model,views[seat],b)}))
        const ticket={j,m,jobs,model,chain,base:digest(base),defense:digest(get(earlier,'closed-'+j))}
        link=digest(ticket)
        save(dir,'ticket',ticket,verify||closed)
        for(const job of jobs){
          if(stop())return
          const fs=statfsSync(root)
          if(!verify)assert.ok(fs.bavail*fs.bsize>=5*1024**3)
          const part='seat-'+job.seat
          const row=!verify&&closed?get(dir,part):trial(M,mask,ticket,dir,ref,job,verify,mode==='replay')
          save(dir,part,row,verify||closed)
          rows.push(row)
        }
        history.push(...rows)
        if(j>=plan.unseen)later.push(...rows)
        save(dir,'rows',rows,verify||closed)
      }
      prev=digest(base)
      const seal={j,chain,source:prev,link,rows:digest(rows),stats:summary(history),later:summary(later)}
      save(root,file,seal,verify||closed)
      chain=digest(seal)
      if(rows.length)console.log('closed',j,JSON.stringify(seal.stats))
    }
    if(n===plan.limit)save(root,'summary',{chain,stats:summary(history),later:summary(later),model:train(history)},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
