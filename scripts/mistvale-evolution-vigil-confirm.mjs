// Locked follow-up to the three exploratory streams. No stream in
// the exploratory record contributes to the paired totals here.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {compileFunction} from 'node:vm'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {initial} from './mistvale-evolution-duty-tandem-check.mjs'
import {offsetCombat} from './mistvale-evolution-duty-flank-check.mjs'
import {trials} from './mistvale-evolution-vigil-sector-games.mjs'
import {sector} from './mistvale-evolution-vigil-sector.mjs'
import {vigil} from './mistvale-evolution-vigil-policy.mjs'

const previous='34fdd35a274ada7eeebf31bc697f4e6d32fc82f78400c569c25ff799a9e27e9a'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...[
  'duty-tandem-check','duty-flank-check','adaptive-driver','rendezvous-play','known-forts'
].map(k=>'mistvale-evolution-'+k+'.mjs')])
const runner=compileFunction('return ('+match.toString()+')',
  ['open','play','digest','assert','adaptiveDriver','traceHash'])
const modes={base:(M,c)=>c.fallback,vigil,sector}

export function contrast(rows){
  return Object.fromEntries(Object.keys(modes).map(mode=>{
    const win=t=>t.results[mode].win
    return [mode,{wins:rows.filter(win).map(t=>t.stream),n:rows.length,
      gain:rows.filter(t=>!t.results.base.win&&win(t)).length,
      loss:rows.filter(t=>t.results.base.win&&!win(t)).length}]
  }))
}

export function confirm({verify=false,repeat=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=trials.setup('hard','vigil-sector')
  const job=db.jobs.find(t=>t.id==='4-24'),{proof}=job
  const old=read(join(trials.dir,'sensitivity',job.id,previous,'plan.json'))
  assert.equal(digest(old),previous)
  assert.equal(old.book,db.key)
  assert.equal(old.proof,digest(proof))
  const plan={revision,book:db.key,proof:old.proof,previous,streams:[4,5,6],arms:Object.keys(modes)}
  assert.ok(plan.streams.every(t=>!old.streams.includes(t)))
  const key=digest(plan),dir=join(trials.dir,'sensitivity',job.id,key)
  const locked=verify||repeat||existsSync(join(dir,'summary.json'))
  const M=runtime(),restore=installKnownForts(M)
  try{
    write(dir,'plan',plan,locked)
    const rows=plan.streams.map(stream=>{
      const combat=offsetCombat(old.origin.combat,stream)
      function create(config){
        const game=open(config)
        try{
          assert.deepEqual(initial(game.s),old.origin)
          game.s.rng=combat
          assert.deepEqual(initial(game.s),{...old.origin,combat})
          return game
        }catch(e){game.dispose();throw e}
      }
      const run=runner(create,play,digest,assert,adaptiveDriver,traceHash)
      const results={},links={}
      let base
      for(const arm of plan.arms){
        const simulate=()=>run(M,proof,c=>modes[arm](M,{...c,fallback:v=>c.fallback(v,()=>0)}))
        const file=join(dir,'games',stream+'-'+arm+'.json.gz')
        const hash=data=>digest([key,stream,arm,data])
        if(!existsSync(file)){
          assert.ok(!locked)
          const data=simulate()
          compress(file,{data,link:hash(data)})
        }
        const {data,link}=packed(file)
        assert.equal(link,hash(data))
        assert.equal(data.terrain,proof.row.terrain)
        assert.equal(data.combat,combat)
        if(arm==='base')base=data
        results[arm]=check({proof,base},data)
        links[arm]=link
        if(repeat&&results[arm].win)assert.equal(hash(simulate()),link)
      }
      return {stream,combat,links,results}
    })
    const summary={key,hash:digest(rows),stats:contrast(rows)}
    write(dir,'rows',rows,locked)
    write(dir,'summary',summary,locked)
    console.log(dir)
    console.log(JSON.stringify(summary))
    return {dir,summary,rows}
  }finally{restore()}
}
if(import.meta.main)confirm(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
