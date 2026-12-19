// Descriptive only. This file is downstream of the sealed development
// match. No trainer or browser exporter imports its results.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,home} from './mistvale-evolution-pivot-source.mjs'
import {pick} from './mistvale-evolution-pivot-learn.mjs'
const revision=version([import.meta.url,'mistvale-evolution-pivot-arena.mjs','mistvale-evolution-pivot-learn.mjs'])
const arena='b8cf7f9dc70ca364e66068cfd845b24ba7383f2b5e770e443359bd1d387d54ff'
const path=join(home,'arena',arena)
function breakdown(rows){
  const count=f=>rows.filter(f).length
  const total=f=>rows.reduce((n,r)=>n+f(r),0)
  return {n:rows.length,predictedGain:total(t=>t.predicted),gained:count(t=>!t.stay&&t.reinforce),
    lost:count(t=>t.stay&&!t.reinforce),delta:total(t=>Number(t.reinforce)-Number(t.stay)),
    acted:count(t=>t.choice==='reinforce'),actualGain:total(t=>Number(t.learned)-Number(t.stay))}
}
export function run(verify=false){
  const summary=get(path,'summary'),s=get(path,'verified'),games=get(path,'rows')
  const spec=get(path,'plan'),weights=get(path,'weights')
  assert.deepEqual(s,{key:arena,hash:digest(games),receipt:digest(summary)})
  assert.equal(digest(spec),arena)
  assert.equal(digest(weights),spec.weights)
  assert.equal(digest(games),summary.hash)
  const rows=games.filter(t=>t.active).map(t=>{
    const {players,seat,i,links,results,choices}=t
    const {request,game,link}=packed(join(path,'stay',i+'-'+seat+'.json.gz'))
    assert.equal(digest([request,game]),link)
    assert.equal(links.stay,link)
    const {state}=game.log.decision
    const {primary:choice,gain}=pick(weights.player,state)
    assert.equal(choice,choices.learned)
    assert.equal(links.learned,links[choice])
    return {i,seat,players,fog:state.fog,direct:state.change.byUs,round:state.round,choice,
      predicted:gain.reinforce,drive:gain.drive,stay:results.stay.win,reinforce:results.reinforce.win,learned:results.learned.win}
  })
  const group=f=>Object.fromEntries([...Map.groupBy(rows,f)].map(([k,v])=>[k,breakdown(v)]))
  assert.equal(rows.length,summary.active)
  const plan={arena,revision,source:digest(s),method:'Post-match description only. No training or gate updates.'}
  const key=digest(plan),dir=join(home,'diagnosis',key)
  const result={key,hash:digest(rows),all:breakdown(rows),choice:group(t=>t.choice),direct:group(t=>t.direct),
    players:group(t=>t.players),fog:group(t=>t.fog)}
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'summary',result,verify)
  console.log(JSON.stringify(result))
}
if(import.meta.main)run(process.argv.includes('--verify'))
