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

// Mix the independent axes separately. In particular a worker number,
// odd/even map index or validation fold must not select an army or mode.
export function mix(n){
  n=Math.imul(n^(n>>>16),0x7feb352d)
  n=Math.imul(n^(n>>>15),0x846ca68b)
  return (n^(n>>>16))>>>0
}

export function fixture(M,index){
  const stage=[0,1,2,0,1,2,0,1,2,2][index%10]
  const seed=mix(3010000+index),random=k=>mix(seed+k*733)
  const bucket=mix(index^0xbadca11)%20
  const split=bucket<12?'train':bucket<15?'validation':'holdout'
  const options={seed,mode:random(1)%2?'war':'city',project:'off',race:random(2)%6,
    difficulty:random(3)%3,richness:1+random(4)%3,buildings:2+random(5)%4,
    victory:random(6)%4?'leaders':'eliminate',sides:2,size:0,fog:'off',frontier:'off'}
  if(random(7)%3===0)options.townLimits={actions:1+random(8)%3,trade:1}
  if(stage===2)Object.assign(options,{sides:2+random(9)%3,frontier:'all',
    fog:['partial','off','all'][random(10)%3],size:Number(random(11)%4===0)})
  const generate=M.generate
  let s
  try{
    if(stage<2)M.generate=(...args)=>drillMap(M,generate(...args),stage,seed)
    s=M.createExpedition(options)
  }finally{M.generate=generate}
  // Include stock imbalances, exposed or wounded garrisons, and towns
  // just past the initial construction rush. Full maps also include a
  // stratum of unmodified openings. No gameplay RNG is read or advanced.
  const profile=random(12)%5
  if(profile){
    const stock=M.ecoStock(s)
    const scarce=['wood','stone','gem','metal'][random(13)%4]
    stock[scarce]=random(14)%5
    s.gold[0]=7+random(15)%44
    if(profile===2||profile===4){
      for(const u of s.units)if(!u.side&&random(u.id+19)%3===0)
        u.hp=Math.ceil(u.hp*(.4+.1*(random(u.id+67)%4)))
    }
    if(profile===3||profile===4){
      const type=['mill','quarry','academy','market'][random(16)%4]
      const a={kind:'economy',op:'build',type}
      if(M.economy.quote(s,a))M.act(s,a)
    }
  }
  const start=[1,1,1,1,2,2,3,4][random(17)%8]
  return {s,stage,seed,split,profile,start}
}
