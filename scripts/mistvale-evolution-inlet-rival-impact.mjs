// Explain search costs and target persistence without feeding any future
// orders to a selector. Historical intervention set, independent of DEV.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {audit,pins} from './mistvale-evolution-inlet-rival-status.mjs'

const path=join(home,'rival-factor',pins['rival-factor'])
const pilot=join(home,'rival-hunt','ad2d48db3f5d1b7cd60f549facdc3e0ce2b76442f20a67d4fd3a3e7b8e9fd390')
const fixed=['wait','wing3','rally','hunt0','focus']
export function cost(t,queue){
  assert.deepEqual([...queue].sort(),[...fixed].sort())
  const a=[t.column,...queue.map(k=>t[k])],i=a.findIndex(t=>t.win)
  const attempts=i<0?a.length-1:i
  return {solved:+(i>=0),extra:attempts,first:+a.slice(0,2).some(t=>t.win),
    second:+a.slice(0,3).some(t=>t.win),actions:a.slice(1,attempts+1).reduce((s,t)=>s+t.actions,0)}
}
function game(j,n,i,t,k){
  const dir=k==='hunt0'?pilot:path
  const file=join(dir,'map-'+j,'games',[i,t.seat,k].join('-')+'.json.gz')
  const {request,one,receipt,link}=JSON.parse(gunzipSync(readFileSync(file)))
  assert.equal(link,t.links[k])
  assert.equal(link,digest([request,one,receipt]))
  assert.deepEqual([one.data.hash,one.data.trace.length,one.data.result.commands.length,receipt.repairs],
    [t[k].hash,t[k].actions,n,0])
  return one
}
function impact(j,n,i,t,queue){
  const a=game(j,n,i,t,'hunt0'),b=game(j,n,i,t,'focus')
  const events=o=>o.orders[t.seat],shots=o=>events(o).filter(e=>e.why==='strike')
  const before=o=>o.data.trace.slice(0,o.data.trace.findIndex(([k,r])=>k===t.seat&&r>=6)>>>0)
  assert.deepEqual(before(a),before(b))
  const side=e=>e&&(e.opponent??e.focus)
  const [first,second]=shots(a)
  const marked=first?.round===5?side(first):null
  const next=o=>side(events(o).find(e=>e.round>=6))
  const target=side(first),other=side(second)
  const out=target?a.data.result.outAt[(t.seat+target)%n]:null
  const left=!!second&&target!==other&&(out==null||out>second.round)
  const redirect=!!marked&&!!next(b)&&next(b)===marked&&!!next(a)&&next(a)!==marked
  return {i,seat:t.seat,n,marked:!!marked,redirect,left,changed:t.hunt0.hash!==t.focus.hash,
    old:t.hunt0.win,fresh:t.focus.win,fixed:cost(t,fixed),auto:cost(t,queue),
    withV5:fixed.concat('column','v5').some(k=>t[k].win),
    withBase:fixed.concat('column','v5','base').some(k=>t[k].win)}
}
const sum=(rows,f)=>rows.reduce((s,t)=>s+Number(f(t)),0)
function overview(rows){
  const compare=rs=>({seats:rs.length,old:sum(rs,t=>t.old),fresh:sum(rs,t=>t.fresh),
    saved:sum(rs,t=>t.fresh&&!t.old),lost:sum(rs,t=>!t.fresh&&t.old)})
  const by=k=>Object.fromEntries(['solved','extra','first','second','actions'].map(key=>[key,sum(rows,t=>t[k][key])]))
  const select=k=>compare(rows.filter(t=>t[k]))
  return {all:compare(rows),marked:select('marked'),redirect:select('redirect'),changed:select('changed'),
    oldTargetAlive:select('left'),fixed:by('fixed'),auto:by('auto'),withV5:sum(rows,t=>t.withV5),
    withBase:sum(rows,t=>t.withBase),flips:rows.filter(t=>t.old!==t.fresh).map(t=>[t.i,t.seat,+t.fresh])}
}
export function report(){
  const check=audit(91),rows=[]
  for(let j=0;j<check.progress.factor.closed;j++){
    const {result,decision}=get(path,'closed-'+j)
    if(result)for(const t of result.rows)rows.push(impact(j,result.n,468000+j,t,decision.queue))
  }
  assert.equal(sum(rows,t=>t.auto.extra),sum(check.factors,t=>t.simulatedTrials.automatic))
  assert.equal(sum(rows,t=>t.fixed.extra),sum(check.factors,t=>t.simulatedTrials.fixed))
  assert.equal(sum(rows,t=>t.withV5),sum(check.factors,t=>t.sevenArmUnion))
  assert.equal(sum(rows,t=>t.auto.solved),sum(check.factors,t=>t.queueSolved))
  return {closed:check.progress.factor.closed,all:overview(rows),three:overview(rows.filter(t=>t.n===3)),
    four:overview(rows.filter(t=>t.n===4))}
}
if(import.meta.main)console.log(JSON.stringify(report()))
