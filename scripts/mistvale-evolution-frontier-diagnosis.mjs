// Retrospective measurements only. Both controllers and all outcomes are
// frozen before this script is allowed to aggregate a single observation.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {owner,replay} from './mistvale-evolution-frontier-autopsy.mjs'
import {period} from './mistvale-evolution-frontier-review.mjs'
import {folder,prepare} from './mistvale-evolution-frontier-arena.mjs'
import {load,inspect} from './mistvale-evolution-frontier-arena-control.mjs'
const revision=version([import.meta.url,...['frontier-autopsy','frontier-review','frontier-arena',
  'frontier-arena-control'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const brief=u=>({id:u.id,type:u.type,x:u.x,y:u.y,z:u.z??0,hp:u.hp})

// First pass stops before the first hostile command. Its locations define
// the fixed six-hex reference region used in the full independent replay.
function firstHit(M,job){
  const {base,proof:{row:{config,seat}}}=job
  const g=open(config),{s}=g,seen=new Set()
  try{
    for(const [offset,[k,round,a]] of base.trace.entries()){
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'){
        const u=s.units.find(t=>t.id===a.target),to=owner(u,k,config.races.length)
        if(to!==null&&to!==k&&(seat===k||seat===to)){
          return {offset,k,round,order:a,actor:brief(s.units.find(t=>t.id===a.id)),target:brief(u)}
        }
      }
      g.act(a)
    }
    return null
  }finally{g.dispose()}
}

function measure(M,proof,id,base){
  const job={id,proof,base},{seat,config}=proof.row,first=firstHit(M,job)
  if(!first)return null
  const {hash,result}=base
  const prior={id,seat,players:config.races.length,hash,winner:result.winner,outAt:result.outAt[seat],
    first,death:{k:null,round:null}}
  const r=replay(M,job,prior)
  return {first,own:first.k===seat,early:period(r,first.round,0,3)}
}
export function profile(rows){
  const n=rows.length,complete=rows.filter(t=>t.base?.early&&t.alt?.early)
  const sum=(items,f)=>items.reduce((s,t)=>s+Number(f(t)),0)
  const arm=k=>{
    const items=complete.map(t=>t[k])
    const fields=['n0','n','hp0','hp','losses','added','net','attacks','incoming','alive']
    return {initiated:sum(items,t=>t.own),first:sum(items,t=>t.first.round),
      ...Object.fromEntries(fields.map(key=>[key,sum(items,t=>t.early[key])])),
      two:sum(items,t=>t.early.incomingSides>=2)}
  }
  return {n,complete:complete.length,noContact:sum(rows,t=>!t.alt||!t.base),
    before:sum(rows,t=>t.base&&t.event.offset<t.base.first.offset),
    unseen:sum(rows,t=>!t.event.x[8]),roles:Object.fromEntries([...Map.groupBy(rows,t=>t.event.role)].map(([k,a])=>[k,a.length])),
    later:sum(complete,t=>t.alt.first.round>t.base.first.round),
    fewerLosses:sum(complete,t=>t.alt.early.losses<t.base.early.losses),
    base:arm('base'),alt:arm('alt')}
}
export function diagnose(verify=false){
  const summary=read(join(folder,'summary.json')),results=read(join(folder,'rows.json'))
  assert.equal(summary.hash,digest(results))
  const db=prepare()
  assert.equal(summary.id,db.id)
  const M=runtime(),undo=installKnownForts(M)
  try{
    const rows=[]
    for(const [j,t] of db.jobs.entries()){
      if(!t.applied)continue
      const env=db.envs.find(e=>e.index===t.index)
      const {proof,data:base,row}=load(env,env.jobs[t.j])
      const {data,link}=packed(t.file)
      const r=results[j]
      assert.equal(r.base,row.link)
      assert.equal(link,r.trace)
      assert.equal(link,digest([t.key,proof,data]))
      assert.deepEqual(r.results.shared,row.shared)
      assert.deepEqual(r.results.frontier,inspect(proof,data))
      const id=r.i+'/'+r.seat,event=data.events[0]
      assert.ok(event?.opening&&event.x.length===16)
      const group=r.results.shared.win?r.results.frontier.win?'held':'lost':r.results.frontier.win?'gained':'neither'
      rows.push({id,group,event,base:measure(M,proof,id,base),alt:measure(M,proof,id,data)})
    }
    assert.equal(rows.length,summary.eliminate.all.games)
    const groups={all:profile(rows),...Object.fromEntries([...Map.groupBy(rows,t=>t.group)].map(([k,a])=>[k,profile(a)]))}
    const info={revision,source:summary.hash,hash:digest(rows),groups}
    const key=digest(info),dir=join(root,'training/mistvale/evolution/frontier-diagnosis',key)
    write(dir,'rows',rows,verify)
    write(dir,'summary',info,verify)
    console.log(JSON.stringify({dir,counts:Object.fromEntries(Object.entries(groups).map(([k,a])=>[k,a.n]))}))
    return {dir,info,rows}
  }finally{undo()}
}
if(import.meta.main)diagnose(process.argv.includes('--verify'))
