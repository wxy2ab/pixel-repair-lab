// Historical, whole-map cross validation only. Never opens a DEV game.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {sources,native} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {get,save,home,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {original} from './mistvale-evolution-inlet-jetty-source.mjs'
import {root as source,setup} from './mistvale-evolution-inlet-jetty-duel-match.mjs'
import {route} from './mistvale-evolution-inlet-jetty-duel.mjs'
import {choices,features,example,pick} from './mistvale-evolution-inlet-jetty-guard.mjs'
const revision=version([...sources('mistvale-evolution-inlet-jetty-coach.mjs')])
export const root=join(home,'jetty-coach',revision)
const eq=assert.deepEqual

function observe(M,mask,m,seat,trace){
  const g=open(m.config)
  try{
    g.s.rng=g.s.rng>>>0
    for(const [k,r,a] of trace){
      eq([g.side,g.s.round],[k,r])
      assert.ok(g.act(a))
    }
    eq([g.side,g.s.round,g.s.phase],[seat,4,'playing'])
    const v=g.view()
    v.config.seed=0
    const x=mask.wrap(s=>({next:()=>features(M,s)}))(v).next(v)
    assert.ok(!x||(x.length===16&&x.every(Number.isFinite)))
    return x
  }finally{g.dispose()}
}
function read(M,mask,p,key,j){
  const t=p.tasks[j],{i,seat}=t,m=p.maps.find(m=>m.i===i)
  const row=get(source,'seat-'+j),{results,offset}=row
  const {t:old,saved}=original(m,t),base=saved.one.data
  eq([row.j,row.i,row.seat,row.terrain,results.base],[j,i,seat,m.terrain,old.results.base])
  eq(offset,base.trace.findIndex(([k,r])=>k===seat&&r===4))
  const prefix=base.trace.slice(0,offset<0?base.trace.length:offset)
  const x=offset<0?null:observe(M,mask,m,seat,prefix)
  for(const k of choices){
    if(offset<0){eq(results[k],results.base);continue}
    const pack=packed(join(source,'forks',i+'-'+seat+'-'+k+'.json.gz'))
    const request=digest([key,i,m.terrain,saved.link,seat,k,{start:4},offset])
    eq([pack.request,pack.seal,row.branches[k].seal],[request,digest([request,pack.one,pack.receipt]),pack.seal])
    const d=pack.one.data
    eq([d.combat,d.terrain,d.repairs,terminal(d,seat),d.trace.slice(0,offset)],[base.combat,m.terrain,[],results[k],prefix])
  }
  const full=verified(source,key,m,seat,'duel')
  eq([full.link,terminal(full.one.data,seat),results.duel],[row.link,results.duel,results[route(m.config)]])
  return {i,seat,terrain:m.terrain,input:digest(row),offset,results,sample:example(x,results,offset)}
}

export function study(pairs){
  eq(new Set(pairs.map(p=>p[0].terrain)).size,pairs.length)
  const model=pairs.map(pair=>{
    eq(pair.map(r=>r.seat).sort(),[0,1])
    eq(pair[0].terrain,pair[1].terrain)
    eq(pair[0].i,pair[1].i)
    return pair.map(r=>r.sample)
  })
  const rows=pairs.flatMap((pair,h)=>{
    const train=model.filter((_,j)=>j!==h)
    return pair.map(({i,seat,sample,results:y,offset})=>{
      const play=pick(train,sample.x),retry=pick(train,sample.x,true)
      const b=y.base
      const attempt=k=>{
        if(b.win||offset<0||k==='base')return {win:b.win,paid:b.actions}
        const cost=y[k].actions-offset
        return {win:y[k].win&&cost<=b.actions,paid:b.actions+Math.min(b.actions,cost)}
      }
      return {i,seat,play,retry,
        wins:Object.fromEntries(['base',...choices,'duel',play].map(k=>[k,y[k].win]).concat([
          ['guard',y[play].win],['oracle',Object.values(y).some(t=>t.win)]])),
        search:Object.fromEntries([...choices,'guard'].map(k=>[k,attempt(k==='guard'?retry:k)]))}
    })
  })
  const n=f=>rows.filter(f).length
  const match=Object.fromEntries(['base',...choices,'duel','guard','oracle'].map(k=>[k,{
    wins:n(t=>t.wins[k]),saved:n(t=>!t.wins.base&&t.wins[k]),lost:n(t=>t.wins.base&&!t.wins[k])}]))
  const retry=Object.fromEntries([...choices,'guard'].map(k=>[k,{
    rescued:n(t=>!t.wins.base&&t.search[k].win),paid:rows.reduce((s,t)=>s+t.search[k].paid,0)}]))
  return {rows,model,summary:{maps:pairs.length,seats:rows.length,match,retry,switches:n(t=>t.play!=='base')}}
}
export async function run(mode){
  assert.ok(['verify','follow','write'].includes(mode))
  const verify=mode==='verify',unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const {plan:p,key}=setup()
    eq(p.split,'search')
    eq(get(source,'plan'),p)
    const pilots=new Set(p.tasks.slice(0,5).map(t=>t.i))
    const groups=Array.from(Map.groupBy(p.tasks.map((t,j)=>({...t,j})).filter(t=>!pilots.has(t.i)),t=>t.i).values())
    groups.sort((a,b)=>a.at(-1).j-b.at(-1).j)
    eq([groups.length,groups.every(a=>a.length===2)],[31,true])
    const plan={revision,key,split:p.split,groups:groups.map(g=>g.map(t=>t.j)),
      protocol:'Historical leave-one-terrain-out at R4. One retry on loss, shared prefix, total 2x base. Never a promotion.'}
    save(root,'plan',plan,verify)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const pairs=[]
    for(const g of plan.groups){
      while(!g.every(j=>existsSync(join(source,'seat-'+j+'.json')))){
        if(verify)throw Error('Incomplete source')
        if(mode==='write'||existsSync(join(root,'STOP')))return
        await new Promise(r=>setTimeout(r,15000))
      }
      if(!verify&&existsSync(join(root,'STOP')))return
      const pair=g.map(j=>read(M,mask,p,key,j))
      pairs.push(pair)
      save(root,'pair-'+pairs.length,pair,verify)
      const {summary,rows,model}=study(pairs)
      const page={plan:digest(plan),source:digest(pairs),rows,summary,model:digest(model)}
      save(root,'page-'+pairs.length,page,verify)
      console.log(JSON.stringify(summary))
      if(pairs.length===31){
        save(root,'model',model,verify)
        save(root,'summary',{...summary,receipt:digest(page)},verify)
      }
    }
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
