// Routing search pool for future training. Neither controller nor result
// files are consulted. training() only reads the pinned data synchronously.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {home as previous,sealed as prior,economy,distribution} from './mistvale-evolution-inlet-maps.mjs'

export const home=join(previous,'../inlet-training')
const parent='4ac2f9cbd5a0db474d96cf5010e94f81527889b962765626feed7cf18f34d8c4'
const bankKey='1033ece8b8b4ce777b9b4e234f23221523e3e25439a6a60f9d6b316d5f615c82'
const range=(n,k=0)=>Array.from({length:n},(_,j)=>k+j)
export const indices=Object.freeze(range(30,181))
const digest=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')
const read=(d,f)=>JSON.parse(readFileSync(join(d,f+'.json'),'utf8'))
function save(name,value,verify){
  const file=join(home,name+'.json')
  if(verify||existsSync(file))assert.equal(digest(read(home,name)),digest(value))
  else{
    mkdirSync(home,{recursive:true})
    writeFileSync(file,JSON.stringify(value)+'\n',{flag:'wx'})
  }
}

export function validate(maps,excluded,seeds=new Set()){
  const used=new Set(seeds),tiles=new Set(excluded)
  assert.equal(tiles.size,excluded.length)
  assert.equal(maps.length,1080)
  for(const [j,{index,i,config,terrain,players,seats}] of maps.entries()){
    assert.deepEqual([index,i,players],[indices[Math.floor(j/36)],36*index+j%36,2+j%3])
    assert.equal(config.sides,players)
    assert.equal(config.races.length,players)
    assert.equal(config.race,config.races[0])
    assert.equal(new Set(config.races).size,players)
    assert.deepEqual(seats,range(players))
    assert.ok(Number.isInteger(config.seed)&&config.seed>0&&config.seed<0x80000000)
    assert.ok(!used.has(config.seed),'Repeated seed')
    assert.match(terrain,/^[a-f0-9]{64}$/)
    assert.ok(!tiles.has(terrain),'Repeated terrain')
    used.add(config.seed)
    tiles.add(terrain)
  }
  for(const index of indices)for(const players of [2,3,4]){
    const group=maps.filter(m=>m.index===index&&m.players===players).map(m=>m.config)
    assert.equal(group.length,12)
    for(const seat of range(players))assert.deepEqual(group.map(c=>c.races[seat]).sort(),range(6).flatMap(n=>[n,n]))
    for(const [key,values] of Object.entries({mode:['war','city'],size:[3,4],victory:['leaders','eliminate'],
      fog:['off','partial','all'],richness:[1,2,3]}))
      for(const v of values)assert.equal(group.filter(c=>c[key]===v).length,12/values.length)
    const leaders=group.filter(c=>c.victory==='leaders')
    for(const fog of ['off','partial','all'])assert.equal(leaders.filter(c=>c.fog===fog).length,2)
    assert.equal(leaders.filter(c=>!c.townLimits?.actions).length,2)
    for(const kind of ['open','mixed','strict']){
      const subset=group.filter(c=>economy(c)===kind)
      assert.equal(subset.length,4)
      assert.equal(subset.filter(c=>c.victory==='leaders').length,2)
    }
    assert.deepEqual(group.filter(c=>economy(c)==='mixed').map(c=>c.townLimits.actions).sort(),[1,2,3,4])
  }
}
function receipt(manifest){
  const {maps}=manifest
  const open=maps.filter(m=>m.config.victory==='leaders'&&!m.config.townLimits?.actions)
  return {key:digest(manifest),openMaps:open.length,openSeats:open.reduce((s,m)=>s+m.players,0),maps:maps.length,seats:maps.reduce((s,m)=>s+m.players,0),
    terrain:digest(maps.map(m=>m.terrain)),seeds:digest(maps.map(m=>m.config.seed))}
}

export function training(){
  const proof=read(home,'verified'),bank=read(home,'manifest')
  assert.equal(proof.key,bankKey)
  assert.deepEqual(proof,receipt(bank))
  assert.deepEqual([bank.split,bank.rival,bank.parent,bank.indices,bank.count,proof.maps,proof.seats,proof.openMaps,proof.openSeats],
    ['search','v1312',parent,indices,30240,1080,3240,180,540])
  return {key:proof.key,maps:bank.maps}
}
export async function reserve({verify=false}={}){
  const {trainingBoards}=await import('./mistvale-evolution-routing-boards.mjs')
  const {environment,version}=await import('./mistvale-evolution-jobs.mjs')
  const {key,maps:dev}=prior(),before=read(previous,'manifest'),excluded=read(previous,'excluded')
  const engine=environment(),sampler=version(['mistvale-evolution-routing-boards.mjs','mistvale-evolution-rank-boards.mjs',
    'mistvale-v138-ffa.mjs','mistvale-v138-maps.mjs','mistvale-v13-auto-search.mjs'])
  assert.deepEqual([key,digest(before),digest(excluded),excluded.length,dev.length,engine,before.trainingThrough,before.riverThrough],
    [parent,parent,before.history,29376,864,before.engine,180,50])
  excluded.push(...dev.map(m=>m.terrain))
  excluded.sort()
  assert.equal(new Set(excluded).size,30240)
  const maps=[],inputs=[]
  for(const index of indices){
    const b=trainingBoards(index,{worker:true})
    inputs.push([index,b.hash])
    assert.equal(b.tasks.length,108)
    for(const [i,tasks] of Map.groupBy(b.tasks,t=>t.i)){
      const {row}=b.load(tasks[0])
      const {config,terrain,split,rival}=row
      assert.deepEqual([i,split,rival],[row.i,'search','v1312'])
      for(const t of tasks){
        assert.equal(t.players,config.sides)
        assert.deepEqual(b.load(t).row,{...row,seat:t.seat})
      }
      maps.push({index,i,config,terrain,players:config.sides,seats:tasks.map(t=>t.seat)})
    }
  }
  validate(maps,excluded,new Set(dev.map(t=>t.config.seed)))
  const counts=distribution(maps)
  const bank={schema:1,split:'search',rival:'v1312',parent,indices,count:excluded.length,
    history:digest(excluded),trainingThrough:210,riverThrough:before.riverThrough,
    distribution:digest(counts),engine,sampler,inputs,maps}
  const proof=receipt(bank)
  assert.equal(proof.key,bankKey)
  assert.deepEqual([proof.maps,proof.seats,proof.openMaps,proof.openSeats],[1080,3240,180,540])
  save('distribution',counts,verify)
  save('excluded',excluded,verify)
  save('manifest',bank,verify)
  save('verified',proof,verify)
  assert.deepEqual(training(),{key:proof.key,maps})
  console.log(JSON.stringify({...proof,excluded:excluded.length,verify}))
}
if(import.meta.main){
  assert.ok(process.argv.length===3&&['--reserve','--verify'].includes(process.argv[2]))
  await reserve({verify:process.argv[2]==='--verify'})
}
