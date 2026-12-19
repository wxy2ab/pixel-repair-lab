import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {home} from './mistvale-evolution-ledger-games.mjs'
import {id} from './mistvale-evolution-ledger-union.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const revision=version([import.meta.url,...['ledger-expand','ledger-archive','ledger-union','crossfire-index',
  'pivot-elite','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const prior='6029dc771d45425f03432c2f5c97a3b15ab7adc8f6859d85ef98df3c39e49439'
const key='1ae7b51da8481eafa9265547b1b1865cf151fe3a80d9a48085559314000f0553'
const action=a=>a.kind+'-'+(a.hero??a.type)
function table(dir,name,lines,verify){
  const text=lines.map(row=>row.join(',')).join('\r\n')+'\r\n'
  assert.ok(lines.every(row=>row.length===lines[0].length&&row.every(x=>!/[",\r\n]/.test(x))))
  const path=join(dir,name+'.csv')
  if(existsSync(path)||verify)assert.equal(readFileSync(path,'utf8'),text)
  else writeFileSync(path,text,{flag:'wx'})
  return digest(text)
}
export function catalog(n,verify=false){
  assert.ok(Number.isSafeInteger(n)&&n>=1&&n<=60)
  const parent=join(home,'archive',prior),db=join(home,'expand',key)
  const original=get(parent,'summary'),plan=get(db,'plan')
  assert.equal(digest(get(parent,'plan')),prior);assert.equal(digest(plan),key)
  assert.equal(plan.prior,prior)
  let rows=get(parent,'rows'),before=original.hash,remaining=get(parent,'pending')
  assert.equal(before,digest(rows));assert.equal(plan.hash,before)
  assert.equal(digest(remaining),original.pending)
  const can=new Map(remaining.map(t=>[id(t),new Set(t.alternatives.map(action))]))
  const labels=['batch','map','seat','players']
  const attempts=[[...labels,'wave','purchase','score','predicted_delta_plus_prior','uncertainty',
    'role_and_class_tried','win','timeout','rounds','losses','commands','trace_hash','file']]
  const records=new Map(),history=[]
  for(let wave=1;wave<=n;wave++){
    const stage=join(db,'through-'+wave),arm='expand-'+wave
    const source=get(stage,'plan'),s=get(stage,'summary'),events=get(stage,'trials')
    assert.deepEqual([source.key,source.parent,source.before],[key,before,s.before])
    assert.equal(digest(events),s.events)
    assert.deepEqual(source.picks,events.map(t=>[id(t),t.trials[arm].pick]))
    const {merged,added}=add(rows,events)
    assert.deepEqual(s.added,added);assert.deepEqual(s.all,totals(merged))
    assert.equal(digest(get(stage,'model')),s.model)
    assert.equal(digest(merged),s.hash)
    assert.deepEqual(merged,get(stage,'rows'))
    rows=merged;remaining=get(stage,'pending')
    assert.equal(digest(remaining),s.pending)
    for(const t of events){
      const k=id(t),{link,pick:p}=t.trials[arm],r=t.results[arm],purchase=action(p.order)
      assert.ok(can.get(k).delete(purchase),'Repeated or absent purchase')
      if(!records.has(k))records.set(k,[])
      records.get(k).push([purchase,r.win?'win':r.timeout?'timeout':'loss'])
      const file=join(db,arm,t.i+'-'+t.seat+'.json.gz')
      const packedTrial=packed(file)
      assert.equal(link,packedTrial.link);assert.equal(link,digest([packedTrial.request,packedTrial.game]))
      assert.equal(packedTrial.game.data.terrain,t.terrain)
      assert.deepEqual(terminal(packedTrial.game.data,t.seat),r)
      assert.deepEqual(packedTrial.game.log[0].action,p.order)
      attempts.push([t.index,t.i,t.seat,t.players,wave,purchase,p.score,p.mean,p.spread,p.visits,
        +r.win,+r.timeout,r.rounds,r.losses,r.actions,r.hash,file.slice(root.length+1).replaceAll('\\','/')])
    }
    for(const t of remaining)assert.deepEqual(new Set(t.remaining.map(action)),can.get(t.id))
    history.push({wave,games:events.length,solved:added.map(([k])=>k),repairs:s.repairs,won:s.all.won,
      model:s.model,receipt:digest(s)})
    before=digest(s)
  }
  const sequence={revision,prior,key,n,history},seal=digest(sequence)
  const dir=join(home,'catalog',seal)
  write(dir,'plan',sequence,verify)
  const source=readFileSync(join(parent,'seats.csv'),'utf8')
  assert.equal(digest(source),original.csv.seats)
  const [header,...priorSeats]=source.trim().split('\r\n').map(t=>t.split(','))
  const old=new Map(priorSeats.map(r=>[r[1]+'/'+r[2],r.slice(0,-3)]))
  const cols=Array.from({length:n},(_,j)=>['buy_'+(j+1),'outcome_'+(j+1)]).flat()
  const seats=[[...header.slice(0,-3),...cols,...header.slice(-3)]]
  const wins=[[...labels,'route','rounds','losses','pareto','fastest','safest','trace_hash','file']]
  for(const t of rows){
    const values=records.get(id(t))?.flat()??[]
    seats.push([...old.get(id(t)),...values,...Array(2*n-values.length).fill(''),t.wins.length,t.safest,t.fastest])
    for(const {arm,score:r,witnessed:w} of t.wins)
      wins.push([t.index,t.i,t.seat,t.players,arm,r.rounds,r.losses,+t.front.includes(arm),
        +(t.fastest===arm),+(t.safest===arm),r.hash,w.path])
  }
  const csv=Object.fromEntries(Object.entries({attempts,seats,wins}).map(([k,v])=>[k,table(dir,k,v,verify)]))
  const summary={key:seal,hash:digest(rows),pending:digest(remaining),all:totals(rows),history,csv,
    candidates:remaining.filter(t=>t.remaining.length).length,orders:remaining.flatMap(t=>t.remaining).length,
    players:[2,3,4].map(players=>({players,...totals(rows.filter(t=>t.players===players))}))}
  for(const [k,v] of Object.entries({rows,pending:remaining,summary}))write(dir,k,v,verify)
  return {dir,summary}
}
if(import.meta.main){
  const {summary:s}=catalog(Number(process.argv[2]),process.argv.includes('--verify'))
  console.log(JSON.stringify({key:s.key,all:s.all,candidates:s.candidates,orders:s.orders}))
}
