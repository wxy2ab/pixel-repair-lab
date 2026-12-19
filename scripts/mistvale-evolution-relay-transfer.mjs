// A development comparison only. Keep fixed assignments and all losses,
// including matches where an intervention gives up an old victory.
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {study,home} from './mistvale-evolution-relay-games.mjs'
import {distribution} from './mistvale-evolution-relay-stats.mjs'

const programs={
  base:{base:'base'},shared:{base:'shared'},flank:{base:'flank'},spearhead:{base:'spearhead'},
  baseAxis:{base:'base',axis:'flank'},sharedAxis:{base:'shared',axis:'flank'},
  growth:{base:'base',growth:'spearhead'}
}
export async function transfer({threads=4,verify=false}={}){
  const dir=join(home,'transfer'),db=await study('dev',{threads,verify})
  const input=read(join(home,'panel/dev/config.json')),old=read(join(home,'panel/dev/summary.json'))
  assert.equal(input.key,db.key)
  assert.equal(old.key,digest(input))
  assert.deepEqual(db.tasks,input.tasks)
  const names=Object.keys(programs)
  const config={source:version([import.meta.url,'mistvale-evolution-relay-stats.mjs']),
    panel:digest(old),key:db.key,tasks:db.tasks,programs}
  const unlock=verify?()=>{}:lock(dir)
  try{
    write(dir,'config',config,verify)
    const jobs=db.tasks.flatMap((t,i)=>names.map(arm=>db.job(i,programs[arm])))
    const outcomes=await db.run(jobs,existsSync(join(dir,'summary.json')))
    const games=outcomes.map(({events,...g},k)=>{
      const arm=names[k%names.length]
      assert.equal(g.combat,outcomes[k-k%names.length].combat)
      if(input.arms.includes(arm)){
        const prev=old.games.find(t=>t.i===g.i&&t.arm===arm)
        assert.equal(prev.link,g.link)
      }
      return {...g,arm}
    })
    const report=distribution(games)
    const summary={key:digest(config),actions:games.reduce((n,t)=>n+t.actions,0),games,report}
    write(dir,'summary',summary,verify)
    const {arms,vsBase,coverage}=report.all
    console.log(JSON.stringify({key:digest(summary),coverage,
      wins:Object.fromEntries(names.map(n=>[n,arms[n].wins])),vsBase}))
    return summary
  }finally{unlock()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  await transfer(v)
}
