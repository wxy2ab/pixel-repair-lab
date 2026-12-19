// Check every live controller command of all 48 four-way training seats.
// The original engine replays all remaining commands, through the final result.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {pack,cli} from './mistvale-evolution-inlet-tactics.mjs'
import {fixtures} from './mistvale-evolution-inlet-tactics-games.mjs'
import {compare} from './mistvale-evolution-inlet-tactics-browser.mjs'

const revision=version([import.meta.url,'mistvale-evolution-inlet-tactics.mjs',
  'mistvale-evolution-inlet-tactics-games.mjs','mistvale-evolution-inlet-tactics-browser.mjs'])
export async function check(verify=false){
  const artifact=await pack(verify),{key:bundle,folder}=artifact
  const {key,games}=fixtures(artifact,true)
  const js=readFileSync(join(folder,'tactics.js'),'utf8')
  const api=new Script(js+'\n;MistvaleTactics').runInNewContext({},{contextCodeGeneration:{strings:false,wasm:false}})
  const M=native(),undo=installKnownForts(M),rows=[]
  try{
    for(const sample of games){
      const {native:unused,neutral:skip,...row}=await compare([],M,null,sample,api)
      rows.push(row)
      console.log(row.index,row.i,row.seat,row.arm,row.commands,row.interventions)
    }
  }finally{undo()}
  const raid=rows.filter(t=>t.arm==='raid')
  assert.equal(raid.length,48)
  const total=k=>raid.reduce((n,t)=>n+t[k],0)
  const counts={maps:new Set(raid.map(t=>t.i)).size,seats:raid.length,commands:total('commands'),
    interventions:total('interventions'),remnants:total('remnants')}
  const report={revision,bundle,key,promotion:false,counts,rows}
  const stamp=digest([revision,games.map(t=>t.link)])
  write(folder,'standalone-'+stamp,report,verify)
  console.log(folder,stamp,JSON.stringify(counts))
  return report
}
if(import.meta.main)await check(cli())
