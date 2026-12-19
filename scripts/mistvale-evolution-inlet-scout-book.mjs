// Materialize non-dominated training wins and prove one per solved seat
// by replaying its real commands against the unmodified native engine.
import assert from 'node:assert/strict'
import {relative,join,basename} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {setPriority,constants} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {verified,path} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as origin} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {root as defense} from './mistvale-evolution-inlet-refuge-run.mjs'
import {root as offense} from './mistvale-evolution-inlet-refuge-all.mjs'
import {root as retry,series} from './mistvale-evolution-inlet-refuge-retry.mjs'
import {root as lab} from './mistvale-evolution-inlet-scout-lab.mjs'
import {root as relay} from './mistvale-evolution-inlet-scout-relay.mjs'
import {root as fit} from './mistvale-evolution-inlet-scout-fit.mjs'
import {names} from './mistvale-evolution-inlet-scout-live.mjs'
import {result} from './mistvale-evolution-inlet-scout-learn.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-scout-book.mjs')].sort())
export const root=join(home,'scout-book',revision)
const eq=assert.deepEqual
const armDir=(p,j)=>join(p,'map-'+j)
export function frontier(entries){
  const wins=Array.from(new Map(entries.filter(t=>t.y.win).map(t=>[t.y.hash,t])).values())
  return wins.filter(x=>!wins.some(y=>improves(x.y,y.y))).sort((a,b)=>
    a.y.rounds-b.y.rounds||a.y.losses-b.y.losses||a.y.actions-b.y.actions)
}
export function summarize(rows){
  const count=f=>rows.filter(f).length
  const phases=['base','six','twelve','flank','relay']
  const byStep=Object.fromEntries(phases.map((stage,i)=>[stage,count(t=>t.first&&phases.indexOf(t.first)<=i)]))
  return {maps:new Set(rows.map(t=>t.i)).size,seats:rows.length,byStep,live:count(t=>t.live.win),
    missed:count(t=>!t.live.win&&t.front.length),improved:count(t=>t.base.win&&t.front.some(q=>improves(t.base,q.y))),
    open:rows.filter(t=>!t.front.length).map(t=>[t.i,t.seat]),
    actions:rows.reduce((a,t)=>a+(t.front[0]?.y.actions??0),0)}
}
function linked(p,k,hash){
  const item=get(p,k)
  eq(digest(item),hash)
  return item
}
function page(p,begin,end,prev){
  const dir=join(p,'page-'+begin),commit=get(p,'closed-'+begin)
  eq([commit.begin,commit.end,commit.chain],[begin,end,prev])
  const t=linked(dir,'ticket',commit.key),rows=linked(dir,'rows',commit.rows)
  eq([t.chain,t.prev,t.begin,t.end],[prev,commit.prev,begin,end])
  eq(rows.map(r=>[r.i,r.seat]),t.jobs.map(q=>[q.m.i,q.seat]))
  return {dir,commit,t,rows}
}
function build(M,m,r,j,k,one,two,again){
  const {seat}=r
  const stamp=get(origin,'closed-'+j),games=[]
  const prior=verified(armDir(origin,j),stamp.ticket,m,null,'base')
  eq(terminal(prior.one.data,seat),r.b)
  function add(stage,p,key,arm,link,y){
    const side=arm==='base'?null:seat
    const q=verified(p,key,m,side,arm)
    eq([q.link,q.receipt.hash,q.receipt.repairs,q.one.data.combat,q.one.data.repairs,terminal(q.one.data,seat)],
      [link,q.one.data.hash,0,prior.one.data.combat,[],y])
    const file=relative(home,path(p,m,side,arm)).replaceAll('\\','/')
    games.push({stage,file,link,y,arm,data:q.one.data})
  }
  add('base',armDir(origin,j),stamp.ticket,'base',prior.link,r.b)
  for(const arm of names){
    const dir=arm.startsWith('v')?retry:['pair','marksman','repeat'].includes(arm)?offense:defense
    const seal=get(dir,'closed-'+(dir===retry?k:j))
    const {link,y}=r.arms[arm]
    add(dir===retry?'twelve':'six',armDir(dir,j),seal.key??seal.link,arm,link,y)
  }
  for(const [stage,p] of [['flank',one],['relay',two]]){
    const extra=p.rows.find(t=>t.i===r.i&&t.seat===seat)
    eq(!!extra,!games.some(t=>t.y.win))
    if(extra)for(const {name,y,link,key} of extra.games){
      eq(key,p.commit.key)
      add(stage,armDir(p.dir,j),key,name,link,y)
    }
  }
  const tags=['base','six','twelve','flank','relay']
  const first=tags.find(tag=>games.some(t=>t.stage===tag&&t.y.win))??null
  const top=frontier(games)
  if(top.length&&again)replay(M,null,m,top[0].data,()=>false)
  const keep=top.map(({data,...row})=>row)
  return {j,i:r.i,terrain:m.terrain,seat,base:r.b,live:result(r,r.selected),first,front:keep}
}
export async function run(mode,n=360){
  const verify=mode==='verify'
  assert.ok(['verify','follow','run'].includes(mode)&&Number.isSafeInteger(n)&&n>=72&&n<=360)
  const plans=[fit,lab,relay].map(p=>{
    const t=get(p,'plan')
    eq([t.split,t.revision],['search',basename(p)])
    return digest(t)
  })
  const plan={revision,split:'search',plans,limit:360,
    rule:'Only open leader boards. Keep every distinct nondominated trajectory. Replay fastest then lowest-loss representative per seat. Separate live scores. Search-only labels.'}
  const release=verify?()=>{}:lock(root)
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native(),history=[],order=series(360),stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan),a=plans[0],b=plans[1],c=plans[2]
    for(let begin=0;begin<n;){
      const tag='closed-'+begin,end=begin===0?72:begin+1
      while(!existsSync(join(relay,tag+'.json'))||!existsSync(join(fit,'closed-'+(end-1)+'.json'))){
        if(stop())return
        if(mode!=='follow')throw Error('Awaiting upstream page '+begin)
        await wait(30000)
      }
      if(stop())return
      const one=page(lab,begin,end,b),two=page(relay,begin,end,c),rows=[]
      b=digest(one.commit);c=digest(two.commit)
      eq(two.t.firstPass,b)
      const closed=existsSync(join(root,tag+'.json'))
      for(let k=begin;k<end;k++){
        const q=get(fit,'closed-'+k),j=order[k]
        eq([q.k,q.j,q.chain],[k,j,a]);a=digest(q)
        if(!q.key)continue
        const p=armDir(fit,j),{m}=linked(p,'ticket',q.key),records=linked(p,'rows',q.rows)
        assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
        eq(records.map(r=>[r.seat,r.i]),m.seats.map(i=>[i,m.i]))
        for(const r of records){
          if(stop())return
          const proof=build(M,m,r,j,k,one,two,verify||!closed)
          rows.push(proof)
          if(!closed)console.log('proof',m.i,r.seat,proof.first,proof.front[0]?.arm,proof.front[0]?.y.rounds)
        }
      }
      history.push(...rows)
      save(root,'rows-'+begin,rows,closed||verify)
      const seal={begin,end,chain,fit:a,lab:b,relay:c,rows:digest(rows),stats:summarize(history)}
      save(root,tag,seal,closed||verify)
      chain=digest(seal);begin=end
      if(rows.length)console.log('summary',begin,JSON.stringify(seal.stats))
    }
    if(n===360)save(root,'summary',{chain,stats:summarize(history)},verify)
  }finally{release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
