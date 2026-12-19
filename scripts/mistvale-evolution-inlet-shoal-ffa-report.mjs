// Reporting only. Keep time-split summaries post hoc: the full archive
// informed the hypothesis. None of the attack labels may enter a player.
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {pairedStats,read,root} from './mistvale-evolution-inlet-shoal-ffa.mjs'
const pin='4abebeb80f38d33f85afd094e7cfca6ac6aeb5406bda754d2a574626ae057430'
const by=(rows,f)=>Map.groupBy(rows,f)
const count=(rows,f)=>rows.filter(f).length
const sum=(rows,f)=>rows.reduce((s,t)=>s+Number(f(t)),0)
const round=x=>Math.round(10000*x)/10000
const mean=(rows,f)=>rows.length?round(sum(rows,f)/rows.length):null
const table=(pairs,f)=>Object.fromEntries([...pairs].map(([k,x])=>[k,f(x)]))
function scan(rows,arm){
  const z=t=>t.records[arm]
  const slice=f=>{
    const v=rows.filter(t=>f(z(t)))
    return [count(v,t=>t.results[arm].win),v.length]
  }
  const ord=k=>{
    const v=rows.filter(t=>z(t)[k]!==null)
    return {n:v.length,mean:mean(v,t=>z(t)[k])}
  }
  return {arm,n:rows.length,firstAttack:ord('own'),firstRivals:ord('third'),
    rivalsFirst:slice(r=>r.enemyFirst>0),usFirst:slice(r=>r.enemyFirst===0&&r.own!==null),
    rivalPressure:slice(r=>r.third10>=r.incoming),ourPressure:slice(r=>r.third10<r.incoming),
    threatened:slice(r=>r.lordAttacked!==null&&r.lordAttacked<=10),
    expected:Object.fromEntries(['incoming','outgoing','third10','boost','market','build','recruit','hire','craft']
      .map(k=>[k,mean(rows,t=>z(t)[k])]))}
}
function selection(t){
  // Only game setting and active seat count at the opening.
  return t.players===4?'raid':'base'
}
export function compare(rows,a,b){
  const key=(k,t)=>k==='route'?selection(t):k
  const wins=(r,k)=>count(r,t=>t.results[key(k,t)].win)
  const diffs=[...by(rows,t=>t.index).values()].map(r=>wins(r,a)-wins(r,b))
  assert.ok(diffs.length>1)
  let state=105993
  const distribution=[]
  for(let j=0;j<10000;j++){
    let n=0
    for(let k=0;k<diffs.length;k++){
      state=(Math.imul(1664525,state)+1013904223)>>>0
      n+=diffs[Math.floor(state*diffs.length/4294967296)]
    }
    distribution.push(100*n/rows.length)
  }
  distribution.sort((a,b)=>a-b)
  const gained=count(rows,t=>t.results[key(a,t)].win&&!t.results[key(b,t)].win)
  const lost=count(rows,t=>!t.results[key(a,t)].win&&t.results[key(b,t)].win)
  return {a,b,n:rows.length,wins:wins(rows,a),base:wins(rows,b),gained,lost,net:gained-lost,
    deltaPP:round(100*(gained-lost)/rows.length),batch95PP:[round(distribution[249]),round(distribution[9750])],
    positive:count(diffs,t=>t>0),negative:count(diffs,t=>t<0)}
}
function panel(rows){
  const menu=Object.keys(rows[0].results),ref=menu.includes('prior')?'prior':'base'
  return {ref,n:rows.length,byArm:Object.fromEntries(menu.map(k=>[k,pairedStats(rows,k,ref)])),
    traces:Object.fromEntries(Object.keys(rows[0].records).map(k=>[k,scan(rows,k)]))}
}
export function report(){
  assert.equal(digest(get(root,'summary')),pin)
  const all=read(),open=all.filter(t=>t.kind==='eliminate/open')
  const maps=by(all,t=>t.i)
  for(const rows of maps.values())assert.deepEqual(rows.map(t=>t.seat),Array.from({length:rows[0].players},(_,j)=>j))
  const detail=r=>({all:compare(r,'route','base'),vsRaid:compare(r,'route','raid'),
    vsLate:compare(r,'route','late'),bySeats:table(by(r,t=>t.players),v=>({
      raid:compare(v,'raid','base'),late:compare(v,'late','base'),sustain:compare(v,'needle','raid')}))})
  return {split:'search',source:pin,maps:maps.size,seats:all.length,metas:table(by(all,t=>t.kind),panel),
    groups:table(by(all,t=>t.group),panel),contexts:table(by(all,t=>t.kind+'/'+t.mode),panel),
    route:{method:'exploratory, 3 base / 4 raid, resample whole 36-map batches',
      all:detail(open),earlier:detail(open.filter(t=>t.index<=201)),later:detail(open.filter(t=>t.index>=202))}}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  const result=report()
  save(root,'report',result,process.argv[2]==='--verify')
  console.log(digest(result),JSON.stringify(result.route.all))
}
