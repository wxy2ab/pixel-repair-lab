// Record all protected pre-action views through round 18, then use real
// later hostile attack orders solely as supervision. Store opponents in
// relative side order and count misses too. Never label a neutral guard.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {home,get,grid,stage,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {inspect} from './mistvale-evolution-inlet-tide-board.mjs'

const revision=version([...sources('mistvale-evolution-inlet-tide-archive.mjs')])
export const root=join(home,'tide-archive',revision)
const eq=assert.deepEqual
export function capture(M,mask,map,data,until=18){
  const g=open(map.config),events=[],views=[],seen=new Set(),n=map.players
  let activation=''
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),data.repairs],[data.combat,map.terrain,[]])
    for(const [offset,[seat,r,a]] of data.trace.entries()){
      if(r>until+5)break
      eq([g.side,g.s.round],[seat,r])
      if(activation!==seat+'/'+r){
        activation=seat+'/'+r
        if(!g.s.units.some(t=>!t.side&&t.hp>0&&t.type==='leader'))g.remnantTurns[seat]++
      }
      if(r<=until&&!seen.has(seat+'/'+r)){
        seen.add(seat+'/'+r)
        const view=g.view()
        view.config.seed=0
        const x=mask.wrap(v=>({next:()=>inspect(M,v)}))(view).next(view)
        if(x)views.push({offset,seat,x})
      }
      if(a.kind==='attack'){
        const src=g.s.units.find(u=>u.id===a.id),dst=g.s.units.find(u=>u.id===a.target)
        if(src&&!src.side&&dst?.side&&!dst.guard&&!dst.z&&!src.z){
          events.push({offset,r,from:seat,to:(seat+dst.side)%n,at:dst.y*M.mapOf(g.s).w+dst.x,lord:+(dst.type==='leader')})
        }
      }
      assert.ok(g.act(a))
    }
    if(g.s.phase!=='playing')eq(g.result(),data.result)
    return {views,events}
  }finally{g.dispose()}
}
// Five successive opposing activations, ending just before the fifth
// subsequent activation of the observed player. Ignore all prior orders.
export function labels(t,events){
  const {seat,x:{groups,round}}=t,n=groups.length
  const ys=groups.slice(1).map(()=>({hits:0,other:0,out:0,lord:0,first:null}))
  for(const e of events){
    if(e.offset<t.offset||e.r>round+5||e.r===round+5&&e.from>=seat)continue
    if(e.from===seat){ys[(e.to-seat+n)%n-1].out++;continue}
    const z=ys[(e.from-seat+n)%n-1]
    if(e.to!==seat){z.other++;continue}
    z.hits++;z.lord+=e.lord
    z.first??={at:e.at,turn:e.r-round+ +(e.from>seat)}
  }
  return ys
}
function generate(index,M,mask){
  const {data,stamp,maps}=stage(index),dir=join(grid,String(index),stamp.grid)
  const current={plan:get(dir,'plan'),rows:get(dir,'rows'),grid:stamp.grid,dir}
  const batch=[]
  for(const [i,seats] of Map.groupBy(data,r=>r.i)){
    const map=maps.get(i),j=current.rows.findIndex(u=>u.i===i)
    const {one,link}=artifact(current,j,'base')
    for(const r of seats)eq(terminal(one.data,r.seat),r.results.base)
    const {views,events}=capture(M,mask,map,one.data)
    for(const r of seats)for(const round of [1,5])assert.ok(views.some(t=>t.seat===r.seat&&t.x.round===round))
    for(const t of views)eq([t.x.groups.length,t.x.leaders],[map.players,+(map.config.victory==='leaders')])
    batch.push({i,terrain:map.terrain,link,views,events})
  }
  eq(batch.length,24)
  return {revision,index,stamp:stamp.grid,batch}
}
export function read(index){
  const r=packed(join(root,index+'.json.gz')),p=get(root,'batch-'+index)
  eq([r.index,r.revision,digest(r),p.index],[index,revision,p.key,index])
  return r.batch
}
export function run(last,verify,part=-1){
  assert.ok(Number.isInteger(last)&&last>=184&&last<=210)
  const release=verify?()=>{}:lock(part===-1?root:join(root,'part-'+part))
  let mask,undo
  try{
    const plan={revision,split:'search',source:'grid-base-limited',train:[184,200],cal:[201,204],test:[205,210],
      window:[1,18],steps:5,labels:'hostile standard attacks on living ground troops'}
    if(part===-1)save(root,'plan',plan,verify)
    else save(root,'plan-'+part,plan,verify)
    console.log(root)
    const M=native(),pages=[]
    undo=installKnownForts(M);mask=protectedView(M)
    for(let index=184;index<=last;index++){
      if(part!==-1&&Math.floor((index-184)/9)!==part)continue
      if(!verify&&existsSync(join(root,'STOP')))return
      const f=join(root,index+'.json.gz'),done=existsSync(f)
      if(verify)assert.ok(done)
      const p=done&&!verify?packed(f):generate(index,M,mask)
      if(!done)compress(f,p)
      eq([p.revision,p.index],[revision,index])
      const page={index,key:digest(p),n:p.batch.reduce((a,t)=>a+t.views.length,0),
        events:p.batch.reduce((a,t)=>a+t.events.length,0)}
      save(root,'batch-'+index,page,verify)
      eq(read(index).length,24)
      pages.push(page);console.log(JSON.stringify(page))
    }
    if(last===210&&part===-1)save(root,'summary',{plan:digest(plan),pages,n:pages.reduce((a,t)=>a+t.n,0)},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  const last=Number(process.argv[2]??210),verify=process.argv.includes('--verify')
  if(process.argv.includes('--parallel')){
    const p=await Promise.all([0,1,2].map(j=>new Promise((resolve,reject)=>{
      const child=spawn(process.execPath,[...process.execArgv,fileURLToPath(import.meta.url),String(last),'--child',String(j)],
        {stdio:'inherit',windowsHide:true})
      child.once('error',reject);child.once('exit',resolve)
    })))
    eq(p,[0,0,0])
    if(!existsSync(join(root,'STOP')))run(last,false)
  }else run(last,verify,process.argv[3]==='--child'?Number(process.argv[4]):-1)
}
