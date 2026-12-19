// Lightweight audit of existing immutable receipts, without launching
// simulators. A distinct winning trace can only cover a seat once.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'

const home=fileURLToPath(new URL('../training/mistvale/evolution',import.meta.url))
const grid='inlet/grid/16b94b6b769269c156ca6c7008a7355114702db885c569a9b41642aa581ef2da'
const port='inlet/portico/bc3da5fa578fd2ca222e2dd94053ca6362cf0fe5db8268e5e557d0bd14adaf37'
const inputs=[
  ['inlet-harbor-rescue','55b77f9e722c796ed3aeb9f6534601fc703294c79ba4ca285832ce89a22cbe39'],
  ['inlet-return-rescue','5ba80d7bc857b4a2326c9b3abae93e210454874eefd8bee89105206bb7740ca0'],
  ['inlet-return-order-quarry','88c37f62d8cd73e84255c46ab71c54714cb831c4049ee14eb0f36039422d5858'],
  ['inlet-foundry','3eaa1bd07e8422807b0cd974f61a7a532b662f1573e18c353afe7c63f2b177c8'],
  ['inlet/salvo','ebdd3fa6712dc9fb43b3e73c320a471fb885374419880e7ee02c1551c68d9751'],
  ['inlet/salvo','eda6e32771cfb0223d896f862885abb12af83ea1fac413c1cf5eec1bdfec649a']
]
const id=t=>t.i+'/'+t.seat
const get=(...path)=>JSON.parse(readFileSync(join(home,...path)+'.json'))
const digest=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex')
function verifyGame(path,key,map,seat,arm,combat,result,link){
  const {request,one,receipt,link:recorded}=JSON.parse(gunzipSync(readFileSync(join(home,path,'games',
    map.i+'-'+seat+'-'+arm+'.json.gz'))))
  assert.equal(digest([key,map.i,map.terrain,seat,arm]),request)
  assert.equal(digest([request,one,receipt]),link)
  const {trace,result:r,hash}=one.data
  assert.deepEqual([recorded,one.data.terrain,one.data.combat,one.data.repairs,receipt.n,receipt.repairs,receipt.hash],
    [link,map.terrain,combat,[],trace.length,0,hash])
  assert.equal(digest(trace.map(a=>JSON.stringify(a)+'\n').join('')),hash)
  assert.deepEqual(result,{hash,win:r.winner===seat,winner:r.winner,timeout:r.reason==='timeout',
    rounds:r.rounds,losses:r.losses[seat],actions:trace.length})
  return trace.length
}
export function build(verify){
  const seats=new Map(),maps=new Map(),sources=[],specs=[]
  for(let i=184;i<=193;i++){
    const stamp=get(grid,'batch-'+i),dir=join(grid,''+i,stamp.grid)
    const p=get(dir,'plan'),rs=get(dir,'rows')
    assert.deepEqual([p.index,p.config.split,digest(p),digest(rs),rs.length],[i,'search',stamp.grid,stamp.hash,108])
    sources.push(stamp)
    for(const m of p.maps){assert.equal(m.index,i);maps.set(m.i,m)}
    for(const t of rs){
      const {index,i:mapId,group,seat,combat}=t,map=maps.get(mapId)
      assert.ok(map&&index===i&&map.seats.includes(seat)&&!seats.has(id(t)))
      const traces=new Map()
      for(const [arm,result] of Object.entries(t.results))if(!traces.has(result.hash))
        traces.set(result.hash,{source:'grid',arm,result,link:t.links[arm]})
      seats.set(id(t),{index,i:mapId,group,seat,combat,traces,old:[...traces.values()].some(t=>t.result.win)})
    }
  }
  assert.deepEqual([maps.size,seats.size],[360,1080])
  function add(family,key,dir,stamp){
    const p=get(dir,'plan'),xs=get(dir,'rows')
    assert.deepEqual([digest(p),digest(xs)],[key,stamp.hash])
    let commands=0,extra=0,fresh=0
    for(const t of xs){
      const row=seats.get(id(t)),map=maps.get(t.i)
      assert.equal(row.index,t.index)
      function attach(arm,result,link){
        commands+=verifyGame(dir,key,map,t.seat,arm,row.combat,result,link)
        extra++
        if(row.traces.has(result.hash))return
        fresh++
        row.traces.set(result.hash,{source:family,key,arm,result,link})
      }
      if(family===port)for(const arm of ['normal','guild','line'])attach(arm,t.results[arm],t.links[arm])
      else if(family==='inlet-foundry')for(const arm of ['hall','quarry'])attach(arm,t[arm].result,t[arm].link)
      else if(family==='inlet/salvo')for(const arm of ['order','focus'])attach(arm,t[arm].y,t[arm].link)
      else attach(t.arm,t.result,t.link)
    }
    specs.push({family,key,hash:stamp.hash,commands,extra,fresh})
  }
  for(const [family,key] of inputs){
    const dir=join(family,key),stamp=get(dir,'summary')
    assert.equal(stamp.key,key)
    add(family,key,dir,stamp)
  }
  for(const index of [192,193]){
    const stamp=get(port,'batch-'+index)
    add(port,stamp.key,join(port,''+index,stamp.key),stamp)
  }
  const rows=[...seats.values()].map(({traces,...row})=>{
    const all=[...traces.values()]
    return {...row,distinct:all.length,wins:all.filter(t=>t.result.win)}
  })
  const count=rs=>({seats:rs.length,before:rs.filter(t=>t.old).length,after:rs.filter(t=>t.wins.length).length,
    multiple:rs.filter(t=>t.wins.length>=2).length,added:rs.filter(t=>!t.old&&t.wins.length).map(id)})
  const revision=digest(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))
  const plan={revision,split:'search',grid,sources,specs}
  const key=digest(plan),dir=join(home,'inlet/register',key),pending=rows.filter(t=>!t.wins.length)
  const summary={key,hash:digest(rows),all:count(rows),early:count(rows.filter(t=>t.index<=191)),
    pending:pending.length,extra:specs.reduce((n,t)=>n+t.extra,0),commands:specs.reduce((n,t)=>n+t.commands,0),
    groups:Object.fromEntries(Array.from(Map.groupBy(rows,t=>t.group),([k,rs])=>[k,count(rs)]))}
  if(!verify)mkdirSync(dir,{recursive:true})
  for(const [name,value] of Object.entries({plan,rows,pending,summary})){
    const file=join(dir,name+'.json')
    if(verify||existsSync(file))assert.deepEqual(JSON.parse(readFileSync(file)),value)
    else writeFileSync(file,JSON.stringify(value)+'\n',{flag:'wx'})
  }
  return summary
}
if(import.meta.main)console.log(JSON.stringify(build(process.argv.includes('--verify'))))
