// Full-episode retries. A map has one vote regardless of how many attempts it took.
import {isMainThread,workerData,parentPort} from 'node:worker_threads'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {dir,qMap,parallel,M,game,save,draw,read} from './mistvale-company-runtime.mjs'
const champions=process.argv.includes('--champions')
const refine=champions||process.argv.includes('--refine')
if(refine){
  await import('../games/mistvale/q-company-model.js')
  await import(new URL('initial.js',dir))
}
const workers=Number(process.argv[2]??10)
function curriculum(){
  // Mine hard training examples from V2 only. No dev, selection or test games.
  const hard=[]
  for(let k=0;k<60;k++){
    const file=new URL('../q-v2/train-'+String(k).padStart(3,'0')+'.jsonl.gz',dir)
    const lines=gunzipSync(readFileSync(file)).toString().trim().split('\n')
    for(const row of lines.map(JSON.parse))if(!row.won)hard.push(row.index)
  }
  const jobs=[]
  const add=(part,indices)=>indices.forEach(index=>jobs.push({index,part,file:part+'-'+index+'.json.gz'}))
  const range=(start,n)=>Array.from({length:n},(_,i)=>start+i)
  if(champions){
    const pre=JSON.parse(readFileSync(new URL('initial.json',dir)))
    for(const j of pre.jobs){
      if(j.part==='dev')continue
      const old=read(j.file).trials.reduce((a,b)=>a.score>=b.score?a:b)
      if(old.won)jobs.push({index:j.index,part:'champion',file:'champion-'+j.index+'.json.gz',source:j.file})
    }
  }else if(!refine){
    add('train',range(11000,120))
    add('hard',hard.slice(0,96))
    add('dev',range(24000,40))
  }else{
    add('retry',range(34000,104))
    add('retry',hard.slice(96))
    const pre=JSON.parse(readFileSync(new URL('initial.json',dir)))
    add('retry',pre.jobs.filter(j=>j.part!=='dev'&&!read(j.file).trials.some(t=>t.won)).map(j=>j.index))
    add('check',range(25000,40))
  }
  return jobs
}
function lesson(index,source){
  const initial=qMap(index),trials=[]
  const order=M.companyNames.map((_,i)=>i).sort((a,b)=>draw(index,85,a)-draw(index,85,b))
  if(refine)return improve(index,initial,order,source)
  let best=-2
  // First stage rotates fixed options for clean counterfactual comparisons.
  // Later the greedy model runs first and retries change the opening or
  // switch policy during the battle. Only prior trials on this training map
  // can influence exploration. No retries on evaluation maps.
  const options=order.slice()
  for(let i=0;i<6;i++){
    const path=[]
    const trial=game(initial,s=>{
      const x=M.companyState(s)
      const a=options[0]
      path.push({x,a})
      return a
    },false,false)
    options.splice(options.indexOf(path[0].a),1)
    trials.push({...trial,path})
    best=Math.max(best,trial.score)
    // At least two rollouts, a third for slow victories, up to all six
    // distinct openings for difficult or failed attempts.
    if(i>=1&&best>=.962||i>=2&&best>=.94)break
  }
  return {index,mode:initial.config.mode,race:initial.config.race,difficulty:initial.config.difficulty,trials}
}
// Try a second and third opening even when the very first rollout wins.
// Refine a winning sequence by preserving the prefix and changing the
// deployment in the middle, then comparing both *complete* game results.
function improve(index,initial,order,prior){
  const trials=[]
  let best=-1
  const run=decide=>{
    const path=[]
    const trial=game(initial,s=>{
      const x=M.companyState(s)
      const a=decide(s,x)
      path.push({x,a})
      return a
    },true,false)
    const replaces=best<0||trial.score>trials[best].score
    if(replaces)best=trials.length
    trials.push({...trial,path,best})
  }
  const greedy=x=>M.companyChoice(x,M.companyInitial).index
  if(prior){
    const old=read(prior).trials.reduce((a,b)=>a.score>=b.score?a:b)
    run(s=>old.moves[s.round-1])
    if(!trials[0].won||trials[0].commands!==old.commands)throw Error('Changed prior victory '+index)
  }else run((s,x)=>greedy(x))
  const opened=trials[0].moves[0]
  const rest=order.filter(a=>a!==opened)
  // Compare contrasting recruitment choices before revisiting the
  // incumbent. Reserve at least one new plan against a losing opening.
  for(const a of rest){
    run(()=>a)
    if(trials.length>=3&&trials[best].decisive)break
    if(trials.length>=4&&trials[best].won)break
  }
  const source=trials[best].moves
  if(source.length>=2){
    const pivot=1+draw(index,13,17)%Math.min(4,source.length-1)
    const alternative=order.find(a=>a!==source[pivot]&&a!==0)
    run((s,x)=>s.round<=pivot?source[s.round-1]:s.round===pivot+1?alternative:greedy(x))
  }
  return {index,mode:initial.config.mode,race:initial.config.race,difficulty:initial.config.difficulty,best,trials}
}
if(isMainThread){
  const jobs=curriculum()
  await parallel(new URL(import.meta.url),jobs,workers)
  save(champions?'champions.json':refine?'refine.json':'initial.json',{jobs})
  console.log('Finished',jobs.length,'maps')
}else for(const {file,index,source} of workerData){
  const row=lesson(index,source)
  save(file,row,true)
  parentPort.postMessage({size:1})
}
