// The same 69 original losses. Compare actual five-turn purchases and the
// end of the game. Reuse the existing ledger and keep all older witnesses.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {combine} from './mistvale-evolution-march-recover.mjs'
import {record,spending} from './mistvale-evolution-march-archive.mjs'
import {trials as first} from './mistvale-evolution-duty-first-games.mjs'
import {trials as tandem} from './mistvale-evolution-duty-tandem-games.mjs'
import {trials as single} from './mistvale-evolution-duty-supply-games.mjs'
import {trials as double} from './mistvale-evolution-duty-supply-tandem-games.mjs'
import {trials as early} from './mistvale-evolution-duty-precontact-games.mjs'
import {trials as wing} from './mistvale-evolution-duty-flank-games.mjs'

const source='ca65a90cfc119daa450964892c034dbd72530d0a84dcb758827e42084c881694'
const revision=version([import.meta.url,...['march-recover','march-archive','duty-supply-tandem-games',
  'duty-precontact-games','duty-trial'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function compareLine(one,two){
  const order=two.events.find(e=>e.stage==='tandemRear')
  if(!order)assert.deepEqual(two.trace,one.trace)
  else assert.deepEqual(two.trace.slice(0,order.offset),one.trace.slice(0,order.offset))
  return !!order
}
export function publish(verify=false){
  const {key,...prior}=read(join(home,'recovery',source,'summary.json'))
  assert.equal(key,source)
  assert.equal(digest(prior),source)
  const book={},refs={},extra=[]
  const arms={first,tandem,flank:wing,precontact:early,supply:single,'supply-first':single,
    'supply-tandem':double,'supply-flank':single}
  const parent=first.readTrial('hard','first')
  assert.deepEqual(parent.jobs.map(t=>t.id),prior.ids)
  for(const [mode,trials] of Object.entries(arms)){
    const db=trials.readTrial('hard',mode)
    assert.deepEqual(db.plan.tasks,parent.plan.tasks)
    refs[mode]=digest(db.summary)
    if(prior.receipts[mode])assert.deepEqual(db.summary,prior.receipts[mode])
    book[mode]=db.jobs.map(job=>{
      const {data,row}=trials.unpack(job)
      assert.deepEqual(row,db.rows[job.j])
      assert.deepEqual(row.results.control,parent.rows[job.j].results.control)
      if(!prior.receipts[mode]&&row.results.trial.win){
        const file=relative(root,job.file).replaceAll('\\','/')
        extra.push(record(job,mode,file,data,row.link,row.results.trial))
      }
      return {data,result:row.results.trial}
    })
  }
  const rows=parent.jobs.map(({id,base,proof},j)=>{
    const {seat,rival,config}=proof.row
    const origin=book.supply[j].data.events[0]
    const {round,from,to}=origin
    assert.equal(origin.stage,'supply')
    const games=[{mode:'control',result:parent.rows[j].results.control,
      orders:spending(base.trace,seat,round),pairs:0,second:0,events:[]}]
    for(const mode of Object.keys(arms)){
      const {data,result}=book[mode][j]
      const events=data.events.filter(e=>e.stage!=='supply')
      if(mode.startsWith('supply')){
        assert.deepEqual(data.events[0],origin)
        const a=book.supply[j].data.trace
        if(events.length)assert.deepEqual(data.trace.slice(0,events[0].offset),a.slice(0,events[0].offset))
        else assert.deepEqual(data.trace,a)
      }
      games.push({mode,result,orders:spending(data.trace,seat,round),
        pairs:events.filter(e=>e.stage==='guard').length,second:events.filter(e=>e.stage==='tandemGuard').length,
        events:events.map(e=>[e.round,e.stage,e.action.id,e.action.x??null,e.action.y??null,e.action.target??null])})
    }
    const baseline=compareLine(book.first[j].data,book.tandem[j].data)
    const changed=compareLine(book['supply-first'][j].data,book['supply-tandem'][j].data)
    return {id,seat,rival,players:config.races.length,round,from,to,baseline,changed,games}
  })
  const before=rows.filter(t=>t.baseline).length,after=rows.filter(t=>t.changed).length
  const stats=rows[0].games.map(({mode},i)=>{
    const games=rows.map(t=>t.games[i])
    const reference=mode==='supply-tandem'?'supply-first':'first'
    return {mode,reference,won:rows.filter(t=>t.games[i].result.win).map(t=>t.id),
      differences:rows.filter(t=>t.games[i].result.hash!==t.games.find(g=>g.mode===reference).result.hash).length,
      second:games.reduce((s,t)=>s+t.second,0)}
  })
  const result=combine(prior,extra)
  for(const t of result.best){
    const {data,link}=packed(join(root,t.file))
    assert.equal(t.link,link)
    assert.equal(t.result.hash,data.hash)
    assert.equal(data.result.winner,t.seat)
  }
  const body={source,revision,refs,ids:prior.ids,extra,before,after,stats,rows:digest(rows),...result}
  const hash=digest(body),folder=join(home,'recovery',hash)
  write(folder,'rows',rows,verify)
  write(folder,'summary',{key:hash,...body},verify)
  console.log(JSON.stringify({hash,before,after,stats,added:result.added,improved:result.improved,training:result.training}))
  return {folder,rows,body}
}
if(import.meta.main)publish(process.argv.includes('--verify'))
