// Browser-safe legal action featurization. No script calls a strategic AI.
import {field} from './mistvale-rl-field.mjs'
import {town} from './mistvale-rl-town.mjs'
export const kinds=['end','move','attack','skill','promote','levelHero','talent','bond','learn','order',
  'recruit','hireHero','use','equip','unequip','economy']
export const ops=['build','upgrade','capital','heritage','fortify','project','buy','sell','craft','train']
export const actionKey=a=>Object.keys(a).filter(k=>a[k]!==undefined&&!(k==='z'&&!a[k])&&!(k==='attack'&&!a[k]))
  .sort().map(k=>k+'='+a[k]).join(',')
export function random(seed){
  let s=seed>>>0
  return ()=>{s=(s+0x6D2B79F5)>>>0;let t=Math.imul(s^(s>>>15),1|s)
    t^=t+Math.imul(t^(t>>>7),61|t)
    return ((t^(t>>>14))>>>0)/4294967296}
}
export function newTurn(v){
  return {n:0,limit:Math.min(160,36+4*v.units.filter(u=>!u.side&&u.hp>0).length),
    trades:0,sold:new Set(),bought:new Set(),equipped:new Set(),last:new Map(),history:new Array(kinds.length).fill(0)}
}
export function record(turn,a){
  turn.n++;turn.history[kinds.indexOf(a.kind)]++
  if(a.kind==='move')turn.last.set(a.id,[a.x,a.y])
  if(a.kind==='equip'||a.kind==='unequip')turn.equipped.add(a.id)
  if(a.kind==='economy'&&['buy','sell'].includes(a.op)){
    turn.trades++;(a.op==='sell'?turn.sold:turn.bought).add(a.type)
  }
}
function allow(turn,a){
  if(a.kind==='equip'||a.kind==='unequip')return !turn.equipped.has(a.id)
  if(a.kind==='economy'&&['buy','sell'].includes(a.op))
    return turn.trades<24&&!(a.op==='sell'?turn.bought:turn.sold).has(a.type)
  return true
}
export function menu(M,v,turn){
  const end={kind:'end'}
  if(turn.n>=turn.limit)return [end]
  return [end,...field(M,v),...town(M,v).filter(a=>allow(turn,a))]
}
export function sample(all,rand,cap=64,teacher=null){
  if(!(Number.isInteger(cap)&&cap>=2))throw Error('Small menu')
  if(all[0]?.kind!=='end')throw Error('Missing end')
  if(all.length<=cap)return all
  const out=[all[0]],groups=new Map()
  for(const a of all.slice(1)){
    const k=a.kind
    if(!groups.has(k))groups.set(k,[])
    groups.get(k).push(a)
  }
  // Stratify by command, then draw the rest uniformly. No action score
  // is used here. A fixed proposal stream is replayable by the trainer.
  function draw(q){
    const i=Math.floor(rand()*q.length),x=q[i]
    q[i]=q.at(-1);q.pop()
    return x
  }
  for(const q of groups.values())if(out.length<cap)out.push(draw(q))
  const more=[...groups.values()].flat()
  while(out.length<cap)out.push(draw(more))
  // Optional inclusion is only for recorded behavior cloning, never RL.
  if(teacher&&teacher.kind!=='end'&&all.includes(teacher)&&!out.includes(teacher))
    out[1+Math.floor(rand()*(cap-1))]=teacher
  return out
}
function category(s){
  let h=2166136261
  for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)
  return h>>>0
}
function descriptor(M,u,v){
  if(!u)return Array(18).fill(0)
  const t=M.stats(u)
  return [1,+!u.side,+!!u.hero,+(u.type==='leader'),u.hp/t.hp,u.hp/80,
    u.mp/10,t.mp/10,t.reach/5,+!!u.acted,+!!u.gear,(u.level??0)/4,
    +!!u.tonic,(u.effects?.length??0)/6,(u.x??0)/50,(u.y??0)/40,
    Math.max(0,...t.attacks.map(w=>w.strikes*w.damage))/60,M.evasion(v,u)/80]
}
// Each row is numeric. Never embed physical IDs, archive offsets, hidden
// positions or random state. Tile and unit order are fixed by observe().
export function encode(M,v,o,turn,actions,history){
  const {width:w,height:h,units,tiles}=o,T=tiles[0].length,U=units[0].length
  const alive=v.units.filter(u=>u.hp>0&&(!u.side||!v.fog||M.explored(v,u)))
  if(alive.length!==units.length)throw Error('Unit order')
  const sums=Array.from({length:9},()=>new Float32Array(T)),counts=Array(9).fill(0)
  for(let i=0;i<tiles.length;i++){
    const p=Math.floor((i%w)*3/w)+3*Math.floor(Math.floor(i/w)*3/h)
    const row=sums[p],tile=tiles[i];counts[p]++
    for(let j=0;j<T;j++)row[j]+=tile[j]
  }
  const allies=new Float32Array(U),enemies=new Float32Array(U)
  let own=0
  const index=new Map(),info=new Map(),foes=[],friends=[]
  for(const [i,u] of alive.entries()){
    index.set(u.id,u)
    const row=u.side?enemies:allies
    if(!u.side)own++
    for(let j=0;j<U;j++)row[j]+=units[i][j]/(j<2?(j?h:w):1)
    info.set(u.id,descriptor(M,u,v))
    ;(u.side?foes:friends).push(u)
  }
  const empty=Array(18).fill(0)
  const global=[...o.global,own/25,foes.length/25,turn.n/turn.limit,turn.trades/24,
    ...turn.history.map(n=>Math.min(1,n/6))]
  // Separate exponential traces per seat. The trace stores observable
  // changes across decisions and rounds, never other seats' observations.
  const prev=history.mean??global
  const state=[1,...global,...global.map((x,i)=>x-prev[i])]
  history.mean=global.map((x,i)=>x*.12+prev[i]*.88)
  for(const [i,row] of sums.entries())for(const x of row)state.push(x/Math.max(1,counts[i]))
  for(const x of allies)state.push(x/Math.max(1,own))
  for(const x of enemies)state.push(x/Math.max(1,foes.length))
  const sizes=new Map()
  for(const a of actions)sizes.set(a.kind,(sizes.get(a.kind)??0)+1)
  const nullTile=new Array(T).fill(0),features=[],bias=[]
  for(const a of actions){
    if(!kinds.includes(a.kind))throw Error('Unknown action '+a.kind)
    const u=index.get(a.id),t=index.get(a.target),p=a.x!==undefined?a:t??u
    const tile=p&&p.x>=0&&p.y>=0&&p.x<w&&p.y<h?tiles[p.y*w+p.x]:nullTile
    const cats=Array(64).fill(0)
    for(const [key,s] of Object.entries({type:a.type,method:a.method,skill:a.skill,order:a.order,
      talent:a.talent,item:a.item,hero:a.hero,actor:u?.type,other:t?.type})){
      if(s===undefined)continue
      const id=category(key+'/'+s)
      cats[id%64]+=id&64?1:-1
    }
    let distance=0,near=0,line=0,closest=40,leader=40,danger=0
    if(p){
      if(u)distance=M.distance(u,p)
      for(const other of friends)if(other!==u&&M.distance(p,other)<=2)near++
      for(const other of foes){
        const d=M.distance(p,other),z=info.get(other.id)
        if(other.type==='leader')leader=Math.min(leader,d)
        closest=Math.min(closest,d)
        if(d<=z[8]*5)line++
        if(d<=z[8]*5+z[7]*10)danger++
      }
    }
    const f=[1,...kinds.map(k=>+(a.kind===k)),...ops.map(k=>+(a.op===k)),...cats,
      (a.attack??0)/4,(a.amount??0)/5,(a.branch??0)/2,distance/10,
      (p?.x??0)/w,(p?.y??0)/h,near/8,line/6,danger/8,closest/40,leader/40,
      +(!!u&&turn.last.has(u.id)),...(info.get(u?.id)??empty),...(info.get(t?.id)??empty),...tile]
    features.push(f)
    // A class with hundreds of legal destinations should not overwhelm
    // smaller menus when logits are still close to their initial values.
    bias.push(-Math.log(sizes.get(a.kind)))
  }
  return {state,features,bias}
}
