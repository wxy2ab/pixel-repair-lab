// Independent recount. No training imports, simulator, model fit or branch selection.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'

const eq=assert.deepEqual
export const digest=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex')
const arms=['caravan','foundry','guild','line']
const improves=(b,y)=>y.win&&(!b.win||y.rounds<=b.rounds&&y.losses<=b.losses&&(y.rounds<b.rounds||y.losses<b.losses))

export function charge(results,c){
  const b=results.base,cap=2*b.actions
  assert.ok(arms.includes(c.first)&&arms.includes(c.backup)&&c.first!==c.backup)
  const y=results[c.first]
  const hit=y.actions<=cap&&improves(b,y)
  const again=!hit&&y.actions<cap
  if(again)assert.ok(arms.includes(c.second)&&c.second!==c.first)
  else eq(c.second,null)
  const cost=y.actions+(again?results[c.second].actions:0)
  return {hit:+(hit||again&&cost<=cap&&improves(b,results[c.second])),
    tries:1+ +again,switched:+(again&&c.second!==c.backup),spent:Math.min(cap,cost)}
}
export function classify(r){
  const b=r.results.base,live=r.results[r.routes.cycle]
  const hits=new Set(Object.values(r.calls).filter(c=>c.hit).map(c=>c.second??c.first))
  const saves=!live.win&&hits.size>0,spoiled=b.win&&!live.win,stagnant=!b.win&&!hits.size
  const feedback={saves,spoiled,stagnant,attempts:[...hits],weight:1+ +saves+ +spoiled+ +stagnant}
  const wins=arms.filter(k=>r.results[k].win)
  const affordable=wins.filter(k=>r.results[k].actions<=2*b.actions)
  return {feedback,kind:!stagnant?null:!wins.length?'poolLoss':affordable.length?'orderMiss':'budgetMiss',
    missedSave:saves&&!r.calls.cycle.hit,liveWon:live.win&&stagnant,affordable}
}
const empty=()=>({n:0,live:{},search:{}})
function accumulate(stats,row){
  const b=row.results.base
  stats.n++
  for(const [key,arm] of Object.entries(row.routes)){
    const y=row.results[arm]
    const d=stats.live[key]??={wins:0,gain:0,lost:0,timeout:0,changed:0,score:0}
    d.wins+=+y.win;d.timeout+=+y.timeout;d.changed+=+(b.hash!==y.hash)
    d.gain+=+(!b.win&&y.win);d.lost+=+(b.win&&!y.win)
    d.score+=((+y.win-.3*y.timeout)-(+b.win-.3*b.timeout)-.16*(b.win&&!y.win))*3/row.n
  }
  for(const [key,c] of Object.entries(row.calls)){
    const d=stats.search[key]??={hit:0,rescue:0,polish:0,switched:0,tries:0,spent:0}
    const v=charge(row.results,c)
    for(const k of Object.keys(v)){eq(c[k],v[k]);d[k]+=v[k]}
    d[b.win?'polish':'rescue']+=v.hit
  }
}
function finish(stats){
  const copy=structuredClone(stats)
  for(const d of Object.values(copy.live)){
    d.score=+d.score.toFixed(6)
    eq(d.wins,copy.live.base.wins+d.gain-d.lost)
  }
  return copy
}
export function recount(rows,total=empty()){
  const batch=empty()
  for(const r of rows){
    assert.ok([2,3,4].includes(r.n))
    eq(r.routes.base,'base')
    for(const k of ['base',...arms]){
      const y=r.results[k]
      assert.ok(typeof y.win==='boolean'&&typeof y.timeout==='boolean'&&!(y.win&&y.timeout))
      assert.ok(Number.isSafeInteger(y.actions)&&y.actions>0)
    }
    accumulate(batch,r);accumulate(total,r)
  }
  return finish(batch)
}
export function witnessed(b,v,g,w){
  return !!(w&&w.b===b&&w.guard===digest(g)&&w.vote===digest(v)&&v.b===b&&g.b===b&&
    v.trained===b-2&&g.through===b-2&&g.ticket===w.vote&&v.tag==='forward'&&g.tag==='forward'&&
    w.tag==='forward'&&w.started.length===12&&w.started.every(x=>x===false))
}
function summary(t){
  if(!t.n)return {n:0}
  const {n,live,search}=finish(t)
  return {n,base:live.base,player:live.guard??live.vote??live.cycle,search:search.cycle,table:search.table}
}
// All reads are gated by the caller's contiguous marker snapshot. Read no
// pending match or model. Only counters, tickets and sealed results enter here.
export function audit(read,through,plans){
  const misses={stagnant:0,poolLoss:0,orderMiss:0,budgetMiss:0,liveWon:0,saves:0,missedSave:0,examples:[]}
  const flow='tide-flow',feed='tide-feed',lead='tide-lead',guard='tide-guard',witness='tide-witness'
  const groups=()=>({forward:empty(),retrospective:empty()})
  const totals={[flow]:groups(),[lead]:groups(),[guard]:groups()}
  const strict=empty(),seen=new Set(),panels=[],unconfirmed=[]
  let chain=digest(plans[flow]),parent=digest(plans[feed]),seal=digest(plans[witness])
  // First settlement points to the upstream lead plan, while the guard's
  // independent sequence of pre-commitments starts from its own plan.
  let vote=digest(plans[lead]),gate=digest(plans[guard]),prior=vote,cutoff=vote
  eq([plans[flow].source,plans[lead].flow,plans[guard].lead,plans[witness].source],[parent,chain,vote,gate])
  const last=Math.max(through[flow],through[lead]>=10?through[lead]:0)
  for(let b=1;b<=last;b++){
    // The read order matters. Even an erroneous downstream marker never
    // authorizes opening a still unsealed upstream result.
    assert.ok(b<=through[feed])
    const name='closed-'+b,d='block-'+b+'/'
    const up=read(feed,name)
    eq([up.b,up.chain],[b,parent])
    const previous=parent
    parent=digest(up)
    const check=(k,page,ticket,rows)=>{
      const group=totals[k][ticket.tag]
      assert.ok(group)
      eq(page.tag,ticket.tag)
      eq(page.stats,recount(rows,group))
      eq(page.totals,finish(group))
      eq(rows.length,up.n)
    }
    if(b<=through[flow]){
      const page=read(flow,name),t=read(flow,d+'plan')
      eq([t.b,t.chain,t.up,t.indices,page.key,page.up],[b,chain,previous,plans[feed].jobs[b-1],digest(t),parent])
      const result=read(flow,d+'result')
      eq(digest(result),page.result)
      check(flow,page,t,result.rows)
      eq(result.feedback.length,result.rows.length)
      for(const [j,r] of result.rows.entries()){
        const id=r.terrain+'/'+r.seat
        assert.ok(!seen.has(id));seen.add(id)
        const x=classify(r)
        eq(result.feedback[j],x.feedback)
        misses.saves+=+x.feedback.saves;misses.missedSave+=+x.missedSave
        if(x.kind){
          misses.stagnant++;misses[x.kind]++;misses.liveWon+=+x.liveWon
          if(x.kind==='orderMiss'&&misses.examples.length<5)
            misses.examples.push({b,i:r.i,seat:r.seat,budget:2*r.results.base.actions,
              first:r.calls.cycle.first,options:x.affordable.map(k=>[k,r.results[k].actions])})
        }
      }
      chain=digest(page)
    }
    if(b<10||b>through[lead])continue
    const p=read(lead,name),v=read(lead,d+'plan')
    eq([p.b,p.ticket,p.source,v.chain,v.trained,v.b,v.indices],[b,digest(v),parent,vote,b-2,b,plans[feed].jobs[b-1]])
    vote=p.ticket
    const rows=read(lead,d+'rows')
    eq(digest(rows),p.rows);check(lead,p,v,rows)
    if(b>through[guard])continue
    const q=read(guard,name),g=read(guard,d+'plan')
    eq([q.b,q.ticket,q.source,q.prior,g.chain,g.prior,g.ticket,g.b,g.through],[b,digest(g),digest(p),prior,gate,cutoff,vote,b,b-2])
    gate=q.ticket;cutoff=prior;prior=digest(q)
    assert.ok(['vote','cycle-reset','vote-reset'].includes(g.decision))
    for(const r of rows)r.routes.guard=g.decision==='vote'?r.routes.vote:'base'
    eq(digest(rows),q.rows);check(guard,q,g,rows)
    let cert
    if(b<=through[witness]){
      cert=read(witness,'witness-'+b)
      eq([cert.chain,cert.guard,cert.vote],[seal,gate,vote]);seal=digest(cert)
    }
    if(witnessed(b,v,g,cert)){
      panels.push(b);for(const r of rows)accumulate(strict,r)
    }else if(q.tag==='forward')unconfirmed.push(b)
  }
  const scores={}
  for(const [k,g] of Object.entries(totals))scores[k]={forward:summary(g.forward),retrospective:summary(g.retrospective)}
  return {scores,misses,certified:{panels,unconfirmed,...summary(strict)}}
}
