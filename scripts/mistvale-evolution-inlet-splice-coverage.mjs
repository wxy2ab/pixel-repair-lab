// Read-only coverage of pinned SEARCH archives. No engine, resimulation,
// trainer, unfinished page or evaluation data is consulted. Relative timing
// is a diagnostic computed after the game and may never enter a live policy.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {digest,get,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {alternatives} from './mistvale-evolution-inlet-watchtower-choice.mjs'
import {pick} from './mistvale-evolution-inlet-splice-student.mjs'

const eq=assert.deepEqual
const archive={
  'selfplay-loop':'f6c04fa122154b2b3aef1c4e855d08239b37d232b559e537a20d20d5d2ebbacd',
  'ladder-loop':'293200d1abd10f4ee89555a86d13a49aafd805aca3e5d32193b8d3242cc72d80',
  'splice-lab':'dc9b01359a9605ceb9ce13e5b7dd6b80b3b6ce6437ba03e61db67bcc65f986e0',
  'splice-forward':'48d12690f52bc9f4eeee09804921f0f1662ba794155cd06c8ef9035d6339aba5'
}
const count=(rows,f)=>rows.filter(f).length
const sum=(rows,f)=>rows.reduce((n,t)=>n+f(t),0)
const by=(rows,f,measure)=>Object.fromEntries([...Map.groupBy(rows,f)].map(([k,r])=>[k,measure(r)]))
const key=(i,seat)=>i+'/'+seat
const id=t=>t.offset+'/'+t.k
const phases=r=>r<=8?'1-8':r<=14?'9-14':r<=21?'15-21':'22+'
const time=d=>d===null?'none':d<3?'0-2':d<8?'3-7':'8+'

function stream(name){
  const root=join(home,name,archive[name]),plan=get(root,'plan')
  eq([plan.revision,plan.split],[archive[name],'search'])
  let chain=digest(plan),cursor=plan.begin??0
  return {plan,read(j){
    const size=plan.size??1
    eq(j,cursor)
    const seal=get(root,'closed-'+(j+size-1)),dir=join(root,(size===1?'map-':'block-')+j)
    const ticket=get(dir,'ticket'),rows=get(dir,'rows')
    eq([seal.j??seal.first,ticket.j??ticket.first,seal.chain,ticket.chain,seal.ticket,seal.rows],
       [j,j,chain,chain,digest(ticket),digest(rows)])
    chain=digest(seal);cursor+=size
    return {dir,seal,ticket,rows,chain}
  }}
}
function baseline({dir,ticket,seal}){
  const {m}=ticket
  const {request,receipt,one,link}=JSON.parse(gunzipSync(readFileSync(join(dir,'games',m.i+'-all-base.json.gz'))))
  const {trace,hash,terrain,result,repairs}=one.data
  eq([request,link,terrain,repairs,receipt.repairs,receipt.hash,receipt.n],
    [digest([seal.ticket,m.i,m.terrain,null,'base']),digest([request,one,receipt]),m.terrain,[],0,hash,trace.length])
  const stream=createHash('sha256')
  for(const t of trace)stream.update(JSON.stringify(t)+'\n')
  eq(stream.digest('hex'),hash)
  return {trace,result,link,hash}
}
function labSeats(blocks){
  const lab=stream('splice-lab'),valid=new Map(),seals=[]
  eq(lab.plan.size,6)
  for(let j=0;j<6*blocks;j+=6){
    const {ticket,seal,rows,chain,dir}=lab.read(j)
    seals.push(chain)
    eq(rows.length,ticket.jobs.length)
    for(const [k,row] of rows.entries()){
      const [i,job]=ticket.jobs[k],idx=key(i,job.seat)
      const stored=get(join(dir,i+'-'+job.seat),'ticket')
      eq([row.i,row.seat,row.mode,row.b,stored.job,stored.chain,row.key],[i,job.seat,job.mode,job.b,job,seal.ticket,digest(stored)])
      assert.ok(!valid.has(idx))
      valid.set(idx,{row,job})
    }
  }
  return {valid,seals}
}
function inspect({r,t,c,base,lab,newer,picks,models,j}){
  const {b,i,seat}=r,{result,trace,hash,link}=base
  eq([r.baseline,t.i,t.seat,t.b],[link,i,seat,b])
  eq(b,{hash,win:result.winner===seat,winner:result.winner,timeout:result.reason==='timeout',
    rounds:result.rounds,losses:result.losses[seat],actions:trace.length})
  const own=trace.filter(cmd=>cmd[0]===seat)
  eq(own.length,result.commands[seat])
  const first=r.events[0]?.round??null,last=own.at(-1)?.[1]??null
  const attacks=own.filter(cmd=>cmd[2].kind==='attack')
  const early=own.filter(([,round])=>round<=7&&(first===null||round<first))
  const seen=kind=>early.some(([, ,a])=>a.kind===kind)
  const menu=new Map()
  for(const e of r.events){
    eq(trace[e.offset],[seat,e.round,e.prior])
    for(const k of alternatives(e)){
      const code=id({offset:e.offset,k})
      assert.ok(!menu.has(code))
      menu.set(code,{round:e.round,offset:e.offset,k,observed:[]})
    }
  }
  function add(p,y,source){
    const item=menu.get(id(p))
    assert.ok(item)
    if(item.y)eq(item.y,y)
    item.y=y;item.observed.push(source)
  }
  for(const x of r.trials)add(x,x.y,'teacher')
  if(t.first)add({offset:r.events[t.first.ordinal].offset,k:t.first.k},t.previous,'ladder')
  else eq(t.previous,b)
  if(lab&&!lab.job.plan.length){
    eq([lab.job.link,lab.job.b],[r.baseline,b])
    for(const x of lab.row.attempts)if(x.y)add(x.pick.edit,x.y,'lab')
  }
  const decisions={}
  if(newer){
    eq([newer.i,newer.seat,newer.b],[i,seat,b])
    for(const x of newer.extra)add(x,x.y,'student')
    for(const k of ['prior','fixed','rolling']){
      let chosen=null
      for(const e of r.events){
        const action=pick(models[k],c,e)
        if(action){chosen={offset:e.offset,k:action};break}
      }
      eq(chosen,picks[k])
      eq(newer[k].y,chosen?menu.get(id(chosen)).y:b)
      decisions[k]={chosen,win:newer[k].y.win}
    }
  }
  const options=[...menu.values()],tested=options.filter(t=>t.y),success=tested.filter(t=>t.y.win)
  const selfWin=r.trials.some(t=>t.y.win),teamWin=t.trials.some(t=>t.y.win)
  const combined=selfWin||t.previous.win||teamWin
  const reached=combined||!!lab?.row.end.y.win||success.length>0
  const teacherLive=r.trials.find(t=>t.route==='live')?.y??b
  const ladderLive=t.live?t.trials.find(x=>x.k===t.live&&x.ordinal===0).y:t.previous
  return {j,i,seat,n:c.sides,goal:c.victory,b,options,tested,success,decisions,
    first,last,tail:first===null?null:last-first,remnant:result.remnantTurns[seat],
    firstAttack:attacks[0]?.[1]??null,attacks:attacks.length,move:seen('move'),
    economy:seen('economy'),reinforce:seen('hireHero')||seen('recruit'),order:seen('order'),
    teacherLive:teacherLive.win,ladderLive:ladderLive.win,selfWin,primary:t.previous.win,teamWin,
    teamEvents:t.events.length,teamTrials:t.trials.length,combined,reached,lab:lab?.row}
}
function coverage(rows){
  const paths=rows.flatMap(t=>t.options)
  const direct=rows.filter(t=>t.success.length)
  return {losses:rows.length,noAttack:count(rows,t=>!t.attacks),noMenu:count(rows,t=>!t.options.length),
    noRemnant:count(rows,t=>!t.remnant),earlyMove:count(rows,t=>t.move),
    earlyReinforce:count(rows,t=>t.reinforce),earlyOrder:count(rows,t=>t.order),earlyEconomy:count(rows,t=>t.economy),
    options:paths.length,tried:count(paths,t=>t.y),won:count(paths,t=>t.y?.win),
    teacherTried:count(paths,t=>t.observed.includes('teacher')),teacherSaved:count(rows,t=>t.selfWin),
    teacherLive:count(rows,t=>t.teacherLive),ladderLive:count(rows,t=>t.ladderLive),
    teamEvents:sum(rows,t=>t.teamEvents),teamTrials:sum(rows,t=>t.teamTrials),
    teacherOrLadder:count(rows,t=>t.combined),single:direct.length,
    moreThanOne:count(direct,t=>t.success.length>1),
    any:count(rows,t=>t.reached),unresolved:count(rows,t=>!t.reached),
    incomplete:count(rows,t=>!t.reached&&t.tested.length<t.options.length)}
}
function summarize(rows){
  const losses=rows.filter(t=>!t.b.win),wins=rows.filter(t=>t.b.win)
  const paths=losses.flatMap(t=>t.options)
  const output={maps:new Set(rows.map(r=>r.i)).size,seats:rows.length,base:wins.length,
    count:coverage(losses),tail:by(losses,t=>time(t.tail),coverage),
    withoutRemnants:by(losses.filter(t=>!t.remnant),t=>time(t.tail),xs=>({
      losses:xs.length,teacherOrLadder:count(xs,t=>t.combined),any:count(xs,t=>t.reached)
    })),
    phase:by(paths,t=>phases(t.round),xs=>({options:xs.length,tried:count(xs,t=>t.y),won:count(xs,t=>t.y?.win)})),
    goal:by(losses,t=>t.goal,coverage),
    players:by(losses,t=>t.n,coverage),
    blocked:coverage(losses.filter(t=>!t.reached&&(t.tail===null||t.tail<8)))}
  if(rows.every(t=>t.decisions.rolling)){
    output.controllers={}
    output.changedAfterExtra=rows.filter(t=>idOrNull(t.decisions.prior)!==idOrNull(t.decisions.fixed))
      .map(t=>[t.i,t.seat,t.decisions.prior.win,t.decisions.fixed.win])
    for(const k of ['prior','fixed','rolling']){
      const won=t=>t.decisions[k].win,chosen=t=>t.decisions[k].chosen
      const missed=losses.filter(t=>t.success.length&&!won(t))
      output.controllers[k]={acted:count(rows,chosen),wins:count(rows,won),gained:count(losses,won),
        lost:count(wins,t=>!won(t)),missed:missed.map(t=>({i:t.i,seat:t.seat,choice:chosen(t),
          winning:t.success.map(({offset,k,round})=>[offset,k,round])}))}
    }
  }
  return output
}
const idOrNull=t=>t.chosen?id(t.chosen):null
export function report(through=60,blocks=2){
  assert.ok(Number.isSafeInteger(through)&&through>=54&&through<36000)
  assert.ok(Number.isSafeInteger(blocks)&&blocks>=0&&blocks<=8)
  const self=stream('selfplay-loop'),ladder=stream('ladder-loop'),forward=stream('splice-forward')
  const {valid,seals}=labSeats(blocks),all=[],seen=new Set(),incoming=[],hashes={}
  eq([forward.plan.begin,forward.plan.unseen,ladder.plan.source],[48,54,digest(self.plan)])
  for(let j=0;j<=through;j++){
    const a=self.read(j),l=ladder.read(j),m=a.ticket.m,base=baseline(a)
    eq([l.ticket.m,l.seal.source,l.ticket.source],[m,a.chain,a.chain])
    assert.ok(!seen.has(m.terrain))
    seen.add(m.terrain)
    const f=j<48?null:forward.read(j)
    if(f){
      eq([f.ticket.m,f.seal.source,f.ticket.prev],[m,a.chain,a.seal.chain])
      for(const record of f.ticket.incoming){
        if(record.first<6*blocks)eq(record.proof,seals[record.first/6])
        incoming.push({j,...record})
      }
    }
    for(const d of f?[a,l,f]:[a,l])eq(d.rows.map(t=>t.seat),m.seats)
    for(const seat of m.seats){
      const r=a.rows[seat],code=key(m.i,seat)
      eq([r.i,r.terrain],[m.i,m.terrain])
      all.push(inspect({r,t:l.rows[seat],c:m.config,base,lab:valid.get(code),newer:f?.rows[seat],
        picks:f?.ticket.picks[seat],models:f?.ticket.models,j}))
      valid.delete(code)
    }
    Object.assign(hashes,{self:a.chain,ladder:l.chain,forward:f?.chain})
  }
  eq(valid.size,0)
  const lab=all.filter(t=>t.lab)
  const byMode=by(lab,t=>t.lab.mode,rs=>({
    seats:rs.length,attempts:sum(rs,t=>t.lab.attempts.length),
    complete:sum(rs,t=>count(t.lab.attempts,x=>x.y)),
    improved:count(rs,t=>t.lab.end.changed),
    added:rs.filter(t=>!t.b.win&&!t.combined&&t.lab.end.y.win).map(
      t=>[t.i,t.seat,t.lab.attempts.at(-1).pick.edit.round,t.lab.end.y.rounds,t.lab.end.y.losses])
  }))
  const old=all.filter(t=>t.j<48),recent=all.filter(t=>t.j>=54)
  const untried=rs=>rs.filter(t=>!t.b.win&&!t.reached&&t.options.length>t.tested.length)
    .map(t=>({i:t.i,seat:t.seat,first:t.first,last:t.last,remaining:t.options.length-t.tested.length}))
    .sort((a,b)=>b.remaining-a.remaining).slice(0,6)
  return {split:'search',through,blocks,hashes:{...hashes,lab:seals},incoming,byMode,
    initial:summarize(old),warm:summarize(all.filter(t=>t.j>=48&&t.j<54)),later:summarize(recent),
    untried:{initial:untried(old),later:untried(recent)}}
}
if(import.meta.main)console.log(JSON.stringify(report(Number(process.argv[2]??60),Number(process.argv[3]??2)),null,2))
