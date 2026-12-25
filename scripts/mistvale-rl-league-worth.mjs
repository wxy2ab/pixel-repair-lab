// What an opening is worth to a seat, told from the setup of the match alone:
// the reader of the networks that mistvale_rl_league_worth.py trains, in the
// language of the browser. Nothing here needs the engine.
import assert from 'node:assert/strict'

const TOWN=['actions','trade','train','craft','build','project']
export const setupNames=Object.freeze([...[2,3,4].map(n=>'players/'+n),...[0,1,2,3,4,5].map(r=>'race/'+r),
  ...[0,1,2,3,4,5].map(r=>'rival/'+r),'city','leaders','fog/off','fog/partial','fog/all','large','richness',
  'turn','first','last','limits',...TOWN.map(k=>'limit/'+k),'buildings','project/either','project/trade','project/beacon'])
const SCALE=.1

// What the seat knows about the match before the first round, in the order of setupNames.
export function setup({races,mode,victory,fog,size,richness,townLimits,buildings,project},seat){
  const others=races.filter((_,k)=>k!==seat),city=mode==='city',limits=townLimits??{},last=races.length-1
  return [...[2,3,4].map(n=>races.length===n),...[0,1,2,3,4,5].map(r=>races[seat]===r),
    ...[0,1,2,3,4,5].map(r=>others.includes(r)),city,victory==='leaders',...['off','partial','all'].map(f=>fog===f),
    size===4,richness/3,seat/last,seat===0,seat===last,Object.keys(limits).length>0,
    ...TOWN.map(k=>limits[k]?1/limits[k]:0),city?(buildings??0)/6:0,
    ...['either','trade','beacon'].map(p=>city&&project===p)].map(Number)
}

// network -> (setup of the match, seat, openings, usual opening) -> what the network expects of each of them, in win
// rate next to the mean of them all. Rounded as it is stored, so that a reviewer finds the same picks.
export function reader(network){
  const {format,inputs,parts,mean,sd,members}=network
  assert.ok(format==='mistvale-opening-worth-1'&&inputs.join()===setupNames.join(),'A network for other inputs')
  const dot=(x,w,k)=>{let t=0;for(let i=0;i<x.length;i++)t+=x[i]*w[i][k];return t}
  const layer=(x,w,b)=>b.map((c,k)=>dot(x,w,k)+c)
  return (config,seat,options,usual)=>{
    const known=setup(config,seat).map((v,i)=>sd[i]>0?(v-mean[i])/sd[i]:0)
    const values=options.map(o=>{
      const own=o==='base'?[]:o.split('+')
      assert.ok(own.every(p=>parts.includes(p)),'The network has never seen '+o)
      const x=[...known,...parts.map(p=>+own.includes(p)),+(o===usual)]
      return members.reduce((sum,{weights,bias})=>sum+weights.reduce((h,w,i)=>{
        const out=layer(h,w,bias[i])
        return i<weights.length-1?out.map(v=>Math.max(0,v)):out
      },x)[0],0)*SCALE/members.length
    })
    const middle=values.reduce((a,v)=>a+v,0)/values.length
    return values.map(v=>Math.round((v-middle)*1e6)/1e6)
  }
}
