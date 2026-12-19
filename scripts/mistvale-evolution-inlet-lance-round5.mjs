// Replay through the first public decision of round five. No result or
// later command enters a feature. Counterfactual equivalence is checked
// separately for every seat, including those eliminated before R5.
import assert from 'node:assert/strict'
import {basename,join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {views} from './mistvale-evolution-inlet-shoal-window.mjs'
import {root as initial} from './mistvale-evolution-inlet-shoal-board.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-lance-round5.mjs')].sort())
export const root=join(home,'lance-round5',revision)
const sealed=(d,k)=>existsSync(join(d,k+'.json'))
const batch=b=>{assert.ok(Number.isSafeInteger(b)&&b>=1&&b<=30)}
const closed=b=>sealed(series,'closed-'+b)
const ready=b=>sealed(root,'page-'+b)

function upstream(b){
  batch(b)
  assert.ok(closed(b),'Upstream has not sealed batch '+b)
  const p=get(series,'plan'),ticket=get(series,'ticket-'+b),seal=get(series,'closed-'+b)
  eq([p.revision,p.split,p.batch,p.provenance.split,basename(initial)],
    ['48d9b5ad2487380457ac5ae349aaa6c577dc6cea0f0a1f5931d1e4885b8f4ac6','search',36,'search',
      '4e7c974ffae47e748c4478b6d9d51aad067fc6ffeb157ade778b8ccb75992bb0'])
  const last=b===1?null:get(series,'closed-'+(b-1))
  const priorTicket=b===1?p:get(series,'ticket-'+(b-1))
  eq([ticket.b,ticket.chain,seal.b,seal.tag,seal.ticket,seal.prior,ticket.maps.length,new Set(ticket.maps).size],
    [b,digest(priorTicket),b,ticket.tag,digest(ticket),digest(last??p),36,36])
  const raw=join(home,'variety',p.provenance.variety)
  eq(digest(get(raw,'plan')),p.provenance.upstream)
  return {ticket,seal,raw,upstream:last?.upstream??p.provenance.upstream}
}

export function read(b){
  const {ticket,seal}=upstream(b),page=get(root,'page-'+b)
  const rows=get(root,String(b)),schema=get(initial,'features')
  eq([page.b,page.revision,page.closed,page.ticket,page.schema,page.hash,rows.length],
    [b,revision,digest(seal),digest(ticket),digest(schema),digest(rows),72])
  const ids=Array.from(new Set(rows.map(t=>t.i)))
  eq(ids,ticket.maps.filter(i=>ids.includes(i)));eq(ids.length,24)
  eq(rows.map(t=>[t.i,t.seat]),page.refs.map(t=>[t.i,t.seat]))
  for(const t of rows)if(t.x!==null){
    eq(Object.keys(t.x),schema)
    assert.ok(Object.values(t.x).every(Number.isFinite))
  }
  return rows
}

function extract(M,mask,b,chain,verify){
  const {ticket,seal,raw,upstream:anchor}=upstream(b)
  const rows=[],refs=[]
  let mark=anchor
  for(const [k,i] of ticket.maps.entries()){
    const j=(b-1)*36+k,dir=join(raw,String(i)),stamp=get(raw,'map-'+(j+1))
    const p=get(dir,'plan'),m=p.map,saved=get(dir,'rows')
    eq([stamp.j,stamp.i,stamp.chain,stamp.key,stamp.hash,p.chain,p.split,m.i,saved.map(t=>t.seat)],
      [j,i,mark,digest(p),digest(saved),mark,'search',i,m.seats])
    assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
    mark=digest(stamp)
    const item=verified(dir,stamp.key,m,null,'base')
    eq([item.receipt.repairs,item.receipt.hash],[0,item.one.data.hash])
    if(!m.config.townLimits?.actions)continue
    const data=item.one.data,obs=views(M,mask,m,data,m.seats,[5])
    for(const t of saved){
      eq(t.links.base,item.link)
      const seat=t.seat,v=obs.get(seat+'/5'),links={base:item.link}
      for(const arm of ['line','guild']){
        const alt=verified(dir,stamp.key,m,seat,arm),d=alt.one.data
        eq([alt.link,alt.receipt.repairs,alt.receipt.hash],[t.links[arm],0,d.hash])
        links[arm]=alt.link
        const n=d.trace.findIndex(([k,r])=>k===seat&&r===5)
        eq(n,v?.offset??-1)
        if(v)eq(digest(d.trace.slice(0,n)),v.prefix)
        else eq(d.hash,data.hash)
      }
      refs.push({i,seat,links,offset:v?.offset??null,prefix:v?.prefix??null})
      rows.push({i,seat,x:v?.x??null})
    }
  }
  eq([rows.length,mark],[72,seal.upstream])
  const schema=get(initial,'features')
  for(const t of rows)if(t.x)eq(Object.keys(t.x),schema)
  const page={b,revision,chain,closed:digest(seal),ticket:digest(ticket),tag:ticket.tag,
    schema:digest(schema),hash:digest(rows),n:rows.length,missing:rows.filter(t=>!t.x).length,refs}
  save(root,String(b),rows,verify)
  save(root,'page-'+b,page,verify)
}

export function status(){
  let done=0,open=0
  while(done<30&&ready(done+1))done++
  while(open<30&&closed(open+1))open++
  return {root,alive:alive(root),upstream:open,done,complete:sealed(root,'summary')}
}
export async function run(mode,last=30){
  batch(last)
  assert.ok(['--follow','--run','--verify','--read'].includes(mode))
  const verify=mode==='--verify',readOnly=mode==='--read',follow=mode==='--follow'
  const release=verify||readOnly?()=>{}:lock(root)
  let M,mask,undo
  try{
    const schema=get(initial,'features'),p=get(series,'plan')
    const plan={revision,split:'search',series:digest(p),board:basename(initial),engine:environment(),
      features:digest(schema),batches:30,mapsPerBatch:24,seatsPerBatch:72,window:'first pre-action R5, limited only'}
    save(root,'plan',plan,verify||readOnly)
    save(root,'features',schema,verify||readOnly)
    console.log(root,process.pid)
    const pages=[]
    let chain=digest(plan)
    for(let b=1;b<=last;b++){
      const stop=()=>!verify&&!readOnly&&existsSync(join(root,'STOP'))
      if(stop())return
      if(follow&&!closed(b))console.log('awaiting closed batch',b,new Date().toISOString())
      while(!closed(b)){
        if(verify||readOnly)throw Error('Missing sealed upstream '+b)
        if(!follow||stop())return
        await wait(20000)
      }
      if(stop())return
      if(!ready(b)||verify){
        if(readOnly)throw Error('Missing feature page '+b)
        if(!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
        extract(M,mask,b,chain,verify)
      }
      const rows=read(b),page=get(root,'page-'+b)
      eq(page.chain,chain);chain=digest(page)
      pages.push({b,key:chain,n:rows.length,missing:page.missing})
      console.log('closed',b,rows.length,page.missing,chain)
    }
    if(last===30)save(root,'summary',{plan:digest(plan),pages,chain,seats:2160,
      missing:pages.reduce((n,t)=>n+t.missing,0)},verify||readOnly)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  if(process.argv[2]==='--status')console.log(status())
  else await run(process.argv[2],Number(process.argv[3]??30))
}
