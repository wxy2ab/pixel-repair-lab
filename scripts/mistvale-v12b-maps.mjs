// Fixed map families. Neither seeds nor seat indices go to the model.
// Each opening is played once per possible V12.2 seat.
import assert from 'node:assert/strict'
export const dir=new URL('../training/mistvale/q-v12b/',import.meta.url)
export const labels=['duel','melee']
export function openings(label,training){
  assert.ok(labels.includes(label))
  const duel=label==='duel'
  const offset=(training?101:111)*1000000+(duel?0:100000)
  const count=duel&&training?72:48
  const maps=Array.from({length:count},(_,i)=>{
    const b=Math.floor(i/6),r=i%6,shift=+!training
    const weather=(r+2*b+shift)%6
    const fog=weather<4?'all':weather===4?'partial':'off'
    const size=3+((b+r+shift)%2),richness=1+(b+r+shift)%3
    const seed=offset+i
    if(duel){
      const race=(r+shift)%6
      return {seed,race,opponent:(race+1+(b+shift*3)%5)%6,size,richness,fog,
        townLimits:{actions:1,trade:1}}
    }
    const sides=3+(b&1),mode=b&2?'city':'war',victory=b&4?'eliminate':'leaders'
    const order=[0,2,5,3,1,4]
    const races=Array.from({length:sides},(_,j)=>(r+order[(j+b+shift)%6])%6)
    const cap=(r+b+shift)%6
    const limits=[[1,1],[1,1],[1,1],[2,1],[3,2],null][cap]
    return {seed,sides,races,race:races[0],size,richness,mode,victory,
      fog:weather===5?(b%2?'off':'partial'):'all',
      ...(mode==='city'?{project:['trade','beacon','either','off'][(r+(b>>1)+shift)%4],
        buildings:4+(r+Math.floor(b/2)+shift)%3}:{}),
      ...(limits?{townLimits:{actions:limits[0],trade:limits[1]}}:{})}
  })
  assert.equal(new Set(maps.map(c=>c.seed)).size,count)
  return maps
}

export function schedule(label,training,n){
  return openings(label,training).flatMap((config,i)=>{
    const sides=config.sides??2
    const seats=Array.from({length:sides},(_,j)=>j)
    return seats.flatMap(seat=>Array.from({length:n},(_,option)=>({i,config,seat,option})))
  })
}
