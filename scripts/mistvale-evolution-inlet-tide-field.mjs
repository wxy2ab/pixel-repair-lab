// Aggregate visible fronts by faction, with a distinct prior for each
// unseen start. The arrival field is a land approximation, not a legal menu.
import {adjacency} from './mistvale-evolution-inlet-hex-plane.mjs'
const sum=(xs,f)=>xs.reduce((v,t)=>v+f(t),0)
const clamp=x=>Math.max(-3,Math.min(3,x))
const cache=new Map()
export function point(i,w){
  const x=i%w
  return [x,Math.floor(i/w)+(x&1)*.5]
}
export function distance(a,b){
  const x=Math.abs(a[0]-b[0])
  return Math.max(x,Math.abs(a[1]-b[1])+x/2)
}
function costMap(board){
  const {w,h,ground}=board,k=w+'/'+h
  if(!cache.has(k))cache.set(k,adjacency(w,h))
  const cost=new Uint8Array(w*h)
  if(ground.length!==cost.length)throw Error('Ground dimensions changed')
  for(let i=0;i<cost.length;i++){
    const t=ground[i]
    cost[i]='mw'.includes(t)?0:'fh'.includes(t)?4:t==='?'?3:2
  }
  return {cost,edges:cache.get(k)}
}
export function arrival(field,starts){
  const {cost,edges}=field
  const a=new Uint8Array(cost.length).fill(101),queue=Array.from({length:101},()=>[])
  for(const k of starts){a[k]=0;queue[0].push(k)}
  for(let d=0;d<101;d++)for(const j of queue[d]){
    if(a[j]!==d)continue
    for(let k=j*6;k<j*6+6;k++){
      const q=edges[k]
      if(q<0||!cost[q])continue
      const nd=d+cost[q]
      if(nd<a[q]){a[q]=nd;queue[nd].push(q)}
    }
  }
  return a
}
function team(g,w,field){
  const home=point(g.home,w),units=g.units.map(a=>{
    const [i,leader,hp,maxHp,mp,range,front,flank,heal,strike,magic,armor,positive,negative,gear,hero]=a
    const power=(strike+.4*heal)*(.4+.6*hp/maxHp)*(1+clamp(armor/100)*.3)
    return {i,p:point(i,w),leader,hp,maxHp,mp,range,front,flank,heal,strike,magic,armor,positive,negative,gear,hero,power}
  })
  const lord=units.find(u=>u.leader),n=units.length,pos=lord?.p??home
  const mean=f=>n?sum(units,f)/n:0
  const center=n?[mean(t=>t.p[0]),mean(t=>t.p[1])]:home
  const sources=n?units.map(t=>t.i):[g.home]
  return {home,pos,center,n,units,sources,lord,field:arrival(field,sources),
    speed:n?mean(t=>t.mp):5,power:sum(units,u=>u.power),front:sum(units,u=>u.front),
    ranged:sum(units,u=>+(u.range>=2)),heal:sum(units,u=>u.heal),quick:sum(units,u=>u.flank),
    magic:sum(units,u=>u.magic),gear:sum(units,u=>u.gear),heroes:sum(units,u=>u.hero),
    plus:sum(units,u=>u.positive),minus:sum(units,u=>u.negative)}
}
const gap=(a,b)=>Math.min(...b.sources.map(i=>a.field[i]))/2
function assess(board,teams,e,last){
  const {w,ground,round}=board,self=teams[0],lord=self.lord
  const bystanders=teams.slice(1).filter(t=>t!==e)
  const other=bystanders.length?Math.min(...bystanders.map(t=>gap(e,t))):50
  const enemy=e.units.length?e.units:[{p:e.home,mp:5,range:1,power:0}]
  let closest=80,our=self.pos,their=e.pos,head=80,fast=80,now=0,soon=0,focus=0,fire=0
  for(const u of enemy){
    const time=d=>(d-u.range)/Math.max(1,u.mp)
    const threat=time(distance(u.p,self.pos))
    head=Math.min(head,threat)
    if(threat<=3)focus+=u.power
    let d=80
    for(const t of self.units){
      const p=distance(u.p,t.p)
      if(p<closest){closest=p;our=t.p;their=u.p}
      d=Math.min(p,d)
    }
    fast=Math.min(fast,time(d))
    if(time(d)<=1){now++;fire+=u.power}
    if(time(d)<=3)soon++
  }
  const path=gap(self,e),base=distance(e.home,self.home)
  let meet=101,target=lord.i,cost=Infinity,gas=0,wide=0,cover=0,ours=0,unknown=0
  for(let i=0;i<ground.length;i++){
    const a=self.field[i],b=e.field[i],t=ground[i]
    if(a>=101||b>=101)continue
    const x=a/Math.max(1,self.speed),y=b/Math.max(1,e.speed)
    if(Math.abs(x-y)>2)continue
    const quality=+('fhck'.includes(t)),site=+(t==='v'||t==='b')
    const score=Math.max(x,y)+.18*Math.abs(x-y)-.22*quality-.18*site
    if(score<cost){cost=score;target=i;meet=.5*Math.max(x,y)}
    if(x>10||y>10)continue
    wide++;cover+=quality;unknown+=+(t==='?');gas+=site;ours+=+(x<=y)
  }
  const zone=point(target,w),count=Math.max(1,wide),mix=self.power+e.power
  const visible=+(e.n>0),duel=+(teams.length===2)
  const retreat=(last?.closest??closest)-closest
  const refs=[our,their,self.pos,self.center,e.center,zone,e.home]
  const core=[1,duel,+(teams.length===3),board.leaders,(round-9)/6,+(round<5),+(round>=13),visible,
    closest/20,fast/4,head/5,+(fast<=1),+(fast<=2),+(fast<=4),+(head<=2),+(head<=4),
    (base-24)/15,(board.rich-2)/2]
  const x=[...core,board.wind/3,board.points/4,+(e.lord!==undefined),lord.hp/lord.maxHp,
    self.n/12,e.n/12,self.power/200,e.power/200,(e.power-self.power)/Math.max(1,mix),self.front/4,
    e.front/4,self.ranged/4,e.ranged/4,self.quick/4,e.quick/4,self.heal/20,e.heal/20,
    e.magic/100,self.magic/100,e.heroes/4,self.heroes/4,e.gear/5,self.gear/5,
    e.plus/50,e.minus/50,self.plus/50,self.minus/50,now/4,soon/6,focus/120,fire/60,retreat/5,
    (last?.head??head)-head,(e.n-(last?.n??e.n))/4,+(!!last),+(last?.n===0&&visible>0),
    path/25,(path-closest)/8,meet/5,wide/50,cover/count,ours/count,gas/count,unknown/count,+(wide===0),
    distance(our,self.pos)/10,distance(e.center,self.pos)/20,distance(e.home,e.center)/10,
    distance(e.pos,self.pos)/25,Math.min(1,other/35),(other-path)/15*(1-duel),+(!duel&&other<path),
    bystanders.filter(t=>t.n>0).length/2,
    bystanders.filter(t=>gap(e,t)<7.5).length/2,visible*(other-path)/12*(1-duel),
    visible*retreat/4,+(our===self.pos||distance(our,self.pos)===0),visible*(round-8)/6,
    +(round<5&&!visible),+(e.n>0&&fast<=2),+(e.n>0&&head<=2),+(fast<=1&&head<=1),
    +(e.n===0&&round>=14),+(closest<=2),+(closest<=4),+(closest<=7),+(closest<=10),
    self.units.filter(t=>t.front&&distance(t.p,lord.p)<=2).length/3,
    self.units.filter(t=>t.hp<t.maxHp*.55).length/4,+(e.n>0&&path>30)]
  if(!x.every(Number.isFinite))throw Error('Non-finite approach observation')
  return {x:x.map(clamp),size:core.length,refs,mem:{closest,head,n:e.n},path,meet,our,their,visible}
}
export function field(board,last=null){
  const cost=costMap(board),teams=board.groups.map(g=>team(g,board.w,cost))
  if(!teams[0].lord||teams.length<2||teams.length>4)throw Error('Invalid tactical board')
  return teams.slice(1).map((e,j)=>assess(board,teams,e,last?.[j]))
}
