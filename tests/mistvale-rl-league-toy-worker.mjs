// Engine-free stand-in for scripts/mistvale-rl-league-worker.mjs, used only
// by tests/test_mistvale_rl_league.py. It speaks the same protocol and writes
// real rollouts with the real actor arithmetic.
//
// Each decision offers one marked action among three to five. The seat that
// picks the marked action most often wins, so a working learner must come to
// prefer it. The toy "v1312" picks it nine times in ten, as a seat and as the
// adviser behind `hint` and `mentor`. `salt` stands for the dice: it changes
// the positions, the slips of v1312 and the tie-break, not the learner's draws.
import {createInterface} from 'node:readline'
import {readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs'
import {dirname} from 'node:path'
import {infer} from '../scripts/mistvale-rl-actor.mjs'
import {random} from '../scripts/mistvale-rl-menu.mjs'
import {forecast,blend,trust} from '../scripts/mistvale-rl-league-policy.mjs'
import {recorder,POLICY,TEACHER} from '../scripts/mistvale-rl-league-rollout.mjs'

const S=6,A=5
function load(path){
  const m=JSON.parse(readFileSync(path,'utf8'))
  if(m.s!==S||m.a!==A||m.format!==1)throw Error('Toy schema')
  const net={H:m.hidden,D:m.action}
  for(const k of ['W','R','K','F','V'])net[k]=Float32Array.from(m.weights[k])
  if(m.weights.T)net.T=Float32Array.from(m.weights.T)
  return net
}
function game(req){
  const {j,seed,salt=0,seats,record=true,teach=false,out=null,greedy=false,hint=false,mentor=0}=req
  const players=2+j%3,started=performance.now()
  if(seats.length!==players)throw Error('Invalid seats')
  const learner=seats.includes('learner')||teach?load(req.learner):null
  const frozen=seats.includes('frozen')?load(req.frozen):null
  const rec=learner&&out&&(record||teach)?recorder(S,A,learner.H):null
  const world=random(seed^Math.imul(j+1,7919)^salt),rounds=6+j%4
  const draws=seats.map((_,k)=>random((seed+Math.imul(k+1,0x9e3779b9))>>>0))
  const advisers=seats.map((_,k)=>random(((seed^0x5eed5)+k)^salt))
  const hints={asked:0,covered:0,natural:0,taken:0,plans:0,foreign:0,outside:{},missed:{}}
  const hidden=seats.map(()=>undefined),score=seats.map(()=>0)
  const frames={policy:0,teacher:0},menus={sum:0,max:0,slate:0}
  const taught={commands:0,covered:0,natural:0,agree:0,nll:0,missed:{}}
  let marked=0
  for(let r=1;r<=rounds;r++)for(let k=0;k<players;k++)for(let step=0;step<2;step++){
    const c=3+Math.floor(world()*3),mark=Math.floor(world()*c)
    const state=[1,r/rounds,k/4,world(),world(),world()]
    const features=Array.from({length:c},(_,i)=>[1,+(i===mark),world(),world(),world()])
    const input={state,features,bias:features.map(()=>0)}
    if(seats[k]==='v1312'){
      // The same stream as the adviser of this seat, so a seat that takes every hint repeats this play.
      const pick=advisers[k]()<.9?mark:Math.floor(advisers[k]()*c)
      score[k]+=+(pick===mark)
      if(!teach)continue
      const y=forecast(learner,input,hidden[k])
      taught.commands++;taught.covered++;taught.natural++
      taught.agree+=+(y.best===pick);taught.nll-=y.logp[pick]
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
    const y=infer(net,scored,hidden[k],greedy?null:draws[k])
    score[k]+=+(y.chosen===mark)
    if(mine){
      marked+=+(y.chosen===mark)
      frames.policy++
      menus.sum+=c;menus.max=Math.max(menus.max,c);menus.slate+=c
      if(advice!==null){hints.asked++;hints.covered++;hints.natural++;hints.plans++;hints.taken+=+(y.chosen===advice)}
      if(record)rec?.add({k,r,mode:POLICY,input,pick:y.chosen,logp:y.logp,value:y.value,previous:hidden[k],raw:c,
        hint:advice})
    }
    hidden[k]=y.h
  }
  const best=Math.max(...score),leaders=score.flatMap((s,k)=>s===best?[k]:[])
  const winner=leaders[Math.floor(world()*leaders.length)]
  const stats={j,seed,salt,cap:req.cap,prior:req.prior,greedy,hint,mentor,players,seats,winner,rounds,
    reason:'expedition',outAt:seats.map((_,k)=>k===winner?null:rounds),remnantTurns:seats.map(()=>0),
    actions:2*rounds*players,hash:String(seed)+'/'+score.join('-'),frames,forced:0,menus,kinds:{mark:marked},
    taught,hints,time:{learner:0,frozen:0,v1312:0,followed:0,guide:0},bytes:0,toy:{marked,score},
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
send({ready:true,S,A,pid:process.pid,node:process.version})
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
