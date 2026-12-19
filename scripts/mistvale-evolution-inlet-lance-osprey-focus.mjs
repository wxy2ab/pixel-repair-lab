// Two stationary weapon orders in a public active-seat view. A fixed
// exchange uses the engine's hit probabilities. Its next preview depends
// on BOTH survivors, including any lost supporter or spent plume.
import {exchange} from './mistvale-evolution-inlet-crossfire-policy.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'

const active=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
const withUnits=(v,units)=>Object.create(v,{units:{value:units,enumerable:true}})
const capped=p=>Math.max(0,Math.min(1,p))
const epsilon=1e-11
function better(a,b){
  if(!b)return true
  for(const delta of [a.kill-b.kill,b.loss-a.loss,a.damage-b.damage,b.taken-a.taken,
    b.revive-a.revive,a.firstKill-b.firstKill]){
    if(Math.abs(delta)>epsilon)return delta>0
  }
  return a.action.id<b.action.id||a.action.id===b.action.id&&a.action.attack<b.action.attack
}

function shots(M,s,t,u){
  const out=[]
  const gap=M.distance(u,t)
  for(const [attack,w] of M.stats(u).attacks.entries()){
    if(gap>w.reach)continue
    const duel=M.preview(s,u.id,t.id,attack)
    if(!duel)continue
    const {kill,loss,taken,dealt,revive=0,enemyRevive=0}=M.exchangeOdds(u,t,duel)
    const action={kind:'attack',id:u.id,target:t.id,attack}
    const rank=dealt+kill*t.hp+8*enemyRevive-.4*taken-10*loss
    out.push({u,action,duel,kill,loss,taken,damage:dealt,firstKill:kill,revive,enemyRevive,rank})
  }
  return out
}

// Use current units by ID. Duplicate or stale references cannot grant an
// extra order. Keep every legal weapon of the four strongest contributors.
function menu(M,v,target,shooters){
  if(!target||v.side!==0||v.phase!=='playing')return
  const known=v.units.filter(u=>u.hp>0&&(!v.fog||M.explored(v,u)))
  const t=known.find(u=>u.id===target.id)
  if(!t||!active(t)||!(t.side>0))return
  const ids=new Set(shooters.map(u=>u.id))
  const s=known.length===v.units.length?v:withUnits(v,known)
  const f=v.fog?publicField(M,s):null
  if(f&&!f.safe(t))return
  const groups=[]
  for(const u of known){
    if(!ids.has(u.id)||u.side||u.acted||!active(u))continue
    if(f&&(!f.safe(u)||!M.sight(s,u,t,f.tiles)))continue
    const options=shots(M,s,t,u)
    if(options.length)groups.push({u,options,rank:Math.max(...options.map(q=>q.rank))})
  }
  groups.sort((a,b)=>b.rank-a.rank||a.u.id-b.u.id)
  return {s,t,groups:groups.slice(0,4)}
}
function surviving(u,h){
  const live={...u,hp:Math.abs(h)}
  if(h<0)delete live.gear
  return live
}
function response(M,s,t,groups,first,x,y){
  const victim=surviving(t,y)
  const actor=x?{...surviving(first,x),acted:true,mp:0}:null
  const units=s.units.filter(u=>u!==first||actor).map(u=>u===first?actor:u===t?victim:u)
  const next=withUnits(s,units)
  let best=null
  for(const {u} of groups){
    if(u===first)continue
    for(const h of shots(M,next,victim,u))if(better(h,best))best=h
  }
  return best
}

function evaluate(M,s,t,groups,a,memo){
  const {u,action,firstKill,loss:firstLoss}=a
  let {kill,loss,damage,taken,revive,enemyRevive}=a,follow=0
  const partners=new Map()
  for(const {x,y,p} of exchange(M,u,t,a.duel)){
    // A fallen friendly commander ends the controlled FFA turn, even in
    // elimination mode where a separate remnant policy may take over.
    if(!y||!x&&u.type==='leader')continue
    const key=x+'/'+y
    if(!memo.has(key))memo.set(key,response(M,s,t,groups,u,x,y))
    const b=memo.get(key)
    if(!b)continue
    kill+=p*b.kill;loss+=p*b.loss
    damage+=p*b.damage;taken+=p*b.taken
    revive+=p*b.revive;enemyRevive+=p*b.enemyRevive
    follow+=p
    const id=b.u.id
    partners.set(id,(partners.get(id)??0)+p)
  }
  return {action,kill:capped(kill),firstKill,firstLoss,loss,damage,taken,revive,enemyRevive,
    follow:capped(follow),partners:[...partners].map(([id,p])=>({id,p:capped(p)}))}
}

export function focus(M,v,target,shooters){
  const offer=menu(M,v,target,shooters)
  if(!offer||offer.groups.length<2)return null
  const {s,t,groups}=offer
  let best=null
  for(const group of groups){
    const memo=new Map()
    for(const a of group.options){
      const pair=evaluate(M,s,t,groups,a,memo)
      if(better(pair,best))best=pair
    }
  }
  return {...best,pool:groups.map(g=>g.u.id)}
}

// Recompute after execution. The marginal partner frequencies above are
// diagnostics, not a queue. Pass the original pool's remaining shooters.
export function finish(M,v,target,shooters){
  const offer=menu(M,v,target,shooters)
  let best=null
  for(const group of offer?.groups??[])for(const h of group.options)if(better(h,best))best=h
  return best?.action??null
}
