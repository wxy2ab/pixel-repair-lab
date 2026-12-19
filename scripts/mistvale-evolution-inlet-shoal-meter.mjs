// The scheduler can be notified once per *paid* command. It sees only
// its own command and the cumulative bill. No opponent order or state.
export const gates=[6,9,12,16,20,25,30,36,44,54,68]
export function scene(c,seat){
  const l=c.townLimits||{}
  return {n:c.sides,goal:c.victory,city:+(c.mode==='city'),size:c.size,fog:c.fog,
    rich:c.richness,race:c.races[seat],first:+(seat===0),slots:l.actions||0,
    trade:l.trade||0,train:l.train||0,build:l.build||0,craft:l.craft||0}
}
export function meter(){
  const total=Array(18).fill(0)
  let last=Array(total.length).fill(0),recent=new Set(),moved=new Map()
  let age=0,r=0,focus=0,hit=new Map()
  return (spent,round,a)=>{
    if(!a)return
    const k=a.kind
    if(round!==r){
      age++;r=round;hit.clear()
    }
    if(a.id!=null)recent.add(a.id)
    total[0]++
    if(k==='move'){
      total[1]++
      moved.set(a.id,[a.x,a.y])
    }
    if(k==='attack'||k==='skill'){
      total[2]++
      if(k==='attack'){
        const t=1+(hit.get(a.target)??0)
        hit.set(a.target,t)
        if(t>1)total[3]++
        focus=Math.max(focus,t)
      }
    }
    if(k==='recruit')total[4]++
    if(k==='hireHero')total[5]++
    if(k==='promote'||k==='levelHero')total[6]++
    if(k==='economy'){
      if(['upgrade','build','capital'].includes(a.op))total[7]++
      if(['buy','sell'].includes(a.op))total[8]++
      if(a.op==='craft')total[9]++
      if(a.op==='train')total[10]++
    }
    if(k==='use')total[11]++
    if(k==='equip')total[12]++
    if(k==='order')total[13+['charge','ward','march','heal'].indexOf(a.order)]++
    if(k==='use'&&(a.item==='tailwind'||a.item==='elixir'))total[17]++
    if(k!=='end'||!gates.includes(round))return
    const coords=[...moved.values()]
    let allies=0
    for(const [x,y] of coords)if(coords.some(([a,b])=>(x!==a||y!==b)&&Math.abs(x-a)+Math.abs(y-b)<=3))allies++
    const v={spent,round,age,x:[...total,...total.map((a,i)=>a-last[i]),recent.size,coords.length,allies,focus]}
    last=total.slice();age=0;focus=0;recent.clear();moved.clear()
    return v
  }
}
