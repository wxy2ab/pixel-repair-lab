// Offline diagnostics only. All attack / interaction facts are labels
// from sealed SEARCH traces, not model inputs. X5 is the public exception.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {setPriority,constants} from 'node:os'
import {home,paired,grid,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
const eq=assert.deepEqual
const revision=digest(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))
export const root=join(home,'..','inlet-shoal-ffa',revision)
const previous='b099869d62ba98fbe3e2b254e38195374271059443bffc87e019f0c1815163e0'
const sum=(a,f)=>a.reduce((n,t)=>n+Number(f(t)),0)
export function facts(trace,players,seat){
  // The FFA adapter creates 6 units per side (leader first), disables
  // neutral spawns and waves. Check the allocation on every actor ID.
  const owner=Array.from({length:1+6*players},(_,i)=>Math.floor((i-1)/6))
  const order=[],spent={build:0,market:0,hire:0,recruit:0,boost:0,craft:0}
  let seen=0,own=null,third=null,enemyFirst=0,thirdAt5=0,outgoing=0,incoming=0
  let lordAttacked=null,lordStrike=null,targetBusy=false
  const fronts=new Set()
  for(const [s,r,a] of trace){
    if(a.id!==undefined&&owner[a.id]!==s)throw Error('Invalid actor '+JSON.stringify([s,r,a,owner[a.id]]))
    if(a.kind==='recruit'||a.kind==='hireHero')owner.push(s)
    if(s===seat&&r<=7){
      if(a.kind==='economy'){
        if(['build','upgrade','capital'].includes(a.op))spent.build++
        if(a.type==='market')spent.market++
        if(a.op==='craft')spent.craft++
      }
      if(a.kind==='recruit')spent.recruit++
      if(a.kind==='hireHero')spent.hire++
      if(a.kind==='use'&&['elixir','skyhorn','tailwind'].includes(a.item))spent.boost++
    }
    if(a.kind!=='attack')continue
    const t=owner[a.target]
    if(!Number.isInteger(t)||t<0||s===t)throw Error('Invalid target '+JSON.stringify([s,r,a,t]))
    const vs=t===seat||s===seat
    if(!vs){
      third??=r
      if(own===null)enemyFirst++
      if(r<5||r===5&&s<seat)thirdAt5++
      if(r<=10)seen++
      order.push({s,t,r})
      continue
    }
    own??=r
    if(t===seat){
      if(r<=10){incoming++;fronts.add(s)}
      if(a.target===1+6*seat)lordAttacked??=r
    }else{
      if(r<=10)outgoing++
      if(a.target===1+6*t&&lordStrike===null){
        lordStrike=r
        targetBusy=order.some(e=>e.r>=r-2&&(e.t===t||e.s===t))
      }
    }
  }
  return {own,third,enemyFirst,thirdAt5,third10:seen,outgoing,incoming,fronts:fronts.size,
    lordAttacked,lordStrike,targetBusy,...spent}
}
export function pairedStats(rows,a,b='base'){
  let won=0,gain=0,loss=0,changed=0,timeout=0,upper=0,old=0
  for(const t of rows){
    const y=t.results[a],z=t.results[b]
    old+=+z.win;won+=+y.win;gain+=+(y.win&&!z.win);loss+=+(!y.win&&z.win)
    changed+=+(y.hash!==z.hash);timeout+=+y.timeout
    upper+=+Object.values(t.results).some(x=>x.win)
  }
  return {n:rows.length,old,won,gain,loss,net:gain-loss,timeout,changed,upper}
}
function load(folder,key,m,seat,arm){
  const file=join(folder,'games',m.i+'-'+(seat??'all')+'-'+arm+'.json.gz')
  const {one,request,link,receipt}=JSON.parse(gunzipSync(readFileSync(file)))
  const {data}=one,{trace,hash,result}=data,h=createHash('sha256')
  for(const a of trace)h.update(JSON.stringify(a)+'\n')
  eq([request,link,receipt.hash,receipt.n,receipt.repairs,data.terrain,data.repairs,hash],
    [digest([key,m.i,m.terrain,seat,arm]),digest([request,one,receipt]),hash,trace.length,0,m.terrain,[],h.digest('hex')])
  return {trace,hash,result,link,combat:data.combat}
}
export function panels(index){
  const seal=get(grid,'batch-'+index),dir=join(grid,String(index),seal.grid)
  const plan=get(dir,'plan'),rows=get(dir,'rows'),oldDir=join(home,'resume',previous,String(index),plan.stamp.key)
  const q=get(paired,'batch-'+index),pdir=join(paired,String(index),q.key)
  const x=get(pdir,'positions'),meta=get(pdir,'plan'),end=get(pdir,'summary')
  eq([seal.index,plan.config.split,plan.index,plan.parent,digest(plan),digest(rows),rows.length],
    [index,'search',index,previous,seal.grid,seal.hash,108])
  eq([digest(meta),meta.split,meta.stamp,digest(end),end.key,end.positions],
    [q.key,'search',seal,q.chain,q.key,digest(x)])
  const out=[]
  let base
  for(const [j,t] of rows.entries()){
    if(t.players===2)continue
    const {i,seat,players,group,results,links}=t,m=plan.maps.find(t=>t.i===i)
    const {config:c}=m,task=plan.tasks[j],kind=group.split('/').slice(0,2).join('/')
    eq([m.players,c.sides,task.i,task.seat,x[j].i,x[j].seat],[players,players,i,seat,i,seat])
    assert.ok(c.seed>0&&c.seed<0x80000000&&m.seats.includes(seat))
    const name=kind==='eliminate/open'?'commit':kind==='leaders/open'?'march':'enlist'
    const mark=x[j].windows[name],view=mark?.x
    const inspect=kind==='eliminate/open'?['base','raid','late']:
      kind==='leaders/open'?['base','prior','selector']:['base','caravan']
    const records={}
    for(const arm of inspect){
      const {from,link}=task.items.find(t=>t.arm===arm),actor=from==='base'?null:seat
      const item=arm==='base'&&seat?base:
        load(link?oldDir:dir,link?plan.stamp.key:seal.grid,m,actor,from)
      if(arm==='base')base=item
      const {trace,hash,result:r}=item
      if(link)eq(item.link,link)
      eq([item.link,item.combat,results[arm]],[links[arm],t.combat,{hash,win:r.winner===seat,winner:r.winner,
        timeout:r.reason==='timeout',rounds:r.rounds,losses:r.losses[seat],actions:trace.length}])
      if(mark&&(arm==='base'||name==='commit'))eq(digest(trace.slice(0,mark.offset)),mark.prefix)
      records[arm]=facts(trace,players,seat)
    }
    const x5=name==='commit'&&mark?Object.fromEntries(['fronts','approach','backup','direct','wind','income',
      'strike_margin','strike_group','strike_visible','strike_ready','strike_second','strike_others','strike_axes']
      .map(k=>[k,view[k]])):null
    if(x5)eq(view.round,5)
    out.push({i,seat,index,players,kind,group,mode:c.mode,fog:c.fog,size:c.size,actions:c.townLimits?.actions??0,
      results,records,x5})
  }
  eq(out.length,84)
  return {index,grid:seal.grid,key:q.key,results:seal.hash,rows:out}
}
export function read(){
  const summary=get(root,'summary'),rows=[]
  for(const [j,key] of summary.pages.entries()){
    const page=get(root,'batch-'+(184+j))
    eq([page.index,digest(page),get(grid,'batch-'+page.index).hash],[184+j,key,page.results])
    rows.push(...page.rows)
  }
  eq([summary.revision,summary.split,summary.pages.length,rows.length],[revision,'search',27,2268])
  return rows
}
if(import.meta.main){
  const mode=process.argv[2]
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(mode))
  const pages=[]
  for(let j=184;j<=210;j++){
    const page=panels(j)
    save(root,'batch-'+j,page,mode==='--verify')
    pages.push(digest(page))
    if(j%4===0)console.log(j)
  }
  const summary={revision,split:'search',usage:'retrospective only',pages}
  save(root,'summary',summary,mode==='--verify')
  console.log(root,digest(summary),sum(read(),t=>t.seat===0))
}
