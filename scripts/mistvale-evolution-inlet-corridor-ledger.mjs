// Index only the anchored SEARCH corpus. Audit reads command receipts,
// never invokes an engine or a policy, and never mutates the sources.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {readIndex,replay,dirs,chains,checkMap} from './mistvale-evolution-inlet-bastion-index.mjs'

const eq=assert.deepEqual
export const root=join(home,'../inlet-corridor-ledger')
const pins={
  index:'098f6b7ecae3a136b38928f60073876eca34ce18adc64bf4142cab8473a088cd',
  post:'5515d7efe45d07a14a126a38c8b1723e45ca1927120a4f51ee00601c35585368',
  lord:'2349e2cde6769c5e7a1876fa0b6e3190534c6f166cccf1455de75a602c1b8bc3',
  follow:'27fd86890adec12e1e8c19469565b8001a88510a1d43f3bd46c646184dc6580f'
}
const folders={post:join(home,'bastion-post','f48aab686d0450180813febf838d4b4c9e4b4383a07955e778a6b14e6529b9fa'),
  lord:join(home,'bastion-lord',pins.lord),follow:join(home,'bastion-lord-follow',pins.follow)}
const postDir=j=>join(folders.post,'seat-'+j)
const tag=(i,s)=>i+'/'+s
const arms=['vigor','vigor-temper']
function difference(a,b){
  let j=0
  while(j<a.length&&JSON.stringify(a[j])===JSON.stringify(b[j]))j++
  return j===a.length&&j===b.length?null:{offset:j,now:a[j]??null,was:b[j]??null}
}
export function verifyExtra(r,t){
  const {map,i,seat}=r,{source,arm,link,hash,key,j}=t
  checkMap(map);eq(i,map.i)
  assert.ok([0,1].includes(seat))
  if(source==='post'){
    assert.match(arm,/^(guard|evade)-late-(tenth|always|attack)$/)
    assert.ok(Number.isSafeInteger(j)&&j>=1&&j<=66)
    eq(key,digest(get(postDir(j),'plan')))
  }else{
    assert.ok(['lord','follow'].includes(source)&&arms.includes(arm))
    eq(key,pins[source])
  }
  const d=source==='post'?postDir(j):folders[source]
  const file=join(d,'games',[i,seat,arm].join('-')+'.json.gz')
  const g=JSON.parse(gunzipSync(readFileSync(file))),{request,one,receipt}=g
  eq([request,g.link,digest([request,one,receipt])],[digest([key,i,map.terrain,seat,arm]),link,link])
  const {data:x}=one,h=createHash('sha256'),counts=[0,0]
  for(const a of x.trace){
    assert.ok([0,1].includes(a[0])&&Number.isSafeInteger(a[1]))
    counts[a[0]]++
    h.update(JSON.stringify(a)+'\n')
  }
  eq([x.terrain,x.combat,x.repairs,x.hash,h.digest('hex'),x.result.commands,receipt.hash,receipt.n,receipt.repairs],
    [map.terrain,map.config.seed,[],hash,hash,counts,hash,x.trace.length,0])
  for(const e of one.orders[seat])eq(x.trace[e.offset],[seat,e.round,e.action])
  return one
}
function label(one,seat){
  const {hash,result:f,trace}=one.data
  return {hash,win:f.winner===seat,winner:f.winner,timeout:f.reason==='timeout',
    rounds:f.rounds,losses:f.losses[seat],actions:trace.length}
}
function side(f,s){
  return {lord:f.lordHP[s],troops:f.survivors[s],hp:f.hp[s],lost:f.losses[s],out:f.outAt[s]}
}
function add(r,t,one,y){
  eq(label(one,r.seat),y)
  const f=one.data.result
  const outcome={...y,reason:f.reason,own:side(f,r.seat),enemy:side(f,1-r.seat)}
  const old=r.traces.find(a=>a.hash===y.hash)
  if(old)eq(old,outcome)
  else r.traces.push(outcome)
  r.attempts.push({...t,hash:y.hash,weight:+!old})
}
const prior=r=>({...r,traces:r.traces.map(({reason,own,enemy,...y})=>y)})
function base(r){return replay(prior(r),r.attempts[0])}
function training(r,t,source,origin,offers){
  const {arm,link,y,paid}=t,key=pins[source],ref={source,arm,key,link,hash:y.hash}
  const reused=!!t.reused,one=reused?origin:verifyExtra(r,ref)
  if(reused)eq([source,link,t.effects,paid],['follow',r.attempts[0].link,[],[]])
  else{
    eq(t.diff,difference(one.data.trace,origin.data.trace))
    eq(paid,one.orders[r.seat])
    const effects=one.observations.filter(e=>e.value.stage==='trained')
    eq(t.effects,offers?effects:effects.map(e=>e.value))
    if(offers)eq(one.observations.slice(0,offers.length),offers)
    else eq(t.probes,one.observations.filter(e=>e.value.stage==='quote').map(e=>e.value))
    eq([t.recomputed,paid.length,paid.map(o=>o.type)],[y.win,effects.length,arm.split('-').slice(0,paid.length)])
    for(const order of paid)eq(order.stage,'command/train-lord')
    if(paid.length)eq(t.diff.now,[r.seat,paid[0].round,paid[0].action])
    else eq(t.diff,null)
  }
  add(r,{...ref,reused,first:paid[0]?.offset??null,paid:paid.length,prior:r.traces[0].hash,
    cohort:offers?'paired':'selected-loss'},one,y)
}
function lord(db,lookup){
  const dir=folders.lord,p=get(dir,'plan'),key=digest(p),end=get(dir,'summary')
  eq([key,p.split,p.anchor,digest(end)],[pins.lord,'search',db.blocks[1].key,
    'b71c1e4208fc67ca4bd5becb018e15beb577597b9f06585a9ebdd50fb228245f'])
  eq(p.jobs.map(j=>[j.i,j.seat]),db.blocks[1].stats.unresolved)
  let chain=key
  for(const [j,q] of p.jobs.entries()){
    const {i,seat}=q,row=get(dir,'seat-'+(j+1)),r=lookup(i,seat),o=base(r)
    eq([q.map,q.prior,q.known,row.chain,row.key,row.i,row.seat,row.base,row.results.map(t=>t.arm)],
      [r.map,db.seat(i,seat).attempts[0],r.traces.map(t=>t.hash),chain,key,i,seat,label(o,seat),arms])
    for(const t of row.results)training(r,t,'lord',o)
    chain=digest(row)
  }
  eq(chain,end.chain)
  return chain
}
function follow(db,lookup){
  const dir=folders.follow,p=get(dir,'plan'),key=digest(p),end=get(dir,'summary')
  eq([key,p.split,p.bank,digest(end)],[pins.follow,'search',db.plan.bank,
    'da9fa8424eb27f1a939446361e4f1ba3340a3351bcb20c280dd0d6263440ea31'])
  const links=b=>Object.fromEntries(['flow','cover'].map(s=>[s,db.blocks[b-1].chains[s]]))
  let chain=key
  for(const {b,maps,source} of p.roster){
    const page=get(dir,'block-'+b)
    eq([page.chain,page.key,page.previous,page.links,page.b,page.rows.length],[chain,key,links(b-1),links(b),b,16])
    for(const m of maps){
      const {i}=m,rows=page.rows.slice(2*m.slot,2*m.slot+2),proof=get(dir,'offers-'+i)
      eq(get(dir,'map-'+i),{chain,key,b,rows})
      eq([proof.i,proof.key,proof.source,proof.b],[i,key,source,b])
      for(const seat of [0,1]){
        const r=lookup(i,seat),o=base(r),row=rows[seat],quotes=proof.offers[seat]
        const trigger=quotes.find(t=>t.value.action)??null
        eq([row.i,row.seat,row.base,row.link,row.evidence,row.trigger,proof.link,m,source],
          [i,seat,label(o,seat),r.attempts[0].link,digest(proof),trigger,row.link,r.map,r.attempts[0].ref.key])
        for(const arm of arms){
          const t=row[arm]
          eq(t.reused,!trigger)
          if(trigger)eq(t.paid[0].offset,trigger.offset)
          training(r,{...t,arm},'follow',o,quotes)
        }
      }
    }
    chain=digest(page);eq(chain,end.pages[b-3])
  }
  return chain
}
function post(lookup){
  const dir=folders.post,p=get(dir,'plan')
  let chain=digest(p)
  eq([chain,p.split,p.source],[pins.post,'search',chains.cover])
  for(let j=1;j<=66;j++){
    const q=p.jobs[j-1],folder=postDir(j),plan=get(folder,'plan'),key=digest(plan),done=get(folder,'done')
    const {row}=done,{i,seat,diagnostic}=row,r=lookup(i,seat),b=r.b
    const page=get(dirs.cover,'map-'+(8*b-7+r.map.slot))
    eq([done.key,done.chain,plan],[key,chain,{j:j-1,b,i,seat,diagnostic,chain,parent:page.key,rows:page.rows}])
    eq([q.b,q.seat,q.diagnostic,q.i??q.slot,page.i,page.rows],
      [b,seat,diagnostic,diagnostic?i:r.map.slot,i,digest(get(join(dirs.cover,'block-'+b,''+i),'rows'))])
    eq(row.results.map(t=>t.arm),p.arms)
    for(const g of row.results){
      const a=r.attempts.find(t=>t.source==='cover'&&t.arm===g.arm),origin=replay(prior(r),a)
      eq([g.link,g.y,a.ref.key,g.changes.map(t=>t.mode)],[a.link,label(origin,seat),page.key,diagnostic?p.diagnostic:p.modes])
      for(const t of g.changes){
        const {arm,link,y}=t,ref={source:'post',j,key,arm,link,hash:y.hash}
        eq(arm,g.arm+'-'+t.mode)
        const one=verifyExtra(r,ref),held=one.observations.filter(e=>e.value.stage==='reserve')
        const spent=one.observations.filter(e=>e.value.stage==='spend')
        eq([t.diff,t.orders,t.held,t.spent],[difference(one.data.trace,origin.data.trace),
          one.orders[seat].length,held.map(e=>e.value.round),spent.map(e=>e.value)])
        for(const {offset,value:v} of spent){
          const [actor,round,action]=one.data.trace[offset]
          eq([actor,round,action.order,action.id],[seat,v.round,v.order,v.id])
        }
        if(held.length){
          const {offset,value:v}=held[0]
          eq(origin.data.trace[offset],[seat,v.round,{kind:'order',order:'ward',id:v.id}])
          eq(one.data.trace.slice(0,offset),origin.data.trace.slice(0,offset))
        }else eq(y,g.y)
        add(r,{...ref,first:t.diff?.offset??null,prior:g.y.hash,cohort:diagnostic?'selected-loss':'paired'},one,y)
      }
    }
    chain=digest(done)
  }
  const end=get(dir,'summary')
  eq([end.chain,digest(end)],[chain,'ed7139cc6abca50d320a3aa35bd1f042bd99a8ddcd72bf0c0748e628b139dedb'])
  return chain
}

export function closest(a,b){
  // Rank failures by enemy lord HP, then own lord survival and
  // remaining enemy army. This ordering is descriptive only.
  return a.enemy.lord-b.enemy.lord||b.own.lord-a.own.lord||
    a.enemy.hp-b.enemy.hp||b.own.hp-a.own.hp||a.own.lost-b.own.lost||
    b.rounds-a.rounds||a.hash.localeCompare(b.hash)
}
function describe(r){
  const original=r.traces[0],wins=r.traces.filter(y=>y.win)
  const frontier=wins.filter(w=>!wins.some(t=>improves(w,t))).map(w=>w.hash)
  const y=wins.length?null:[...r.traces].sort(closest)[0]
  const nearest=y?{i:r.i,seat:r.seat,b:r.b,distinct:r.traces.length,...y,
    sources:r.attempts.filter(t=>t.hash===y.hash).map(t=>[t.source,t.arm]),
    timeouts:r.traces.filter(t=>t.timeout).length}:null
  return {frontier,solved:wins.length>0,original:original.win,rescued:!original.win&&!!wins.length,
    improved:original.win&&wins.some(t=>improves(original,t)),nearest}
}
function totals(records){
  const all=records.flatMap(r=>r.attempts),unique=records.flatMap(r=>r.traces)
  const count=k=>records.filter(r=>r[k]).length
  const newRescues=records.filter(r=>!r.old.solved&&r.solved).map(r=>[r.i,r.seat])
  const newImprovements=records.filter(r=>!r.old.improved&&r.improved).map(r=>[r.i,r.seat])
  const betterFrontier=records.filter(r=>r.traces.some(t=>r.old.frontier.some(h=>
    improves(r.traces.find(y=>y.hash===h),t)))).map(r=>[r.i,r.seat])
  const pending=records.map(r=>r.nearest).filter(Boolean).sort(closest)
  const groups={}
  for(const r of records)for(const a of r.attempts){
    if(!['post','lord','follow'].includes(a.source))continue
    const name=[a.source,a.cohort,a.arm].join('/')
    const g=groups[name]??={trials:0,reused:0,distinctAdded:0,changed:0,wins:0,gained:0,lost:0,improved:0}
    const y=r.traces.find(t=>t.hash===a.hash),p=r.traces.find(t=>t.hash===a.prior)
    g.trials++;g.reused+=+!!a.reused;g.distinctAdded+=a.weight;g.changed+=+(y.hash!==p.hash)
    g.wins+=+y.win;g.gained+=+(!p.win&&y.win);g.lost+=+(p.win&&!y.win);g.improved+=+(p.win&&improves(p,y))
  }
  return {maps:new Set(records.map(r=>r.i)).size,seats:records.length,attempts:all.length,
    files:new Set(all.map(t=>t.link)).size,unique:unique.length,wins:unique.filter(t=>t.win).length,
    original:count('original'),solved:count('solved'),rescued:count('rescued'),improved:count('improved'),
    newRescues,newImprovements,betterFrontier,groups,unresolved:pending.map(r=>[r.i,r.seat]),pending}
}
export function collect(){
  const db=readIndex(6,pins.index)
  eq([db.summary.complete,db.plan.split],[true,'search'])
  const records=db.records.map(row=>{
    const {i,seat,map,b}=row
    const r={i,seat,map,b,old:{solved:!!row.frontier.length,frontier:row.frontier,improved:row.improved},
      attempts:[],traces:[]}
    for(const a of row.attempts){
      const {ref,arm,link,cohort,hash}=a
      add(r,{source:ref.stream,ref,arm,link,cohort},replay(row,a),row.traces.find(t=>t.hash===hash))
    }
    eq(describe(r).frontier,row.frontier)
    return r
  })
  const seen=new Map(records.map(r=>[tag(r.i,r.seat),r]))
  const lookup=(i,s)=>seen.get(tag(i,s))
  const links={lord:lord(db,lookup),follow:follow(db,lookup),post:post(lookup)}
  for(const r of records)Object.assign(r,describe(r))
  const summary=totals(records)
  const payload={split:'search',usage:'offline-only',pins,links,records,summary}
  return {payload,key:digest(payload)}
}
export function readLedger(expectedKey='30dc92afc92912b54043ec1d891303a7e0f23e5c876f7fff19a0b1a9fc271837'){
  const {payload,key}=get(root,'ledger')
  eq([digest(payload),payload.pins,payload.split,payload.usage],[key,pins,'search','offline-only'])
  eq(key,expectedKey)
  eq(get(root,'summary'),{key,...payload.summary})
  const {records,summary}=payload
  const seen=new Map()
  for(const r of records){
    checkMap(r.map)
    const tags=new Set()
    for(const a of r.attempts){
      eq(a.weight,+!tags.has(a.hash))
      tags.add(a.hash)
    }
    eq([r.i,[...tags]],[r.map.i,r.traces.map(t=>t.hash)])
    for(const [k,v] of Object.entries(describe(r)))eq(r[k],v)
    seen.set(tag(r.i,r.seat),r)
  }
  eq([seen.size,summary],[96,totals(records)])
  function seat(i,s){
    const r=seen.get(tag(i,s))
    assert.ok(r,'Expected an indexed SEARCH seat')
    return r
  }
  function trace(i,s,hash,k=0){
    const r=seat(i,s),a=r.attempts.filter(t=>t.hash===hash)[k]
    assert.ok(a&&Number.isSafeInteger(k)&&k>=0)
    const row=prior(r)
    const one=a.reused?base(row):a.ref?replay(row,a):verifyExtra(row,a)
    eq(label(one,s),row.traces.find(y=>y.hash===hash))
    return one
  }
  return {key,summary,records,seat,trace,pending:summary.pending}
}
if(import.meta.main){
  const mode=process.argv[2]??'--status'
  assert.ok(['--snapshot','--verify','--status'].includes(mode))
  if(mode!=='--status'){
    const t=collect()
    save(root,'ledger',t,mode==='--verify')
    save(root,'summary',{key:t.key,...t.payload.summary},mode==='--verify')
  }
  const {key,summary}=readLedger()
  const {pending,groups,...stats}=summary
  console.log(JSON.stringify({key,...stats}))
}

