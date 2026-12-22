// Engine-free stand-in for scripts/mistvale-rl-league-worker.mjs, used only
// by tests/test_mistvale_rl_league.py. It speaks the same protocol and writes
// real rollouts with the real actor arithmetic.
//
// Each decision offers one marked action among three to five. The seat that
// picks the marked action most often wins, so a working learner must come to
// prefer it. The toy "v1312" picks it nine times in ten, as a seat and as the
// adviser behind `hint` and `mentor`. `salt` stands for the dice: it changes
// the positions, the slips of v1312 and the tie-break, not the learner's draws.
//
// The marked action is the only command of the kind `mark`, the others are of
// the kind `plain`: a seat that does not draw takes its command as `choose`
// says. A seat has five units and gains one with every marked action, and
// each of its two commands of a round is a move.
import {createInterface} from 'node:readline'
import {readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs'
import {dirname} from 'node:path'
import {infer} from '../scripts/mistvale-rl-actor.mjs'
import {random} from '../scripts/mistvale-rl-menu.mjs'
import {forecast,blend,trust,stages,choose,ways} from '../scripts/mistvale-rl-league-policy.mjs'
import {recorder,POLICY,TEACHER} from '../scripts/mistvale-rl-league-rollout.mjs'

const S=6,A=5
// A stand-in for the feature sets of the real worker: `plus` appends two columns to the state and to every action.
const sets={base:{S,A},plus:{S:S+2,A:A+2}}
const widen=(net,input)=>net?.wide?{...input,state:[...input.state,.5,0],features:input.features.map(f=>[...f,f[1],0])}:
  input
function load(path){
  const m=JSON.parse(readFileSync(path,'utf8')),set=sets[m.features??'base']
  if(!set||m.s!==set.S||m.a!==set.A||m.format!==1)throw Error('Toy schema')
  const net={H:m.hidden,D:m.action,...set,wide:set.S>S,features:m.features??'base'}
  for(const k of ['W','R','K','F','V'])net[k]=Float32Array.from(m.weights[k])
  if(m.weights.T)net.T=Float32Array.from(m.weights.T)
  return net
}
function game(req){
  const {j,seed,salt=0,seats,record=true,teach=false,out=null,greedy=false,hint=false,mentor=0,
    choose:way='flat'}=req
  const players=2+j%3,started=performance.now()
  if(seats.length!==players)throw Error('Invalid seats')
  if(!ways.includes(way))throw Error('Invalid way to choose')
  const learner=seats.includes('learner')||teach?load(req.learner):null
  const frozen=seats.includes('frozen')?load(req.frozen):null
  const rec=learner&&out&&(record||teach)?recorder(learner.S,learner.A,learner.H):null
  const world=random(seed^Math.imul(j+1,7919)^salt),rounds=6+j%4
  const draws=seats.map((_,k)=>random((seed+Math.imul(k+1,0x9e3779b9))>>>0))
  const advisers=seats.map((_,k)=>random(((seed^0x5eed5)+k)^salt))
  const hints={asked:0,covered:0,natural:0,taken:0,plans:0,foreign:0,outside:{},missed:{},repeat:0,kinds:{},
    ends:[0,0]}
  const hidden=seats.map(()=>undefined),score=seats.map(()=>0)
  const frames={policy:0,teacher:0,dropped:0},menus={sum:0,max:0,slate:0}
  const taught={commands:0,covered:0,natural:0,agree:0,nll:0,missed:{},kinds:{},turns:0,starts:[0,0],ends:[0,0,0]}
  // As the real worker: per seat and round, [round, units, gold, moves, recruits, commands].
  const growth=seats.map(()=>[])
  let marked=0
  for(let r=1;r<=rounds;r++)for(let k=0;k<players;k++)for(let step=0;step<2;step++){
    if(!step)growth[k].push([r,5+score[k],10*k,2,0,2])
    const c=3+Math.floor(world()*3),mark=Math.floor(world()*c)
    const options=Array.from({length:c},(_,i)=>({kind:i===mark?'mark':'plain',id:i}))
    const state=[1,r/rounds,k/4,world(),world(),world()]
    const features=Array.from({length:c},(_,i)=>[1,+(i===mark),world(),world(),world()])
    // Each seat is given the inputs of the network that reads them: the learner's on a followed seat.
    const input=widen(seats[k]==='frozen'?frozen:learner,{state,features,bias:features.map(()=>0)})
    if(seats[k]==='v1312'){
      // The same stream as the adviser of this seat, so a seat that takes every hint repeats this play.
      const pick=advisers[k]()<.9?mark:Math.floor(advisers[k]()*c)
      score[k]+=+(pick===mark)
      if(!teach)continue
      const y=forecast(learner,input,hidden[k])
      taught.commands++;taught.covered++;taught.natural++
      taught.agree+=+(y.best===pick);taught.nll-=y.logp[pick]
      // Every action is one unit of the single kind `mark`, counted as the real worker counts its kinds.
      const at=stages(features.map((_,id)=>({kind:'mark',id})),y.logp,pick)
      const row=taught.kinds.mark??=[0,0,0,0,0,0,0,0,0,0,0,0]
      row[0]++;row[1]++;row[2]+=+(y.best===pick);row[3]+=+at.kind;row[4]++;row[5]+=+!!at.unit;row[6]+=+at.within
      row[7]+=+at.top3
      // The command a seat of the learner would issue here. The two commands of a round are unrelated, so
      // it is never the next or a later one.
      const taken=choose(options,y.logp,way)
      for(const i of [8,9,10])row[i]+=+(taken===pick)
      row[11]+=+(options[taken].kind===options[pick].kind)
      taught.turns+=+!step
      frames.teacher++
      rec?.add({k,r,mode:TEACHER,input,pick,logp:y.logp[pick],value:y.value,previous:hidden[k],raw:c})
      hidden[k]=y.h
      continue
    }
    const mine=seats[k]==='learner',net=mine?learner:frozen
    let advice=null,scored=input
    if(mentor>0||(mine&&hint)){
      advice=advisers[k]()<.9?mark:Math.floor(advisers[k]()*c)
      if(mentor>0)input.bias=blend(input.bias,advice,mentor)
      // As in guided(): the recorded input keeps the prior, the network adds its weight for the advice.
      if(net.T){
        scored={...input,bias:Array.from(input.bias)}
        scored.bias[advice]+=trust(net,input,hidden[k])
      }
    }
    let y=infer(net,scored,hidden[k],greedy?null:draws[k])
    if(greedy&&way!=='flat'){
      const all=forecast(net,scored,hidden[k]),chosen=choose(options,all.logp,way)
      y={h:all.h,chosen,value:all.value,logp:all.logp[chosen]}
    }
    score[k]+=+(y.chosen===mark)
    if(mine){
      marked+=+(y.chosen===mark)
      frames.policy++
      menus.sum+=c;menus.max=Math.max(menus.max,c);menus.slate+=c
      if(advice!==null){
        const row=hints.kinds[options[advice].kind]??=[0,0]
        hints.asked++;hints.covered++;hints.natural++;hints.plans++;hints.taken+=+(y.chosen===advice)
        row[0]++;row[1]+=+(y.chosen===advice)
      }
      if(record)rec?.add({k,r,mode:POLICY,input,pick:y.chosen,logp:y.logp,value:y.value,previous:hidden[k],raw:c,
        hint:advice})
    }
    hidden[k]=y.h
  }
  const best=Math.max(...score),leaders=score.flatMap((s,k)=>s===best?[k]:[])
  const winner=leaders[Math.floor(world()*leaders.length)]
  const stats={j,seed,salt,cap:req.cap,prior:req.prior,greedy,hint,mentor,choose:way,players,seats,winner,rounds,
    reason:'expedition',outAt:seats.map((_,k)=>k===winner?null:rounds),remnantTurns:seats.map(()=>0),
    actions:2*rounds*players,hash:String(seed)+'/'+score.join('-'),frames,forced:0,menus,kinds:{mark:marked},
    taught,hints,growth,time:{learner:0,frozen:0,v1312:0,followed:0,guide:0,features:0},bytes:0,
    toy:{marked,score},
    // As the real worker: what the columns of a feature set asked of the engine. Here one forecast a frame, and
    // one refused in every game of map 37.
    features:{set:learner?.features??null,duels:learner?.wide?frames.teacher+frames.policy:0,failed:+(!!learner?.wide&&j===37)},
    rss:Math.round(process.memoryUsage.rss()/1048576)}
  if(rec?.n){
    const file=rec.finish({j,seed,players,seats,winner,reason:stats.reason,rounds})
    const tmp=out+'.'+process.pid+'.tmp'
    mkdirSync(dirname(out),{recursive:true})
    writeFileSync(tmp,file)
    renameSync(tmp,out)
    stats.bytes=file.length
  }
  stats.ms=Math.round(performance.now()-started)
  return stats
}

const send=x=>process.stdout.write(JSON.stringify(x)+'\n')
send({ready:true,S,A,sets,pid:process.pid,node:process.version})
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
  if(!line.trim())continue
  const req=JSON.parse(line)
  if(req.op==='close')break
  try{
    if(req.j===999)throw Error('Toy failure')
    if(req.j===998)await new Promise(()=>{})   // a game that never answers
    if(req.j===997)process.exit(3)              // a worker that dies
    send({id:req.id,ok:true,stats:game(req)})
  }catch(e){send({id:req.id,ok:false,error:String(e?.stack??e)})}
}
