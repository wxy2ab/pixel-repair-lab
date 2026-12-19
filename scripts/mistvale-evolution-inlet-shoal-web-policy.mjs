import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'

// Project only fields visible to this seat. The host perspective rotates
// side to zero but keeps the physical seat and its own config.race.
export function observe(v){
  const {config:c,seat}=v
  if(v.round!==1||v.side!==0||!c||c.stages)return null
  const {sides,victory,mode,size,fog,richness,race,townLimits}=c
  if(![2,3,4].includes(sides)||!['eliminate','leaders'].includes(victory)||
     !Number.isInteger(seat)||seat<0||seat>=sides||!Number.isInteger(race)||race<0||race>5||
     !Number.isFinite(richness)||!Number.isFinite(size)||!Number.isInteger(townLimits?.actions??0)||
     (townLimits?.actions??0)<0||townLimits?.actions>4)return null
  return scene({sides,victory,mode,size,fog,richness,races:{[seat]:race},townLimits},seat)
}
export function launch(M,ctx,base,record,weights,group){
  let turn
  return v=>{
    if(!turn){
      const c=observe(v)
      if(!c||group!==[c.goal,c.slots?'limited':'open',c.n].join('/'))turn=base
      else{
        const arm=pick(weights,c)
        record({stage:'routing',window:'opening',round:1,arm,c})
        turn=arm==='base'?base:actor(group,arm,{player:weights.player,model:weights.selector})(M,ctx,base,record)
      }
    }
    return turn(v)
  }
}
