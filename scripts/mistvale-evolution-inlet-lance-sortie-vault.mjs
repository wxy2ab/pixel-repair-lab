// A read-through union for the same 258 SEARCH seats. Leave every
// producer's ledger and decisions intact, including the original losses.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified,path} from './mistvale-evolution-cairn-arena.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {actions,execute} from './mistvale-evolution-inlet-ferry-lineup.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {root as forward} from './mistvale-evolution-inlet-lance-breakwater-forward.mjs'
import {read,pending,include} from './mistvale-evolution-inlet-lance-breakwater-book.mjs'
import {divergence} from './mistvale-evolution-inlet-lance-breakwater-evidence.mjs'
import {root as transfer} from './mistvale-evolution-inlet-lance-sortie-transfer.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-sortie-vault.mjs')].sort())
export const root=join(home,'lance-sortie-vault',revision)
const local=f=>relative(home,f).replaceAll('\\','/')
const id=t=>t.i+'/'+t.seat
export function merge(t,ref,source,one){
  eq([ref.terrain,terminal(ref,t.seat),ref.repairs],[t.terrain,t.b,[]])
  const y=terminal(one,t.seat)
  eq(y.win,true)
  const diff=divergence(ref,one,t.seat)
  include(t,y,diff,source)
  return {i:t.i,seat:t.seat,arm:source.arm,hash:y.hash,prior:t.arm,round:diff.round,
    before:t.b.rounds,rounds:y.rounds,losses:y.losses,source}
}
function candidate(rt,d,key,m,base,k,name,label){
  const spec=actions.find(a=>a.name===name)
  assert.ok(spec)
  let pack,file
  if(spec.start===1){
    pack=verified(d,key,m,k,name)
    file=path(d,m,k,name)
  }else{
    file=join(d,'forks',[m.i,k,name].join('-')+'.json.gz')
    pack=packed(file)
    const off=base.one.data.trace.findIndex(([seat,r])=>seat===k&&r===spec.start)
    assert.ok(off>=0)
    eq(pack.request,digest([key,m.i,m.terrain,base.link,k,name,spec,off]))
    eq(pack.one.data.trace.slice(0,off),base.one.data.trace.slice(0,off))
  }
  const {one,receipt,request}=pack,link=pack.link??pack.seal
  eq([link,receipt.hash,receipt.repairs,terminal(one.data,k),digest([request,one,receipt])],
    [label.link??label.seal,label.y.hash,0,label.y,link])
  if(rt){
    eq(check(rt.M,m,one,k),receipt)
    const fresh=game(rt.M,rt.mask,m,k,execute(spec))
    eq(fresh.data.repairs,[])
    eq(digest(fresh.data),digest(one.data))
    eq(digest(fresh.orders),digest(one.orders))
  }
  return {data:one.data,link,file:local(file)}
}
function collect(origin,raw,bySeat,rt,entries){
  const p=get(origin,'plan'),isForward=origin===forward
  eq([p.split,p.opponent,p.source],['search',opponent,digest(get(raw,'plan'))])
  let chain=digest(p),n=0
  for(;n<1080&&existsSync(join(origin,'closed-'+n+'.json'));n++){
    const s=get(origin,'closed-'+n)
    eq([s.j,s.chain],[n,chain])
    chain=digest(s)
    const claim=isForward?s.body:s.receipt
    if(!claim)continue
    const upstream=get(raw,'map-'+(n+1)),i=upstream.i
    eq(digest(upstream),s.prior)
    if(!bySeat.has(i+'/0')&&!bySeat.has(i+'/1'))continue
    const rawdir=join(raw,String(i)),input=get(rawdir,'plan'),m=input.map
    eq([digest(input),input.split,m.i,m.players,m.config.victory],[upstream.key,'search',i,2,'leaders'])
    const base=verified(rawdir,upstream.key,m,null,'base')
    const dir=join(origin,'map-'+i),rows=get(dir,'rows'),ticket=get(dir,'ticket')
    eq([digest(rows),digest(ticket),ticket.base],[claim.rows,claim.ticket??claim.key,base.link])
    for(const row of rows){
      const seat=row.seat,t=bySeat.get(i+'/'+seat)
      if(!t)continue
      eq([t.n,t.terrain,t.goal],[2,m.terrain,'leaders'])
      const ref=t.arm==='base'?base:verified(rawdir,upstream.key,m,seat,t.arm)
      eq(ref.receipt.repairs,0)
      for(const [name,label] of Object.entries(row.trials)){
        if(!label.y.win)continue
        const d=label.borrow?join(forward,'map-'+i):dir
        const {data,file,link}=candidate(rt,d,digest(get(d,'ticket')),m,base,seat,name,label)
        const source={kind:isForward?'forward':'transfer',arm:name,file,link,parent:ref.link}
        entries.push(merge(t,ref.one.data,source,data))
      }
    }
  }
  return {n,chain}
}
export function union(rt){
  const book=read(),raw=join(home,'variety',get(series,'plan').provenance.variety)
  const bySeat=new Map(book.seats.map(t=>[id(t),t])),entries=[]
  const unresolved=new Set(book.seats.filter(t=>!t.wins.length).map(id))
  eq([bySeat.size,unresolved.size],[258,book.summary.unsolved])
  const sources={book:{through:book.through,key:book.key},forward:collect(forward,raw,bySeat,rt,entries),
    transfer:collect(transfer,raw,bySeat,rt,entries)}
  const missing=pending(book.seats),added=missing.filter(t=>unresolved.has(id(t))&&t.type==='polish').length
  const unsolved=missing.filter(t=>t.type==='rescue').length
  eq(unsolved,unresolved.size-added)
  const summary={original:book.summary.solved,added,solved:258-unsolved,unsolved,
    unique:book.seats.reduce((n,t)=>n+t.wins.length,0),
    frontier:missing.reduce((n,t)=>n+t.frontier.length,0)}
  return {revision,split:'search',sources,summary,entries,pending:missing}
}
if(import.meta.main){
  const flag=process.argv[2]??'--status'
  assert.ok(['--prove','--status'].includes(flag))
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const rt=flag==='--prove'?runtime():null
  try{
    const result=union(rt)
    if(rt){
      const key=digest(result)
      save(root,key,result)
      console.log(join(root,key+'.json'))
    }
    console.log(JSON.stringify({summary:result.summary,entries:result.entries.map(({source,...r})=>r)}))
  }finally{rt?.close()}
}
