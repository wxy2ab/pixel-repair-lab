// Paired stress tests outside the main rotating panel. The two duel
// drivers are evaluated on the same seat with the same V11 opponent.
import {M} from './mistvale-v12c-runtime.mjs'
import {dir} from './mistvale-v12d-maps.mjs'
import {batch,output,src,sha} from './mistvale-parallel.mjs'
import {playLeague} from './mistvale-league.mjs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
await import('../games/mistvale/v12d-policy.js')

const file=new URL(import.meta.url)
const duel=JSON.parse(src(new URL('duel-fit.json',dir))).model
const jobs=[]
for(const other of [0,1,2,3,5])for(const cap of [1,2,0]){
  for(let i=0;i<(cap?8:4);i++){
    const seed=340000000+parseInt(sha(['stress',other,cap,i].join('/')).slice(0,6),16)
    const seat=i%2
    const config={seed,fog:'all',size:3+(Math.floor(i/2)%2),richness:1+(other+i)%3,
      race:seat?other:4,opponent:seat?4:other,...cap?{townLimits:{actions:cap,trade:1}}:{}}
    jobs.push({config,seat,cap})
  }
}
function run({config,seat,cap}){
  function trial(release){
    let opening,terrain
    const trace=createHash('sha256')
    const drivers=[0,1].map(j=>s=>j!==seat?M.v11Turn(s):release?M.v12dTurn(s,{duel}):M.v12bTurn(s))
    const result=playLeague(config,drivers,s=>{
      if(!opening){
        const m=M.mapOf(s)
        terrain=sha(JSON.stringify(m.tiles))
        opening=sha(JSON.stringify([m,s.units,s.gold,s.eco]))
      }
    },(s,j,a)=>{
      trace.update(JSON.stringify([j,s.round,a])+'\n')
      const count=M.townCounts(s)
      if(cap)assert.ok(count.actions<=cap&&count.trade<=1)
    })
    return {opening,terrain,result,actionsSHA256:trace.digest('hex')}
  }
  const baseline=trial(false),test=trial(true)
  assert.equal(baseline.opening,test.opening)
  if(!cap)assert.deepEqual(baseline,test)
  return {config,seat,cap,baseline,test}
}
const data=await batch(file,sha(src(file)+JSON.stringify(duel)),jobs,run,process.argv[2])
if(data){
  output(new URL('stress.jsonl',dir),data.map(g=>JSON.stringify(g)).join('\n')+'\n')
  for(const [cap,gs] of Object.entries(Object.groupBy(data,g=>g.cap)))
    console.log(cap,gs.length,...['baseline','test'].map(k=>gs.filter(g=>g[k].result.winner===g.seat).length))
}
