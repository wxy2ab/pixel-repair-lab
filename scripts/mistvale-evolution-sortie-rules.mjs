// Rules describe events on the public board. No fixed turn, seat, map ID,
// previous result or simulator state is an input to the playing policy.
import assert from 'node:assert/strict'

export const triggers=Object.freeze(['squad','stock','deployed','supply','rush','advance'])
export const splits=Object.freeze(['all','limited','tight','duel','crowded','fog','fullFog','city','eliminate'])
export function validateSortie(p){
  assert.ok(p&&typeof p==='object'&&!Array.isArray(p))
  assert.deepEqual(Object.keys(p).sort(),['no','split','yes'])
  assert.ok(splits.includes(p.split))
  assert.ok([p.yes,p.no].every(t=>t===null||triggers.includes(t)))
  assert.notEqual(p.yes,p.no)
  if(p.split==='all')assert.equal(p.no,null)
  return p
}
export function sortieFrame(M,live){
  const s=M.v4Visible(live)
  if(!s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0))return null
  const {chief,line,ranked,foes,range,map}=M.v7Context(s)
  const sides=s.gold.length,caps=M.townLimits(s),rules=map.rules
  const flags={all:true,limited:!!caps.actions,tight:caps.actions===1,duel:sides===2,
    crowded:sides===4,fog:!!s.fog,fullFog:map.fog?.mode==='all',
    city:!!rules.city,eliminate:rules.victory==='eliminate'}
  const target=ranked.find(t=>t.goal),events={}
  if(!target||line.length<5||!M.economy.has(s,0,'academy')||
    foes.some(v=>M.distance(v,chief)<=range.get(v).reach+range.get(v).mp+2))return {flags,events}
  const ready=line.filter(u=>!u.guard&&!u.acted&&u.mp>0&&range.get(u).reach>=2)
  if(!ready.length)return {flags,events}
  const funds=M.v11Orders.funds(s),supply=M.economy.has(s,0,'sanctum',1,3)
  const steps=Math.min(...ready.map(u=>
    (M.distance(u,target.goal)-range.get(u).reach)/Math.max(1,u.mp)))
  const distance=Math.min(...(foes.length?foes:map.spawns.filter(u=>u.side&&u.type==='leader'))
    .map(u=>M.distance(chief,u)))
  if(line.length<=7&&distance>=15&&ready.some(u=>u.hp>=range.get(u).hp*.75))
    events.advance='rally'
  if(line.length>=7&&ready.length>=2)events.squad='rally'
  if(funds>=110)events.stock='rally'
  if(steps<=2.5&&ready.length>=2)events.deployed='rally'
  if(supply&&funds>=80)events.supply='rally'
  if(supply&&funds>=135)events.rush='rush'
  return {flags,events,funds,army:line.length,ready:ready.length,steps,distance}
}
export function choiceAt(frame,p){
  if(!frame)return null
  const event=frame.flags[p.split]?p.yes:p.no
  return event?frame.events[event]??null:null
}
export function chooseSortie(M,live,p){
  return choiceAt(sortieFrame(M,live),p)
}
export function chooseSource(){
  return 'function(M,live,p){return ('+choiceAt.toString()+')(('+sortieFrame.toString()+')(M,live),p)}'
}
