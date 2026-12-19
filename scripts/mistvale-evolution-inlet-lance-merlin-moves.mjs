// Score only genuine, fully explored movements. No projected state is
// submitted to the engine. Re-evaluate support after every real action.
import {frame,measure,same} from './mistvale-evolution-inlet-lance-merlin-field.mjs'
import {forecast} from './mistvale-evolution-inlet-lance-merlin-net.mjs'

const usable=(b,u,p)=>{
  const {map,v,M,ground}=b
  return !p.z&&p.cost>0&&p.cost<=u.mp&&p.path?.length&&ground(p)!=='?'&&p.path.every(q=>ground(q)!=='?')&&
    !'vk'.includes(ground(p))&&!M.wildAt?.(v,p)&&!M.defensePreview?.(v,u,p)&&
    !(map.treasure&&same(p,map.treasure))&&
    ![map.loot,map.economy?.plots,map.economy?.sources,v.eco?.caches].some(list=>list?.some(t=>same(t,p)))
}
const fixed=x=>+x.toFixed(5)
const attack=(b,u)=>b.them.some(t=>b.d(u.u,t.u)<=u.reach&&b.M.inReach(b.v,u.u,t.u,u.reach))
function screen(b,unit,dest){
  if(!unit.wall)return 0
  const p={...unit.u,x:dest.x,y:dest.y}
  let benefit=0
  for(const a of b.us){
    if(a===unit||!a.chief&&!a.heal&&a.reach<2||b.d(a.u,p)!==1)continue
    const direct=b.them.filter(t=>t.shot&&b.d(a.u,t.u)<=t.rank.mp+t.reach&&
      b.M.canScreen(t.u,a.u,p)&&!b.us.some(w=>w!==unit&&w!==a&&w.wall&&b.M.canScreen(t.u,a.u,w.u)))
    if(direct.length)benefit+=Math.min(2,direct.length)*(a.chief?1.35:a.u.acted?1:.75)
  }
  return Math.min(3,benefit)
}
function estimate(b,net,u,p){
  const a=measure(b,u,p)
  if(!a)return
  const y=forecast(net,a.x)
  const value=1+.65*u.chief+.2*(u.heal>0||u.reach>1)
  const danger=value*(1.35*y.fall+.65*y.lost3+.4*y.ambushed+.15*y.incoming)
  const output=.68*y.fire3+.12*y.contact5+.28*y.fire
  const shield=screen(b,u,p)
  const formation=.042*Math.min(2,a.frontage)+.048*Math.min(1,a.healNear/6)+
    .042*Math.min(1,a.screen)+.043*a.ground/15+.13*shield-.07*(!a.allied&&a.two>0)
  return {a,y,shield,danger,output,formation}
}
export function score(b,u,orig,alt,distance){
  const safer=orig.danger-alt.danger,fire=alt.output-orig.output
  const support=alt.formation-orig.formation,forward=alt.a.advance-orig.a.advance
  // Do not turn a safe approach into a sacrifice for a marginal shot.
  if(safer<-.15||alt.y.fall>orig.y.fall+.07||alt.a.immediate>orig.a.immediate+1)return
  const path=.018*distance+.036*Math.max(0,-forward)
  const cover=safer+.52*fire+support-path
  const push=fire+.72*safer+.62*support+.036*forward-path
  const defense=alt.shield-orig.shield
  const material=alt.a.ground-orig.a.ground
  return {cover,push,safer,fire,support,forward,defense,material}
}
export function offer(M,v,a,net,old){
  if(a?.kind!=='move'||a.z||v.round<3||v.round>20||v.phase!=='playing'||v.side!==0)return
  const b=frame(M,v,old),u=b?.us.find(t=>t.u.id===a.id)
  if(!u||u.u.acted||!u.u.mp||!b.them.length||b.nearest(a)>18)return
  const orig=estimate(b,net,u,a)
  if(!orig||orig.a.shot||orig.a.three===0||attack(b,u))return
  const menu=M.moves(v,a.id,false)
  const target=menu.find(p=>same(a,p))
  if(!target||!usable(b,u.u,target))return
  const rows=[]
  for(const p of menu){
    const distance=b.d(a,p)
    if(!distance||distance>3||p.cost<u.u.mp-1||!usable(b,u.u,p))continue
    const alt=estimate(b,net,u,p)
    if(!alt||alt.a.gap>orig.a.gap+2)continue
    const q=score(b,u,orig,alt,distance)
    if(!q)continue
    if(q.defense<0||q.material<0&&q.safer<.09&&q.fire<.09)continue
    if(q.fire<-.18||q.cover<.042&&q.push<.058)continue
    rows.push({action:{kind:'move',id:a.id,x:p.x,y:p.y,z:0},q,y:alt.y})
  }
  if(!rows.length)return
  const choose=k=>rows.reduce((p,t)=>t.q[k]>p.q[k]?t:p)
  const cover=choose('cover'),push=choose('push')
  const ctx={n:v.config.sides,goal:v.config.victory,round:v.round,wall:+u.wall,fast:+u.fast,
    back:+(u.reach>=2||u.heal>0),chief:+u.chief,foes:orig.a.one,far:orig.a.three,
    isolation:+!orig.a.allied,choices:rows.length,fall:fixed(orig.y.fall),lost3:fixed(orig.y.lost3),
    fire3:fixed(orig.y.fire3),contact5:fixed(orig.y.contact5),cover:fixed(cover.q.cover),push:fixed(push.q.push),
    guards:cover.q.defense,ground:cover.q.material,both:+same(cover.action,push.action)}
  return {ctx,cover,push,original:orig.y}
}
