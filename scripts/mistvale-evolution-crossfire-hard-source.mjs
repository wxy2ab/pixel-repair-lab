import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {previous} from './mistvale-evolution-bastion-hard-next.mjs'
import {parents} from './mistvale-evolution-bastion-hard-source.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
export {previous}
export const home=join(root,'training/mistvale/evolution/crossfire-hard')
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['bastion-hard-next','bastion-hard-source',
  'runtime','known-forts','sentry-hard-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function original(){
  const source=parents(),prior=load(previous)
  return Object.fromEntries(prior.remaining.map(id=>[id,source[id]]))
}
// Post-game annotations only. For the active seat openings, report public
// totals. Other seats' combat traces are used solely as outcome labels.
export function replay(M,{job,data,link}){
  const {id,proof:{row:{seat,config}}}=job,g=open(config),seen=new Set(),remnant=new Map()
  const rows=[],hits=[],n=config.races.length
  let period
  try{
    for(const [offset,[k,r,a]] of data.trace.entries()){
      assert.deepEqual([k,r],[g.side,g.s.round])
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      if(!g.s.units.some(u=>!u.side&&u.type==='leader')&&remnant.get(k)!==r){g.remnantTurns[k]++;remnant.set(k,r)}
      if(k===seat&&period?.r!==r){
        const v=g.view();v.config.seed=0
        const s=M.v4Visible(v),units=s.units.filter(u=>!u.guard&&u.hp>0&&(!s.fog||M.explored(s,u)))
        const own=units.filter(u=>!u.side),foes=units.filter(u=>u.side>0)
        const lord=own.find(u=>u.type==='leader'),gap=(u,t)=>M.distance(u,t)
        const can=own.filter(u=>foes.some(t=>gap(u,t)<=u.mp+M.stats(u).reach))
        const close=lord?foes.filter(t=>gap(t,lord)<=M.stats(t).mp+M.stats(t).reach):[]
        const high=own.filter(u=>M.stats(u).reach>=3)
        period={r,offset,own:own.length,foes:foes.length,near:close.length,lord:lord?.hp??0,
          reach:can.length,high:high.length,wind:s.bag?.tailwind??0,gold:s.gold[0],points:s.commands[0]?.points,
          incoming:0,outgoing:0,kills:0,dead:0,dmgOut:0,dmgIn:0}
        rows.push(period)
      }
      const hostile=a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'
      const actor=hostile&&g.s.units.find(t=>t.id===a.id)
      const target=hostile&&g.s.units.find(t=>t.id===a.target)
      const opponent=target&&(target.side+k)%n
      const record=actor&&target&&!target.guard&&target.side>0&&(k===seat||opponent===seat)&&
        {offset,round:r,turn:period?.r??0,actor:k,enemy:opponent,id:actor.id,type:actor.type,at:[actor.x,actor.y],
          target:target.id,unit:target.type,cell:[target.x,target.y],hp:target.hp,before:actor.hp}
      g.act(a)
      if(!record)continue
      record.after=g.s.units.find(t=>t.id===record.target)?.hp??0
      record.left=g.s.units.find(t=>t.id===record.id)?.hp??0
      hits.push(record)
      if(!period)continue
      const sent=k===seat
      period[sent?'outgoing':'incoming']++
      period[sent?'dmgOut':'dmgIn']+=record.hp-record.after
      period[sent?'dmgIn':'dmgOut']+=record.before-record.left
      period[sent?'kills':'dead']+=+!record.after
      period[sent?'dead':'kills']+=+!record.left
    }
    assert.deepEqual(g.result(),data.result)
  }finally{g.dispose()}
  const first=rows.find(t=>t.incoming||t.outgoing)?.r
  return {id,seat,link,first,rows,hits,result:data.result}
}
export function audit(verify=false){
  const roots=original(),M=runtime(),undo=installKnownForts(M)
  const plan={revision,previous,links:Object.values(roots).map(t=>t.link)}
  const key=digest(plan),dir=join(home,'source',key),rows=[]
  write(dir,'plan',plan,verify)
  try{
    for(const [id,t] of Object.entries(roots)){
      const data=replay(M,t),{first}=data
      assert.ok(first)
      write(dir,id,data,verify)
      const turns=data.rows.filter(u=>u.r>=first-1&&u.r<=first+4)
      console.log(id,first,turns.map(t=>[t.own,t.foes,t.reach,t.outgoing,t.incoming,t.kills,t.dead].join('/')).join(' '))
      rows.push({id,hash:digest(data),first,turns})
    }
  }finally{undo()}
  write(dir,'rows',rows,verify)
  write(dir,'summary',{key,hash:digest(rows)},verify)
  console.log(key)
  return {dir,key,rows}
}
if(import.meta.main)audit(process.argv.includes('--verify'))
