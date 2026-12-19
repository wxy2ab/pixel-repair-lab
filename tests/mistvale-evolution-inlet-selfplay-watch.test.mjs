// All tests use temporary synthetic checkpoints. None starts a process.
import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdtempDisposableSync,mkdirSync,writeFileSync,readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {args,mode,checkpoint,status,transient,backoff} from '../scripts/mistvale-evolution-inlet-selfplay-watch.mjs'
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const fixture=t=>{
  const tmp=mkdtempDisposableSync(join(tmpdir(),'mistvale-selfplay-watch-'))
  t.after(()=>tmp.remove())
  const revision='a'.repeat(64),dir=join(tmp.path,'loop',revision)
  mkdirSync(dir,{recursive:true})
  const save=(name,x)=>writeFileSync(join(dir,name),typeof x==='string'?x:JSON.stringify(x))
  const plan={split:'search',revision,limit:2}
  return {dir,save,plan,page(j,chain){
    const m={i:j,terrain:hash(j),seats:[0,1]}
    const rows=m.seats.map(seat=>({i:j,terrain:m.terrain,seat}))
    const seal={j,chain,learned:0}
    mkdirSync(join(dir,'map-'+j))
    for(const [name,value] of Object.entries({ticket:{j,chain,m},rows,labels:[],model:{count:0}})){
      save('map-'+j+'/'+name+'.json',value)
      seal[name]=hash(value)
    }
    save('closed-'+j+'.json',seal)
    return hash(seal)
  }}
}
test('only the single fixed child and read-only or run switches are allowed',()=>{
  assert.deepEqual(args,['--import','./scripts/mistvale-evolution-input-cache.mjs',
    'scripts/mistvale-evolution-inlet-selfplay-loop.mjs','--follow'])
  assert.ok(Object.isFrozen(args))
  assert.equal(mode([]),'--status')
  assert.equal(mode(['--status']),'--status')
  assert.equal(mode(['--run']),'--run')
  for(const v of [['--resume'],['--run','x'],['--status','--run'],['--run=path']])assert.throws(()=>mode(v))
})
test('status leaves in-flight rows untouched and validates the exact committed prefix',t=>{
  const {dir,plan,page,save}=fixture(t)
  assert.equal(status(dir).state,'ready')
  assert.deepEqual(readdirSync(dir),[])
  save('plan.json',plan)
  const a=page(0,hash(plan))
  save('map-1.partial','partial')
  assert.deepEqual(checkpoint(dir),{closed:1,chain:a,complete:false})
  const b=page(1,a)
  assert.deepEqual(checkpoint(dir),{closed:2,chain:b,complete:false})
  assert.equal(readFileSync(join(dir,'map-1.partial'),'utf8'),'partial')
  save('summary.json',{chain:b})
  assert.equal(status(dir).state,'complete')
  save('summary.json',{chain:a})
  assert.throws(()=>status(dir),/Invalid summary/)
})
test('ticket, labels and updated weights stay bound to their closed map',t=>{
  for(const name of ['ticket','labels','model','early-summary']){
    const {dir,save,page,plan}=fixture(t)
    save('plan.json',plan)
    const chain=page(0,hash(plan))
    if(name==='early-summary')save('summary.json',{chain})
    else save('map-0/'+name+'.json',{changed:true})
    assert.throws(()=>checkpoint(dir))
  }
})
test('missing pages, wrong split, wrong revision, broken chain or rows block recovery',t=>{
  for(const issue of ['gap','split','revision','rows','chain','plan','badJSON','index']){
    const {dir,plan,page,save}=fixture(t)
    if(issue!=='plan')save('plan.json',plan)
    page(issue==='gap'?1:0,issue==='chain'?'0'.repeat(64):hash(plan))
    if(issue==='split')save('plan.json',{...plan,split:'dev'})
    if(issue==='revision')save('plan.json',{...plan,revision:'0'.repeat(64)})
    if(issue==='rows')save('map-0/rows.json',[])
    if(issue==='badJSON')save('closed-0.json','partial')
    if(issue==='index')save('closed-0.json',{...plan,j:1})
    assert.throws(()=>status(dir))
  }
})
test('stop and lock checks never remove a trainer or another supervisor lock',t=>{
  const {dir,save}=fixture(t),mine=JSON.stringify({pid:555,id:'old'})
  save('watch.lock',mine)
  assert.equal(status(dir).state,'watch-lock')
  assert.equal(status(dir,mine).state,'ready')
  assert.throws(()=>status(dir,'other'))
  save('trainer.pid','444')
  assert.equal(status(dir,mine).state,'trainer-lock')
  save('STOP','')
  assert.equal(status(dir,mine).state,'stopped')
  assert.equal(readFileSync(join(dir,'trainer.pid'),'utf8'),'444')
  assert.equal(readFileSync(join(dir,'watch.lock'),'utf8'),mine)
  save('trainer.pid','?')
  assert.throws(()=>status(dir))
})
test('recovery needs explicit transient system failure evidence',()=>{
  const err="Error: EBUSY: busy file\n  at run (file:///scripts/mistvale-evolution-inlet-selfplay-loop.mjs:50:2) {\n  code: 'EBUSY'\n}"
  const event={code:1,signal:null,err}
  assert.equal(transient(event),'EBUSY')
  for(const d of [{code:0},{code:130},{signal:'SIGTERM'},{err:''},{err:err+'\nAssertionError'},
    {err:err.replaceAll('EBUSY','ENOSPC')},{err:err.replaceAll('EBUSY','EACCES')},
    {err:err.replace("'EBUSY'","'ENOENT'")},{err:'Error: EBUSY: busy file'}])
    assert.equal(transient({...event,...d}),null)
  assert.equal(transient({spawnError:'EAGAIN'}),'EAGAIN')
  assert.equal(transient({spawnError:'EPERM'}),null)
})
test('increasing delays are bounded per checkpoint and per day',()=>{
  const now=100000000,chain='a'.repeat(64)
  const prior=[1,2,3].map(i=>({at:now-i*1000,chain:hash(i)}))
  assert.equal(backoff([],chain,now),120000)
  assert.equal(backoff(prior.slice(0,1),chain,now),600000)
  assert.equal(backoff(prior.slice(0,2),chain,now),1800000)
  assert.equal(backoff(prior,chain,now),null)
  assert.equal(backoff([{at:1,chain},{at:2,chain}],chain,now),null)
  assert.throws(()=>backoff([{at:now+1,chain}],chain,now))
  assert.throws(()=>backoff([{at:2,chain:'x'}],chain,now))
})
