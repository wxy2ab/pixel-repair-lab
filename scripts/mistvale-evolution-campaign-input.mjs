// The campaign starts from the verified losses of one frozen training league.
// Never enumerate its directory or read later attempts to decide membership.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {hardBank} from './mistvale-evolution-reactive-hard.mjs'
import {fingerprint,label,location} from './mistvale-evolution-reactive-source.mjs'
import {inspectGame} from './mistvale-evolution-reactive-league.mjs'
import {nextGenome} from './mistvale-evolution-reactive-macros.mjs'

const dir=join(location,'league')
const archive='541465834d1b4b8574011d02c1a2721bc0bc66bec33da0fc06595e465ccbecf6'

export function campaignInput({worker=false}={}){
  const bank=hardBank({worker})
  const cfg=read(join(dir,'config.json')),book=read(join(dir,'until-8.json'))
  assert.equal(digest(book),archive,'Changed training league summary')
  assert.equal(book.until,8)
  assert.equal(book.key,digest(cfg),'Changed training league configuration')
  assert.equal(cfg.base,fingerprint())
  assert.equal(cfg.source,version(['macros','league','hard','play','fit']
    .map(n=>'mistvale-evolution-reactive-'+n+'.mjs')))
  assert.equal(cfg.input,bank.hash)
  assert.deepEqual(cfg.tasks,bank.tasks)
  assert.deepEqual(book.games.map(g=>g.id),bank.tasks.map(label))
  const selected=new Map(),solved=[]
  for(const [i,{id,history}] of book.games.entries()){
    assert.ok(history.length&&history.length<=book.until)
    assert.ok(history.slice(0,-1).every(t=>!t.win))
    if(history.at(-1).win)solved.push(id)
    else{
      assert.equal(history.length,book.until)
      selected.set(id,i)
    }
  }
  assert.deepEqual(solved,book.solved)
  assert.equal(selected.size,20)
  const tasks=Array.from(selected.values(),i=>({...bank.tasks[i]}))
  const hash=digest({archive,input:bank.hash,tasks})

  function load({stage,i,origin}){
    const id=label({stage,i}),index=selected.get(id),task=bank.tasks[index]
    assert.ok(task&&stage===task.stage&&i===task.i&&origin===task.origin,
      'Task outside campaign training panel')
    const {row,pool}=bank.load(task),history=[]
    for(const [at,entry] of book.games[index].history.entries()){
      // All jobs of a generation were chosen together. Preserve the original
      // 23 positions, including the completed maps, but never consult the
      // current generation's results to reconstruct its proposal.
      const prefixes=book.games.map(g=>g.history.slice(0,at))
      const genome=nextGenome(prefixes,index)
      assert.deepEqual(entry.genome,genome,'Changed league proposal')
      const k=at+1,prev=history.at(-1)?.link??book.key
      const job={task,k,genome,prev}
      const {data,hash:link}=packed(join(dir,'games',id,k+'.json.gz'))
      assert.equal(link,digest([book.key,job,data]),'Broken league prefix '+id+'/'+k)
      assert.equal(link,entry.link,'Changed league terminal link')
      assert.deepEqual(data.genome,genome)
      const checked={...inspectGame(row,history,data),link}
      assert.deepEqual(checked,entry,'Changed league metrics '+id+'/'+k)
      assert.equal(checked.win,false)
      history.push(checked)
    }
    return {row,pool,history}
  }
  return {tasks,hash,load}
}
