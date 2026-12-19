// Choose by the model action, availability of an unobstructed public view
// and a short prefix. No terminal scores are used for fixture selection.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {baseline} from './mistvale-evolution-pivot-source.mjs'
import {book,validate} from './mistvale-evolution-ledger-games.mjs'
import {select} from './mistvale-evolution-ledger-policy.mjs'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {offline} from '../tests/mistvale-browser.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-ledger-port-bundle.mjs'
import {file,exportTrial} from './mistvale-evolution-ledger-port-page.mjs'
import {compare} from './mistvale-evolution-ledger-port-browser.mjs'
const revision=version([import.meta.url,'mistvale-evolution-ledger-port-browser.mjs','mistvale-evolution-ledger-port-page.mjs'])
export function fixtures(weights){
 const get=input(),rows=[]
 const b=book(35)
 // Cover a four-player switch from recruiting to a hero and two real
 // budget holds with commands left to play. Outcomes are never ranked.
 for(const [players,mode,next] of [[4,'draft','hireHero'],[3,'save','recruit'],[4,'save','move']]){
   const j=b.rows.findIndex(t=>t.players===players&&t.point&&!t.point.proposal.board.fog&&
     select(weights.player,t.point.proposal)===mode&&!t.trials[mode].repairs&&t.turn[mode].first.kind===next)
   assert.ok(j>=0)
   const chosen={t:b.rows[j],src:b.db.tasks[j]}
   const {t,src}=chosen,job=get(src),{proof,env}=job
   assert.equal(proof.row.split,'search')
   assert.equal(proof.row.config.fog,'off')
   assert.deepEqual(env.config.policy,weights.shared)
   const old=baseline(src,job).data
   let data=old,link=src.link
   if(mode!=='base'){
     const row=packed(join(b.dir,mode,t.i+'-'+t.seat+'.json.gz'))
     const request=digest([b.key,src,proof,env.config.policy,mode,t.point])
     assert.equal(row.request,request)
     assert.equal(row.link,t.trials[mode].link)
     assert.equal(row.link,digest([request,row.game]))
     assert.deepEqual(validate(src,old,t.point,mode,row.game),t.results[mode])
     assert.deepEqual(row.game.repairs,[])
     data=row.game.data;link=row.link
   }
   assert.equal(data.hash,t.results[mode].hash)
   const until=t.point.round,events=data.events.filter(t=>t.round<=until)
   rows.push({proof,t,data,events,arm:mode,until,link,book:b.key})
 }
 return rows
}
export async function exercise({verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir:folder,receipt,weights}=exportTrial(true)
  const text=readFileSync(join(home,'candidate',receipt.candidate,'ledger.js'),'utf8')
  const trials=fixtures(weights)
  const M=runtime(),undo=installKnownForts(M),cleanup=[],rows=[],requests=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))requests.push(r.url())})
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.locator('meta[name="mistvale-ledger-model"]').getAttribute('content'),receipt.hash)
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    await page.addScriptTag({content:text})
    for(const t of trials){
      const row=await compare(page,M,weights,t)
      assert.ok(row.after>0);rows.push(row)
      console.log(row.i,row.seat,row.players,row.orders,row.first,row.arm,row.after)
    }
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  assert.deepEqual(requests,[])
  const summary={revision,receipt,requests:requests.length,trainingOnly:true,rows}
  write(folder,'multi-'+revision,summary,verify)
  console.log(JSON.stringify({folder,revision,orders:rows.reduce((s,t)=>s+t.orders,0)}))
  return summary
}
if(import.meta.main)await exercise({verify:process.argv.includes('--verify')})
