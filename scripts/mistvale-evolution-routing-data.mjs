// Training-only input. Both frozen manifests contain all 128 maps, including
// the baseline wins and the maps where the shared policy never intervened.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {shared as dispatch} from './mistvale-evolution-reactive-format.mjs'

const root=new URL('../training/mistvale/evolution/reactive/',import.meta.url)
const transferHash='f940f8183fc6c2c9a2b2c34cebe3cf6eb0f86a788e5c62d18df184f48326941d'
const controlHash='25be4c663157a0573ed1946a82f5b2de26209c67f4d5ecb6d8920bfa6c38940f'
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const read=name=>JSON.parse(readFileSync(new URL(name+'.json',root)))
const packed=file=>JSON.parse(gunzipSync(readFileSync(file)))
const version=names=>digest(names.map(n=>readFileSync(
  new URL('./mistvale-evolution-reactive-'+n+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')))

function outcome(game,seat,players){
  const {trace,result,hash}=game
  const commands=Array(players).fill(0),check=createHash('sha256')
  for(const action of trace){
    assert.ok(Number.isSafeInteger(action[0])&&action[0]>=0&&action[0]<players)
    commands[action[0]]++
    check.update(JSON.stringify(action)+'\n')
  }
  assert.equal(check.digest('hex'),hash,'Changed full command trace')
  assert.deepEqual(commands,result.commands)
  assert.equal(result.losses.length,players)
  const rounds=result.rounds,losses=result.losses[seat]
  assert.ok(Number.isSafeInteger(rounds)&&rounds>0&&Number.isSafeInteger(losses)&&losses>=0)
  return {win:result.winner===seat,timeout:result.reason==='timeout',hash,rounds,losses,actions:trace.length}
}

// A transfer trajectory stores the first changed menu's position, but not
// its ballot. Recompute that ballot with fresh policy memory on the shared
// prefix. All later natural menus are off-policy and must not drive it.
export function sample(record,control,candidate,policy){
  const {stage,i,players,seat,at}=record
  assert.ok(stage===7&&Number.isSafeInteger(i)&&i>=0&&i<128)
  assert.ok([2,3,4].includes(players)&&Number.isSafeInteger(seat)&&seat>=0&&seat<players)
  const base=outcome(control,seat,players)
  assert.equal(control.win,base.win)
  assert.equal(record.base,base.win)
  assert.equal(record.baseTimeout,base.timeout)
  assert.equal(record.baseHash,base.hash)
  let first=-1,offset=-1,menu=null,last=-1
  const vote=dispatch(policy)
  for(const [j,m] of control.menus.entries()){
    const {kind,plans}=m
    assert.equal(m.choice,0,'Unexpected control ballot')
    assert.ok(kind.startsWith('edit-')&&plans.length>1&&plans[0].name==='keep')
    assert.ok(Number.isSafeInteger(m.offset)&&m.offset>=0&&m.offset>=last&&m.offset<control.trace.length)
    last=m.offset
    const [actor,round,action]=control.trace[m.offset]
    assert.equal(actor,seat)
    assert.equal(round,m.round)
    if(kind!=='edit-axis')assert.deepEqual(plans[0].plan.actions,[action])
    if(menu)continue
    const choice=vote(kind,plans)
    assert.ok(Number.isSafeInteger(choice)&&choice>=0&&plans[choice],'Invalid shared ballot')
    if(choice){
      first=j
      offset=m.offset
      menu={kind,plans,choice}
    }
  }
  assert.equal(first,at,'First changed ballot differs')
  let shared
  if(menu){
    assert.ok(candidate&&candidate.at===first,'Missing or misplaced shared trajectory')
    assert.ok(Number.isSafeInteger(candidate.changes)&&candidate.changes>0)
    assert.equal(candidate.combat,control.combat,'Different combat stream')
    assert.equal(candidate.terrain,control.terrain,'Different terrain')
    shared=outcome(candidate,seat,players)
    assert.deepEqual(candidate.trace.slice(0,offset),control.trace.slice(0,offset),'Different command prefix')
    const [actor,round,action]=candidate.trace[offset]
    assert.equal(actor,seat)
    assert.equal(round,control.menus[first].round)
    // Axis decisions set orders; their menu does not directly issue a command.
    if(menu.kind!=='edit-axis')assert.deepEqual(menu.plans[menu.choice].plan.actions,[action],'Wrong chosen action')
  }else{
    assert.equal(candidate,null,'Unexpected shared trajectory without a changed ballot')
    shared={...base}
  }
  assert.equal(record.candidate,shared.win)
  assert.equal(record.candidateHash,shared.hash)
  assert.equal(record.candidateTimeout,shared.timeout)
  assert.equal(record.changed,base.hash!==shared.hash)
  assert.equal(record.work,menu?shared.actions:0)
  assert.equal(record.changes,candidate?.changes??0)
  return {id:'7-'+i,group:'7',i,players,seat,menu,base,shared}
}

export function training(){
  const control=read('control/config'),book=read('control/summary')
  const transfer=read('transfer/config'),results=read('transfer/summary')
  const policy=read('public/policy')
  assert.equal(digest(book),controlHash,'Changed controls')
  assert.equal(digest(control),book.key)
  assert.equal(control.source,version(['control','play','transfer-input','hard','fit']))
  assert.equal(digest(results),transferHash,'Changed transfer summary')
  assert.equal(digest(transfer),results.key)
  assert.equal(transfer.source,version(['stats','transfer']))
  assert.equal(transfer.controls,controlHash)
  assert.equal(transfer.policy,digest(policy),'Wrong shared policy')
  for(const list of [control.tasks,book.games,results.games])assert.equal(list.length,128)
  const terrains=new Set()
  return control.tasks.map((task,i)=>{
    const record=results.games[i],id='7-'+i
    assert.ok(task.i===i&&task.stage===7&&record.i===i&&record.stage===7&&book.games[i].id===id)
    const {game,hash}=packed(new URL('control/games/'+id+'.json.gz',root))
    assert.equal(digest([book.key,task,game]),hash,'Changed control record')
    assert.equal(hash,book.games[i].hash)
    assert.equal(game.trace.length,book.games[i].actions)
    assert.ok(!terrains.has(game.terrain),'Repeated terrain')
    terrains.add(game.terrain)
    const file=new URL('transfer/games/'+id+'.json.gz',root)
    let candidate=null
    if(record.at>=0){
      const blob=packed(file)
      candidate=blob.data
      assert.equal(digest([results.key,task,candidate]),blob.hash,'Changed transfer record')
      assert.equal(blob.hash,record.hash)
    }else assert.ok(!existsSync(file),'Unexpected transfer archive')
    return sample(record,game,candidate,policy)
  })
}
