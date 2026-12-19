// Post-hoc overlap audit only. The pinned SEARCH pages are immutable inputs.
// This report must never be used to select DEV seats, openings or opponents.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {digest,get,home,save} from './mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual
const keys={
  'harbor-pair-gap':'384a556630835628143b34b2499b704ed6553f039c105fd881a5e67641d10e89',
  variety:'07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc',
  unwon:'59de21b2191b57b6952305db0fbab30e42b0b494ae930b7537323f7261489500',
  mix:'0b7267b3144c9e59912e035ec07c5681178552addae088dc40ff5478d7b7eaa3',
  'breach-caravan':'3f1d40910f75db30b5f940a1f514d7992b9da1f1be0d215486c7a8476074d432',
  'ford-flow':'deef4a16c382581ba2e64ceb0d22246fe2904dadcdc8a08c205804214f5a7b73',
  'shoal-forecast':'603df8fe5c8755b03a32ba6ea47863ca68b2feb16cc8a2ddba0ad2b01c5cd84d'
}
const dir=k=>join(home,k,keys[k])
const has=(d,k)=>existsSync(join(d,k+'.json'))
const gz=(d,k)=>JSON.parse(gunzipSync(readFileSync(join(d,k+'.json.gz'))))
const id=(i,s)=>i+'/'+s
const path=join(home,'..','inlet-jetty-coverage')
const group=(xs,f,g)=>Object.fromEntries(Array.from(Map.groupBy(xs,f),([k,v])=>[k,g(v)]))
const count=(xs,f)=>xs.filter(f).length
const unique=xs=>new Set(xs).size
const revision=digest(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))
function finish(trace,result,s){
  const hash=createHash('sha256'),n=result.commands.map(()=>0)
  for(const action of trace){n[action[0]]++;hash.update(JSON.stringify(action)+'\n')}
  eq(n,result.commands)
  return {hash:hash.digest('hex'),win:s===result.winner,winner:result.winner,timeout:result.reason==='timeout',
    rounds:result.rounds,losses:result.losses[s],actions:trace.length}
}
function game(d,key,m,s,k,expected,link){
  assert.match(k,/^[a-z0-9-]+$/)
  const seat=k==='base'?null:s
  const {one,receipt,request,link:l}=gz(join(d,'games'),[m.i,seat??'all',k].join('-'))
  const t=one.data
  eq([request,l,link],[digest([key,m.i,m.terrain,seat,k]),digest([request,one,receipt]),l])
  eq([t.terrain,t.combat,t.repairs,t.hash,receipt.hash,receipt.n,receipt.repairs],
    [m.terrain,m.config.seed,[],expected.hash,expected.hash,expected.actions,0])
  eq(finish(t.trace,t.result,s),expected)
  for(const a of one.orders[s])eq(t.trace[a.offset],[s,a.round,a.action])
  return t
}
function collect(){
  const gap=dir('harbor-pair-gap'),v=dir('variety'),u=dir('unwon')
  const snapshot=get(gap,'summary'),input=get(gap,'rows')
  eq([digest(snapshot),snapshot.split,snapshot.rows,input.length],[keys['harbor-pair-gap'],'historical SEARCH only',digest(input),648])
  const gapRows=Map.groupBy(input,t=>t.i)
  const p=get(v,'plan'),q=get(u,'plan')
  eq([p.split,q.split,q.input],['search','search',digest(p)])
  const archive=new Map(),focus=new Map(),seeds=new Set(),terrain=new Set()
  let parent=q.input,prior=digest(q)
  for(let n=1;n<=216;n++){
    const proof=get(v,'map-'+n),receipt=get(u,'map-'+n)
    const {i}=proof,d=join(v,String(i)),spec=get(d,'plan'),{map:m,group}=spec
    eq([proof.chain,proof.j,proof.key,spec.chain,spec.split,m.i],[parent,n-1,digest(spec),parent,'search',i])
    assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
    seeds.add(m.config.seed);terrain.add(m.terrain)
    const rows=get(d,'rows'),input=gapRows.get(i)
    eq([digest(rows),rows.map(t=>t.seat),input.map(t=>t.seat)],[proof.hash,m.seats,m.seats])
    const {players,config:c}=m
    const winners=rows.filter(r=>Object.values(r.results).some(y=>y.win)).map(t=>t.seat)
    const entry={m,n,d,key:proof.key,rows}
    archive.set(i,entry)
    parent=digest(proof)
    eq([receipt.n,receipt.i,receipt.chain,receipt.previous,receipt.selected],[n,i,prior,parent,!winners.length])
    prior=digest(receipt)
    for(const [seat,r] of rows.entries()){
      const g=input[seat],b=r.results.base
      eq([g.terrain,g.players,g.won,g.cap],[m.terrain,players,b.win,2*b.actions])
      eq(!g.won&&g.reason==='empty',!winners.includes(seat))
      if(winners.includes(seat))continue
      const original=[]
      for(const [k,y] of Object.entries(r.results)){
        assert.ok(!y.win)
        game(d,proof.key,m,seat,k,y,r.links[k])
        original.push({arm:k,link:r.links[k],y})
      }
      const t={n,i,terrain:m.terrain,seat,players,group,goal:c.victory,winners,
        original,base:b.timeout?'timeout':'loss',initialDistinct:unique(original.map(t=>t.y.hash)),later:[]}
      focus.set(id(i,seat),t)
    }
    if(receipt.selected){
      eq(i,7611)
      const d=join(u,String(i)),spec=get(d,'plan'),summary=get(d,'summary')
      eq([receipt.result.key,spec.input,spec.split,spec.i,receipt.result.hash,summary.key],
        [digest(spec),parent,'search',i,digest(summary),digest(spec)])
      eq([receipt.result.trials,summary.trials],[4,4])
      for(let j=1;j<=summary.trials;j++){
        const {seat,arm,link,y}=get(d,'trial-'+j)
        game(d,summary.key,m,seat,arm,y,link)
        focus.get(id(i,seat)).later.push({source:'unwon',trial:j,arm,link,y})
      }
    }
  }
  eq([seeds.size,terrain.size,archive.size,focus.size],[216,216,216,230])
  return {archive,focus,proof:{variety:parent,unwon:prior}}
}

function pilot({archive,focus,proof}){
  const {m,key,rows}=archive.get(7611)
  const mix=dir('mix'),pilot=get(mix,'map-0'),d=join(mix,'7611'),plan=get(d,'plan'),rs=get(d,'rows')
  eq([pilot.i,pilot.chain,pilot.key,pilot.hash,plan.split,plan.map],[7611,digest(get(mix,'plan')),digest(plan),digest(rs),'search',m])
  eq(rs.map(t=>t.seat),m.seats)
  for(const {seat,played,links,results} of rs){
    const t=focus.get(id(m.i,seat))
    eq(played.slice().sort(),['commit','redirect'])
    for(const arm of ['base','screen','relay']){
      const old=[...t.original,...t.later].find(v=>v.arm===arm)
      eq([results[arm],links[arm]],[old.y,old.link])
    }
    for(const arm of played){
      const y=results[arm],link=links[arm]
      game(d,pilot.key,m,seat,arm,y,link)
      t.later.push({source:'mix',arm,link,y})
    }
  }
  const bc=dir('breach-caravan'),receipt=get(bc,'summary'),p=get(bc,'plan')
  eq([receipt.key,p.split,p.map,p.root,p.link,p.seat],[digest(p),'search',m,key,rows[0].links.caravan,0])
  eq(receipt.tests.map(t=>t.edit),p.edits)
  for(const {edit,link,outcome:y} of receipt.tests){
    game(bc,receipt.key,m,0,edit.method,y,link)
    focus.get(id(7611,0)).later.push({source:'breach-caravan',arm:edit.method,link,y})
  }
  proof.mix=digest(pilot)
  proof.breach=digest(receipt)
}

function ford({archive,focus,proof},through){
  const f=dir('ford-flow'),s=dir('shoal-forecast'),plan=get(f,'plan')
  eq([plan.split,plan.provenance.variety,plan.source],['search',keys.variety,digest(get(s,'plan'))])
  const maps=Array.from(archive.values()).filter(({m})=>m.config.victory==='leaders'&&m.config.townLimits?.actions)
  eq(maps.map(({m})=>m.i),plan.ids.slice(0,72))
  let chain=digest(plan)
  for(let b=1;b<=through;b++){
    assert.ok(has(f,'closed-'+b),'Ford has not sealed block '+b)
    const closed=get(f,'closed-'+b),d=join(f,'block-'+b),ticket=get(d,'ticket'),rows=get(d,'rows')
    eq([closed.b,closed.chain,closed.source,closed.ticket,ticket.chain,closed.rows,closed.receipts.length],
      [b,chain,digest(get(s,'closed-'+b)),digest(ticket),chain,digest(rows),36])
    eq(rows.map(t=>id(t.i,t.seat)),maps.slice(12*(b-1),12*b).flatMap(({m})=>m.seats.map(seat=>id(m.i,seat))))
    for(const [j,r] of rows.entries()){
      const {i,seat,opening,offset,results,call}=r
      const {m,key,d:source,rows:original}=archive.get(i)
      const receipt=get(d,'seat-'+(j+1)),base=original[seat],ref=base.links[opening]
      eq([digest(receipt),receipt.ticket,receipt.num,receipt.ref,receipt.row,r.original,results.base,r.terrain],
        [closed.receipts[j],closed.ticket,36*(b-1)+j,ref,digest(r),base.results.base,base.results[opening],m.terrain])
      const t=focus.get(id(i,seat))
      if(!t)continue
      const file=gz(d,'trial-'+(j+1))
      eq([digest(file),file.i,file.seat,file.opening,file.offset,file.call],[receipt.trial,i,seat,opening,offset,call])
      const prefix=game(source,key,m,seat,opening,results.base,ref).trace.slice(0,offset??results.base.actions)
      const {order}=file.decision
      eq(Object.keys(file.branches).sort(),order.slice().sort())
      const cap=results.base.actions*2
      let spent=0,extra=0,best=results.base
      const log=[],better=[],cuts=[]
      t.ford={block:b,trial:j+1,opening,offset,cap,spent:call.spent,extra:r.extra,hit:call.hit,ref,receipt:digest(receipt)}
      for(const arm of order){
        const suffix=file.branches[arm],paid=suffix.trace.length
        eq([suffix.paid,finish(prefix.concat(suffix.trace),suffix.result,seat)],[paid,results[arm]])
        const y=results[arm],first=log.length?0:Math.min(offset,cap-spent)
        spent+=first
        const available=cap-spent,within=paid<=available
        if(available){
          const hit=within&&y.win&&(!best.win||y.rounds<=best.rounds&&y.losses<=best.losses&&
            (y.rounds<best.rounds||y.losses<best.losses))
          if(hit){best=y;better.push(arm)}
          if(!within)cuts.push({arm,paid:available,hash:digest(suffix.trace.slice(0,available))})
          log.push({a:arm,prefix:first,paid:Math.min(available,paid),status:within?hit?'hit':'miss':'cap'})
          spent+=Math.min(available,paid)
        }
        if(!within)extra+=paid
        t.later.push({source:'ford-flow',arm,within,link:receipt.trial,y})
      }
      eq([call,file.cuts,file.extra,r.extra],[{spent,hit:better[0]??null,best:better,log},cuts,extra,extra])
    }
    chain=digest(closed)
  }
  proof.ford=chain
}
function stats(rows){
  return {
    seats:rows.length,maps:unique(rows.map(t=>t.i)),baseTimeouts:count(rows,t=>t.base==='timeout'),
    otherSeatWon:count(rows,t=>t.winners.length),supplemented:count(rows,t=>t.later.length),
    distinctNew:count(rows,t=>t.newTraces),budgetFord:count(rows,t=>!!t.ford?.hit),
    extraFord:count(rows,t=>t.status==='ford-extra'),wins:count(rows,t=>t.solved),
    failedExtra:count(rows,t=>t.later.length&&!t.solved),withoutExtra:count(rows,t=>!t.later.length),
    unresolved:count(rows,t=>!t.solved)
  }
}
export function analyze(through=5){
  assert.ok(Number.isSafeInteger(through)&&through>=1&&through<=6)
  const data=collect()
  pilot(data)
  ford(data,through)
  const rows=Array.from(data.focus.values())
  for(const t of rows){
    t.newTraces=unique([...t.original,...t.later].map(r=>r.y.hash))-t.initialDistinct
    t.solved=t.later.some(r=>r.y.win)
    t.status=t.solved?t.ford?t.ford.hit?'ford-search':'ford-extra':'unwon':
      t.later.length?t.newTraces?'still-unwon':'duplicate-only':t.ford?'no-trigger':'not-covered'
    if(t.ford)eq(!!t.ford.hit,t.later.some(r=>r.within&&r.y.win))
  }
  const maps=group(rows,t=>t.i,ts=>({group:ts[0].group,otherSeats:ts[0].winners,
    recovered:ts.filter(t=>t.solved).map(t=>t.seat),pending:ts.filter(t=>!t.solved).map(t=>t.seat)}))
  const report={revision,inputs:keys,through,split:'search',proof:data.proof,rows:digest(rows),maps:digest(maps),
    all:stats(rows),byRule:group(rows,t=>t.goal,stats),byGroup:group(rows,t=>t.group,stats),
    bySeat:group(rows,t=>t.seat,stats),byPlayers:group(rows,t=>t.players,stats),
    status:group(rows,t=>t.status,r=>r.length),recovered:rows.filter(t=>t.solved).map(t=>id(t.i,t.seat))}
  return {rows,maps,report}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const [mode='--audit',n='5']=process.argv.slice(2)
  assert.ok(['--audit','--write','--verify'].includes(mode))
  const {rows,maps,report}=analyze(Number(n))
  const folder=join(path,digest(report))
  if(mode!=='--audit'){
    const verify=mode==='--verify'
    save(folder,'rows',rows,verify)
    save(folder,'maps',maps,verify)
    save(folder,'summary',report,verify)
  }
  console.log(JSON.stringify({folder,all:report.all,status:report.status,recovered:report.recovered}))
}
