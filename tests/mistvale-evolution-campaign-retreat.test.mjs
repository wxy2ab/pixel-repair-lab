import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {retreat} from '../scripts/mistvale-evolution-campaign-retreat.mjs'

const end={kind:'end'}
function board(t){
  const game=open({seed:135,size:3,races:[0,1],fog:'off'})
  t.after(()=>game.dispose())
  const {s}=game
  s.units=s.units.filter(u=>u.type==='leader')
  const lord=s.units.find(u=>!u.side)
  const add=(x,y,side=1,type='thornbow')=>Object.assign(M.spawn(s,{x,y,z:0,type,side}),{ffa:true})
  const foes=[add(11,13),add(12,12)]
  for(const u of foes)Object.assign(u,{acted:true,mp:0})
  return {game,s,lord,foes,add}
}

test('Early danger uses fresh enemy movement; strict waits for credible lethal overlap',t=>{
  const {game,lord}=board(t)
  const view=game.view(),copy=structuredClone(view)
  assert.equal(retreat(M,view,end,'strict'),null)
  const action=retreat(M,view,end,'early')
  assert.equal(action.kind,'move')
  assert.equal(action.id,lord.id)
  assert.deepEqual(view,copy)
  const embedded=runInNewContext('('+retreat.toString()+')')
  assert.deepEqual({...embedded(M,view,end,'early')},action)
  lord.hp=34
  const strict=retreat(M,game.view(),end,'strict')
  assert.ok(strict&&M.moves(game.view(),lord.id).some(p=>M.distance(p,strict)===0))
  assert.ok(game.act(strict))
  assert.equal(M.distance(lord,strict),0)
  assert.equal(M.recruitCells(game.view()).length,0)
})

test('Opportunity is restricted to this active leader before its action or the end of turn',t=>{
  const {game,add,lord}=board(t)
  const target=add(3,13,1,'infantry')
  const ally=add(2,12,0,'archer')
  lord.hp=34
  const v=game.view(),u=v.units.find(b=>b.id===lord.id)
  const attack={kind:'attack',id:lord.id,target:target.id,attack:0}
  assert.ok(M.preview(v,lord.id,target.id,0))
  assert.equal(retreat(M,v,attack,'early').kind,'move')
  const skill={kind:'skill',id:lord.id,skill:'rally',target:ally.id}
  assert.ok(M.skillPreview(v,lord.id,skill.skill,ally.id))
  assert.equal(retreat(M,v,skill,'early').kind,'move')
  for(const a of [null,{kind:'move',id:lord.id},{kind:'order',id:lord.id},
    {...attack,id:target.id},{...skill,id:target.id},{...attack,id:ally.id}])
    assert.equal(retreat(M,v,a,'early'),null)
  for(const style of [undefined,'off','late',true])assert.equal(retreat(M,v,end,style),null)
  for(const patch of [{side:1},{phase:'lost'}])
    assert.equal(retreat(M,{...v,...patch},end,'early'),null)
  for(const patch of [{hp:0},{mp:0},{acted:true},{guard:true}]){
    const blocked={...v,units:v.units.map(b=>b===u?{...u,...patch}:b)}
    assert.equal(retreat(M,blocked,end,'early'),null)
  }
})

test('Only early may preempt a recruit and only if it would seal the last route',t=>{
  const {game,add,lord,s}=board(t)
  lord.hp=34
  const [exit,...others]=M.recruitCells(s)
  const recruit={kind:'recruit',type:'archer',...exit}
  assert.equal(retreat(M,game.view(),recruit,'early'),null)
  for(const p of others)add(p.x,p.y,0,'archer')
  const v=game.view()
  assert.deepEqual(M.recruitCells(v),[exit])
  assert.equal(retreat(M,v,recruit,'strict'),null)
  assert.equal(retreat(M,v,{...recruit,...others[0]},'early'),null)
  const move=retreat(M,v,recruit,'early')
  assert.ok(move)
  const route=M.moves(v,lord.id).find(p=>!M.distance(move,p))
  assert.equal(M.distance(route.path[0],exit),0)
  const api=Object.create(M)
  api.moves=(...args)=>[...M.moves(...args),{...others[0],path:[others[0]],cost:1}]
  assert.equal(retreat(api,v,recruit,'early'),null)
  assert.ok(game.act(move))
})

test('Hidden threats, unseen transit, known damage and an unchanged attack envelope cannot justify leaving',t=>{
  const {game,lord,foes}=board(t)
  const v=game.view(),{w,h}=M.mapOf(v)
  const hide=p=>{
    const i=p.y*w+p.x
    v.fog=['0'.repeat(i)+'1'+'0'.repeat(w*h-i-1)]
  }
  const action=retreat(M,v,end,'early')
  const paths=M.moves(v,lord.id)
  const path=paths.find(p=>!M.distance(p,action))
  assert.ok(path.path.length>1)
  const api=Object.create(M)
  let calls=0
  api.moves=(live,id,avoidLoss)=>{
    assert.equal(live,v)
    assert.equal(id,lord.id)
    assert.equal(avoidLoss,false)
    calls++
    return [path]
  }
  for(const obj of [v,v.eco])Object.defineProperty(obj,'rng',{get(){throw Error('Private stream')}})
  hide(foes[0])
  assert.equal(retreat(api,v,end,'early'),null)
  for(const p of [path,path.path[0]]){
    hide(p)
    api.defensePreview=(s,u,q)=>{
      assert.ok(M.explored(s,q))
      return null
    }
    assert.equal(retreat(api,v,end,'early'),null)
  }
  v.fog=null
  api.defensePreview=(s,u,q)=>!M.distance(q,path.path[0])&&{damage:1}
  assert.equal(retreat(api,v,end,'early'),null)
  api.defensePreview=()=>null
  api.wildAt=(s,q)=>!M.distance(q,path)
  assert.equal(retreat(api,v,end,'early'),null)
  api.wildAt=()=>null
  const before=calls
  assert.deepEqual(retreat(api,v,end,'early'),action)
  assert.equal(calls,before+1)
  api.moves=()=>paths.filter(p=>!M.distance(p,{x:3,y:13,z:0}))
  assert.equal(retreat(api,v,end,'early'),null)
})
