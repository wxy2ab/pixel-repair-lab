// Paired, training-only optimizer comparison. Do not use any player
// validation or final arena rows here. Both planners keep local feedback.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {adaptive} from './mistvale-evolution-adaptive.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {read,save,digest} from './mistvale-v13-auto-jobs.mjs'

const base=join(root,'training/mistvale/evolution/adaptive')
const identity=game=>game.stage+'-'+game.i
export function compareMaps(games,budget){
  assert.ok(games.length>0&&Number.isInteger(budget)&&budget>0)
  assert.equal(new Set(games.map(identity)).size,games.length)
  assert.equal(new Set(games.map(t=>t.terrain)).size,games.length)
  const total=xs=>xs.reduce((a,b)=>a+b,0)
  const bill=(game,arm)=>{
    const trial=game[arm],cap=Math.ceil(.75*budget*game.root)
    assert.equal(total(trial.moves.map(t=>t.actions)),trial.spent)
    assert.equal(trial.moves.length,trial.attempts)
    assert.ok(trial.attempts<=budget)
    assert.equal(trial.over,trial.spent>cap)
    assert.ok(!trial.win||trial.replayed&&!trial.over)
    if(trial.attempts)assert.ok(trial.spent-trial.moves.at(-1).actions<cap)
    return {cap,work:trial.spent,extra:Math.max(0,trial.spent-cap),setup:game.root+trial.restored,
      confirmed:trial.replayed,total:game.root+trial.restored+trial.replayed+trial.spent}
  }
  const arms={}
  for(const arm of ['plain','guided']){
    const values=games.map(t=>bill(t,arm))
    arms[arm]=Object.fromEntries(Object.keys(values[0]).map(k=>[k,total(values.map(t=>t[k]))]))
  }
  const count=f=>games.filter(f).length
  const gained=count(t=>t.guided.win&&!t.plain.win),lost=count(t=>!t.guided.win&&t.plain.win)
  const deltas=games.map(t=>Number(t.guided.win)-Number(t.plain.win))
  let state=348223
  const changes=Array.from({length:10000},()=>{
    let value=0
    for(let i=0;i<games.length;i++){
      state=(Math.imul(state,1664525)+1013904223)>>>0
      value+=deltas[Math.floor(state*games.length/4294967296)]
    }
    return value/games.length
  }).sort((a,b)=>a-b)
  const interval=[changes[249],changes[9750]]
  const changed=count(t=>t.plain.moves.some((q,i)=>t.guided.moves[i]?.hash!==q.hash)||
    t.plain.attempts!==t.guided.attempts)
  // Two-sided exact sign test on discordant maps. No improvement can be
  // claimed when all choices were identical, including tiny samples.
  const n=gained+lost
  let tail=0,probability=2**-n
  for(let i=0;i<=Math.min(gained,lost);i++){
    tail+=probability
    probability*=((n-i)/(i+1))
  }
  const p=Math.min(1,2*tail)
  const bySides={}
  for(const [k,rows] of Map.groupBy(games,t=>t.sides)){
    bySides[k]={maps:rows.length,plain:rows.filter(t=>t.plain.win).length,
      guided:rows.filter(t=>t.guided.win).length,union:rows.filter(t=>t.plain.win||t.guided.win).length}
  }
  const recommend=interval[0]>0&&p<.05&&arms.guided.work<=arms.plain.work?'guided':
    interval[1]<0&&p<.05&&arms.plain.work<=arms.guided.work?'plain':'undecided'
  return {maps:games.length,changed,gained,lost,delta:(gained-lost)/games.length,
    interval,p,recommend,arms,bySides,
    unresolved:games.filter(t=>!t.plain.win&&!t.guided.win).map(identity)}
}

export async function paired({train='hard',depth=6,panel='river-6',budget=4,threads=10,verify=false}={}){
  // Reconstruct every prior input and the reward table before consuming
  // it. --verify additionally runs each winning trajectory from scratch.
  await adaptive({panel:train,until:depth,threads,verify:true})
  const training=read(join(base,train,'until-'+depth+'.json'))
  const result=await adaptive({panel,until:budget,threads,compare:train+':'+depth,verify})
  const folder=join(base,panel+'-vs-'+train+'-'+depth+'-budget-'+budget)
  const cfg=read(join(folder,'config.json')),book=read(join(folder,'until-'+budget+'.json'))
  assert.equal(cfg.training,digest(training))
  assert.equal(digest(training.table),digest(cfg.prior))
  const test=compareMaps(book.games,budget)
  assert.equal(test.gained,result.paired.gained)
  assert.equal(test.lost,result.paired.lost)
  assert.equal(test.arms.plain.cap,result.paired.cap)
  assert.equal(test.arms.guided.cap,result.paired.cap)
  const summary={source:version([import.meta.url]),training:digest(training),panel:digest(book),test}
  const file=join(folder,'paired.json')
  if(verify||existsSync(file))assert.equal(digest(read(file)),digest(summary))
  else save(file,summary)
  return {result,test}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{train:{type:'string'},depth:{type:'string'},panel:{type:'string'},
    budget:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['threads','depth','budget'])if(v[k]!==undefined)v[k]=Number(v[k])
  console.log(JSON.stringify(await paired(v)))
}
