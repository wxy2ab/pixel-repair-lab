// A rematch is a separate, user-requested game. Retain only defeated
// public doctrines in the current page, never moves, positions or rolls.
;(()=>{
  'use strict'
  const M=globalThis.MV
  M.mistvaleRematches=()=>{
    let active,pending
    const failed=new Set()
    return {
      defeat(s,index){
        if(s.phase!=='lost'||s.gold.length!==4||M.mapOf(s).fog?.mode!=='all'||
            !M.townLimits(s).actions||M.townLimits(s).actions>3||
            !Number.isInteger(index)||index===7||!M.v10Names[index])return
        failed.add(index)
        // Against attrition, produce the missing inputs before moving out.
        // If the keep fell, rebuild the garrison before committing the line.
        const orders=s.reason==='timeout'?[3,2,4,1,8,0,6,5,9]:
          index===2?[4,5,6,8,0,1,3,9,2]:[5,6,9,0,4,1,8,3,2]
        pending=orders.find(k=>!failed.has(k))
      },
      get ready(){return pending!==undefined},
      restart(same){
        active=same?pending:undefined
        pending=undefined
        if(active===undefined)failed.clear()
      },
      turn(s,running){
        if(active===undefined||!M.v7Supported(s))return null
        return M.v10Guide(s,active,running)
      }
    }
  }
})()
