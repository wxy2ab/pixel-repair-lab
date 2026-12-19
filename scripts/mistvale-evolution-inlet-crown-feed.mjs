// Reconstruct the first legal public lord attack per physical seat and
// round. Actual orders, hidden HP and future labels never reach the scanner.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {open} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {board} from './mistvale-evolution-inlet-crown-board.mjs'

const eq=assert.deepEqual,file='mistvale-evolution-inlet-crown-threat.mjs'
const files=sources('mistvale-evolution-inlet-crown-feed.mjs')
const scanner=existsSync(new URL(file,import.meta.url))
if(scanner)sources(file,files)
const revision=version([...files])
export const root=join(home,'..','inlet-crown-feed',revision)
export const indices=Array.from({length:27},(_,j)=>j+184)
const priority=[203,201,202,204]
const order=[...priority,...indices.filter(k=>!priority.includes(k))]
export const queue=[2,3,4].flatMap(players=>order.map(index=>({index,players})))
function plan(){
  assert.ok(scanner,'Missing crown-threat.mjs')
  return {revision,split:'search',engine:environment(),victory:'leaders',opponent:'V13.12',
    horizon:30,queue,maps:486,seats:1458}
}
const key=(index,players)=>{
  assert.ok(indices.includes(index)&&[2,3,4].includes(players))
  return index+'-'+players
}
export const ready=(index,players)=>existsSync(join(root,'page-'+key(index,players)+'.json'))
export function status(){
  const n=queue.filter(t=>ready(t.index,t.players)).length
  return {root,running:alive(root),pages:n,total:queue.length,done:existsSync(join(root,'summary.json'))}
}
const cache=new Map()
function stage(index){
  if(!cache.has(index))cache.set(index,stages(index,index)[0])
  return cache.get(index)
}
function select(source,players){
  const maps=source.plan.maps.filter(m=>m.config.victory==='leaders'&&m.players===players)
  eq(maps.length,6)
  return maps
}
const chief=u=>u.side>0&&u.type==='leader'&&u.hp>0
export function capture(M,mask,live,scan){
  live.config.seed=0
  return mask.wrap(v=>({next(){
    const options=scan(M,v)
    if(!options.length)return null
    return {x:board(M,v,options),options:structuredClone(options)}
  }}))(live).next(live)
}
function labels(point){
  return {killed:false,attacks:0,allAttacks:0,allKilled:0,
    targets:point.options.map(t=>({target:t.target,attacks:0,killed:false,hpAfter:t.hp}))}
}
// Command counts are different from the number of hits or strikes. Do
// not credit a wild turn or the next seat's start effects to this player.
export function label(turn,point,action,before,after){
  if(action.kind==='end')return
  const y=point?.y
  for(const id of before){
    const hp=after.find(u=>u.id===id)?.hp??0
    const attack=action.kind==='attack'&&action.target===id
    turn.attacks+=+attack
    turn.killed+=+(hp<=0)
    if(!y)continue
    y.allAttacks+=+attack
    y.allKilled+=+(hp<=0)
    const j=y.targets.findIndex(t=>t.target===id)
    if(j<0)continue
    const row=y.targets[j]
    row.attacks+=+attack
    row.killed=hp<=0
    row.hpAfter=Math.max(0,hp)
    if(!j){y.killed=row.killed;y.attacks=row.attacks}
  }
}
export function replay(M,mask,map,ref,scan,{exhaustive=false}={}){
  const {one,receipt,link}=ref,{data}=one
  verifyTrace(data)
  eq([receipt.hash,receipt.n,receipt.repairs,data.terrain],[data.hash,data.trace.length,0,map.terrain])
  const rows=map.seats.map(seat=>({index:map.index,i:map.i,seat,players:map.players,
    terrain:map.terrain,limited:!!map.config.townLimits?.actions,link,base:terminal(data,seat),turns:[],points:[]}))
  const game=open(map.config)
  try{
    eq([game.s.rng>>>0,digest(M.mapOf(game.view()).tiles)],[data.combat,map.terrain])
    for(const [offset,[seat,round,a]] of data.trace.entries()){
      eq([game.side,game.s.round],[seat,round])
      if(round>30)break
      const row=rows[seat]
      if(row.turns.at(-1)?.round!==round)row.turns.push({round,offset,n:0,attacks:0,killed:0})
      const turn=row.turns.at(-1),step=turn.n++
      let point=row.points.at(-1)
      if(point?.round!==round){
        point=null
        // A visible enemy commander is necessary for every proposal. The
        // exhaustive verifier also visits frames without one (same output).
        if(exhaustive||M.v4Visible(game.s).units.some(chief)){
          const hit=capture(M,mask,game.view(),scan)
          if(hit){
            point={round,offset,step,...hit,y:labels(hit)}
            row.points.push(point)
          }
        }
      }
      const before=game.s.units.filter(chief).map(u=>u.id)
      assert.ok(game.act(a))
      label(turn,point,a,before,game.s.units)
    }
    if(game.s.phase!=='playing')eq(game.result(),data.result)
    return rows
  }finally{game.dispose()}
}
function validate(t,source,j){
  const {i,seat,base,link,points,turns}=t,row=source.rows[j]
  eq([i,seat,base,link],[row.i,row.seat,row.results.base,row.links.base])
  let prior=0
  for(const q of turns){
    assert.ok(q.round>prior&&q.round<=30&&q.n>0)
    prior=q.round
  }
  prior=0
  for(const p of points){
    const {round,offset,step,x,options,y}=p,turn=turns.find(t=>t.round===round)
    assert.ok(round>prior&&step>=0&&step<turn.n&&offset===turn.offset+step)
    prior=round
    eq([round,x.players,x.limited],[x.round,t.players,+t.limited])
    assert.ok(Object.values(x).every(Number.isFinite))
    assert.ok(options.length&&options.every((u,k)=>u.shots.length&&u.prob>=0&&u.prob<=1&&(!k||options[k-1].prob>=u.prob)))
    eq(y.targets.map(q=>q.target),options.map(q=>q.target))
    eq([y.killed,y.attacks],[y.targets[0].killed,y.targets[0].attacks])
    assert.ok(y.allAttacks<=turn.attacks&&y.allKilled<=turn.killed)
  }
}
export function stats(rows){
  const points=rows.flatMap(t=>t.points),turns=rows.flatMap(t=>t.turns)
  const count=ps=>({n:ps.length,fired:ps.filter(t=>t.y.attacks).length,killed:ps.filter(t=>t.y.killed).length})
  return {seats:rows.length,seen:rows.filter(t=>t.points.length).length,turns:turns.length,
    all:count(points),initial:count(points.filter(t=>!t.step)),later:count(points.filter(t=>t.step))}
}
function seal(index,players,source,rows){
  const maps=select(source,players)
  eq(rows.map(t=>[t.i,t.index,t.seat,t.terrain,t.players,t.limited]),
    maps.flatMap(m=>m.seats.map(k=>[m.i,index,k,m.terrain,players,!!m.config.townLimits?.actions])))
  for(const t of rows)validate(t,source,source.rows.findIndex(q=>q.i===t.i&&q.seat===t.seat))
  const fields=Object.keys(rows.flatMap(t=>t.points)[0]?.x??{})
  for(const t of rows)for(const p of t.points)eq(Object.keys(p.x),fields)
  return {revision,index,players,source:source.grid,fields:digest(fields),hash:digest(rows),stats:stats(rows)}
}
export function readPage(index,players){
  const k=key(index,players),stamp=get(root,'page-'+k),rows=get(root,'rows-'+k)
  eq(get(root,'plan'),plan())
  eq(stamp,seal(index,players,stage(index),rows))
  return rows
}
export const readDuels=index=>readPage(index,2)
export function read(index){
  const rows=[2,3,4].flatMap(n=>readPage(index,n))
  return rows.sort((a,b)=>a.i-b.i||a.seat-b.seat)
}
function build(M,mask,index,players,scan,verify){
  const s=stage(index),k=key(index,players),rows=[]
  for(const map of select(s,players)){
    const j=s.rows.findIndex(t=>t.i===map.i)
    const ref=artifact(s,j,'base')
    rows.push(...replay(M,mask,map,ref,scan,{exhaustive:verify}))
  }
  const stamp=seal(index,players,s,rows)
  save(root,'rows-'+k,rows,verify)
  save(root,'page-'+k,stamp,verify)
}
export async function run(mode,index,players){
  assert.ok(['--run','--verify','--read'].includes(mode))
  const verify=mode==='--verify',readOnly=mode==='--read'
  const tasks=queue.filter(t=>(!index||t.index===index)&&(!players||t.players===players))
  assert.ok(tasks.length)
  const {scan}=await import('./mistvale-evolution-inlet-crown-threat.mjs')
  const release=verify||readOnly?noop:lock(root),pages=[]
  let M,mask,undo
  try{
    save(root,'plan',plan(),verify||readOnly)
    console.log(root)
    for(const {index,players} of tasks){
      if(!verify&&!readOnly&&existsSync(join(root,'STOP')))break
      const k=key(index,players)
      if(!readOnly&&(verify||!ready(index,players))){
        if(!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
        build(M,mask,index,players,scan,verify)
      }
      const rows=readPage(index,players),page=get(root,'page-'+k)
      pages.push({index,players,hash:digest(page),stats:page.stats})
      console.log(JSON.stringify({k,...stats(rows)}))
    }
    if(pages.length===queue.length)save(root,'summary',{plan:digest(plan()),pages},verify||readOnly)
    return pages
  }finally{mask?.close();undo?.();release()}
}
function noop(){}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const mode=process.argv[2]??'--status'
  if(mode==='--status')console.log(JSON.stringify(status()))
  else await run(mode,Number(process.argv[3]),Number(process.argv[4]))
}
