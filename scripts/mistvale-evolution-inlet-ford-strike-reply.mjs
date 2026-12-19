// Explain actual responders missed by the launch snapshot. Opponent-turn
// details are post-hoc labels only, never fed into choose() or training X.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {load,output,readTrial} from './mistvale-evolution-inlet-ford-strike-audit.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {reply} from './mistvale-evolution-inlet-ford-strike-policy.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ford-strike-reply.mjs')])
export const dir=join(output,'reply-'+revision.slice(0,12))
function explain(M,mask,map,one,row){
  const {i,seat,result:{id,offset},unforeseen}=row,g=open(map.config)
  const own=mask.wrap(v=>({next:()=>{
    const s=M.v4Visible(v)
    if(!s.units.some(u=>u.id===id))return null
    return {visible:unforeseen.filter(id=>s.units.some(t=>t.id===id)),
      projected:reply(M,s,id,null).threats.map(t=>t.id)}
  }}))
  const enemy=mask.wrap(v=>({next:()=>{
    const s=M.v4Visible(v),t=s.units.find(t=>t.id===id)
    return unforeseen.map(k=>{
      const u=s.units.find(q=>q.id===k)
      if(!u||!t)return {k,visible:false}
      const r=M.stats(u),d=M.distance(u,t)
      const legal=landings(M,v,k,{root:true}).some(p=>{
        if(p.z||M.distance(p,t)>r.reach)return false
        const q=p.hold?s:place(s,u.id,p)
        return r.attacks.some((_,a)=>!!M.preview(q,u.id,t.id,a))
      })
      return {k,visible:true,mp:u.mp,reach:r.reach,d,legal}
    })
  }}))
  const checkpoints={},orders=[]
  function read(fn){const v=g.view();v.config.seed=0;return fn(v).next(v)}
  try{
    for(const [j,[k,r,a]] of one.data.trace.entries()){
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(j>=offset&&k===seat){
        if(checkpoints.rival)break
        if(j===offset)checkpoints.before=read(own)
        if(j===offset+1)checkpoints.landed=read(own)
        if(j===offset+2)checkpoints.struck=read(own)
        if(a.kind==='end')checkpoints.end=read(own)
      }else if(j>offset&&k!==seat){
        checkpoints.rival??=read(enemy)
        if(unforeseen.includes(a.id)||['order','use','skill'].includes(a.kind))orders.push({j,a})
        if(a.kind==='attack'&&a.target===id&&unforeseen.includes(a.id))break
      }
      assert.ok(g.act(a))
    }
    return {i,seat,fog:map.config.fog,id,unforeseen,checkpoints,orders}
  }finally{g.dispose()}
}
export function run(verify=false){
  const {rows,jobs,key}=load(),all=get(output,'all'),summary=get(output,'summary')
  assert.deepEqual([digest(all),summary.key],[summary.all,key])
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),events=[]
  try{
    for(const row of all.filter(t=>t.arm==='brace'&&t.unforeseen?.length)){
      const {i,seat}=row,{map,group,j}=jobs.find(t=>t.map.i===i)
      const ref=artifact(group,j,'base'),t=rows.find(q=>q.i===i&&q.seat===seat)
      const one=readTrial(map,key,seat,'brace',t.brace,ref.one.data)
      events.push(explain(M,mask,map,one,row))
    }
    const out={revision,summary:digest(summary),events}
    save(dir,'unexpected',out,verify)
    console.log(dir,digest(out),JSON.stringify(events))
  }finally{mask.close();undo()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  run(process.argv[2]==='--verify')
}
