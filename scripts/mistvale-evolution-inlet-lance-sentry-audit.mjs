// Retrospective diagnostics. Only the original SEARCH control commands are
// replayed. Never invoke AI, issue a variation, or read any evaluation games.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {open} from './mistvale-v138-ffa.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {root as shoal,source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {home,get,digest,grid} from './mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual
const root=join(home,'ferry-panel','725cfde93f8430c39d321e5aba18d84747cfd45bccd29583611d5088e6a2b419')
const panel='5a27f65702e3f617bacf2009cfe6113787a4be32f0ffd3c3fbfb94ce36861c4f'
const count=(rows,p)=>rows.filter(p).length
const group=(rows,f,g)=>Object.fromEntries([...Map.groupBy(rows,f)].map(([k,x])=>[k,g(x)]))
const tally=(rows,f)=>group(rows,f,x=>x.length)
// Each side spawns its leader and five units. Physical IDs are never rotated.
// See createFFA in mistvale-free-for-all.mjs. Only valid for this frozen engine.
const leader=seat=>1+6*seat
const hashTrace=trace=>createHash('sha256').update(trace.map(a=>JSON.stringify(a)+'\n').join('')).digest('hex')

function load(dir,key,map,seat,arm,link){
  const file=join(dir,'games',[map.i,seat??'all',arm].join('-')+'.json.gz')
  const {request,one,receipt,link:seal}=JSON.parse(gunzipSync(readFileSync(file)))
  const {terrain,trace,hash,repairs,result}=one.data
  eq([request,seal,digest([request,one,receipt])],[digest([key,map.i,map.terrain,seat,arm]),link,link])
  eq([terrain,hashTrace(trace),receipt.hash,receipt.n,repairs,receipt.repairs],[map.terrain,hash,hash,trace.length,[],0])
  eq(result.commands,map.seats.map(k=>count(trace,t=>t[0]===k)))
  return one
}

function baseline(cache,map,plan,rows){
  const k=String(map.index)
  if(!cache.has(k)){
    const stamp=get(grid,'batch-'+k),dir=join(grid,k,stamp.grid),q=get(dir,'plan')
    eq([digest(q),q.index,q.config.split,q.config.engine,q.config.opponent],
      [stamp.grid,map.index,'search',plan.engine,plan.opponent])
    cache.set(k,{stamp,dir,q})
  }
  const {stamp,dir,q}=cache.get(k)
  eq(q.maps.find(m=>m.i===map.i),map)
  const tasks=q.tasks.filter(t=>t.i===map.i)
  eq(tasks.map(t=>t.seat),map.seats)
  const base=tasks.map(t=>t.items.find(a=>a.arm==='base'))
  eq(base[0],base[1]);eq(base[0].from,'base')
  const link=base[0].link??rows[0].link
  eq(rows.map(t=>t.link),[link,link])
  const key=base[0].link?q.stamp.key:stamp.grid,folder=base[0].link?join(home,'resume',q.parent,k,key):dir
  return load(folder,key,map,null,'base',link)
}

export function collect(){
  const plan=get(root,'plan'),data=get(root,'rows'),summary=get(root,'summary')
  eq([digest(plan),digest(data),summary.key,summary.rows,plan.split,plan.maps.length,data.length],
    [panel,'b625db02376c4b93abca1ea173516c88ab037871833446d2e3b78e1c21d0c0d1',panel,digest(data),'search',84,168])
  const rows=[],cache=new Map()
  for(const [j,m] of plan.maps.entries()){
    const {i,config:c}=m,d=join(root,String(i)),o=get(d,'opening'),batch=data.slice(2*j,2*j+2)
    assert.ok(c.seed>0&&c.seed<0x80000000&&c.townLimits.actions>0&&c.victory==='leaders')
    eq(m.seats,[0,1])
    eq(get(root,'map-'+j),{key:panel,j,i,opening:digest(o),rows:digest(batch)})
    const ref=baseline(cache,m,plan,batch)

    rows.push({cohort:'Ferry',m,d:ref.data})
  }
  eq(digest(get(shoal,'closed-131')),'4f72248aae84390eafd3d00cf663b4823db984b0e5c04d994073f4163da0df37')
  for(let j=0;j<132;j+=3){
    const src=source(j),{m}=src
    if(m.config.victory!=='leaders')continue
    eq(m.seats,[0,1])
    rows.push({cohort:'Shoal',m,d:control(src).data})
  }
  eq(rows.length,106)
  const M=native(),undo=installKnownForts(M)
  try{return rows.map(t=>row(M,t))}finally{undo()}
}
// Only public game.view() data and the two public starting keeps. Cheap estimates,
// excluding terrain, blocking, consumables, line of sight and movement buffs.
export function frame(M,v,home,away){
  const units=v.units.filter(u=>!u.z&&!u.guard&&!u.transport&&u.hp>0&&
    (!u.side||!v.fog||M.explored(v,u)))
  const own=units.filter(u=>!u.side&&u.type!=='leader'),foes=units.filter(u=>u.side===1)
  const lord=units.find(u=>!u.side&&u.type==='leader'),seen=foes.find(u=>u.type==='leader')
  assert.ok(lord)
  const closer=(u,p,d)=>M.distance(u,p)<=d
  const reach=(u,p,turns)=>closer(u,p,M.stats(u).reach+M.stats(u).mp*turns)
  const near=own.filter(u=>closer(u,lord,2))
  return {away:M.distance(lord,home),army:own.length,escort:near.length,
    frontline:count(near,u=>['armor','line'].includes(M.stats(u).role)),
    heal:count(near,u=>M.stats(u).heal>0),
    cluster:Math.max(0,...own.map(u=>count(own,w=>closer(u,w,2)))),
    exposed:+!near.length,visible:foes.length,leaderSeen:+!!seen,
    threat:count(foes,u=>reach(u,lord,1)),nearby:count(foes,u=>reach(u,lord,2)),
    range:count(foes,u=>reach(u,lord,0)),crowd:count(own,u=>closer(u,away,8)),
    forward:count(own,u=>reach(u,away,1)),race:count(own,u=>reach(u,away,2)),
    moving:count(own,u=>M.distance(u,home)>4),distance:own.length?Math.min(...own.map(u=>M.distance(u,away))):null}
}
export function eventNames(a,s){
  const names=[]
  if(a.kind==='move')names.push(a.id===leader(s)?'exit':'move')
  if(a.kind==='attack'){
    names.push('fire')
    if(a.target===leader(1-s))names.push('attack')
  }
  if(a.kind==='order')names.push('order',a.order)
  if(a.kind==='use'&&a.item==='tailwind')names.push('wind')
  return names
}
function row(M,{cohort,m,d}){
  const g=open(m.config),seats=[0,1].map(()=>({entry:[],end:[],events:{}}))
  try{
    eq([g.s.rng>>>=0,digest(M.mapOf(g.view()).tiles),m.config.victory],[d.combat,m.terrain,'leaders'])
    const spawns=M.mapOf(g.view()).spawns.filter(p=>p.type==='leader')
    const home=[0,1].map(s=>spawns.find(u=>u.side===s))
    for(const [i,[s,r,a]] of d.trace.entries()){
      if(s!==g.side||r!==g.s.round)throw Error('Trace divergence '+m.i+'@'+i)
      const {entry,end,events}=seats[s]
      const observe=()=>frame(M,g.view(),home[s],home[1-s])
      if(!entry[r]){
        if(r===1)eq(g.view().units.find(u=>u.id===leader(s)&&!u.side)?.type,'leader')
        entry[r]=observe()
      }
      if(a.kind==='end')end[r]=observe()
      for(const k of eventNames(a,s))events[k]??={r,i}
      const resolved=g.act(a)
      for(const e of resolved)if(e.kind==='strike'&&e.damage>0){
        const attacker=e.target===1?1:e.target===7?0:null
        if(attacker!==null)seats[attacker].events.hit??={r,i,s}
      }
    }
    eq(g.result(),d.result)
    return {cohort,i:m.i,limited:!!m.config.townLimits?.actions,fog:m.config.fog,w:d.result.winner,seats}
  }finally{g.dispose()}
}
