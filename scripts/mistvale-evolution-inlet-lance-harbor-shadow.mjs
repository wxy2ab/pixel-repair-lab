// Rebuild each seat's opening memory from its own public views. The
// archive is never supplied to preview(). Actual commands are compared
// only after all simulated proposals have been produced.
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {home,grid,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {root as history} from './mistvale-evolution-inlet-shoal-window.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {root as stream} from './mistvale-evolution-inlet-lance-round5.mjs'
import {root as inputs} from './mistvale-evolution-inlet-lance-harbor-data.mjs'
import {menu} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {remember,preview,features} from './mistvale-evolution-inlet-lance-harbor-preview.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-harbor-shadow.mjs')].sort())
export const root=join(home,'lance-harbor-shadow',revision)
export const name=k=>k<27?'grid-'+(184+k):'series-'+(k-26)
export const ready=k=>existsSync(join(root,name(k)+'.json'))
function load(tag){
  const [type,n]=tag.split('-'),b=+n,old=type==='grid'
  const dir=old?history:stream,header=get(dir,'page-'+b),all=get(dir,String(b))
  const h=get(inputs,tag),views=get(inputs,'views-'+tag)
  eq([h.views,header.hash,h.tag],[digest(views),digest(all),tag])
  const rows=old?all.filter(t=>t.group.includes('/limited/')):all
  eq(rows.map(t=>[t.i,t.seat,t.x]),views.map(t=>[t.i,t.seat,t.view.now]))
  let loader
  if(old){
    const dir=join(grid,n,header.grid),plan=get(dir,'plan')
    eq([plan.config.split,plan.index,digest(plan)],['search',b,header.grid])
    loader=i=>{
      const m=plan.maps.find(t=>t.i===i)
      return {m,fetch:(seat,arm)=>artifact({dir,plan,grid:header.grid},plan.tasks.findIndex(t=>t.i===i&&t.seat===seat),arm)}
    }
  }else{
    const p=get(series,'plan'),dir=join(home,'variety',p.provenance.variety)
    eq([p.split,digest(get(dir,'plan'))],['search',p.provenance.upstream])
    loader=i=>{
      const d=join(dir,String(i)),q=get(d,'plan'),m=q.map
      eq([q.split,m.i],['search',i])
      return {m,fetch:(seat,arm)=>verified(d,digest(q),m,arm==='base'?null:seat,arm)}
    }
  }
  return {seal:digest(h),rows,refs:header.refs,loader}
}
export function projectMap({M,mask},m,data,seats=m.seats){
  const g=open(m.config),out=new Map(),seen=new Set(),memory=m.seats.map(()=>({}))
  const watch=mask.wrap(v=>({next(){
    const k=v.seat
    if(v.round<5){remember(M,v,memory[k]);return null}
    const before=digest(memory[k])
    const proposals=preview(M,v,memory[k])
    eq(digest(memory[k]),before)
    return {proposals,x:features(proposals)}
  }}))
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),data.repairs],[data.combat,m.terrain,[]])
    for(const [offset,[s,r,a]] of data.trace.entries()){
      if(r>5)break
      eq([g.side,g.s.round],[s,r])
      const key=s+'/'+r
      if(!seen.has(key)&&seats.includes(s)){
        const v=g.view()
        eq([v.side,v.seat,v.round],[0,s,r]);v.config.seed=0
        const proposal=watch(v).next(v)
        seen.add(key)
        if(r===5){
          assert.ok([1,2,3,4].every(k=>seen.has(s+'/'+k)))
          out.set(s,{...proposal,offset,prefix:digest(data.trace.slice(0,offset))})
          if(out.size===seats.length)break
        }
      }
      assert.ok(g.act(a))
    }
  }finally{g.dispose()}
  return out
}
export function audit(proposal,trace,start,seat){
  let matched=0
  for(const a of proposal.orders){
    const t=trace[start+matched]
    if(!t||t[0]!==seat||t[1]!==5||!isDeepStrictEqual(t[2],a))break
    matched++
  }
  return {count:proposal.orders.length,matched,first:matched>0,applied:proposal.applied,stop:proposal.stop}
}
function extract(rt,k,verify){
  const tag=name(k),{rows,seal,refs,loader}=load(tag),out=[],proof=[],fidelity=[]
  for(const [i,ts] of Map.groupBy(rows,t=>t.i)){
    const {m,fetch}=loader(i),base=fetch(0,'base')
    eq(ts.map(t=>t.seat),m.seats)
    const observed=projectMap(rt,m,base.one.data)
    for(const t of ts){
      const {seat}=t,ref=refs.find(r=>r.i===i&&r.seat===seat),v=observed.get(seat)
      const {offset,prefix}=k<27?t:ref
      eq([v?.offset??null,v?.prefix??null],[offset,prefix])
      if(v)assert.ok(Object.values(v.x).every(Number.isFinite))
      out.push({i,seat,x:v?.x??null})
      proof.push({i,seat,offset,prefix,proposals:v?.proposals??null})
      const arms={}
      for(const a of menu){
        const item=a==='base'?base:fetch(seat,a)
        eq([item.link,item.receipt.hash,item.receipt.repairs],[ref.links[a],item.one.data.hash,0])
        const trace=item.one.data.trace
        eq(trace.findIndex(([s,r])=>s===seat&&r===5),offset??-1)
        if(v){
          eq(digest(trace.slice(0,offset)),prefix)
          arms[a]=audit(v.proposals[a],trace,offset,seat)
        }
      }
      fidelity.push({i,seat,arms})
    }
  }
  eq(out.length,72)
  const head={revision,k,tag,seal,views:digest(out),proposals:digest(proof),fidelity:digest(fidelity)}
  save(root,'views-'+tag,out,verify)
  save(root,'proposals-'+tag,proof,verify)
  save(root,'fidelity-'+tag,fidelity,verify)
  save(root,tag,head,verify)
  console.log(tag,menu.map(a=>fidelity.filter(t=>t.arms[a]?.first).length),digest(head))
}
export function read(k){
  const tag=name(k),h=get(root,tag),rows=get(root,'views-'+tag)
  eq([h.k,h.tag,h.revision,h.seal,h.views,rows.length],[k,tag,revision,digest(get(inputs,tag)),digest(rows),72])
  return {rows,stamp:digest(h)}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const [mode,from='0',to='36',stride='1']=process.argv.slice(2)
  const verify=mode==='--verify',start=+from,end=+to,step=+stride
  assert.ok(['--run','--follow','--verify'].includes(mode)&&[start,end,step].every(Number.isSafeInteger))
  assert.ok(start>=0&&end<=57&&start<end&&step>=1)
  const unlock=verify?()=>{}:lock(join(root,'worker-'+start+'-'+step))
  let rt
  try{
    console.log(root)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let k=start;k<end&&!stop();k+=step){
      const available=()=>existsSync(join(inputs,name(k)+'.json'))
      while(!available()&&mode==='--follow'&&!stop())await wait(30000)
      if(stop())break
      assert.ok(available())
      if(verify||!ready(k)){
        const release=verify?()=>{}:lock(join(root,'extract-'+k))
        try{extract(rt??=runtime(),k,verify)}finally{release()}
      }
      read(k)
    }
  }finally{rt?.close();unlock()}
}
