import {M,qMap,draw,round,parallel} from './mistvale-q-runtime.mjs'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
await import('../games/mistvale/q-company.js')
await import('../games/mistvale/q-company-state.js')
export {M,qMap,draw,round,parallel}
export const dir=new URL('../training/mistvale/q-v3/',import.meta.url)
export const read=file=>JSON.parse(gunzipSync(readFileSync(new URL(file,dir))))
export function companyJobs(stage){
  const manifest=name=>JSON.parse(readFileSync(new URL(name+'.json',dir))).jobs
  if(stage==='initial')return manifest(stage)
  const extra=new Map(manifest('extra').map(job=>[job.index,job]))
  return [...manifest('refine'),...manifest('champions')].map(job=>extra.get(job.index)??job)
}
export function save(file,data){
  const zip=file.endsWith('.gz'),url=new URL(file,dir)
  const text=JSON.stringify(data,null,zip?0:2)+'\n'
  if(process.argv.includes('--verify')){
    if((zip?gunzipSync(readFileSync(url)).toString():readFileSync(url,'utf8').replaceAll('\r\n','\n'))!==text)throw Error('Mismatch: '+file)
  }else if(process.argv.includes('--write')){
    mkdirSync(dir,{recursive:true})
    writeFileSync(url,zip?gzipSync(text):text)
  }
}
export function playRound(s,mode,ledger,capSales=true){
  const turn=s.round,next=M.companyCommands(s,mode,capSales)
  let commands=0
  do{
    const a=s.side?M.ai(s):next(s)
    const events=++commands<=550&&a&&M.act(s,a)
    if(!events)throw Error('Illegal command '+JSON.stringify([s.config.seed,turn,a]))
    if(ledger){
      for(const event of events)if(event.kind==='death'&&ledger.units.delete(event.id))ledger.casualties++
      for(const u of s.units)if(!u.side)ledger.units.add(u.id)
    }
  }while(s.phase==='playing'&&s.round===turn)
  return commands
}
export function score(s){
  const won=s.phase==='won'
  // Victory outranks all partial progress. Within losses prefer an intact
  // leader and a more complete mission. A swift win earns a small bonus.
  const prog=M.progress(s)
  return round(won?1-.15*(s.round-1)/M.mapOf(s).limit:-1+(s.reason==='timeout' ? .08:0)+.1*prog.current/Math.max(1,prog.required))
}
export function outcome(s,casualties){
  const won=s.phase==='won',lord=s.units.find(u=>!u.side&&u.type==='leader')
  const lordHP=lord?Math.min(1,lord.hp/M.stats(lord).hp):0
  const limit=M.mapOf(s).limit
  const decisive=won&&s.round*5<=limit*2&&casualties<=1&&lordHP>=.75
  const quality=.4/(1+.5*casualties)+.4*(1-s.round/limit)+.2*lordHP
  // Every decisive result beats every ordinary win, and no loss can
  // outrank a win. Casualties include recruits, not just opening troops.
  const value=won?(decisive ? .84:.5)+quality*(decisive ? .16:.32):score(s)
  return {decisive,casualties,lordHP:round(lordHP),score:round(value)}
}
export function game(initial,decide,grade=true,capSales=true){
  const s=structuredClone(initial),moves=[]
  const ledger=grade?{units:new Set(s.units.filter(u=>!u.side).map(u=>u.id)),casualties:0}:null
  let commands=0
  while(s.phase==='playing'){
    const mode=decide(s)
    commands+=playRound(s,mode,ledger,capSales)
    moves.push(mode)
  }
  if(!M.valid(s))throw Error('Invalid outcome '+s.config.seed)
  return {won:s.phase==='won',reason:s.reason,...(grade?outcome(s,ledger.casualties):{score:score(s)}),commands,moves}
}
