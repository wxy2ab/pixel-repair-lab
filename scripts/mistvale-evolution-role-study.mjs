// Matched training interventions. Form the entire public move table
// before starting any continuations. Change the destination only and
// let all players replan, including after replaying the natural move.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {source} from './mistvale-evolution-fork-source.mjs'
import {atPoints} from './mistvale-evolution-observe-data.mjs'
import {rollout,validate,terminal} from './mistvale-evolution-fork-play.mjs'
import {roleMoves,moveVector} from './mistvale-evolution-role-moves.mjs'
import {matrix} from './mistvale-evolution-role-matrix.mjs'

const cases=[
  {i:1,offset:410,actor:35,enemy:24,compare:[[20,16]],
    title:'斐叶 · 林地与平地',caption:'锁定斐叶与柏柯。两处射距都是四格，比较双方的命中、伤害和反击。'},
  {i:16,offset:360,actor:34,enemy:18,compare:[[4,4]],
    title:'琪里 · 前排掩护',caption:'查看琪里与翠羽射手的反击。移到（4，4）后，奥丹在（5，3）提供掩护，距离与地形也有变化。'},
  {i:4,offset:568,actor:60,enemy:4,compare:[[13,20],[13,21]],
    title:'猎隼 · 相邻草地',caption:'两个草地落点移动消耗相同。比较同一目标能否被打到，再看其他队友的威胁变化。'}
]
const revision=version([import.meta.url,...['role-matrix','role-moves','fork-play','fork-source',
  'observe-data','known-forts'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(root,'training/mistvale/evolution/matrix',revision)
const tag='matrix-study/'+revision
const table=i=>join(dir,'tables',i+'.json.gz')
const game=id=>join(dir,'games',id+'.json.gz')
const xy=a=>a.x+','+a.y+','+(a.z??0)

function prepare(M,db,c,locked){
  const {actor,enemy,i,offset}=c,task=db.tasks[i],record=db.load(task)
  const {base}=record,[seat,round,original]=base.trace[offset]
  assert.deepEqual([seat,original.kind,original.id],[task.seat,'move',actor])
  const [{rows,gold}]=atPoints(M,record,[{offset,round}],live=>{
    const rows=roleMoves(M,live,original,matrix)
    return {rows,gold:live.gold[0]}
  })
  assert.ok(rows[0].original&&xy(rows[0].action)===xy(original))
  const index=new Map(rows.map(t=>[xy(t.action),t]))
  assert.equal(rows.length,index.size)
  const order=rows.toSorted((a,b)=>b.score-a.score||a.cost-b.cost)
  const selected=[rows[0],...c.compare.map(([x,y])=>index.get(x+','+y+',0'))]
  assert.ok(selected.every(Boolean))
  for(const candidate of [order[0],order.find(r=>!r.special&&r.cost<=rows[0].cost),
    order.findLast(r=>!r.special&&r.cost===rows[0].cost)]){
    if(candidate&&!selected.includes(candidate)&&selected.length<5)selected.push(candidate)
  }
  const menu=rows.map(t=>({action:t.action,cost:t.cost,special:t.special,score:t.score,
    delta:t.delta,features:t.features,change:t.change,vector:moveVector(t)}))
  const id='7-'+i,summary={id,i,seat,round,actor,enemy,offset,original,gold,total:rows.length,
    title:c.title,caption:c.caption,base:terminal(base,seat),menu}
  const moves=selected.map((t,k)=>{
    assert.ok(t.matrix.own.some(u=>u.id===actor)&&t.matrix.foes.some(u=>u.id===enemy))
    assert.equal(t.matrix.pairs.length,t.matrix.own.length*t.matrix.foes.length)
    const label=!k?'原步':k<=c.compare.length?'对照 '+k:t===order[0]?'静态最高':'移动备选'
    return {...t,label,focus:{ally:actor,enemy}}
  })
  // A move can change many pairs besides the moving actor's own row.
  // Retain all actual differences, including changes to other screens.
  const reference=rows[0].matrix
  const before=Object.fromEntries(['own','foes','pairs'].map(k=>
    [k,reference[k].map(u=>JSON.stringify(u))]))
  const more=rows.filter(t=>!selected.includes(t)).map(t=>{
    const {matrix:board,...rest}=t
    const diff={}
    assert.equal(board.round,reference.round)
    for(const k of Object.keys(before)){
      assert.equal(before[k].length,board[k].length)
      diff[k]=board[k].flatMap((item,n)=>JSON.stringify(item)===before[k][n]?[]:[[n,item]])
    }
    return {...rest,label:'其他落点',focus:{ally:actor,enemy},diff}
  })
  const data={summary,moves,more},link=digest([revision,db.key,data])
  if(!existsSync(table(i))){
    assert.ok(!locked)
    compress(table(i),{data,link})
  }
  const saved=packed(table(i))
  assert.equal(saved.link,link)
  assert.equal(link,digest([revision,db.key,saved.data]))
  return {i,id,link,selected:moves.map(t=>t.action),total:rows.length}
}

function task(db,c,k,locked,repeat){
  const {i}=c,record=db.load(db.tasks[i]),{base}=record
  const {data,link}=packed(table(i))
  assert.equal(c.link,link)
  assert.equal(link,digest([revision,db.key,data]))
  const {offset,round,original,gold,seat}=data.summary,action=data.moves[k].action
  const point={offset,round,original,context:{gold},options:{placement:[action]}}
  const id=digest([revision,link,base.hash,k])
  const path=game(id)
  if(!existsSync(path)||repeat){
    assert.ok(!locked||repeat)
    return {play:true,id,path,point,record,seat}
  }
  return {play:false,id,path,point,record,seat}
}
if(workerData===tag){
  const db=source('7',{worker:true}),M=runtime()
  installKnownForts(M)
  await batch(new URL(import.meta.url),tag,null,({c,k,locked,repeat})=>{
    const t=task(db,c,k,locked,repeat)
    let played
    if(t.play){
      const data=rollout(M,t.record,t.point,'placement')
      played=digest([t.id,data])
      if(!repeat)compress(t.path,{data,link:played})
    }
    const {data,link}=packed(t.path)
    assert.equal(link,digest([t.id,data]))
    if(played)assert.equal(link,played)
    const outcome=validate(t.record.base,t.seat,t.point,'placement',data)
    return {i:c.i,k,id:t.id,link,outcome}
  })
}
export function load(){
  const plan=read(join(dir,'plan.json')),summary=read(join(dir,'summary.json'))
  assert.equal(summary.plan,digest(plan))
  assert.equal(plan.revision,revision)
  return {cases:plan.cases.map(c=>{
    const {data,link}=packed(table(c.i))
    assert.equal(link,c.link)
    assert.equal(link,digest([revision,plan.source,data]))
    const {summary:s,moves}=data
    return {id:s.id,title:s.title,caption:s.caption,original:0,actor:s.actor,total:s.total,
      source:s.id+' · 第 '+s.round+' 回合 · 第 '+(s.offset+1)+' 条指令',
      more:data.more,moves:moves.map((t,k)=>{
        const item=summary.results.find(r=>r.i===s.i&&r.k===k)
        assert.ok(item)
        const proof=packed(game(item.id))
        assert.equal(proof.link,item.link)
        assert.equal(item.link,digest([item.id,proof.data]))
        assert.equal(item.outcome.hash,proof.data.hash)
        return {...t,outcome:item.outcome}
      })}
  })}
}
export async function study({verify=false,repeat=false,threads=3}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=10)
  const locked=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=verify||repeat?()=>{}:lock(dir)
  try{
    const db=source('7',{worker:true}),M=runtime(),restore=installKnownForts(M)
    let books
    try{books=cases.map(c=>prepare(M,db,c,locked))}finally{restore()}
    const plan={revision,source:db.key,cases:books}
    write(dir,'plan',plan,locked)
    const jobs=books.flatMap(c=>c.selected.map((_,k)=>({c,k,locked,repeat})))
    console.log(JSON.stringify({dir,choices:books.map(t=>t.total),jobs:jobs.length}))
    const results=await batch(new URL(import.meta.url),tag,jobs,null,threads)
    write(dir,'summary',{plan:digest(plan),results},locked)
    const report=load()
    for(const c of report.cases)console.log(JSON.stringify({id:c.id,
      moves:c.moves.map(t=>[xy(t.action),t.score,t.outcome.win,t.outcome.rounds,t.outcome.losses])}))
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'},threads:{type:'string'}}})
  if(v.threads)v.threads=Number(v.threads)
  await study(v)
}
