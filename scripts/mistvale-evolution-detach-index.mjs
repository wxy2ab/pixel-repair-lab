// Index only native terminal victories against the original V13.12.
// New random batches and fixed recovery tasks have separate denominators.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {summary} from './mistvale-evolution-beacon-atlas.mjs'
import {better} from './mistvale-evolution-beacon-search.mjs'
import {source} from './mistvale-evolution-detach-sweep.mjs'
import {run as primary} from './mistvale-evolution-detach-route-archive.mjs'
const revision=version([import.meta.url,...['detach-search','detach-sweep','detach-ablate',
  'detach-route-archive','sentry-atlas','beacon-atlas','beacon-search'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const home=join(root,'training/mistvale/evolution')
const stages=[
  "detach/sweep/c502e7d113837811a7a3dd9db5429a4d620e3eb1d76235e0a534ff5af33b67a8",
  "detach/sweep/357231edcabb6602c9a15166fc9ed84a2539f6fca00b729a7bf5fddf2fb5cfc1",
  "detach/search/160ebb431072dc9c71250eded8e90f0e3f9ff9b172e07995c5483048cbd27e34",
  "detach/search/d2baf5f7114473d80da9140a2e10012124168df790e4777ba201bc24ce489b96",
  "detach/search/67c792bc8f35d0d512b1f8b1a7fd8f171cf0e24b0f452a8d1d9791c6fd2357c6",
  "detach/search/6501f3cb98fbecca41eb8875a52236ebccc3f5f3f58583fbda2598e81a7b6975",
  "detach/ablate/8d5e0ac730c1c3551f94f0819ce6e96d581513fc987ed4406ea5b8a3b9470fd5"
]
const get=(d,f)=>read(join(d,f+'.json'))
const id=t=>t.i+'/'+t.seat

export function run(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {meta,rows}=source()
  const prior=new Map(rows.map(t=>[id(t),t.score]))
  const index=new Map(rows.map(t=>[id(t),t]))
  const route=primary(['sever-0-24','sever-24-56','sever-56-90'],true)
  assert.equal(route.stats.parent,meta.key)
  const checkpoints=[],all=[],receipts=[],open=input()
  function merge(folder,stats,records){
    const before=summary(rows)
    const gains=[]
    for(const {id:label,win} of records){
      if(!win)continue
      const t=index.get(label)
      assert.ok(t&&win.score.win&&win.witnessed?.path)
      const {witnessed:w,arm,score}=win
      const {proof}=open(t),file=join(root,w.path)
      const {request,game,link}=packed(file)
      assert.equal(link,w.link)
      assert.equal(link,digest([request,game]))
      assert.deepEqual(evidence(t,proof,arm,file,link,game.data,score),win)
      const accepted=better(t.score,score)
      all.push({id:label,folder,accepted,...win})
      if(!accepted)continue
      if(!t.score.win)gains.push(label)
      Object.assign(t,win)
    }
    const after=summary(rows)
    assert.equal(after.won-before.won,gains.length)
    receipts.push({folder,hash:digest(stats)})
    checkpoints.push({folder,won:after.won,complete:after.complete,gains})
  }
  merge(relative(home,route.dir).replaceAll('\\','/'),route.stats,route.stats.added.map(({id,...win})=>({id,win})))
  for(const folder of stages){
    const dir=join(home,folder),m=get(dir,'summary'),trials=get(dir,'rows')
    assert.equal(m.key,digest(get(dir,'plan')))
    assert.equal(m.hash,digest(trials))
    merge(folder,m,trials)
  }
  const s=summary(rows),added=[],improved=[]
  for(const t of rows){
    const old=prior.get(id(t))
    if(!old.win&&t.score.win)added.push(id(t))
    if(old.win){
      assert.ok(t.score.win)
      if(t.score.hash!==old.hash){
        assert.ok(better(old,t.score))
        improved.push(id(t))
      }
    }
    if(t.score.win)assert.ok(existsSync(join(root,t.witnessed.path)))
  }
  const distribution=[2,3,4].map(players=>{
    const xs=rows.filter(t=>t.players===players)
    return {players,n:xs.length,won:xs.filter(t=>t.score.win).length}
  })
  const plan={revision,parent:meta.key,receipts}
  const key=digest(plan),dir=join(home,'detach/index',key)
  const {additional,refined,...common}=s
  const result={...common,key,hash:digest(rows),witnesses:digest(all),distribution,checkpoints,added,improved}
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'witnesses',all,verify)
  write(dir,'summary',result,verify)
  const csv=['map,seat,players,winning_route,rounds,losses,trace_hash,proof_path',...rows.map(t=>[t.i,t.seat,t.players,
    ...(t.score.win?[t.arm,t.score.rounds,t.score.losses,t.score.hash,t.witnessed.path]:['','','','',''])].join(','))].join('\r\n')+'\r\n'
  const file=join(dir,'seats.csv')
  if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),csv)
  else writeFileSync(file,csv,{flag:'wx'})
  return result
}
if(import.meta.main){
  const {key,won,complete,none,added,improved,distribution}=run(process.argv.includes('--verify'))
  console.log(JSON.stringify({key,won,complete,none,added:added.length,improved:improved.length,distribution}))
}
