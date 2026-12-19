import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {get,digest,alive} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from '../scripts/mistvale-evolution-inlet-grid-snap.mjs'
import {readTrial,load,describe,output} from '../scripts/mistvale-evolution-inlet-crown-delay-audit.mjs'
import {arms,controller,inspect} from '../scripts/mistvale-evolution-inlet-crown-delay-policy.mjs'
import {root,summarize} from '../scripts/mistvale-evolution-inlet-crown-delay.mjs'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual
const collecting=alive(root)&&!existsSync(join(root,'summary.json'))

test('Exploration, supplies, skills and the first native lord attack keep their original order',()=>{
  for(const arm of arms){
    const list=[{kind:'move',id:6,x:5,y:0},{kind:'economy',op:'craft',type:'elixir'},
      {kind:'use',item:'elixir',id:6},{kind:'skill',id:6,target:2},{kind:'attack',id:6,target:7,attack:0},
      {kind:'attack',id:6,target:2,attack:0},{kind:'end'}]
    const me={side:0,type:'leader',hp:20},lord={id:7,side:1,type:'leader',hp:10}
    const v={round:7,units:[me]}
    let count=0
    const M={v4Visible:q=>{count++;return q}}
    const driver=controller(arm)(M,{notify:assert.fail},()=>({next:()=>list.shift()}),assert.fail)(v)
    const expected=list.slice()
    for(const [j,a] of expected.entries()){
      if(j===4)v.units.push(lord)
      eq(driver.next(v),a)
      eq(count,j<4?0:1)
    }
  }
})
test('A real diversion abandons the interrupted command, rechecks at the destination and happens once',()=>{
  for(const blocked of [false,true]){
    const me={id:5,side:0,type:'leader',hp:20,x:10,mp:0},foe={id:8,x:2,y:0,hp:10,side:1},
      own={id:6,x:0,y:0,hp:12,side:0,mp:1}
    const v={round:9,units:[me,foe,own],side:0,config:{},gold:[1,0],phase:'playing'}
    const f={dealt:10,taken:0,loss:0,kill:1,score:20}
    const M={v4Visible:v=>v,stats:()=>({attacks:[{reach:1}],reach:1,mp:1}),
      moves:()=>[{x:1,y:0,z:0,cost:1,path:[{x:1,y:0,z:0}]}],formation:()=>null,
      distance:(u,t)=>Math.abs(u.x-t.x),v1311Exchange:s=>blocked&&s===v?null:f}
    const actions=[],marks=[]
    let turns=0
    const base=()=>{turns++;return {next:()=>({kind:'end'})}}
    const player=controller('direct')(M,{notify:t=>actions.push(t)},base,t=>marks.push(t))
    const driver=player(v)
    eq(driver.next(v),{kind:'move',id:6,x:1,y:0,z:0})
    own.x=1;own.mp=0
    if(!blocked)eq(driver.next(v),{kind:'attack',id:6,target:8,attack:0})
    eq(driver.next(v),{kind:'end'})
    eq([turns,actions.length,marks.length],[2,blocked?1:2,1])
    v.round++
    eq(player(v).next(v),{kind:'end'})
    eq([turns,marks.length],[3,1])
    assert.throws(()=>inspect(M,v,{kind:'move'},'direct'))
  }
})
test('Both 7332/0 experiments independently preserve the 253 commands and all three ordinary lord shots',{
  skip:collecting&&!existsSync(join(root,'7332','seat-0.json'))?'The first seat is not sealed yet':false
},()=>{
  const {setup:{jobs,key},completed}=load(true),row=completed[0],{map,j,group}=jobs[0]
  const ref=artifact(group,j,'base'),proof=get(join(root,'7332'),'proof')[0]
  eq([row.i,row.seat,row.base.win,row.base.rounds,row.base.losses],[7332,0,true,7,1])
  for(const arm of arms){
    eq([row.early[arm].win,row[arm].y.win,row[arm].reused],[false,true,false])
    const t=proof[arm].marks.at(-1)
    eq([t.start.offset,t.start.visible,t.offset,t.mark.visible,t.mark.reason],[205,false,217,1,'lord'])
    const {one}=readTrial(key,map,row,arm,ref,proof[arm])
    eq(one.data.trace.length,253)
    eq(one.data.trace,ref.one.data.trace)
    eq(one.data.trace.slice(205).filter(([,r,a])=>r===7&&a.kind==='attack'&&a.target===7).map(t=>t[2].id),[6,6,3])
  }
})
test('Every scheduled trial has a linked receipt, a legal cut or a complete unchanged-path certificate',{
  skip:collecting?'Waiting for the complete 48-seat SEARCH panel':false
},()=>{
  const {setup:{jobs,key},completed}=load()
  const summary=get(root,'summary')
  eq(key,'c3986e016a50b207f4ab9502ef5630ac7c4bec2a00a4762a930da0b783ea25c0')
  eq([completed.length,jobs.length,summary.stats],[48,24,summarize(completed)])
  let n=0
  for(const [i,{group,map,j}] of jobs.entries()){
    const ref=artifact(group,j,'base'),proof=get(join(root,''+map.i),'proof')
    for(const seat of map.seats)for(const arm of arms){
      const row=completed[i*2+seat],p=proof[seat][arm]
      const r=readTrial(key,map,row,arm,ref,p)
      eq(r.one.data.repairs,[])
      eq(!row[arm].diff,!p.cut)
      if(row[arm].reused)eq([p.cut,row[arm].link],[null,row.source])
      else if(!p.cut)eq([map.i,seat],[7332,0])
      for(const point of p.marks){
        if(point.mark.reason==='lord')eq(point.mark.choice,null)
      }
      n++
    }
  }
  eq(n,96)
})
test('Paired results use all seats, including repeated base games and new losses',{
  skip:collecting?'Waiting for the complete 48-seat SEARCH panel':false
},()=>{
  const {completed}=load(),rows=get(output,'records'),s=get(output,'summary')
  eq(digest(s),'f59afd27347763776087059d36f737e78697ea386e141bec06741f5d135c2084')
  eq(rows.filter(t=>!t.priorWin&&t.y.win).map(t=>[t.i,t.seat,t.arm]),[[7365,1,'direct'],[7377,1,'direct']])
  eq([digest(rows),rows.length,s.source],[s.records,96,digest(get(root,'summary'))])
  const stats=summarize(completed)
  for(const a of arms){
    const records=rows.filter(t=>t.arm===a)
    eq(describe(records),s.stats[a])
    const z=stats[a]
    eq(z.wins,stats.base+z.saved-z.lost)
    eq(z.wins,z.early+z.savedVsEarly-z.lostVsEarly)
    eq(records.filter(t=>t.launch).length,z.launched)
  }
})
