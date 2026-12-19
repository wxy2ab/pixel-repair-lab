// Compare all sealed branches, including losses. The expensive part of
// the review is independent command replay of the selected comparisons.
// All command prefixes are verified even without redoing that replay.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {different} from './mistvale-evolution-beacon-hard-continuity.mjs'
import {inspect,economy} from './mistvale-evolution-relief-hard-meter.mjs'
import {parents,id,home,previous} from './mistvale-evolution-relief-hard-games.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
const inputs={
  games:'de5334f6a42b0c58ac5b999dc8304c8fda52e27c11a5df9782f30db099b88315',
  pair:'4381fa931a223d6775d613f0a7c736a79e26a4a74d9d3e79229fda713fbf455f',
  force:'b29a4bae1e82d4859e5f81fba9bc71195de09a94e0c2309763375c8052f84f54',
  kill:'13d838e34ce8dfa9051862a1d87a2447b29ccba4111c7dd3bec7fbc5d7b30529',
  rest:'fcfb59b67629e722857e7286620dd9c598d7ac86668b599285aee484a3ec0e4e',
  hold:'ed25a0ae0f5f1022a817299ebd43417a0584c8c8e2c838ba0bde09f4680ca050',
  divide:'fbb816776a9a33148b6c1614f1a2338b160e8b716fd45297069b5f0e9ca9c8a2',
  twin:'c130ae2e0926e55ff937b81954a124c39a188faa712e7c1f015e0278fd62622d',
  second:'99a467ff4f6182cd06ee1d786fec57bfc4f0fd4a705745bac679a25628aafd5a'
}
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['meter','hire','wall','rush','aim',...Object.keys(inputs)]
  .map(t=>'mistvale-evolution-relief-hard-'+t+'.mjs')])
const sample=['origin','games/guard','pair/volley','pair/wall','pair/relief','force/direct',
  'kill/angle','kill/burst','divide/swing','second/rally','second/magic','second/line']
export function report({verify=false,replay=false}={}){
  const plan={revision,previous,inputs,sample},key=digest(plan),dir=join(home,'review',key)
  const locked=verify||existsSync(join(dir,'summary.json'))
  const src=parents()[id],seat=src.job.proof.row.seat,records=new Map([[src.link,{label:'origin',data:src.data}]])
  const rows=[]
  write(dir,'plan',plan,locked)
  for(const [name,k] of Object.entries(inputs)){
    const path=join(home,k),tasks=read(join(path,'plan.json')),table=read(join(path,'rows.json'))
    const summary=read(join(path,'summary.json'))
    assert.equal(summary.key,k);assert.equal(digest(tasks),k);assert.equal(digest(table),summary.hash)
    assert.equal(tasks.previous,previous);assert.equal(table.length,tasks.targets.length)
    for(const [i,r]of table.entries()){
      const task=tasks.targets[i],label=name+'/'+task.arm
      assert.equal(task.id,id);assert.equal(r.key,digest([k,task]))
      const {data,log,link}=packed(join(path,task.arm,id+'.json.gz'))
      const parent=records.get(task.parent)
      assert.ok(parent)
      assert.equal(digest([r.key,data,log]),link)
      assert.equal(link,r.link);assert.equal(traceHash(data.trace),data.hash)
      const split=different(parent.data.trace,data.trace)
      assert.deepEqual(split,r.split)
      assert.equal(digest(data.trace.slice(0,task.prefix.n)),task.prefix.hash)
      const n=split?.offset??data.trace.length
      assert.deepEqual(parent.data.trace.slice(0,n),data.trace.slice(0,n))
      assert.deepEqual(data.events.filter(t=>t.stage==='sentry').map(({offset,...t})=>t),log)
      for(const t of data.events)assert.deepEqual(data.trace[t.offset],[seat,t.round,t.action])
      if(r.actual.result.win)assert.deepEqual(read(join(path,'proof-'+task.arm+'-'+id+'.json')),{key:r.key,link})
      records.set(link,{label,data})
      rows.push({label,file:k+'/'+task.arm+'/'+id+'.json.gz',link,parent:parent.label,split,n,start:r.start,counts:r.counts,
        result:r.actual,survivors:r.survivors,hp:r.hp,lordHP:r.leaders,outAt:r.outAt,orphan:data.result.remnantTurns,
        investment:[0,1,seat].map(side=>economy(data.trace,side,22,36)),
        second:economy(data.trace,seat,37,57)})
    }
  }
  const games=new Map([...records].map(([link,t])=>[t.label,{...t,link}]))
  const pairs=[['pair/volley','pair/wall'],['force/direct','kill/angle'],['kill/angle','hold/reserve'],
    ['kill/burst','divide/swing'],['divide/swing','second/rally']].map(([a,b])=>({
      a,b,first:different(games.get(a).data.trace,games.get(b).data.trace)
    }))
  const M=runtime(),undo=installKnownForts(M)
  const review=[]
  try{
    for(const label of sample){
      const {link,data}=games.get(label),tag=label.replace('/','-')
      const file=join(dir,tag+'.json')
      if(replay||!existsSync(file)){
        assert.ok(!locked||replay)
        write(dir,tag,{label,link,...inspect(M,src,data)},locked)
      }
      const t=read(file)
      assert.equal(t.label,label);assert.equal(t.link,link)
      review.push({label,hash:digest(t),protection:t.protection,lordShots:t.lordShots,
        milestone:t.frames.filter(t=>[35,36,37,38].includes(t.round)).map(({enemy,attacks,guards,...q})=>q)})
    }
  }finally{undo()}
  const wins=rows.filter(t=>t.result.result.win).map(t=>t.label)
  const summary={key,hash:digest(rows),pairs:digest(pairs),replay:digest(review),sample:sample.length,
    n:rows.length,changed:rows.filter(t=>t.split).length,unique:new Set(rows.map(t=>t.result.result.hash)).size,wins}
  for(const [tag,data]of Object.entries({rows,pairs,review,summary}))write(dir,tag,data,locked)
  console.log(JSON.stringify(summary))
  return {rows,pairs,review,summary,dir}
}
if(import.meta.main)report(parseArgs({options:{verify:{type:'boolean'},replay:{type:'boolean'}}}).values)
