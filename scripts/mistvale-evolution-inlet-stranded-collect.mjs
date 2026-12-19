// No policy starts and no new games. Consume only completed SEARCH groups.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {audit} from './mistvale-evolution-inlet-stranded-replay.mjs'
const hash=x=>createHash('sha256').update(x).digest('hex')
const digest=x=>hash(JSON.stringify(x))
const home=fileURLToPath(new URL('../training/mistvale/evolution/',import.meta.url))
const base='3ec8cb971de9e601d9923b4edeb9798342faf038cbbcce3f99fe8f3628f17c02'
const retry='1ea8f7e15b102a9c37398c0fdd6eb6ec6be1202b12a7bc1e03dc1127d2f0bbd8'
const dir=join(home,'inlet/gap',base),second=join(home,'inlet/gap-retry',retry)
const read=(path,name)=>JSON.parse(readFileSync(join(path,name+'.json')))
const folders=[dir,second]
export function setup(){
  const specs=folders.map(d=>read(d,'plan')),chain=specs.map(digest)
  const revision=['collect','replay'].map(name=>hash(readFileSync(new URL('mistvale-evolution-inlet-stranded-'+name+'.mjs',import.meta.url))))
  assert.deepEqual(specs.map(t=>t.split),['search','search'])
  assert.equal(specs[0].bank,specs[1].bank)
  const jobs=[],all=[]
  for(let j=1;j<=19;j++){
    const stamps=folders.map(d=>read(d,'map-'+j)),i=stamps[0].i
    const paths=folders.map(d=>join(d,String(i)))
    const plan=paths.map(d=>read(d,'plan')),groups=paths.map(d=>read(d,'rows'))
    for(const [k,t] of stamps.entries()){
      assert.deepEqual([t.i,t.j,t.key,t.chain,t.hash,plan[k].chain,plan[k].split],[i,j-1,digest(plan[k]),chain[k],digest(groups[k]),chain[k],'search'])
      chain[k]=digest(t)
    }
    const map=plan[0].map
    assert.deepEqual(plan[1].map,map)
    assert.deepEqual(plan[1].stamp,stamps[0])
    assert.ok(map.config.seed>0&&map.config.seed<0x80000000)
    const lost=groups[0].filter(row=>!Object.values(row.results).some(t=>t.win))
    assert.deepEqual(groups[0].map(t=>t.seat),map.seats)
    assert.deepEqual(groups[1].map(t=>t.seat),lost.map(t=>t.seat))
    const still=groups[1].filter(row=>!Object.values(row.results).some(t=>t.win))
    all.push({i,j,cell:map.cell,n:map.seats.length,missing:lost.length,seats:still.map(t=>t.seat)})
    for(const {seat} of still){
      const histories=[]
      for(const [k,rows]of groups.entries()){
        const t=rows.find(t=>t.seat===seat)
        for(const [arm,outcome]of Object.entries(t.results)){
          const role=arm==='base'?null:seat
          const file=join(paths[k],'games',[i,role??'all',arm].join('-')+'.json.gz')
          histories.push({arm,file,stage:k,link:t.links[arm],outcome,request:digest([stamps[k].key,i,map.terrain,role,arm])})
        }
      }
      jobs.push({j,i,map,seat,histories})
    }
  }
  const plan={base,retry,revision,all,chain,split:'search',range:[1,19]}
  const key=digest(plan),dest=join(home,'inlet-stranded',key)
  return {plan,key,dest,jobs}
}
function load(t,seat){
  const {request,link,receipt,one}=JSON.parse(gunzipSync(readFileSync(t.file)))
  const d=one.data,trace=d.trace
  assert.deepEqual([request,link,digest([request,one,receipt]),receipt.n,receipt.hash,receipt.repairs,d.repairs,d.hash],
    [t.request,t.link,t.link,trace.length,t.outcome.hash,0,[],t.outcome.hash])
  assert.equal(hash(trace.map(a=>JSON.stringify(a)+'\n').join('')),d.hash)
  assert.deepEqual([d.result.winner===seat,d.result.rounds,d.result.losses[seat],trace.length],[false,t.outcome.rounds,t.outcome.losses,t.outcome.actions])
  return d
}
function save(dir,k,v,verify){
  const f=join(dir,k+'.json'),body=JSON.stringify(v)+'\n'
  if(!verify&&!existsSync(f))writeFileSync(f,body,{flag:'wx'})
  assert.equal(readFileSync(f,'utf8'),body)
}
export function run(verify){
  const {plan,key,dest,jobs}=setup()
  if(!verify)mkdirSync(dest,{recursive:true})
  save(dest,'plan',plan,verify)
  console.log(key,jobs.length)
  const M=runtime(),undo=installKnownForts(M)
  try{
    let n=0,raw=0,commands=0
    const index=[]
    for(const {j,i,seat,map,histories} of jobs){
      const name=i+'-'+seat,dat=new Map(),rows=[]
      for(const t of histories){
        const d=load(t,seat)
        if(!dat.has(d.hash))dat.set(d.hash,{d,labels:[]})
        dat.get(d.hash).labels.push({arm:t.arm,stage:t.stage,link:t.link})
      }
      raw+=histories.length
      for(const {d,labels}of dat.values()){
        const report=audit(map,seat,d)
        rows.push({j,i,seat,cell:map.cell,kind:map.config.victory,labels,arm:labels[0].arm,hash:d.hash,orders:d.trace.length,
          rounds:d.result.rounds,timeout:d.result.winner===null,loss:d.result.losses[seat],...report})
        commands+=d.trace.length
      }
      n+=rows.length
      save(dest,name,rows,verify)
      index.push({name,n:rows.length,hash:digest(rows)})
      console.log(name,n,'/',commands)
    }
    const summary={key,raw,n,commands,index}
    save(dest,'summary',summary,verify)
    console.log(raw,n,commands)
  }finally{undo()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
