// Observe every pre-order frame through R20. The separate event index
// explains zeros in a stationary matrix and is never exposed to features.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,grid,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {relations} from './mistvale-evolution-inlet-bastion-field.mjs'
import {read as starts} from './mistvale-evolution-inlet-shoal-board.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-shoal-contact.mjs')])
export const root=join(home,'..','inlet-shoal-contact',revision)
export const rounds=Array.from({length:20},(_,i)=>i+1)
const prefix=(key,x)=>Object.fromEntries(Object.entries(x).map(([k,n])=>[key+'_'+k,+n.toFixed(6)]))

export function view(M,v){
  if(!v.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0&&!u.z&&!u.transport&&!u.guard))return null
  const r=relations(M,v)
  assert.ok(r)
  return {players:v.gold.length,leaders:+(v.config.victory==='leaders'),fog:+!!v.fog,fullFog:+(v.config.fog==='all'),
    ...prefix('terrain',r.terrain),...prefix('matrix',r.role)}
}

function observe(M,mask,map,ref){
  const game=open(map.config),data=ref.one.data
  const turns=new Map()
  try{
    eq([game.s.rng>>>0,digest(M.mapOf(game.view()).tiles),data.repairs],[data.combat,map.terrain,[]])
    for(const [offset,[seat,round,a]] of data.trace.entries()){
      if(round>20)break
      eq([game.side,game.s.round],[seat,round])
      const k=seat+'/'+round
      if(!turns.has(k)){
        const v=game.view()
        v.config.seed=0
        const x=mask.wrap(live=>({next:()=>view(M,live)}))(v).next(v)
        turns.set(k,{x,offset,moved:new Set(),attacks:0,afterMove:0})
      }
      // Only post-hoc event labels, computed after observing x. Ignore
      // neutral encounters, transports, town targets and damage-only spells.
      const t=turns.get(k)
      if(a.kind==='move')t.moved.add(a.id)
      if(a.kind==='attack'){
        const attacker=game.s.units.find(u=>u.id===a.id),target=game.s.units.find(u=>u.id===a.target)
        if(attacker&&!attacker.side&&!attacker.z&&!attacker.guard&&!attacker.transport&&
            target?.side&&!target.guard&&!target.transport&&!target.z){
          t.attacks++
          t.afterMove+=+t.moved.has(a.id)
        }
      }
      assert.ok(game.act(a))
    }
    return turns
  }finally{game.dispose()}
}

function stage(index){
  assert.ok(Number.isInteger(index)&&index>=205&&index<=210)
  const stamp=get(grid,'batch-'+index),dir=join(grid,String(index),stamp.grid),plan=get(dir,'plan')
  eq([digest(plan),plan.config.split,plan.index,plan.tasks.length,plan.maps.length],[stamp.grid,'search',index,108,36])
  return {stamp,dir,plan,grid:stamp.grid}
}

function generate(M,mask,index,verify){
  const source=stage(index),{plan,stamp}=source,archived=get(source.dir,'rows')
  eq(digest(archived),stamp.hash)
  const rows=[],refs=[],byMap=new Map()
  for(const m of plan.maps){
    assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
    const j=plan.tasks.findIndex(t=>t.i===m.i)
    const ref=artifact(source,j,'base')
    const turns=observe(M,mask,m,ref)
    byMap.set(m.i,{link:ref.link,turns,end:ref.one.data.result.rounds})
  }
  const first=starts(index)
  for(const [j,{i,seat}] of plan.tasks.entries()){
    const {link,turns,end}=byMap.get(i),a=archived[j],prior=first[j]
    eq([a.i,a.seat,a.links.base,prior.i,prior.seat],[i,seat,link,i,seat])
    for(const round of rounds){
      const t=turns.get(seat+'/'+round),x=t?.x??null
      if(round===1){
        eq(!!x,!!prior.x)
        if(x)for(const k in x)eq(x[k],prior.x[k],k)
      }
      rows.push({i,seat,round,x})
      refs.push({link,offset:t?.offset??null,state:x?'live':t?'noLeader':round>end?'ended':'noOrder',
        attacks:t?.attacks??0,afterMove:t?.afterMove??0})
    }
  }
  const fields=Object.keys(rows.find(t=>t.x).x)
  save(root,'fields',fields,verify)
  save(root,String(index),rows,verify)
  save(root,'page-'+index,{revision,index,source:source.grid,fields:digest(fields),hash:digest(rows),refs},verify)
}

export function read(index){
  const src=stage(index),page=get(root,'page-'+index),rows=get(root,String(index)),fields=get(root,'fields')
  eq([page.revision,page.source,page.index,page.hash,page.fields,rows.length,page.refs.length],
    [revision,src.grid,index,digest(rows),digest(fields),2160,2160])
  for(const [j,t] of rows.entries()){
    const q=src.plan.tasks[Math.floor(j/20)]
    eq([t.i,t.seat,t.round,!!t.x],[q.i,q.seat,1+j%20,page.refs[j].state==='live'])
    if(t.x){
      eq(Object.keys(t.x),fields)
      assert.ok(Object.values(t.x).every(Number.isFinite))
    }
  }
  return rows
}

const events={
  visible:x=>x.matrix_foes>0,attack:x=>x.matrix_attack>0,danger:x=>x.matrix_danger>0,
  edge:x=>x.matrix_attack>0||x.matrix_danger>0,damage:x=>x.matrix_damage>0,
  kill:x=>x.matrix_kill>0,risk:x=>x.matrix_risk>0,buffs:x=>x.matrix_buffs>0,
  debuffs:x=>x.matrix_debuffs>0,favorable:x=>x.matrix_favorable>0,adverse:x=>x.matrix_adverse>0,
  stationary:x=>x.matrix_support>0,near:x=>x.matrix_reach>0
}
export function summarize(joined){
  const live=joined.filter(t=>t.x)
  const count=f=>live.filter(f).length
  const by=state=>joined.filter(t=>t.ref.state===state).length
  const result={n:joined.length,live:live.length,noLeader:by('noLeader'),ended:by('ended'),noOrder:by('noOrder')}
  for(const [k,f] of Object.entries(events))result[k]=count(t=>f(t.x))
  Object.assign(result,{issued:count(t=>t.ref.attacks>0),moved:count(t=>t.ref.afterMove>0),
    issuedWithoutEdge:count(t=>t.ref.attacks>0&&!events.edge(t.x)),
    movedWithoutEdge:count(t=>t.ref.afterMove>0&&!events.edge(t.x)),
    issuedUnseen:count(t=>t.ref.attacks>0&&!events.visible(t.x)),
    issuedWithoutAttack:count(t=>t.ref.attacks>0&&!events.attack(t.x)),
    sameGround:count(t=>events.stationary(t.x)&&!events.edge(t.x))})
  return result
}
export function firsts(rows){
  const keys=['visible','edge','attack','danger','damage','risk','stationary','issued','moved']
  const hist=Object.fromEntries(keys.map(k=>[k,Array(21).fill(0)]))
  for(const group of Map.groupBy(rows,t=>t.i+'/'+t.seat).values()){
    for(const k of keys){
      const t=group.find(t=>t.x&&(k==='issued'?t.ref.attacks>0:k==='moved'?t.ref.afterMove>0:events[k](t.x)))
      hist[k][t?.round??0]++
    }
  }
  return hist
}
export function run(mode,last=210){
  assert.ok(['--run','--verify','--read'].includes(mode)&&Number.isInteger(last)&&last>=205&&last<=210)
  const verify=mode==='--verify',readOnly=mode==='--read',release=verify||readOnly?()=>{}:lock(root)
  let M,mask,undo
  try{
    const plan={revision,split:'search',engine:environment(),maps:216,seats:648,pages:[205,210],
      rounds,source:'grid base R1-R20 pre-order, no policy execution',exposure:'leader alive, first recorded own order'}
    save(root,'plan',plan,verify||readOnly)
    console.log(root)
    const pages=[],rows=[]
    for(let i=205;i<=last;i++){
      if(!verify&&!readOnly&&existsSync(join(root,'STOP')))return
      if(verify||!existsSync(join(root,'page-'+i+'.json'))){
        if(readOnly)throw Error('Missing page '+i)
        if(!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
        generate(M,mask,i,verify)
      }
      const data=read(i),meta=get(root,'page-'+i)
      const joined=data.map((t,j)=>({...t,ref:meta.refs[j]}))
      rows.push(...joined)
      pages.push({i,key:digest(meta),active:joined.filter(t=>t.x).length})
      console.log(i,pages.at(-1).active)
    }
    if(last===210){
      eq([new Set(rows.map(t=>t.i)).size,rows.length],[216,12960])
      const result={key:digest(plan),pages,all:summarize(rows),
        rounds:rounds.map(round=>({round,...summarize(rows.filter(t=>t.round===round))})),
        first:firsts(rows),players:[2,3,4].map(n=>summarize(rows.filter(t=>t.x?.players===n)))}
      save(root,'summary',result,verify||readOnly)
      console.log(result.all)
      return result
    }
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  run(process.argv[2],Number(process.argv[3]??210))
}
