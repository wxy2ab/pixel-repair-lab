// These are hypotheses about contact, never proposed legal moves. A
// capital can be a candidate under fog without disclosing its occupants.
import {dot} from './mistvale-evolution-inlet-pivot-policy.mjs'

export function vector(t){
  const d=t.intent,a=t.avenue
  const fields=[1,+(t.rule==='leaders'),t.invest.players-3,t.enlist.x.full,
    +(d.out>0),+(d.enemyOut>0),d.out/5,d.enemyOut/6,d.behind/5,
    d.closing/10,d.farthest/10,d.raiders/5,d.front/15,
    a.known,a.confirmed,a.pressure,a.eta/3,a.lord/5,a.fast/5,
    +(d.front<7),+(d.farthest>=10),+(d.closing>=10)]
  if(!fields.every(Number.isFinite))throw Error('Invalid objective features')
  return fields.map(n=>Math.min(2,n))
}
export const goals=['defend','raid','cross']
export function likelihood(model,t){
  const x=vector(t)
  return Object.fromEntries(goals.map((k,j)=>[k,Math.min(1,Math.max(.02,dot(model[j],x)))]))
}
// Offset coordinates to cube space; interpolate to a point along the
// axis. This does not require the path between two capitals to be open.
function point(a,b,u){
  const z=p=>p.y-Math.floor(p.x/2)
  const x=Math.round(a.x+u*(b.x-a.x))
  const y=Math.round(z(a)+u*(z(b)-z(a)))+Math.floor(x/2)
  return {x,y}
}
export function sites(M,field,zone,weights,limit=12){
  const {home,rivals,w,h}=field
  const out=[],offers=[],used=new Set()
  const add=(p,k,prior)=>{
    if(p.x>=0&&p.x<w&&p.y>=0&&p.y<h)offers.push({x:p.x,y:p.y,k,value:prior*weights[k]})
  }
  for(const [i,p] of zone.entries())add(p,'cross',1/(1+.3*i))
  add(home,'defend',1)
  for(const [j,p] of rivals.entries()){
    const score=1/(1+.25*j)
    add(p,'raid',score)
    const gap=Math.max(1,M.distance(p,home))
    for(const step of [5,10,15]){
      if(step>gap*.5)continue
      const f=score/(1+step/7)
      add(point(home,p,step/gap),'defend',f)
      add(point(p,home,step/gap),'raid',f)
    }
    add(point(p,home,.5),'cross',.45*score)
  }
  // Diversify plausible fronts before filling neighbouring hexes.
  while(out.length<limit){
    let best=null,top=-1
    for(const p of offers){
      if(used.has(p.x+'/'+p.y))continue
      const nearest=Math.min(5,...out.map(q=>M.distance(p,q)))
      const score=p.value*(.04+.96*(nearest/5)**2)
      if(score>top){best=p;top=score}
    }
    if(!best)break
    out.push({x:best.x,y:best.y,k:best.k});used.add(best.x+'/'+best.y)
  }
  return out
}
export function starts(M,map,seat=0){
  const list=map.spawns.filter(p=>p.type==='leader'&&!p.z)
  const home=list.find(p=>p.side===seat)
  const rivals=list.filter(p=>p.side!==seat)
  rivals.sort((a,b)=>M.distance(home,a)-M.distance(home,b)||a.x-b.x||a.y-b.y)
  return {home,rivals,w:map.w,h:map.h}
}
export function objectives(M,s,zone,model,t){
  return sites(M,starts(M,M.mapOf(s)),zone,likelihood(model,t))
}
