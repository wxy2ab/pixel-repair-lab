import {M,mix} from './mistvale-ehp-runtime.mjs'
import {qMap} from './mistvale-q-maps.mjs'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {Worker} from 'node:worker_threads'
import {once} from 'node:events'
for(const name of ['ehp-six','q-orders','q-state','q-driver'])await import('../games/mistvale/'+name+'.js')
export const full=process.argv.includes('--full')
const dir=new URL(full?'../training/mistvale/q-v2/':'../training/mistvale/q-v1/',import.meta.url)
export {dir,M,mix,qMap}
export const gamma=.985
export const splits=full?{train:[4000,960],dev:[22000,160],refine:[32000,400],select:[52000,96],test:[72000,256]}:{train:[0,2000],dev:[20000,320],refine:[30000,800],select:[50000,144],test:[70000,480]}
export const indices=mask=>M.qPlanNames.map((_,i)=>i).filter(i=>mask&(1<<i))
export const round=x=>Math.round(x*1e6)/1e6
export const draw=(index,round,k)=>mix(Math.imul(index+71,0x9e3779b9)^Math.imul(round,0x85ebca6b)^Math.imul(k+41,0xc2b2ae35))
function completeTurn(s,record,next){
  const side=s.side,round=s.round
  for(let n=0;s.phase==='playing'&&s.side===side&&s.round===round;n++){
    const cmd=next(s)
    if(n>=6*s.units.length+150||!cmd||!M.act(s,cmd))throw Error('Invalid AI command '+JSON.stringify(cmd))
    if(record)record.push(cmd)
  }
}
export function step(s,plan,index,record){
  const start=s.round
  if(s.side||s.phase!=='playing')throw Error('Expected blue turn')
  if(typeof plan==='function')plan(s,record)
  else if(full)completeTurn(s,record,M.qCommands(s,plan,true))
  else M.strategyTurn(s,plan,record)
  let sides=0
  while(s.phase==='playing'&&s.side!==0){
    if(++sides>2)throw Error('Turn did not advance')
    const enemy=draw(index,start,s.side)%3
    if(full)completeTurn(s,record,M.ai)
    else M.strategyTurn(s,M.strategyReplies(s)[enemy],record)
  }
  if(s.phase==='playing'&&s.round!==start+1)throw Error('Skipped turn')
  return s.phase==='playing'?0:s.phase==='won'?1:-1
}
export function save(name,data,zipped=false){
  const file=new URL(name,dir)
  const body=zipped?data.map(row=>JSON.stringify(row)).join('\n')+'\n':JSON.stringify(data,null,2)+'\n'
  if(process.argv.includes('--verify')){
    if((zipped?gunzipSync(readFileSync(file)).toString():readFileSync(file,'utf8').replaceAll('\r\n','\n'))!==body)
      throw Error('Mismatch '+name)
  }else if(process.argv.includes('--write')){
    mkdirSync(dir,{recursive:true})
    writeFileSync(file,zipped?gzipSync(body,{level:6}):body)
  }
}
export const read=name=>gunzipSync(readFileSync(new URL(name,dir))).toString().trimEnd().split('\n').map(line=>JSON.parse(line))
export async function parallel(url,jobs,workers){
  if(!Number.isInteger(workers)||workers<1||workers>14)throw Error('Use 1–14 workers')
  let count=0
  return (await Promise.all(Array.from({length:workers},async(_,i)=>{
    const w=new Worker(url,{argv:process.argv.slice(2),workerData:jobs.filter((_,k)=>k%workers===i)})
    w.on('message',({size})=>{count+=size;if(count%400===0)console.log('Maps',count)})
    const [code]=await once(w,'exit')
    if(code)throw Error('Simulation worker failed')
  })))
}
