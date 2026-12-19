import assert from 'node:assert/strict'
import {test} from 'node:test'
import {reserve,pair} from '../scripts/mistvale-evolution-toll-hard-raid.mjs'
import {stay,bind} from '../scripts/mistvale-evolution-toll-hard-column.mjs'
import {raw} from '../scripts/mistvale-evolution-toll-hard-quarry.mjs'
import {target} from '../scripts/mistvale-evolution-truce-hard-wing.mjs'
test('banking protects our own actions, stock and points without mutating the board',()=>{
 const v={bag:{tailwind:5,potion:1},commands:[{points:4,used:false},{points:5,used:false}],
   units:[{id:1,mp:9,side:0},{id:2,mp:6,side:0},{id:3,mp:5,side:1}]}
 const before=structuredClone(v),s=stay(v,new Set([1,3]))
 assert.deepEqual(s.bag,{potion:1})
 assert.equal(s.commands[0].used,true)
 assert.equal(s.commands[1].used,false)
 assert.deepEqual(s.units,[{id:1,mp:0,side:0,acted:true},...v.units.slice(1)])
 assert.deepEqual(v,before)
 assert.equal(reserve(v).commands[0].points,4)
})
test('a shooter\'s bond must be legal, stronger and available this turn',()=>{
 const actor={id:23,hero:{bondRound:4}}
 const c={line:[actor],range:new Map([[actor,{attacks:[{damage:12,strikes:2,reach:1}]}]])}
 const M={heroBonds:()=>[
   {type:'unavailable',reason:'locked',attacks:[{damage:30,strikes:2,reach:4}]},
   {type:'long',branch:0,attacks:[{damage:11,strikes:2,reach:3}]}]}
 assert.equal(bind(M,{round:4},c),undefined)
 assert.deepEqual(bind(M,{round:5},c),{kind:'bond',id:23,type:'long',branch:0})
 actor.acted=true
 assert.equal(bind(M,{round:5},c),undefined)
})
test('fixed stages use relative intervals and do not encode target identifiers',()=>{
 const t=pair([6,16,7,-1,1,10,9],1,'x','a')
 assert.deepEqual([t.start,t.spec.hold,t.spec.stage,t.spec.main,t.spec.width],[6,10,4,9,7])
 const M={distance:(a,b)=>Math.abs(a.x-b.x)}
 const c={chief:{x:15},ranked:[{side:4,goal:{x:20}},{side:6,goal:{x:1}}]}
 assert.equal(target(M,c,'far').side,6)
 c.ranked[0].goal.x=50
 assert.equal(target(M,c,'far',6).side,6)
 assert.equal(target(M,c,'far').side,4)
})
test('sanctum purchases can use one trade slot for two missing wood and check the quote',()=>{
 const state={eco:{sites:[{side:0,type:'sanctum',level:2}]}}
 const M={townBlocked:()=>false,ecoStock:()=>({wood:4,crystal:3}),economy:{quote:()=>true}}
 assert.deepEqual(raw(M,state,{}),{kind:'economy',op:'buy',type:'wood',amount:3})
 M.economy.quote=()=>null
 assert.equal(raw(M,state,{}),undefined)
 M.economy.quote=()=>{throw Error('blocked order must not be quoted')}
 M.townBlocked=()=>true
 assert.equal(raw(M,state,{}),undefined)
})
