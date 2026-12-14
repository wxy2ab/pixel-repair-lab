// Private training fixtures. A worker keeps the actual income, building,
// movement and combat rules. Only the layout and starting forces change.
export function drillMap(M,base,stage,seed){
  const crossing=stage===1,w=crossing?13:9,h=crossing?9:7,mid=h>>1,c=w>>1
  const rows=Array.from({length:h},()=>Array(w).fill('.'))
  const spawns=[],deposits=[],loot=[]
  if(crossing){
    for(let y=0;y<h;y++)rows[y][c]=y===mid?'b':'w'
    for(const sign of [-1,1]){
      rows[mid-1][c+sign]='h'
      rows[mid+1][c+sign]='f'
      rows[mid-2][c+2*sign]='v'
    }
    loot.push({x:c-1,y:mid+2,z:0,item:seed&2?'prism':'cloak'})
    deposits.push(['metal',c+1,mid+2])
  }else{
    rows[mid][c]='v'
  }
  const scarce=seed&16?'wood':'stone'
  for(const side of [0,1]){
    const x=side?w-2:1,sign=side?-1:1
    rows[mid][x]='k'
    for(const p of M.neighbors(x,mid,0))rows[p.y][p.x]='c'
    const types=base.armies[side]
    spawns.push({type:'leader',side,x,y:mid,z:0},
      {type:types[(seed>>>10)%types.length],side,x:x+sign,y:mid,z:0})
    if(crossing)spawns.push({type:types[1],side,x:x+sign,y:mid+1,z:0},
      {type:types[2],side,x,y:mid-1,z:0})
    deposits.push([scarce,x+sign*2,mid+1])
  }
  const tiles=rows.map(row=>row.join(''))
  const gold=10+(seed>>>15)%30
  return {...base,w,h,tiles,layers:[{z:0,w,h,tiles}],realms:[0],portals:[],deposits,
    waves:[],spawns,loot,treasure:{x:0,y:0,z:0,item:'crown'},veterans:[],gold:[gold,gold],limit:crossing?9:6}
}

export function drill(M,index,stage){
  const seed=(Math.imul(index+1,2654435761)+62103)>>>0
  const options={seed,mode:index%2?'war':'city',project:'off',race:Math.floor(index/2)%6,
    difficulty:Math.floor(index/12)%3,richness:1+(seed>>>6)%3,buildings:2+(seed>>>10)%4}
  if(stage===2)return M.createExpedition({...options,sides:2+seed%3,frontier:'all',
    fog:(seed>>>5)%4?'partial':'off',size:(seed>>>4)%2})
  // Scope the fixture to this worker and this one unique expedition.
  const generate=M.generate
  try{
    M.generate=(...args)=>drillMap(M,generate(...args),stage,seed)
    const s=M.createExpedition({...options,size:0,sides:2,frontier:'off',fog:'off'})
    const t=seed&16?'wood':'stone'
    for(const stock of s.eco.stocks)stock[t]=(seed>>>20)%6
    return s
  }finally{M.generate=generate}
}
