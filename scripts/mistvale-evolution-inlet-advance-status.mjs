// Read-only combined SEARCH progress. Only count completed files and
// process liveness on the independent panel. Never open a DEV game.
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {home,get,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {status as legacy} from './mistvale-evolution-inlet-outlook-status.mjs'
import {status as revisit} from './mistvale-evolution-inlet-advance-revisit-status.mjs'
import {status as supply} from './mistvale-evolution-inlet-advance-rescue-index.mjs'
import {catalogue} from './mistvale-evolution-inlet-advance-catalog.mjs'
const exists=(d,k)=>existsSync(join(d,k+'.json'))
const path=(name,version)=>join(home,'advance-'+name,version)
const flow=path('flow','3c93f83631098a8131f3455a865642ccb1f5e74025c36c0fce166d84ce2cb87b')
const cover=path('cover','bf848d756c3ee0d37afa28e246541dc843b3639eff0631bf82e28e2c68fbfec1')
const repeat=join(home,'../inlet-advance-revisit/a6b99110beb23ae559379dc9e6d51e7ab27218fb419b4ba0a804dca311ba2c8f')
const groups=join(home,'../inlet-ground-transfer/series/fee779ed84c66bb7543b36bc1ad719ca04cb05eaa6eea2d4ce9462ed9471f19d')
const dev=join(home,'../inlet-advance-match/0eda5e047110bb10889da13b60f4527b77850782bb99ed2045647c50e76a0267')
function count(d,prefix){
  let n=0
  while(exists(d,prefix+(n+1)))n++
  return n
}
function progress(d){
  return {active:alive(d),complete:exists(d,'summary')}
}
export function coverage(n){
  const {panels,summary}=catalogue(n)
  // Count seats once per round. The second round is conditional on
  // failure in the first, and has different economic interventions.
  const procurement={}
  for(const {stage,group,results} of panels){
    const byGroup=procurement[stage]??={}
    const t=byGroup[group]??={seats:0,rescued:0,byArm:{}}
    t.seats++
    t.rescued+=+results.some(r=>r.y.win)
    for(const {arm,y} of results)t.byArm[arm]=(t.byArm[arm]??0)+Number(y.win)
  }
  return {...summary,procurement}
}
export function status(){
  const {polish,ground}=legacy(),s=supply(),r=revisit(repeat)
  const blocks=count(flow,'closed-'),n=count(groups,'sealed-'),spread=join(home,'advance-spread')
  const possible=count(spread,'block-')
  const c=count(cover,'closed-')
  return {defense:{...progress(cover),maps:count(cover,'map-'),blocks:c,totals:c?get(cover,'closed-'+c).totals:null},
    polish,ground:ground.totals,supply:s,archive:coverage(s.n),
    newDuels:{...progress(flow),maps:count(flow,'map-'),blocks,totals:blocks?get(flow,'closed-'+blocks).totals:null},
    timing:Array.from({length:possible},(_,i)=>get(spread,'block-'+(i+1)).comparison),
    repeat:{active:r.active,complete:r.complete,closed:r.closed,totals:r.totals},
    multiplayer:{...progress(groups),maps:n,totals:n?get(groups,'sealed-'+n).stats:null},
    dev:{...progress(dev),limit:256,controls:count(dev,'controls-'),candidate:count(dev,'candidate-')}}
}
if(import.meta.main)console.log(JSON.stringify(status(),null,2))
