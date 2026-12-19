// Compare multiple public forecasts against the same fixed commands. The
// resulting reference labels are never fed back into the observed match.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {baseline} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {book,home} from './mistvale-evolution-wardpair-games.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {inspect} from './mistvale-evolution-wardpair-contact.mjs'
import {estimate} from './mistvale-evolution-wardpair-line.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['wardpair-line','wardpair-games',
  'wardpair-sector','wardpair-contact','rendezvous-sight','march-field','relief-mask','rendezvous-zones']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const arms=['base','pair','short','release']
function audit(M,fetch,db,j){
  const t=db.rows[j],{i,seat,point}=t,task=db.tasks[j]
  const src=fetch(task),original=baseline(task,src).data.trace
  const prefix=original.slice(0,point.offset),g=open(src.proof.row.config)
  try{
    for(const [,,a] of prefix)assert.ok(g.act(a))
    assert.deepEqual([g.side,g.s.round],[seat,point.round])
    const v=g.view()
    v.config.seed=0
    const f=sighting(masked(M),v),lane=point.lanes[0]
    const zones={fixed:lane.gate,advance:estimate(f,lane,false),hold:estimate(f,lane,true)}
    const checkpoint=g.snapshot(),events={}
    for(const arm of arms){
      let trace=original
      if(arm!=='base'){
        g.restore(checkpoint)
        const {link,request,game}=packed(join(db.dir,arm,i+'-'+seat+'.json.gz'))
        assert.equal(link,t.trials[arm].link)
        assert.equal(link,digest([request,game]))
        trace=game.data.trace
        assert.deepEqual(trace.slice(0,point.offset),prefix)
      }
      const observed=inspect(M,g,t,trace)
      const first=observed.attacks.find(a=>a.incoming)
      if(!first){events[arm]=null;continue}
      const [x,y]=first.from
      const distances=Object.fromEntries(Object.entries(zones).map(([k,p])=>[k,M.distance({x,y},p)]))
      events[arm]={from:first.from,side:first.side,j:first.j,distances}
    }
    return {i,seat,players:t.players,round:f.round,side:lane.side,zones,events}
  }finally{g.dispose()}
}
export function report(rows,k){
  const all=rows.map(t=>t.events[k]).filter(Boolean)
  const score=name=>{
    const a=all.map(t=>t.distances[name]).sort((x,y)=>x-y),m=a.length>>1
    return {within:a.filter(d=>d<=3).length,median:a.length?(a[m]+a[(a.length-1)>>1])/2:null,
      mean:a.length?a.reduce((x,y)=>x+y,0)/a.length:null}
  }
  return {arrived:all.length,n:rows.length,fixed:score('fixed'),advance:score('advance'),hold:score('hold')}
}
export function run(indices,verify=false){
  assert.ok(new Set(indices).size===indices.length)
  const blocks=indices.map(n=>book(n))
  const plan={revision,indices,sources:blocks.map(t=>[t.key,t.summary.hash])}
  const key=digest(plan),dir=join(home,'range',key)
  write(dir,'plan',plan,verify)
  const M=runtime(),restore=installKnownForts(M),fetch=input(),rows=[]
  try{
    for(const db of blocks)for(const [j,t] of db.rows.entries())if(t.point)rows.push(audit(M,fetch,db,j))
  }finally{restore()}
  const summary={key,hash:digest(rows),arms:Object.fromEntries(arms.map(k=>[k,report(rows,k)]))}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)run(process.argv[2].split(',').map(Number),process.argv.includes('--verify'))
