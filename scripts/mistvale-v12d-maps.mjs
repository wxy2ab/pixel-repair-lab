// The two randomized blocks are fixed independently. Race pairs, seat,
// goal, visibility, wealth and action limits are shuffled separately.
import assert from 'node:assert/strict'
import {sha} from './mistvale-parallel.mjs'
export const dir=new URL('../training/mistvale/q-v12d/',import.meta.url)
export const faction=(c,i)=>(c.races??[c.race,c.opponent])[i]
export function head(c,seat){
  const r=faction(c,seat)
  if(!c.sides||c.sides===2)return 'duel'
  if(c.sides===3&&c.victory==='eliminate'&&r===4)return 'tide3'
  if(c.sides===4&&(r===1||r===4))return r===4?'tide4':'dusk4'
  return 'unchanged'
}
const ary=n=>Array.from({length:n},(_,i)=>i)
const teams=ary(6)
const caps=[{actions:1,trade:1},{actions:1,trade:1},{actions:1,trade:1},
  {actions:2,trade:1},{actions:3,trade:2},null]
export function schedule(split){
  assert.ok(['train','test'].includes(split))
  const train=split==='train',out=[],seeds=new Set()
  const hash=(...parts)=>sha(['mistvale-d',split,...parts].join('/'))
  function shuffle(key,a){
    const keys=a.map((v,i)=>hash(key,i))
    return ary(a.length).sort((i,j)=>keys[i]<keys[j]?-1:1).map(i=>a[i])
  }
  function pool(label,n,setup){
    function cycle(key,values){
      return shuffle(label+'/'+key,ary(n).map(i=>values[i%values.length]))
    }
    const limits=cycle('caps',caps),sizes=cycle('sizes',[3,4]),rich=cycle('rich',[1,2,3])
    const fog=cycle('fog',label==='duel'?['all','all','all','partial','off']:['all','all','all','all','partial','all','all','off'])
    const kind=cycle('mode',[0,1,2,3]),work=cycle('work',['off','beacon','trade','either'])
    for(let i=0;i<n;i++){
      const key=label+'/'+i
      const seed=(train?280000000:310000000)+parseInt(hash(key,'seed').slice(0,6),16)
      assert.ok(!seeds.has(seed))
      seeds.add(seed)
      const {races,victory}=setup(i,key,kind[i])
      const sides=races.length
      assert.equal(new Set(races).size,sides)
      const city=sides>2&&kind[i]%2===1
      const config={seed,size:sizes[i],race:races[0],richness:rich[i],fog:fog[i],
        ...(sides===2?{opponent:races[1]}:{sides,races,victory,mode:city?'city':'war'}),
        ...(city?{project:work[i],buildings:4+parseInt(hash(key,'building')[0],16)%3}:{}),
        ...(limits[i]?{townLimits:limits[i]}:{})}
      for(let seat=0;seat<sides;seat++){
        const group=head(config,seat)
        if(train&&group==='unchanged')continue
        out.push({label,i,config,seat,group})
      }
    }
  }
  if(!train){
    const pairs=teams.flatMap(x=>teams.slice(x+1).flatMap(y=>
      ary(x===4||y===4?8:4).map(i=>i%2?[x,y]:[y,x])))
    pool('duel',pairs.length,i=>({races:pairs[i]}))
  }
  const rival=(key,required,n)=>shuffle(key+'/others',teams.filter(j=>!required.includes(j))).slice(0,n)
  const fixtures=(name,n,required,sides,goal)=>{
    const seats=shuffle(name+'/seats',ary(n).map(i=>i%sides))
    const offset=shuffle(name+'/offset',ary(n).map(i=>1+i%(sides-1)))
    pool(name,n,(i,key,kind)=>{
      const races=Array(sides)
      if(required.length)races[seats[i]]=required[0]
      if(required.length===2)races[(seats[i]+offset[i])%sides]=required[1]
      const fill=rival(key,required.length===1&&sides===4?[1,4]:required,sides-required.length)
      for(let j=0;j<sides;j++)races[j]??=fill.pop()
      return {races,victory:goal??(kind<2?'leaders':'eliminate')}
    })
  }
  fixtures('delta',train?72:48,[4],3,'eliminate')
  fixtures('cross',train?48:32,[1,4],4)
  fixtures('shoal',train?24:16,[4],4)
  fixtures('dusk',train?24:16,[1],4)
  if(!train){
    fixtures('inland',12,[],3,'eliminate')
    fixtures('thrones',12,[],3,'leaders')
    fixtures('frontier',8,[],4)
  }
  return out
}
