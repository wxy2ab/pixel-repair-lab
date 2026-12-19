// Escalate only after the full standard portfolio has failed. These
// intentionally selected cases teach search ordering, never live gain.
import assert from 'node:assert/strict'
import {join,basename} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {setPriority,constants} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as origin} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {initial,read} from './mistvale-evolution-inlet-ladder-source.mjs'
import {root as trials,series} from './mistvale-evolution-inlet-refuge-retry.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {options as variants,hunt as wing} from './mistvale-evolution-inlet-scout-hunt.mjs'
import {root as preceding} from './mistvale-evolution-inlet-scout-lab.mjs'
import {names} from './mistvale-evolution-inlet-scout-live.mjs'
const revision=version([...sources('mistvale-evolution-inlet-scout-relay.mjs')].sort())
export const root=join(home,'scout-relay',revision)
const eq=assert.deepEqual
export const failed=r=>!r.b.win&&names.every(k=>!r.arms[k].y.win)
export function order(history,r){
  const {n,v}=r
  const rank=t=>{
    const index=variants.indexOf(t)
    let hit=1-index*.012,price=4
    for(const z of history){
      const w=(z.n===n?1:.5)*(z.fog===!!v?.[5]?1:.65)
      const q=variants.find(t=>t.name===z.name)
      const m=q.name===t.name?1:q.role===t.role?.3:q.rank===t.rank?.12:0
      hit+=m*w*Number(z.y.win)
      price+=m*w*Math.min(3,z.y.actions/z.base)
    }
    return hit/price
  }
  return variants.filter(t=>t.rank<n-1).sort((a,b)=>rank(b)-rank(a))
}
export function stats(rows){
  const games=rows.flatMap(r=>r.games)
  return {attempts:games.length,seats:rows.length,actions:games.reduce((s,t)=>s+t.y.actions,0),
    restored:rows.filter(r=>r.best).length,polished:rows.filter(r=>r.refined).length,
    open:rows.filter(r=>!r.best).map(r=>[r.i,r.seat])}
}
export async function run(mode,n=360){
  const verify=mode==='verify'||mode==='replay'
  assert.ok(['run','follow','verify','replay'].includes(mode)&&Number.isSafeInteger(n)&&n>=1&&n<=360)
  const parent=get(trials,'plan')
  eq([parent.revision,parent.split,parent.order],[basename(trials),'search',series(360)])
  const plan={revision,split:'search',parent:digest(parent),preceding:digest(get(preceding,'plan')),variants,limit:360,
    rule:'Renew targeting and roles after exhausting flanking and escort variants. Freeze a page of 72, then each new map. One attempt per open seat per pass. After conversion allow two further attempts to improve the win. No live labels.'}
  const unlock=verify?()=>{}:lock(root)
  let undo,mask
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    const all=[],history=[],seen=new Set()
    let chain=digest(plan),prev=plan.parent
    for(let begin=0;begin<n;){
      const end=begin===0?72:begin+1
      if(end>n)throw Error('Initial page requires 72 maps')
      while(!existsSync(join(preceding,'closed-'+begin+'.json'))){
        if(stop())return
        if(mode!=='follow')throw Error('Incomplete page '+end)
        await wait(25000)
      }
      if(stop())return
      const d=join(root,'page-'+begin),file='closed-'+begin
      const skip=!verify&&existsSync(join(root,file+'.json'))
      const firstPass=get(preceding,'closed-'+begin),old=get(join(preceding,'page-'+begin),'rows')
      eq([firstPass.begin,firstPass.end,firstPass.rows],[begin,end,digest(old)])
      const jobs=[],base=new Map()
      for(let k=begin;k<end;k++){
        const seal=get(trials,'closed-'+k),{j}=seal
        eq([seal.k,j,seal.chain],[k,parent.order[k],prev])
        prev=digest(seal)
        if(!seal.key)continue
        const p=join(trials,'map-'+j),t=get(p,'ticket'),rows=get(p,'rows'),{m}=t
        eq([t.j,t.k,digest(t),digest(rows),rows.map(r=>r.seat)],[j,k,seal.key,seal.rows,m.seats])
        assert.ok(m.config.seed>0&&m.config.seed<0x80000000&&!seen.has(m.terrain))
        seen.add(m.terrain)
        if(!rows.some(failed))continue
        const s=read(j,j?digest(get(origin,'closed-'+(j-1))):initial())
        eq(s.m,m)
        base.set(j,s.ref.one.data)
        for(const r of rows.filter(failed)){
          eq(r.b,s.rows[r.seat].b)
          const attempt=old.find(t=>t.i===m.i&&t.seat===r.seat)
          assert.ok(attempt?.games.length)
          if(!attempt.best)jobs.push({j,m,seat:r.seat,b:r.b,order:order(history,r)})
        }
      }
      eq(firstPass.prev,prev)
      const t={chain,prev,begin,end,jobs,firstPass:digest(firstPass)},key=digest(t)
      save(d,'ticket',t,skip||verify)
      const results=jobs.map(q=>({i:q.m.i,seat:q.seat,best:null,games:[],refined:false}))
      for(let pos=0;pos<variants.length;pos++)for(const [idx,job] of jobs.entries()){
        if(stop())return
        const out=results[idx],{m,seat,j}=job,spec=job.order[pos]
        if(!spec||out.best&&pos>out.first+2)continue
        const {name}=spec,path=join(d,'map-'+j),part='trial-'+seat+'-'+pos
        if(skip){
          const z=get(path,part)
          eq([z.name,z.seat,z.i,z.key],[name,seat,m.i,key])
          out.games.push(z)
        }else{
          if(!verify)assert.ok(statfsSync(root).bavail*statfsSync(root).bsize>5*1024**3)
          const driver=wing(spec),q=runOne(M,mask,m,seat,name,path,key,driver,verify,mode==='replay')
          const {data,orders}=q.one,y=terminal(data,seat),b=base.get(j),events=orders[seat]
          eq([data.combat,data.terrain,q.receipt.repairs],[b.combat,b.terrain,0])
          if(!events.length)eq(data,b)
          else{
            const off=events[0].offset
            eq(data.trace.slice(0,off),b.trace.slice(0,off))
            for(const e of events)eq(data.trace[e.offset],[seat,e.round,e.action])
          }
          if(y.win&&!verify)eq(digest(game(M,mask,m,seat,driver)),digest(q.one))
          const z={key,i:m.i,n:m.players,seat,name,fog:m.config.fog==='off',link:q.link,
            base:job.b.actions,y,commands:events.length,shots:events.filter(e=>e.why==='strike')}
          save(path,part,z,verify)
          out.games.push(z)
          console.log('trial',m.i,seat,pos,name,+y.win,y.rounds,y.losses,events.length)
        }
        const z=out.games.at(-1)
        if(z.y.win&&!out.best){out.first=pos;out.best=z}
        else if(out.best&&improves(out.best.y,z.y)){out.best=z;out.refined=true}
      }
      all.push(...results);history.push(...results.flatMap(t=>t.games))
      save(d,'rows',results,skip||verify)
      const seal={chain,key,prev,begin,end,rows:digest(results),stats:stats(all)}
      save(root,file,seal,skip||verify);chain=digest(seal)
      begin=end
      if(jobs.length)console.log('page',begin,JSON.stringify(seal.stats))
    }
    if(n===plan.limit)save(root,'summary',{chain,stats:stats(all)},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
