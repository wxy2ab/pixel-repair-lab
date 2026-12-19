// A multi-turn option in the training simulator. Approach a public home or
// visible leader with two mobile units. Re-evaluate after every action.
import {M} from './mistvale-v13-auto-search.mjs'
const {distance:d}=M
const {craft,item,lesson}=M.v11Orders

function lead(c,front){
  const {range,line}=c
  const rated=line.filter(u=>!u.guard&&!u.acted&&range.get(u).reach>=2)
  const merit=u=>{
    const r=range.get(u)
    const power=Math.max(...r.attacks.map(w=>w.damage*w.strikes))
    return r.reach*1.3+power*.11+(r.mp-d(u,front.goal))*.46
  }
  return rated.sort((a,b)=>merit(b)-merit(a))
}
function approach(c,live,u,goal){
  const {s,range}=c
  const r=range.get(u)
  let score=0,dest
  for(const p of M.moves(live,u.id,false)){
    if(s.fog&&!M.explored(s,p)||M.wildAt?.(s,p)||M.defensePreview?.(s,u,p))continue
    const progress=d(u,goal)-d(p,goal)
    if(progress<=0)continue
    const cover=M.terrainInfo(s,p.x,p.y,u,0,r).defense
    const risk=c.foes.reduce((n,v)=>n+Number(d(v,p)<=range.get(v).reach),0)
    const value=progress+.01*cover-risk*.7
    if(value>score){dest=p;score=value}
  }
  if(dest)return {kind:'move',id:u.id,x:dest.x,y:dest.y,z:dest.z??0}
}
function equip(s,u){
  if(!u.gear||u.gear==='boots'){
    if(M.usable(s,u,'prism'))return item(u,'prism','equip')
    const gear=craft(s,'prism')
    if(gear)return gear
  }
  if(!u.tonic){
    if(M.usable(s,u,'hawkbrew'))return item(u,'hawkbrew')
    return craft(s,'hawkbrew')
  }
}
export function sortie(state){
  const moved=new Set()
  let available=64
  return live=>{
    if(--available<0)return
    const c=M.v7Context(M.v4Visible(live)),{s,line,range}=c
    const front=c.ranked.find(o=>o.goal&&o.side===state.focus)??c.ranked.find(o=>o.goal)
    if(!front)return
    state.focus=front.side
    const {goal,lord}=front
    const strike=M.v12Orders.volley({...c,ranked:[front]},live)
    if(strike){
      if(strike.kind!=='attack')return strike
      const u=line.find(u=>u.id===strike.id)
      return lesson(s,u,'flurry')||equip(s,u)||strike
    }
    const repeat=lord&&line.find(u=>u.acted&&!u.guard&&range.get(u).reach>=2&&
      M.inReach(s,u,lord,range.get(u).reach))
    if(repeat){
      if(M.usable(s,repeat,'skyhorn'))return item(repeat,'skyhorn')
      const a=craft(s,'skyhorn')
      if(a)return a
    }
    for(const u of lead(c,front).slice(0,2)){
      if(u.mp&&!moved.has(u.id)){
        moved.add(u.id)
        const a=approach(c,live,u,goal)
        if(a)return a
      }
      if(state.mode==='rush'&&u.mp<range.get(u).mp&&d(u,goal)>range.get(u).reach){
        if(M.usable(s,u,'elixir')){moved.delete(u.id);return item(u,'elixir')}
        const a=craft(s,'elixir')
        if(a)return a
      }
    }
  }
}
