// The chart component is shared with the previous version. Scope and
// reference labels are rewritten before appending direct play and calibration.
import {page} from './report-mistvale-v131.mjs'
import {dir} from './mistvale-v133-runtime.mjs'
import {src,sha,output} from './mistvale-parallel.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {evaluate} from './mistvale-v13-arena-metrics.mjs'
import assert from 'node:assert/strict'
const json=k=>JSON.parse(src(new URL(k+'.json',dir)))
const [a,b]=['final','prior'].map(k=>{
  const meta=json('test/'+k),text=src(new URL('test/'+k+'.jsonl',dir))
  assert.equal(sha(text),meta.sha)
  const data=text.trim().split('\n').map(JSON.parse)
  assert.deepEqual(meta.report,evaluate(data))
  for(const [name,n] of Object.entries({duel:2,three:3,four:4}))
    assert.deepEqual(meta.bySize[name],evaluate(data.filter(t=>t.config.sides===n)))
  return {meta,data}
})
assert.deepEqual(a.meta.paired,paired(a.data,b.data))
const audit=json('audit')
assert.equal(audit.heldOut,a.meta.sha)
const args={digest:audit.code,controller:'V13.1',split:'test',sha256:a.meta.sha}
const views={summary:{...args,report:a.meta.report}}
for(const [pool,report] of Object.entries(a.meta.bySize))views[pool]={...args,pool,count:a.meta.count,report}
const original=page(views,{current:a.meta.sha,split:'test',previous:{summary:b.meta.report,...b.meta.bySize},report:a.meta.paired})
const i=original.indexOf('<script>')
assert.ok(i>0)
const report=original.slice(0,i)+original.slice(i)
  .replaceAll('V13.1','V13.3').replaceAll('V13.0','V13.1')
  .replace('操作与交易各限一次的地图均为全迷雾，无法单独判断两项限制的影响。','每回合只能操作一次的地图也包含局部迷雾和无雾场景。')
  .replace('All 1/1 maps use full fog, so these effects cannot be separated.','The 1/1 group also includes clear and partial-fog games.')
const response=json('response/metrics').primary.all
const training=json('train/fit').metrics
const old=json('diagnosis/summary').groups.all
const constants=json('test/ablation').adaptiveAgainstConstant
function detail(direct,r,m,first,second,check){
  const el=k=>document.getElementById(k)
  const fmt=n=>n.toFixed(1)+'%'
  function draw(){
    const zh=document.documentElement.lang!=='en'
    const t=(a,b)=>zh?a:b
    el('headTitle').textContent=t('直接交手 · V13.3 对 V13.1','Head to head · V13.3 vs V13.1')
    el('how').textContent=t('另取 '+direct.all.maps+' 张新图，每局一个座位交给 V13.3，其余全部由 V13.1 指挥。每张图轮换全部座位。下列结果与上方对战 V12.4 的成绩独立。','On '+direct.all.maps+' other maps one V13.3 seat rotates against V13.1 on all remaining seats. These games are separate from the V12.4 panel.')
    const cards=Object.entries({all:t('全部','All'),duel:t('双人','Duels'),three:t('三方','Three sides'),four:t('四方','Four sides')})
    el('direct').innerHTML='<dl class="summary">'+cards.map(([key,label])=>{
      const v=direct[key],delta=(v.gapPP>0?'+':'')+v.gapPP.toFixed(1)
      return '<div><dt>'+label+' · '+v.wins+'/'+v.games+'</dt><dd><strong>'+fmt(v.rate)+'</strong><small>V13.1 '+fmt(v.matchedRate)+'</small><small>'+delta+t(' 个百分点',' pp')+'</small><small>'+t('超时 ','Timeouts ')+v.timeouts+'</small></dd></div>'
    }).join('')+'</dl>'
    const ci=direct.all.gapCI
    el('directNote').textContent=t('对方胜率按相同座位折算。总差值的 95% 区间为 ','The opponent rate matches the same seats. The overall 95% interval is ')+
      ci[0]+' ~ '+ci[1]+t(' 个百分点。区间若跨零，当前样本还不能确定哪一版更强。',' pp. An interval crossing zero does not establish superiority.')
    el('why').textContent=t('为什么多赚一次交换，最后却可能输掉整局','Why an early lead can disappear')
    el('trace').textContent=t('重放 V13.2 改动的 76 局，相对 V13.1，第一轮平均净伤害多 '+first.toFixed(2)+'，两轮累计变为 '+second.toFixed(2)+'。V13.3 重新估算对手未追击的可能性，训练时追踪两轮伤害和阵亡。','In 76 games changed by V13.2 the mean net damage advantage over V13.1 fell from +'+first.toFixed(2)+' after one cycle to '+second.toFixed(2)+' after two. V13.3 estimates whether opponents pursue a target and learns from damage and deaths over two cycles.')
    el('calibration').textContent=t('未追击包括换目标、没有靠近和原地停留。','Non-pursuit includes retargeting, failing to advance and waiting. ')+
      t('独立预测样本 ','Holdout predictions ')+r.n+t(' 次，概率的均方误差由 ','. Brier score fell from ')+r.constant.brier.toFixed(4)+' → '+r.model.brier.toFixed(4)+
      t('。两轮收益预测的均方根误差 ','. Two-cycle reward RMSE ')+m.original.rmse.toFixed(2)+' → '+m.adaptive.rmse.toFixed(2)+
      t('，固定概率重训为 ','. Retraining with a fixed probability scored ')+m.constantProbability.rmse.toFixed(2)+t('。','.')
    el('ablation').textContent=t('固定经营与出手规则，只改变概率处理方式并重新拟合站位权重。在对战 V12.4 的 '+check.games+' 局中，动态概率赢了 '+check.wins+' 局，固定概率赢了 '+check.previousWins+' 局。动态方案多赢 '+check.gained+' 局，同时丢掉 '+check.lost+' 局。','With the same strategic policy and refitted coefficients across '+check.games+' games against V12.4, the adaptive probability model won '+check.wins+' versus '+check.previousWins+' with a fixed probability. It gained '+check.gained+' wins and lost '+check.lost+'.')
  }
  el('language').addEventListener('click',draw)
  draw()
}
const panel='<div class="line"><h2 id="headTitle"></h2></div><section class="panel"><p id="how"></p><div id="direct"></div><p class="note" id="directNote"></p></section>'+
  '<div class="line"><h2 id="why"></h2></div><section class="panel"><p id="trace"></p><p id="calibration"></p><p class="note" id="ablation"></p></section>'
assert.ok(report.includes('</main>')&&report.includes('V13.3 × V12.4'))
const params=[audit.direct,response,training,old.one.delta.exchange,old.two.delta.exchange,constants]
const html=report.replace('</main>',panel+'</main>').replace('</body>',()=>'<script>('+detail.toString().replaceAll('\r\n','\n')+')(...'+JSON.stringify(params)+')</script>\n</body>')
output(new URL('../release/Mistvale-V13.3.html',import.meta.url),html)
console.log('Mistvale-V13.3.html',sha(html))
