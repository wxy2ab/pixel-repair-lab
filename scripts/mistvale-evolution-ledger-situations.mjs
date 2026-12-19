import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {home} from './mistvale-evolution-ledger-games.mjs'
import {union,index,id} from './mistvale-evolution-ledger-union.mjs'

const revision=version([import.meta.url,...['ledger-union','truce-frames','truce-survey','ledger-games',
  'ledger-burst'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const load=folder=>{
  const dir=join(home,'..',folder),s=get(dir,'summary'),rows=get(dir,'rows')
  assert.equal(digest(get(dir,'plan')),s.key)
  assert.equal(digest(rows),s.hash)
  return {key:s.key,hash:s.hash,rows}
}
function outcome(sample,actions){
  return Object.fromEntries(actions.map(k=>{
    const pairs=sample.filter(t=>t.results[k])
    const wins=pairs.filter(t=>t.results[k].win).length
    const old=pairs.filter(t=>t.results.base.win).length
    const gained=pairs.filter(t=>t.results[k].win&&!t.results.base.win).length
    return [k,{n:pairs.length,base:old,wins,gained,lost:old+gained-wins}]
  }))
}
export function conditions(verify=false){
  const db=union()
  const f=load('truce/frames/6037aead4f025e582d6cf522675f9e3101e85e8d1f3dccc161606ede5ea1ff3f'),s=load('truce/survey/28b75948fe003f62e7b72be64f2c881037aa1ad21a8d8c94653777a1582deb7b')
  const frames=index(f.rows),risk=new Map(s.rows.map(t=>[id(t)+'/'+t.round,t]))
  const plan={revision,source:db.source,frames:[f.key,f.hash],risk:[s.key,s.hash],round:6}
  const key=digest(plan),dir=join(home,'situations',key)
  const [early,later]=db.charges.map(t=>index(t.rows))
  const rows=[]
  for(const t of db.economic.values()){
    const k=id(t),snap=frames.get(k),change=t.point?.proposal
    assert.deepEqual([t.terrain,t.results.base],[snap.terrain,snap.base])
    const frame=snap.frames.find(t=>t.p.round===plan.round)
    const a=early.get(k),b=later.get(k),forecast=risk.get(k+'/'+plan.round)
    if(forecast)assert.equal(forecast.offset,frame.offset)
    const results={base:t.results.base}
    if(a&&frame){
      for(const [j,arm] of [[6,a],[7,b]])for(const m of Object.keys(arm.trials))
        results[m+j]=arm.results[m]
    }
    const publicState={round6:frame?.p??null,preOrder:change?.board??null,
      danger:forecast?.danger??null,victory:forecast?.victory??null}
    for(const m of Object.keys(t.trials))results[m]=t.results[m]
    rows.push({i:t.i,seat:t.seat,index:t.index,players:t.players,publicState,results})
  }
  const table={}
  const phase=['base','focus6','split6','focus7','split7']
  for(const n of [2,3,4]){
    const part=rows.filter(t=>t.players===n)
    const attacks=part.filter(t=>t.publicState.round6)
    const orders=part.filter(t=>t.publicState.preOrder)
    const by=(label,items,fn,names)=>{
      for(const [name,set] of Object.entries(Object.groupBy(items,t=>fn(t.publicState))))
        table[n+'/'+label+'/'+name]=outcome(set,names)
    }
    by('danger',attacks.filter(t=>t.publicState.danger!==null),
      x=>x.danger>=.25?'alert':'quiet',phase)
    by('cover',attacks,x=>x.round6.cover?'guarded':'unguarded',phase)
    by('pressure',attacks,x=>x.round6.direct?'direct':x.round6.firing?'contact':'distant',phase)
    by('resources',orders,x=>x.preOrder.gold>=25?'rich':'lean',['base','save','supply','draft'])
    by('range',orders,x=>x.preOrder.ranged*2>=x.preOrder.army?'majority':'minority',['base','save','supply','draft'])
    by('healing',orders,x=>x.preOrder.healers?'healer':'none',['base','save','supply','draft'])
  }
  const summary={key,hash:digest(rows),table}
  for(const [k,v] of Object.entries({plan,rows,summary}))write(dir,k,v,verify)
  return {dir,key,summary}
}
if(import.meta.main){
  const {key,summary}=conditions(process.argv.includes('--verify'))
  console.log(key)
  for(const [k,x] of Object.entries(summary.table)){
    const ratio=t=>t.wins+'/'+t.n
    const cmp=t=>t.base+'>'+ratio(t)
    console.log(k,ratio(x.base),...Object.values(x).slice(1).map(cmp))
  }
}
