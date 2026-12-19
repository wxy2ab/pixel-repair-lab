import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'

const base='training/mistvale/evolution/'
const root=join(base,'inlet-harbor-run')
function archive(name,key){
  const dir=join(base,name,key),plan=get(dir,'plan'),rows=get(dir,'rows'),summary=get(dir,'summary')
  assert.deepEqual([digest(plan),digest(rows),summary.key],[key,summary.hash,key])
  return {dir,plan,rows}
}
const main=archive('inlet-harbor-run','f7a3e6cb542ed4d991835ebc245e62e7828cc5528e85410c59a8df5857599119')
const reduced=archive('inlet-harbor-shelter','b62e35bb4b75af09fe5370969f12d635f64bd8eba0bf468caac31ffb53a8929e')
const parent='b099869d62ba98fbe3e2b254e38195374271059443bffc87e019f0c1815163e0'
const result=[['批次','图','席','模式','雾','原局胜','首杀接管回合','原局后续攻击','原局后续号角',
  '整段接管胜','首次分歧序号','原动作','新动作','整段接管后续攻击','整段接管后续号角','策略移将次数','策略补移动次数','合成号角次数',
  '单步避险胜','单步介入序号','避险检查','对照哈希','整段接管哈希','单步避险哈希']]
const print=b=>b?[b.kind,b.order,b.op,b.item,b.type,b.id,b.target,b.x,b.y].filter(k=>k!=null).join('/'):''
function match(dir,key,map,seat,arm,link,hash){
  const r=verified(dir,key,map,seat,arm)
  assert.deepEqual([r.link,r.one.data.hash,r.one.data.repairs],[link,hash,[]])
  return r.one
}
for(const r of main.rows){
  const {i,seat,index}=r
  const {map,ref}=main.plan.tasks.find(t=>t.map.i===i&&t.seat===seat)
  const old=match(join(base,'inlet/resume',parent,String(index),ref),ref,map,seat,'prior',r.control,r.prior.hash)
  const one=match(main.dir,digest(main.plan),map,seat,'harbor',r.link,r.now.hash)
  const quiet=reduced.rows.find(t=>t.i===i&&t.seat===seat)
  assert.equal(!!quiet,!!r.trigger)
  if(quiet){
    const alt=match(reduced.dir,digest(reduced.plan),map,seat,'shelter',quiet.link,quiet.now.hash)
    assert.deepEqual(quiet.prior,r.prior)
    assert.deepEqual(quiet.trigger,r.trigger)
    assert.deepEqual(alt.data.trace.slice(0,quiet.common),old.data.trace.slice(0,quiet.common))
    if(quiet.changed){
      const n=quiet.common
      assert.deepEqual([old.data.trace[n][2].kind,alt.data.trace[n][2].kind],['end','move'])
      assert.deepEqual(alt.data.trace[n+1],old.data.trace[n])
    }
  }
  const post=o=>{
    if(!r.trigger)return ['','']
    const actions=o.data.trace.slice(r.trigger.offset).filter(([k])=>k===seat).map(t=>t[2])
    return [actions.filter(b=>b.kind==='attack').length,actions.filter(b=>b.kind==='use'&&b.item==='skyhorn').length]
  }
  const crafted=one.orders[seat].filter(t=>t.stage==='command/harbor'&&t.action.op==='craft'&&t.action.type==='skyhorn').length
  result.push([index,i,seat,r.mode,r.fog,+r.prior.win,r.trigger?.value.round??'',...post(old),+r.now.win,r.diverged?.ordinal??'',
    print(r.diverged?.prior),print(r.diverged?.now),...post(one),r.reasons.divert??0,r.doses,crafted,quiet?+quiet.now.win:'',
    quiet?.diverged?.ordinal??'',quiet?.decision.map(t=>t.value.reason).join('/')??'',r.prior.hash,r.now.hash,quiet?.now.hash??''])
}
const data='\ufeff'+result.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n'
const file=join(root,'pairs.csv')
if(existsSync(file))assert.equal(readFileSync(file,'utf8'),data)
else writeFileSync(file,data,{encoding:'utf8',flag:'wx'})
console.log(result.slice(1).map(t=>t.slice(0,-3).join(' ')).join('\n'))
