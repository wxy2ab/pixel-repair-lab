import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const dir=fileURLToPath(new URL('../training/mistvale/evolution/inlet-stranded/',import.meta.url))
const original='8554540788f778f667345e862d9150708ae6445832d3f17c900c2a7ed8ba070e'
const experiments={assault:'ada14d876a3e3868357a8add2cc44c027e4ae7e72cd8b39bfed4667b7a0dec29',split:'d2f601506f092694dcdae6ae7110d5bd2647cb77276fb27f41b4d719666cdb43'}
const hash=t=>createHash('sha256').update(t).digest('hex')
const digest=t=>hash(JSON.stringify(t))
const get=(folder,k)=>JSON.parse(readFileSync(join(folder,k+'.json')))
function write(name,body,verify){
  const file=join(dir,name)
  if(!verify&&!existsSync(file))writeFileSync(file,body,{flag:'wx'})
  assert.equal(readFileSync(file,'utf8'),body)
  return hash(body)
}
const table=a=>'\ufeff'+a.map(t=>t.join(',')).join('\r\n')+'\r\n'

const count=(rows,p)=>rows.filter(p).length
const final=r=>r.frames.at(-1)
const hp=f=>f.actual.hp>f.actual.strongestHP
const major=f=>hp(f)&&f.actual.own>=f.actual.strongest
const severe=f=>2*f.actual.hp<=f.actual.strongestHP
const physical=r=>r.hits.filter(t=>t.kind==='physical')
const touched=r=>r.frames.filter(t=>t.visible>0)
function summarize(rows){
 const sum=f=>rows.reduce((n,r)=>n+f(r),0)
 const shots=rows.flatMap(r=>r.hits),ranged=shots.filter(t=>t.kind==='physical')
 return {n:rows.length,raw:sum(r=>r.labels.length),exit:count(rows,r=>r.out!==null),lag:count(rows,r=>r.out!==null&&r.out<r.rounds),
  timeout:count(rows,r=>r.timeout),aliveAtTimeout:count(rows,r=>r.timeout&&r.out===null),
  early:count(rows,r=>r.out&&r.out<=10),myAttack:count(rows,r=>r.shots.length),enemyKills:count(rows,r=>r.kills.length),
  noAttack:count(rows,r=>!r.shots.length),
  firstTurnFatal:count(rows,r=>r.out&&r.hits[0]?.r===r.out),firstVolleyFatal:count(rows,r=>r.out&&r.hits[0]?.r===r.out&&r.hits.every(t=>t.k===r.hits[0].k)),
  neverHit:count(rows,r=>!r.hits.length),ranged:count(rows,r=>physical(r).length),noPhysicalCover:count(rows,r=>physical(r).length&&!physical(r).some(t=>t.protects.length)),
  multiple:count(rows,r=>new Set(r.hits.map(t=>t.k)).size>=2),
  hits:shots.length,physical:ranged.length,protected:count(ranged,t=>t.protects.length),
  magic:count(shots,t=>t.kind==='magic'),melee:count(shots,t=>t.kind==='melee'),
  everLead:count(rows,r=>touched(r).some(major)),hpLead:count(rows,r=>touched(r).some(hp)),lastLead:count(rows,r=>major(final(r))),
  severed:count(rows,r=>severe(final(r))),behind:count(rows,r=>final(r).actual.hp<final(r).actual.strongestHP),
  belowCount:count(rows,r=>final(r).actual.own<final(r).actual.strongest),
  leadThenSevere:count(rows,r=>touched(r).some(major)&&severe(final(r))),
  visibleThreat:count(rows,r=>final(r).close.length),visibleTarget:count(rows,r=>r.frames.some(t=>t.targets.length)),
  winningHit:count(rows,r=>r.shots.some(t=>t.left<=12&&t.left>0)),executed:sum(r=>r.orders)}
}

function checkProof(){
  const proof={}
  for(const [part,key]of Object.entries(experiments)){
    const folder=join(dir,part,key),spec=get(folder,'plan'),rows=get(folder,'rows'),summary=get(folder,'summary')
    assert.deepEqual([digest(spec),spec.split,digest(rows)],[key,'search',summary.hash])
    for(const row of rows){
      const arm=row.arm??row.name
      if(arm==='base')continue
      const file=join(folder,'games','432012-0-'+arm+'.json.gz')
      const {one,receipt,link,request}=JSON.parse(gunzipSync(readFileSync(file)))
      assert.deepEqual([digest([request,one,receipt]),link,receipt.hash,one.data.hash,receipt.n,receipt.repairs,one.data.repairs],
        [row.link,row.link,row.result.hash,row.result.hash,one.data.trace.length,0,[]])
      if(part==='split'){
        assert.equal(row.common,166)
        assert.equal(row.prefix,digest(one.data.trace.slice(0,166)))
        assert.equal(receipt.n,173)
      }
    }
    proof[part]=summary
  }
  return proof
}
export function run(verify=false){
  const folder=join(dir,original),plan=get(folder,'plan'),prev=get(folder,'summary')
  assert.deepEqual([prev.key,digest(plan),plan.split],[original,original,'search'])
  const all=prev.index.flatMap(t=>{
    const rows=get(folder,t.name)
    assert.equal(digest(rows),t.hash)
    assert.equal(new Set(rows.map(t=>t.hash)).size,rows.length)
    return rows
  })
  const origin=all.filter(t=>t.arm==='base'),leaders=all.filter(t=>t.kind==='leaders')
  const groups={all,origin,leaders,baseLeaders:leaders.filter(t=>t.arm==='base'),
    early:leaders.filter(t=>t.out&&t.out<=10),remaining:leaders.filter(t=>!t.out||t.out>10),
    unrestricted:leaders.filter(t=>t.cell.includes('/open/')),fog:leaders.filter(t=>t.cell.includes('/all/')),
    elimination:all.filter(t=>t.kind==='eliminate')}
  const stats=Object.fromEntries(Object.entries(groups).map(([k,rows])=>[k,summarize(rows)]))
  assert.deepEqual([stats.all.n,stats.all.raw,stats.all.executed],[prev.n,prev.raw,prev.commands])
  const seats=[['图','席','场景','原始记录','独立轨迹','原版出局回合','原版终局回合','未出局的超时','首次受击同轮出局','打到敌将','击杀敌将','曾占优','末轮总生命不及或等于最强对手一半']]
  for(const rows of Map.groupBy(all,r=>r.i+'/'+r.seat).values()){
    const b=rows.find(t=>t.arm==='base'),s=summarize(rows)
    seats.push([b.i,b.seat,b.cell,s.raw,s.n,b.out??'存活',b.rounds,s.aliveAtTimeout,s.firstTurnFatal,s.myAttack,s.enemyKills,s.everLead,s.severed])
  }
  const details=[['图','席','首个方案','同轨迹名称','场景','实际出局','终局','超时','主将阵亡','末次行动轮','兵力','对手最多兵力','己方总生命','单一对手最高总生命','曾占优','可见常规威胁数','主将首次受击','受物理远射','其中可屏护','攻击敌将','击杀敌将','指令','轨迹哈希']]
  for(const t of all){
    const f=final(t),a=f.actual,shots=physical(t)
    details.push([t.i,t.seat,t.arm,t.labels.map(t=>t.arm).join('/'),t.cell,t.out??'存活',t.rounds,+t.timeout,t.dead?.r??'存活',f.r,
      a.own,a.strongest,a.hp,a.strongestHP,+touched(t).some(major),f.close.length,t.hits[0]?.r??'',shots.length,
      shots.filter(t=>t.protects.length).length,t.shots.length,t.kills.length,t.orders,t.hash])
  }
  const input={maps:plan.all.length,seats:plan.all.reduce((a,t)=>a+t.n,0),firstLost:plan.all.reduce((a,t)=>a+t.missing,0),remaining:origin.length}
  const summary={key:original,input,stats,proof:checkProof(),seatCSV:write('seats.csv',table(seats),verify),rowsCSV:write('trajectories.csv',table(details),verify)}
  write('summary.json',JSON.stringify(summary,null,2)+'\n',verify)
  console.log(input,stats.all.n,stats.all.executed,summary.proof)
}
if(import.meta.main)run(process.argv.includes('--verify'))
