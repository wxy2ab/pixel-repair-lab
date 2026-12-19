// Retrospective effects on the first turn. Only after every pair is sealed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {setup} from './mistvale-evolution-pivot-care-data.mjs'
import {summarize} from './mistvale-evolution-pivot-care-report.mjs'

function follow(M,proof,record,data,control){
  const {choice,first}=record.trial.log.probe
  const intercept=data.events.find(t=>t.stage==='care-heal')
  const {heal}=choice
  const {row:{seat,config}}=proof
  const g=open(config)
  const unit=id=>g.s.units.find(u=>u.id===id&&u.hp>0)
  const hp=id=>unit(id)?.hp??0
  let before,after,ours,roundEnd,targetSeat,atNext
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    for(const [j,[k,r,a]] of data.trace.entries()){
      assert.deepEqual([k,r],[g.side,g.s.round])
      if(j===intercept.offset){
        assert.deepEqual(a,heal)
        assert.equal(k,seat)
        assert.equal(r,first.round)
        const s=M.v4Visible(g.view())
        assert.ok(M.skillTargets(s,heal.id,heal.skill).includes(heal.target))
        before=hp(heal.target)
        assert.equal(before,choice.hp)
        assert.equal(unit(first.target).type,'leader')
        targetSeat=(g.side+unit(first.target).side)%config.sides
      }
      if(after!==undefined&&r!==first.round&&k===seat){
        atNext=hp(heal.target)
        break
      }
      if(after!==undefined&&!ours&&(k!==seat||a.kind==='end'||r!==first.round))
        ours={lord:hp(first.target),ally:hp(heal.target)}
      if(after!==undefined&&r!==first.round&&roundEnd===undefined)roundEnd=hp(first.target)
      assert.ok(g.act(a))
      if(j===intercept.offset)after=hp(heal.target)
    }
    assert.ok(after>before)
    ours??={lord:hp(first.target),ally:hp(heal.target)}
    roundEnd??=hp(first.target)
    const eliminated=t=>t.result.outAt[targetSeat]===first.round
    return {heal,round:first.round,target:first.target,targetSeat,before,after,actual:after-before,
      expected:choice.gain,atOwnEnd:ours,atNext:atNext??null,roundEnd,
      originalRemoved:eliminated(control),careRemoved:eliminated(data)}
  }finally{g.dispose()}
}
const sum=(items,f)=>items.reduce((n,t)=>n+Number(f(t)),0)
function byBatch(rows){
  return {triggered:rows.length,hp:sum(rows,r=>r.actual),originalRemoved:sum(rows,t=>t.originalRemoved),
    careRemoved:sum(rows,t=>t.careRemoved),duringOwnTurn:sum(rows,t=>!t.atOwnEnd.lord),
    reachedNext:sum(rows,t=>t.atNext!==null),aliveNext:sum(rows,t=>t.atNext>0),
    swing:rows.filter(t=>t.beforeWin!==t.afterWin).map(t=>t.id)}
}
export function effects(verify=false){
  const indices=[33,34,35,36],{dir}=summarize(indices,true),report=read(join(dir,'summary.json'))
  const M=runtime(),undo=installKnownForts(M),rows=[]
  try{
    for(const parent of report.parents){
      const {index,source,output}=parent,db=setup(index)
      for(const t of report.rows.filter(t=>t.index===index&&t.proof)){
        const {i,seat}=t
        const {game,src}=db.load(db.tasks.findIndex(q=>q.i===i&&q.seat===seat))
        const record=packed(join(dir,'..','..',source,'games',output,'traces',i+'-'+seat+'.json.gz'))
        assert.equal(t.proof.link,digest([record.request,record.trial]))
        const point=follow(M,src.proof,record,record.trial.data,game.data)
        rows.push({index,id:i+'/'+seat,beforeWin:t.before.win,afterWin:t.after.win,...point})
      }
    }
  }finally{undo()}
  const all=byBatch(rows),batches=indices.map(i=>({index:i,...byBatch(rows.filter(t=>t.index===i))}))
  const plan={source:version([import.meta.url,'mistvale-evolution-pivot-care-report.mjs']),report:digest(report)}
  write(dir,'effects',{plan,all,batches,rows},verify)
  const text=['# 四批训练的首次治疗与集火结果','',
    '沿用同一套冻结规则。下表只统计实际改变首令的席位。全席胜负、置信区间与各席位回退见 [完整比较](README.md)。','',
    '批次 | 触发席位 | 实际回复 HP | 原定领主当轮出局（原局 / 治疗） | 治疗后本方行动结束前已击倒 | 伤员活到下次本方行动 / 有下次行动 | 胜负改变的图 / 席位',
    '---|---:|---:|---:|---:|---:|---',
    ...[...batches,{index:'合计',...all}].map(t=>[t.index,t.triggered,t.hp,t.originalRemoved+' / '+t.careRemoved,t.duringOwnTurn,
      t.aliveNext+' / '+t.reachedNext,t.swing.join('、')||'无'].join(' | ')),'',
    '回复量取实际施法前后目标的生命差。原定领主当轮出局按该阵营的引擎出局轮次判断，也包括稍后其他阵营完成击杀的情况。若在重获行动前已经终局或己方出局，伤员存活率不计此席。','',
    '    node scripts/mistvale-evolution-pivot-care-effects.mjs --verify',''].join('\n')
  store(dir,'首轮治疗结果.md',text,verify)
  return {dir,all,batches}
}
if(import.meta.main)console.log(effects(process.argv.includes('--verify')))
