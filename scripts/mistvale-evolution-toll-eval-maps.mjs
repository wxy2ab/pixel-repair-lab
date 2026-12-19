// Reserve whole batches on the development prefix, before any starts.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {schedule,M} from './mistvale-v13-auto-search.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
const evo=join(root,'training/mistvale/evolution')
export const home=join(evo,'toll-eval')
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-v13-auto-search.mjs',
  'mistvale-evolution-rank-boards.mjs','mistvale-evolution-routing-boards.mjs'])
const previous='fb99ebefc81c972fa28a67040e3c21b5a2a38fa7824e11b470b2695093f7a325'
export const get=(dir,k)=>read(join(dir,k+'.json'))
export function indices(block=0){
  assert.ok(Number.isSafeInteger(block)&&block>=0&&14730+block*4<16384)
  return Array.from({length:4},(_,j)=>14727+block*4+j)
}
function historical(){
  const dir=join(evo,'ledger-eval/control'),plan=get(dir,'plan'),old=get(dir,'excluded')
  assert.equal(digest(plan),previous)
  assert.equal(plan.excluded,digest(old))
  assert.equal(old.length,12444)
  const river=get(join(evo,'river'),'config')
  const terrain=new Set([...old,...plan.maps.map(m=>m.terrain)])
  assert.equal(terrain.size,12516)
  for(let k=38;k<=42;k++)for(const split of ['search','arena']){
    for(const {config} of schedule(river,k+8192,split)){
      assert.ok(config.seed>0&&config.seed<0x80000000)
      const g=open(config)
      try{terrain.add(digest(M.mapOf(g.view()).tiles))}finally{g.dispose()}
    }
  }
  for(let k=43;k<=64;k++){
    const b=trainingBoards(k)
    for(const t of b.tasks)if(!t.seat)terrain.add(b.load(t).row.terrain)
  }
  return [...terrain].sort()
}
export function validate(reserved,old,block=0){
  const keys=new Set(old),seeds=new Set(),batches=indices(block)
  assert.equal(keys.size,old.length)
  assert.equal(reserved.length,batches.length*36)
  for(const index of batches){
    const all=reserved.filter(m=>m.index===index)
    assert.deepEqual(all.map(t=>t.i),Array.from({length:36},(_,j)=>index*36+j))
    for(const players of [2,3,4]){
      const group=all.filter(t=>t.players===players)
      assert.equal(group.length,12)
      assert.equal(group.filter(t=>t.config.victory==='leaders').length,6)
      for(const m of group){
        const seed=m.config.seed
        assert.ok(seed>=0x80000000&&seed<0xc0000000&&!seeds.has(seed))
        assert.equal(m.config.sides,players)
        assert.deepEqual(m.seats,Array.from({length:players},(_,k)=>k))
        assert.ok(!keys.has(m.terrain),'Repeated terrain')
        keys.add(m.terrain)
        seeds.add(seed)
      }
    }
  }
}
export function manifest(block=0,{verify=true,rebuild=false}={}){
  const batches=indices(block),dir=join(home,'panel-'+block)
  let prior=previous,excluded
  if(block){
    const previous=manifest(block-1,{verify:true,rebuild})
    prior=previous.key
    excluded=[...previous.excluded,...previous.plan.reserved.map(t=>t.terrain)].sort()
  }else excluded=rebuild||!existsSync(join(dir,'excluded.json'))?historical():get(dir,'excluded')
  const reserved=[],groups=[]
  for(const index of batches){
    assert.ok(!existsSync(join(evo,'routing/dev/batch-'+index)),'Already allocated')
    const b=boards(index)
    groups.push({index,hash:b.hash})
    for(const [i,all] of Map.groupBy(b.tasks,t=>t.i)){
      const {row}=b.load(all[0]),{terrain,config}=row
      assert.equal(row.split,'dev')
      for(const t of all)assert.deepEqual(b.load(t).row,{...row,seat:t.seat})
      reserved.push({index,i,terrain,config,players:all[0].players,seats:all.map(t=>t.seat)})
    }
  }
  validate(reserved,excluded,block)
  const plan={revision,prior,block,groups,reserved,excluded:digest(excluded),count:excluded.length,
    range:'Ledger panel through 14726 plus river 38..42 and routing training 43..64; reserve all maps, select all leaders.'}
  const key=digest(plan),maps=reserved.filter(t=>t.config.victory==='leaders')
  write(dir,'excluded',excluded,verify)
  write(dir,'panel',plan,verify)
  return {key,dir,plan,maps,excluded}
}
if(import.meta.main){
  const {key,maps,excluded}=manifest(0,{verify:process.argv.includes('--verify'),rebuild:true})
  console.log(JSON.stringify({key,maps:maps.length,excluded:excluded.length}))
}
