import { UNITS } from './content'
import type { Company } from './formations'
import { dispatch } from './maneuvers'
import type { Battle } from './engine'
import { W,H } from './maps'

/** Ten files of companies per echelon, with a two-rank front. Fill a lattice
 * once at deployment so hills and keeps never stack soldiers in a fallback slot. */
export function musterHost(b:Battle) {
  const pitch=.8, columns=40, rows=56
  for(const side of [0,1] as const) {
    const host:Company[]=[]
    const dir=side?-1:1, front=side?W-32:32
    const X=(col:number)=>Math.fround(front-dir*col*pitch)
    const Y=(row:number)=>Math.fround(H/2+(row-(rows-1)/2)*pitch)
    const free=new Uint8Array(rows*columns)
    const gates=b.field.walls.filter(g=>g.kind==='gate')
    for(let col=0;col<columns;col++)for(let row=0;row<rows;row++){
      const x=X(col),y=Y(row)
      if(!b.passable(side,x,y)||b.structs.some(s=>!s.wall&&b.gap(s,x,y)<.32))continue
      // Keep reserve squares clear of doorways and the mouths of long spans.
      const apron=gates.some(g=>Math.abs(x-g.x)<5.9&&Math.abs(y-g.y)<6.8) ||
        b.field.bridges.some(p=>Math.abs(x-p.at[0])<p.length*.5+2.7 && Math.abs(y-p.at[1])<p.width*.5+2.7)
      free[col*rows+row]=apron?2:1
    }
    for(let rank=0;rank<15;rank++)for(let file=0;file<10;file++){
      const column=rank*2.5, centre=file*5.6+2.3
      const x=X(column), y=Y(centre)
      const line=side?'warden':'talon'
      const group=(unit:string,n:number,depth=0,rider=false)=>{
        const c=b.deploy(unit,side,x-dir*depth*pitch,y,n,-1,rider?3:1)
        if(!c)return
        b.sides[side].stats.made+=c.members.length
        host.push(c)
        c.echelon=rank
        dispatch(c,b,rank,file)
        for(let k=0;k<c.members.length;k++){
          const i=c.members[k],col=column+depth+Math.floor(k/5),row=centre+k%5-2
          let best=Infinity,slot=-1
          for(let u=0;u<columns;u++){
            const longitudinal=(u-col)**2
            if(longitudinal>=best)continue
            for(let v=0;v<rows;v++){
              const index=u*rows+v
              if(!free[index])continue
              const score=longitudinal+(v-row)**2+(free[index]===2?280:0)
              if(score<best){slot=index;best=score}
            }
          }
          if(slot<0)throw Error('No clear deployment at '+b.config.map)
          free[slot]=0
          b.x[i]=b.px[i]=X(Math.floor(slot/rows))
          b.y[i]=b.py[i]=Y(slot%rows)
        }
      }
      // On a divided front, leave the fast wolf riders on both wings.
      // The central files put the heavy line in front of their archers and
      // send their cavalry through the gap third. Same roster in every block.
      const centreGuard=b.config.jointAdvance && !side && b.field.lanes.length>1 && file>=2 && file<=7
      const role=centreGuard ? [1,2,0,3,4][rank%5] : rank%5
      if(role===0) {
        group(side?'boar':'wolf',5,0,true)
        group(side?'boar':'wolf',5,1,true)
      }else if(role===2 || role===4)group(side?'gunner':'galer',10)
      else if(!side && role===1 && file>=3 && file<=6) {
        group('colossus',1)
        group(line,9,.5)
      }else if(!side && role===3 && file>=2 && file<=7){
        group('tide',2)
        group(line,8,.5)
      }else if(b.config.fieldReserves && side && role===1 && (file===2||file===7)) {
        group('magma',1)
        group(line,9,.5)
      }else if(b.config.fieldReserves && side && role===3 && (file===1||file===4||file===5||file===8)) {
        group('drummer',1)
        group(line,9,.5)
      }else group(line,10)
    }
    // The two free starting armies have different production costs. They
    // should yield equal total gold without changing their combat power.
    if(b.config.fieldReserves){
      const scale=750/b.sides[side].power
      for(const c of host)c.prize=UNITS[b.type[c.members[0]]].bounty*scale
    }
  }
}
