import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {verified,get} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {installDelta} from '../scripts/mistvale-evolution-delta-parity.mjs'
import {compare} from '../scripts/mistvale-evolution-inlet-grid-web-browser.mjs'
import {pack,sandbox,series,menu,home} from '../scripts/mistvale-evolution-inlet-team-web.mjs'

// The two wins have a separate browser proof. For the four other plans,
// compare the same bundled controller to an entire archived training game,
// including a losing or timed-out end and every fallback to V13.12.
test('Each additional Team commander reproduces its own native training game in the standalone bundle',async t=>{
  const {folder}=await pack(true)
  const api=sandbox(readFileSync(join(folder,'team.js'),'utf8')),M=native()
  api.install(M)
  const root=join(home,'../inlet/uncovered-team',series),page=get(root,'map-1'),dir=join(root,String(page.i))
  const plan=get(dir,'plan'),trials=page.labels.map(label=>get(dir,label))
  assert.deepEqual([digest(plan),digest(trials),plan.split],[page.key,page.hash,'search'])
  const terrain=installDelta(M)
  try{
    for(const [code,label] of [[1315,'team5'],[1316,'team7'],[1317,'team13'],[1318,'team17']]){
      const trial=trials.find(t=>t.label===label),{seat}=trial
      assert.equal(menu[code][0],trial.arm)
      const {one,link}=verified(dir,page.key,plan.map,seat,label)
      assert.deepEqual([link,one.data.hash,one.data.repairs],[trial.link,trial.after.hash,[]])
      M.qTrial=code
      const sample={map:plan.map,index:plan.map.index,seat,key:page.key,link,arm:null,routing:[],game:one}
      const result=await compare([],M,terrain,sample,api)
      assert.equal(result.interventions,trial.orders)
      assert.ok(result.commands>0&&result.interventions>0)
      t.diagnostic(trial.arm+' matched '+result.commands+' decisions and '+result.interventions+' interventions')
    }
  }finally{terrain.close()}
})
