// Portable round-three dispatcher for seats already committed to Arrow.
// After the start, only the current public board determines departure.
import {position} from './mistvale-evolution-inlet-ferry-position.mjs'

export function signal(M,v){
  if(v.round!==3||v.side||v.config.sides!==2||v.config.victory!=='leaders'||v.config.race!==5||
     !v.config.townLimits?.actions)return null
  const s=M.v4Visible(v),x=position(M,v)
  if(!x)return null
  const own=s.units.filter(u=>!u.side&&u.hp&&!u.guard&&!u.transport&&!u.z)
  const lord=own.find(u=>u.type==='leader')
  const foes=s.units.filter(u=>u.side&&u.hp&&!u.guard&&(!s.fog||M.explored(s,u)))
  const target=foes.find(t=>t.type==='leader')??M.mapOf(s).spawns.find(t=>t.side&&t.type==='leader')
  if(!target||!lord)return null
  const d=M.distance,team=own.filter(t=>t!==lord)
  const eta=(u,t)=>{
    const stats=M.stats(u)
    return Math.max(0,(d(u,t)-stats.reach)/(stats.mp*(stats.mobility?.fly?1:.8)))
  }
  const a=team.map(u=>eta(u,target)).sort((x,y)=>x-y)
  const e=foes.map(u=>eta(u,lord)).sort((x,y)=>x-y)
  const screen=team.filter(t=>d(t,lord)<=2&&['armor','line'].includes(M.formation(t))).length
  const count=(arr,k)=>arr.filter(t=>t<=k).length
  const window=[Math.min(5,a[0]??5)/5,Math.min(5,a[2]??5)/5,Math.min(5,e[0]??5)/5,
    count(a,1)/4,count(a,2)/4,count(e,1)/4,count(e,2)/4,screen/3,
    team.filter(t=>M.stats(t).mobility?.fly).length/5,
    team.filter(t=>M.stats(t).reach>=2&&eta(t,target)<=2).length/3]
  const board=['city','fog','second','slots','rich','gold','income','power','health','stock',
    'guard','visible','exposed','covered','lead','clear','water','cover','distance','advantage']
  const f=[1,...board.map(k=>x[k]),...window]
  if(!f.every(Number.isFinite))throw Error('Invalid arrival estimate')
  return f.map(z=>Math.max(-2,Math.min(2,z)))
}
export function choose(model,x){
  if(!x)return 'arrow'
  if(model.weights.length!==x.length)throw Error('Timing feature mismatch')
  const delta=model.weights.reduce((s,w,k)=>s+w*x[k],0)
  if(!Number.isFinite(delta))throw Error('Invalid timing score')
  return delta>model.margin?'column':'arrow'
}
export function depart(factory,model){
  return (M,ctx,base,record)=>{
    const options=Object.fromEntries(['arrow','column'].map(a=>[a,factory(a)(M,ctx,base,record)]))
    let current='arrow'
    return v=>{
      if(v.round===3){
        current=choose(model,signal(M,v))
        record({stage:'sortie-timing',arm:current,round:3})
      }
      return options[current](v)
    }
  }
}
