import { dispatch } from './maneuvers'
import type { Battle } from './engine'
import { W, H } from './maps'

/** Both hosts begin outside their own keeps, with the heel of each column
 * facing home. Keep whole companies together and let normal road choice run. */
export function muster(b: Battle) {
  for(const side of [0,1] as const) {
    // Leave an avenue in front of each keep. Allow extra room for trailing lances.
    // The lighter host needs depth for its four stone giants and their healers.
    const depths=side?[0,2.45,4.59,6.73,9.21,11.35,13.6,16.08,18.22,20.36]
      :[0,2.66,5.16,8.57,11.27,13.63,16.74,19.42,21.56,23.87]
    for(const [rank,depth] of depths.entries())for(const [fileIndex,offset] of [-19.3,-12.9,-6.5,6.5,12.9,19.3].entries()){
      const cavalry=rank===0 || rank===3 || rank===6
      const archers=rank===4||rank===8
      const type=cavalry?(side?'boar':'wolf'):archers?(side?'gunner':'galer'):(side?'warden':'talon')
      const x=side?W-23+depth:30.5-depth, y=H*.5+offset
      const file=(unit:string,count:number,behind=0,level=1)=>{
        const c=b.deploy(unit,side,x-behind,y,count,-1,level)
        if(!c)return
        b.sides[side].stats.made+=c.members.length
        if(!b.config.legacyMarch){
          c.echelon=rank
          dispatch(c,b,rank,fileIndex,6)
        }
      }
      if(!side && rank===2 && Math.abs(offset)<14){
        file('colossus',1)
        file('talon',9,1.28)
      }else if(!side && rank===5){
        file('tide',2)
        file('talon',8,1)
      }else file(type,cavalry?5:10,0,cavalry?3:1)
    }
  }
}
