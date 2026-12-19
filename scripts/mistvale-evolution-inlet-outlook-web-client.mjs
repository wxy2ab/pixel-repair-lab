import {scan as observe} from './mistvale-evolution-inlet-outlook-view.mjs'
import {advice as hazard} from './mistvale-evolution-inlet-outlook-signal.mjs'
import {decide as rank} from './mistvale-evolution-inlet-outlook-rank.mjs'

export const schema=Object.freeze(('round players limited fog hp health evade ward front adjacent weak close heal own '+
  'nearest arrive second third now soon flanks ranged open flying fast unseen inRange risk burst exposed isolated far '+
  'war large secondSeat nextRound full rich cash income wind dew points capital gem distance away toCamp visible enemyLeader leaderGap '+
  'usAdvance usBeyond usSpread usClose usStep usSprint usRange usRaw us1 us2 us3 us4 '+
  'themAdvance themBeyond themSpread themClose themStep themSprint themRange themRaw them1 them2 them3 them4 '+
  'unattended garrison distant shelter holes').split(' '))

function project(x){
  const row={}
  for(const k of schema){
    const value=x[k]
    if(!Number.isFinite(value))throw TypeError('Missing or invalid public field '+k)
    row[k]=value
  }
  const {players,round,nextRound,limited,secondSeat}=row
  if(players!==2||!Number.isInteger(round)||round<1||round>14||![0,1].includes(secondSeat)||
     nextRound!==round+secondSeat||!Number.isSafeInteger(limited)||limited<1)
    throw RangeError('Expected a limited two-seat leader round')
  return row
}

export function client({hazard:model,player}){
  // Caller supplies the game's existing protected FFA observer. This is a
  // feature extractor, never a substitute for an information boundary.
  function scan(M,v){
    if(!v?.config||v.side!==0||![0,1].includes(v.seat)||v.config.seed!==0)
      throw TypeError('Expected an active public FFA view with a redacted seed')
    const x=observe(M,v)
    return x?project(x):null
  }
  function advice(x){return x==null?null:hazard(model,project(x))}
  function decide(x){return rank(player,x==null?null:project(x))}
  // launch() commits once, even when the first choice was base. Later
  // turns of the chosen response still require an active alert.
  function session(){
    let selected=null,seat,round=0
    return x=>{
      const risk=advice(x)
      if(risk){
        if(seat!==undefined&&seat!==x.secondSeat||round>=x.round)
          throw RangeError('Expected one seat and increasing rounds')
        seat=x.secondSeat
        round=x.round
        if(selected===null&&risk.alert)selected=decide(x)
      }
      return {risk,selected,arm:risk?.alert?selected:'base'}
    }
  }
  return Object.freeze({schema,scan,advice,decide,session})
}
