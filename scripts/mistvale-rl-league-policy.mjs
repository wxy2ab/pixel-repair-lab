// Seat controllers for the league trainer. They take the masked engine as
// an argument and never open a game, so the forecast can be tested alone.
//
// actor() draws from both random streams in the same order as tempoPlayer.
// With the Tempo prior and the same seed and cap, a saved Tempo game replays
// command for command. guided() also asks a frozen controller for its command
// before every decision. shadow() watches a frozen controller play.
//
// A seat that does not draw takes its command in one of the `ways`, see
// choose(). turnOrder() reads a followed turn without regard to the order of
// its commands.
//
// A network may carry one more head, T. It is the network's own weight for the
// adviser's command: trust() adds limit*tanh([1,h]*T/limit) to that command's
// score. The sealed actor ignores T, and a network without it adds nothing.
//
// A network may also name a feature set (mistvale-rl-league-features.mjs).
// Its inputs then carry the columns of that set after the sealed ones.
import {infer} from './mistvale-rl-actor.mjs'
import {kinds,menu,newTurn,record,random,sample,encode,actionKey} from './mistvale-rl-menu.mjs'
import {observe} from './mistvale-rl-observe.mjs'
import {tempoSample,tempoBias} from './mistvale-rl-tempo.mjs'
import {musterSample,musterBias} from './mistvale-rl-muster.mjs'
import {extend} from './mistvale-rl-league-features.mjs'

// `pick` chooses the slate offered to the network, `bias` is the additive
// public log prior. Without a prior the class-size bias of encode() is kept.
export const priors={
  tempo:{pick:tempoSample,bias:tempoBias},
  muster:{pick:musterSample,bias:musterBias},
  none:{pick:sample,bias:null}
}

// Imitation asks for a fresh hint after every departure from the teacher's
// plan. In v13-reserve.js, watch (k=1) always calls stage.next, never
// onward.next. Creating that unused V12 driver can simulate several whole
// turns for every command. Keep the native, masked controller intact and
// defer only that fallback during the synchronous watch constructor.
export function imitationTurn(M,view,adviser){
  const reserve=M.v13Reserve
  M.v13Reserve=function(s,k,...args){
    if(k!==1)return reserve.call(this,s,k,...args)
    const fallback=M.v12dTurn
    M.v12dTurn=function(board,...opts){
      if(board!==s||opts.length)return fallback.call(this,board,...opts)
      let driver
      return {next(live=s){
        driver??=fallback.call(M,s)
        return driver.next(live)
      }}
    }
    try{return reserve.call(this,s,k,...args)}
    finally{M.v12dTurn=fallback}
  }
  try{return M.v1312Turn(view,adviser)}
  finally{M.v13Reserve=reserve}
}

function add(out,x,m){
  const n=out.length
  if(m.length!==x.length*n)throw Error('RL projection shape')
  for(let i=0;i<x.length;i++){
    const z=x[i]
    if(z!==0)for(let k=0,j=i*n;k<n;k++)out[k]+=z*m[j+k]
  }
}
// The arithmetic of infer(), returning the log probability of every offered
// action. A teacher frame needs the probability of an action that the
// network did not choose.
export function forecast(net,input,previous){
  const {H,D,W,R,K,F,V}=net,{state,features,bias}=input
  const h=new Float64Array(H)
  add(h,state,W)
  if(previous)add(h,previous,R)
  for(let j=0;j<H;j++)h[j]=Math.tanh(h[j])
  const z=[1,...h],context=new Float64Array(D)
  add(context,z,K)
  const prediction=new Float64Array(1)
  add(prediction,z,V)
  const value=1/(1+Math.exp(-prediction[0]))
  const scores=[],tmp=new Float64Array(D)
  for(const [i,row] of features.entries()){
    tmp.fill(0)
    add(tmp,row,F)
    let s=bias[i]
    for(let k=0;k<D;k++)s+=Math.tanh(tmp[k])*context[k]
    scores.push(s)
  }
  const max=Math.max(...scores),p=scores.map(x=>Math.exp(x-max)),sum=p.reduce((a,b)=>a+b)
  if(!Number.isFinite(sum+value))throw Error('Invalid RL forecast')
  return {h,value,best:scores.indexOf(max),logp:scores.map(x=>x-max-Math.log(sum))}
}

// The score a network adds to the adviser's command in the state reached by
// this input. Bounded, so the adviser can neither be silenced nor made the
// only choice. Same arithmetic as the recurrent step of infer().
export const trustLimit=3
export function trust(net,input,previous){
  const {H,W,R,T}=net
  if(!T)return 0
  if(T.length!==H+1)throw Error('RL weights T')
  const h=new Float64Array(H)
  add(h,input.state,W)
  if(previous)add(h,previous,R)
  let raw=T[0]
  for(let j=0;j<H;j++)raw+=Math.tanh(h[j])*T[j+1]
  return trustLimit*Math.tanh(raw/trustLimit)
}

// A prior that gives the share 1-explore to the action at index i. The other
// share is divided as the given log prior divides it.
export function blend(bias,i,explore){
  if(!(explore>0&&explore<1)||!Number.isInteger(i)||i<0||i>=bias.length)throw Error('Invalid blend')
  const max=bias.reduce((a,b)=>Math.max(a,b),-Infinity),p=bias.map(x=>Math.exp(x-max)),sum=p.reduce((a,b)=>a+b)
  return p.map((x,k)=>Math.log(Math.max(1e-300,(k===i?1-explore:0)+explore*x/sum)))
}

// Where the network stands on a command of the frozen controller, stage by stage. kind: its most likely command
// is of the same kind. unit: among the offered commands of that kind, the most likely one belongs to the same
// unit (null for a command without a unit). within: among those of that kind and unit, the most likely one is the
// command itself. top3: at most two offered commands are more likely.
export function stages(options,logp,chosen){
  const a=options[chosen]
  let top=0,kind=-1,within=-1,ahead=0
  for(const [i,b] of options.entries()){
    if(logp[i]>logp[top])top=i
    if(logp[i]>logp[chosen])ahead++
    if(b.kind!==a.kind)continue
    if(kind<0||logp[i]>logp[kind])kind=i
    if(b.id===a.id&&(within<0||logp[i]>logp[within]))within=i
  }
  return {kind:options[top].kind===a.kind,unit:a.id===undefined?null:options[kind].id===a.id,within:within===chosen,
    top3:ahead<3}
}

// How a seat that does not draw takes its command from the forecast. `flat`: the most likely command, as the
// sealed actor does. `kind`: the kind of command that holds the most probability, all its commands added up, then
// the most likely command of that kind. A kind with hundreds of destinations divides its probability among them,
// so its best command can stand below the end of the turn while the kind holds most of the probability.
export const ways=['flat','kind']
export function choose(options,logp,way='flat'){
  if(options.length!==logp.length||!options.length)throw Error('Invalid forecast')
  let best=0
  for(let i=1;i<logp.length;i++)if(logp[i]>logp[best])best=i
  if(way==='flat')return best
  if(way!=='kind')throw Error('Unknown way to choose '+way)
  // The first of equals wins at both steps, in the order of the options.
  const share=new Map(),top=new Map()
  for(const [i,a] of options.entries()){
    share.set(a.kind,(share.get(a.kind)??0)+Math.exp(logp[i]-logp[best]))
    if(!top.has(a.kind)||logp[i]>logp[top.get(a.kind)])top.set(a.kind,i)
  }
  let kind
  for(const [k,x] of share)if(kind===undefined||x>share.get(kind))kind=k
  return top.get(kind)
}
// The decision of a seat. A seat that draws, or takes the most likely command, uses the sealed arithmetic as it is.
function decide(net,input,previous,rand,options,way){
  if(rand||way==='flat')return infer(net,input,previous,rand)
  const y=forecast(net,input,previous),chosen=choose(options,y.logp,way)
  return {h:y.h,chosen,value:y.value,logp:y.logp[chosen]}
}

// One turn of a frozen controller, read as a seat that issues the network's own command at each of its steps.
// commands: every command of the turn in order, the end of the turn included. frames: {at, pick}, the index of
// the controller's command in `commands` and the command the network would issue in its place.
// exact: the two are the same command. next: or the network's command is the one its unit gives next in this
// turn, so only the order among units differs (commands without a unit count as those of one more unit).
// later: or the controller gives that command at any later point of the turn. The end of the turn is never
// given "later": a seat that ends its turn early leaves the rest undone.
const unitOf=a=>a.id??'town'
export function turnOrder(commands,frames){
  const keys=commands.map(a=>a&&typeof a==='object'?actionKey(a):null)
  return frames.map(({at,pick})=>{
    const key=actionKey(pick)
    if(key===keys[at])return {exact:true,next:true,later:true}
    if(pick.kind==='end')return {exact:false,next:false,later:false}
    let first=keys[at]===null||unitOf(commands[at])!==unitOf(pick)
    for(let i=at+1;i<commands.length;i++){
      if(keys[i]===null||commands[i].kind==='end')continue
      if(keys[i]===key)return {exact:false,next:first,later:true}
      if(unitOf(commands[i])===unitOf(pick))first=false
    }
    return {exact:false,next:false,later:false}
  })
}

// A command that was issued: the menu's own bookkeeping, and the previous command for the feature sets.
function note(turn,a){
  record(turn,a)
  turn.prev=a
}

function slate(M,v,turn,all,draw,cap,{pick,bias},history,keep,set='base'){
  let options=pick(all,draw,cap)
  const natural=!keep||options.includes(keep)
  if(!natural){
    // Imitation needs the demonstrated command on the slate. It never
    // displaces the end of turn. A command from outside a short menu is added.
    options=options.slice()
    if(options.length<cap)options.push(keep)
    else options[1+Math.floor(draw()*(options.length-1))]=keep
  }
  const o=observe(M,v),input=extend(set,M,v,o,turn,all,options,encode(M,v,o,turn,options,history),history)
  if(bias)input.bias=bias(M,v,turn,options)
  if(input.bias.length!==options.length||!input.bias.every(Number.isFinite))throw Error('Invalid prior')
  return {options,input,natural}
}

export function actor(M,net,{seed=1,cap=48,prior='tempo',greedy=false,way='flat',onDecision=null,onLimit=null}={}){
  const rule=priors[prior]
  if(!rule)throw Error('Unknown prior '+prior)
  if(!ways.includes(way))throw Error('Unknown way to choose '+way)
  const history={},rand=random(seed),draw=random(seed^0xbde1a5)
  let hidden
  return initial=>{
    const turn=newTurn(initial)
    return {next(v=initial){
      const all=menu(M,v,turn)
      if(all.length===1){
        if(turn.n>=turn.limit)onLimit?.(v.round)
        return all[0]
      }
      const {options,input}=slate(M,v,turn,all,draw,cap,rule,history,undefined,net.features)
      const y=decide(net,input,hidden,greedy?null:rand,options,way)
      onDecision?.({input,options,raw:all.length,round:v.round,previous:hidden,...y})
      hidden=y.h
      const action=options[y.chosen]
      note(turn,action)
      return action
    }}
  }
}

// The learner plays with a frozen controller at hand. `start` is the turn
// factory of that controller. Its command for the present position is always
// on the slate and is reported as the hint of the decision. With explore > 0
// the public prior gives the hint the share 1-explore, so a network without
// an opinion plays the controller's game. A network with the head T adds its
// own weight for the hint. The reported input holds the prior alone, so the
// learner can add that weight itself. After any other command the controller
// plans again from the new position.
//
// The controller may give a legal command that the menu of the network does
// not list: within one turn the menu allows 24 trades and no purchase of a
// resource that was sold (nor the reverse). With explore > 0 such a command
// is offered as it stands (`foreign`), because the controller is also at hand
// when the network plays. Otherwise the decision has no hint, as a network
// that plays alone could never give that command.
//
// The menu also ends a turn after a number of commands that grows with the
// army, and it may hold nothing but the end of the turn while the controller
// has a command of its own. With explore > 0 the controller then plays on
// without a decision of the network, so a seat that takes every hint still
// plays the controller's game. Otherwise the turn ends there. onLimit reports
// each turn that reaches that number of commands.
export function guided(M,start,net,{seed=1,cap=48,prior='tempo',greedy=false,way='flat',explore=0,
  onDecision=null,onLimit=null,onMiss=null}={}){
  const rule=priors[prior]
  if(!rule)throw Error('Unknown prior '+prior)
  if(!ways.includes(way))throw Error('Unknown way to choose '+way)
  if(!(explore>=0&&explore<1))throw Error('Invalid explore share')
  const history={},rand=random(seed),draw=random(seed^0xbde1a5)
  let hidden
  return initial=>{
    const turn=newTurn(initial)
    let plan=start(initial),full=false
    return {next(v=initial){
      const all=menu(M,v,turn)
      if(all.length===1){
        if(turn.n>=turn.limit&&!full){
          full=true
          onLimit?.(v.round)
        }
        if(!(explore>0))return all[0]
        plan??=start(v)
        const advice=plan.next(v)
        if(!advice||typeof advice!=='object')return all[0]
        if(kinds.includes(advice.kind))note(turn,advice)
        return advice
      }
      plan??=start(v)
      const advice=plan.next(v),key=advice&&typeof advice==='object'?actionKey(advice):null
      let target=key===null?undefined:all.find(a=>actionKey(a)===key),foreign=false
      if(!target){
        if(key!==null&&explore>0&&kinds.includes(advice.kind)){target=advice;foreign=true}
        else onMiss?.(advice)
      }
      const {options,input,natural}=slate(M,v,turn,all,draw,cap,rule,history,target,net.features)
      const hint=target?options.indexOf(target):-1
      if(explore>0&&hint>=0)input.bias=blend(input.bias,hint,explore)
      let scored=input
      if(net.T&&hint>=0){
        scored={...input,bias:Array.from(input.bias)}
        scored.bias[hint]+=trust(net,input,hidden)
      }
      const y=decide(net,scored,hidden,greedy?null:rand,options,way)
      onDecision?.({input,options,raw:all.length,round:v.round,previous:hidden,hint,natural,foreign,...y})
      hidden=y.h
      note(turn,options[y.chosen])
      // The advice itself is returned, so a seat that takes every hint replays the controller byte for byte.
      if(y.chosen===hint)return advice
      plan=null
      return options[y.chosen]
    }}
  }
}

// Follow a frozen controller and describe each of its commands in the
// learner's own terms. The controller answers first, from the untouched view.
// `start` is its turn factory and stays in charge of every command. `taken`
// is the command a seat of this network would issue in its place (`way`).
export function shadow(M,start,net,{seed=1,cap=48,prior='tempo',way='flat',onFrame=null,onCommand=null}={}){
  const rule=priors[prior]
  if(!rule)throw Error('Unknown prior '+prior)
  if(!ways.includes(way))throw Error('Unknown way to choose '+way)
  const history={},draw=random(seed^0x7a11c0de)
  let hidden
  return initial=>{
    const driver=start(initial),turn=newTurn(initial)
    return {next(v=initial){
      const action=driver.next(v)
      const all=menu(M,v,turn),key=actionKey(action)
      const target=all.length>1?all.find(a=>actionKey(a)===key):undefined
      onCommand?.(!!target,all.length,action)
      if(target){
        const {options,input,natural}=slate(M,v,turn,all,draw,cap,rule,history,target,net.features)
        const y=forecast(net,input,hidden),chosen=options.indexOf(target)
        onFrame?.({input,options,raw:all.length,round:v.round,previous:hidden,h:y.h,value:y.value,
          chosen,logp:y.logp[chosen],agree:y.best===chosen,natural,stages:stages(options,y.logp,chosen),
          taken:way==='flat'?y.best:choose(options,y.logp,way)})
        hidden=y.h
      }
      if(kinds.includes(action?.kind))note(turn,action)
      return action
    }}
  }
}
