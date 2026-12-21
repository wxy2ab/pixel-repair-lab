// Persistent game worker for the league trainer (mistvale_rl_league.py).
// One JSON request per line on stdin, one JSON reply per line on stdout.
//
// A seat is played by the learner, by a frozen checkpoint or by v13.12. Only
// learner seats produce policy frames. A v13.12 seat can be followed to
// produce teacher frames. Every controller sees its own masked public view.
//
// `hint` asks v13.12 for its own command before every learner decision and
// records it with the frame. `mentor` (0 < share < 1) also lets the public
// prior of learner and frozen seats give that command all but this share.
// A network with the head T adds its own weight for that command.
//
// A policy file may name a feature set (mistvale-rl-league-features.mjs). Each
// seat is given the inputs of its own network, and the rollout has the widths
// of the learner's set.
//
// Training games may salt the combat stream so that a map does not replay
// the same dice. With salt 0, cap 48 and the Tempo prior, a game equals the
// archived Tempo rotation with the same seed.
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {readFileSync,writeFileSync,renameSync,mkdirSync,statSync} from 'node:fs'
import {dirname} from 'node:path'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {mapAt} from './mistvale-rl-arena.mjs'
import {S,A} from './mistvale-rl-actor.mjs'
import {network,sets,meter} from './mistvale-rl-league-features.mjs'
import {actor,guided,shadow,priors,imitationTurn} from './mistvale-rl-league-policy.mjs'
import {recorder,POLICY,TEACHER} from './mistvale-rl-league-rollout.mjs'

const roles=['learner','frozen','v1312']
const models=new Map(),boards=new Map()
function load(path){
  assert.equal(typeof path,'string','Missing model path')
  const {mtimeMs,size}=statSync(path),key=path+'|'+mtimeMs+'|'+size
  let net=models.get(key)
  if(!net){
    const model=JSON.parse(readFileSync(path,'utf8'))
    net=network(model)
    // The league's head for the adviser's command. The sealed loader leaves it out.
    if(model.weights.T!==undefined){
      const t=Float32Array.from(model.weights.T)
      assert.ok(t.length===net.H+1&&t.every(Number.isFinite),'RL weights T')
      net.T=t
    }
    if(models.size>=16)models.delete(models.keys().next().value)
    models.set(key,net)
  }
  return net
}
// On Windows a scanner may hold a new file for a moment.
function place(tmp,out){
  for(let i=0;;i++){
    try{return renameSync(tmp,out)}catch(e){
      if(i>=40||!['EPERM','EBUSY','EACCES'].includes(e.code))throw e
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,50)
    }
  }
}
function board(j){
  if(!boards.has(j))boards.set(j,mapAt(j))
  return boards.get(j)
}

export function game(rt,req){
  const {M,mask}=rt
  const {j,seed,cap=48,prior='tempo',greedy=false,salt=0,seats,record=true,teach=false,out=null,
    hint=false,mentor=0}=req
  assert.ok(typeof mentor==='number'&&mentor>=0&&mentor<1,'Invalid mentor share')
  assert.ok(Number.isSafeInteger(seed)&&Number.isInteger(cap)&&cap>=16&&cap<=4096&&priors[prior],'Invalid request')
  assert.ok(Number.isInteger(salt)&&salt>=0&&salt<=0xffffffff,'Invalid salt')
  const m=board(j)
  assert.ok(Array.isArray(seats)&&seats.length===m.players&&seats.every(r=>roles.includes(r)),'Invalid seats')
  const learner=seats.includes('learner')||teach?load(req.learner):null
  const frozen=seats.includes('frozen')?load(req.frozen):null
  const rec=learner&&out&&(record||teach)?recorder(learner.S,learner.A,learner.H):null
  const started=performance.now(),trace=[],kinds={}
  const frames={policy:0,teacher:0},menus={sum:0,max:0,slate:0}
  // commands: issued by followed v13.12 seats. covered: found on the learner's menu. natural: already on the
  // sampled slate. agree: the learner's most likely action. missed: commands that the learner's menu did not
  // list, by name. kinds, per command kind: [covered, natural, agree, most likely command of that kind, commands
  // with a unit, right unit among that kind, right command among that kind and unit, among the three most likely].
  const taught={commands:0,covered:0,natural:0,agree:0,nll:0,menu:0,kinds:{},missed:{}}
  // asked: learner decisions with v13.12 at hand. covered: its command could be offered. natural: already on
  // the sampled slate. taken: the learner chose it. plans: turn plans v13.12 made for learner seats.
  // foreign: advice from outside the learner's menu that was offered as it stood (mentor only), by name in
  // `outside`. missed: advice that could not be offered, by name.
  const hints={asked:0,covered:0,natural:0,taken:0,plans:0,foreign:0,outside:{},missed:{}}
  // The name of a command in these counts: its kind, for the economy also the operation and the amount.
  // 'limit' when the menu was down to the end of turn.
  const name=(a,n)=>n===1?'limit':a?.kind==='economy'?['economy',a.op,a.amount].filter(x=>x!==undefined).join('/'):
    String(a?.kind??a)
  const count=(row,key)=>{row[key]=(row[key]??0)+1}
  const miss=(row,a,n)=>count(row.missed,name(a,n))
  // `followed` and `learner` include the time of the v13.12 they consult. `guide` is that time alone.
  // `features` is the time of the columns a feature set adds, within the seats that use one.
  const time={learner:0,frozen:0,v1312:0,followed:0,guide:0,features:0}
  let forced=0
  Object.assign(meter,{ms:0,duels:0,failed:0})
  // Charge the turn factory and every command of one controller to a clock.
  const timed=(start,key)=>live=>{
    const t=performance.now(),turn=start(live)
    time[key]+=performance.now()-t
    return {next(v){
      const at=performance.now()
      try{return turn.next(v)}finally{time[key]+=performance.now()-at}
    }}
  }
  const g=open(m.config)
  try{
    const view=g.view
    let combat=g.s.rng=g.s.rng>>>0
    assert.equal(digest(M.mapOf(view()).tiles),m.terrain,'Terrain differs from the registered map')
    if(salt)combat=g.s.rng=(combat^salt)>>>0
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const players=m.seats.map(k=>{
      const role=seats[k],own=(seed+Math.imul(k+1,0x9e3779b9))>>>0
      if(role==='v1312'){
        const rival={...M.v1312Model,memory:{}}
        const turn=timed(v=>M.v1312Turn(v,rival),'v1312')
        if(!teach)return mask.wrap(turn)
        return mask.wrap(timed(shadow(M,turn,learner,{seed:own,cap,prior,
          onCommand:(hit,n,a)=>{taught.commands++;taught.covered+=+hit;if(!hit)miss(taught,a,n)},
          onFrame:e=>{
            taught.natural+=+e.natural;taught.agree+=+e.agree;taught.nll-=e.logp;taught.menu+=e.raw
            const row=taught.kinds[e.options[e.chosen].kind]??=[0,0,0,0,0,0,0,0],at=e.stages
            row[0]++;row[1]+=+e.natural;row[2]+=+e.agree;row[3]+=+at.kind
            row[4]+=+(at.unit!==null);row[5]+=+!!at.unit;row[6]+=+at.within;row[7]+=+at.top3
            frames.teacher++
            rec?.add({k,r:e.round,mode:TEACHER,input:e.input,pick:e.chosen,logp:e.logp,value:e.value,
              previous:e.previous,raw:e.raw})
          }}),'followed'))
      }
      const learning=role==='learner'
      const options={seed:own,cap,prior,greedy,
        onLimit:learning?()=>{forced++}:null,
        onMiss:learning?a=>miss(hints,a):null,
        onDecision:learning?e=>{
          const a=e.options[e.chosen],shown=e.hint>=0
          kinds[a.kind]=(kinds[a.kind]??0)+1
          menus.sum+=e.raw;menus.max=Math.max(menus.max,e.raw);menus.slate+=e.options.length
          frames.policy++
          if(e.hint!==undefined){
            hints.asked++;hints.covered+=+shown;hints.foreign+=+e.foreign
            if(e.foreign)count(hints.outside,name(e.options[e.hint]))
            if(shown){hints.natural+=+e.natural;hints.taken+=+(e.chosen===e.hint)}
          }
          if(record)rec?.add({k,r:e.round,mode:POLICY,input:e.input,pick:e.chosen,logp:e.logp,value:e.value,
            previous:e.previous,raw:e.raw,hint:shown?e.hint:null})
        }:null}
      // A frozen checkpoint needs v13.12 only where its prior relies on the advice.
      if(!(mentor>0||(learning&&hint)))return mask.wrap(timed(actor(M,learning?learner:frozen,options),role))
      const adviser={...M.v1312Model,memory:{}}
      const plan=timed(v=>{
        if(learning)hints.plans++
        return hint&&!mentor?imitationTurn(M,v,adviser):M.v1312Turn(v,adviser)
      },'guide')
      return mask.wrap(timed(guided(M,plan,learning?learner:frozen,{...options,explore:mentor}),role))
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    time.features=meter.ms
    // `followed` also holds the v13.12 time of the seats that were followed.
    const stats={j,seed,salt,cap,prior,greedy,hint,mentor,players:m.players,seats,victory:m.config.victory,
      mode:m.config.mode,
      fog:m.config.fog,combat,winner:result.winner,rounds:result.rounds,reason:result.reason,outAt:result.outAt,
      remnantTurns:result.remnantTurns,lordHP:result.lordHP,survivors:result.survivors,actions:trace.length,
      hash:traceHash(trace),frames,forced,menus,kinds,taught,hints,
      features:{set:learner?.features??null,duels:meter.duels,failed:meter.failed},
      time:Object.fromEntries(Object.entries(time).map(([k,t])=>[k,Math.round(t)])),bytes:0,
      rss:Math.round(process.memoryUsage.rss()/1048576)}
    if(rec?.n){
      const file=rec.finish({j,seed,salt,cap,prior,hint,mentor,players:m.players,seats,winner:result.winner,
        reason:result.reason,rounds:result.rounds,outAt:result.outAt,remnantTurns:result.remnantTurns})
      const tmp=out+'.'+process.pid+'.tmp'
      mkdirSync(dirname(out),{recursive:true})
      writeFileSync(tmp,file)
      place(tmp,out)
      stats.bytes=file.length
    }
    stats.ms=Math.round(performance.now()-started)
    return stats
  }finally{g.dispose()}
}

if(import.meta.main){
  const rt=runtime()
  const send=x=>process.stdout.write(JSON.stringify(x)+'\n')
  // The engine may print. Keep stdout for replies only.
  console.log=console.error
  try{
    send({ready:true,S,A,sets,pid:process.pid,node:process.version})
    for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
      if(!line.trim())continue
      const req=JSON.parse(line)
      if(req.op==='close')break
      try{
        assert.equal(req.op,'play','Unknown request')
        send({id:req.id,ok:true,stats:game(rt,req)})
      }catch(e){send({id:req.id,ok:false,error:String(e?.stack??e)})}
    }
  }finally{rt.close()}
}
