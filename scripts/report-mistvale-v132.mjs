// The chart component is shared with the previous version. Scope and
// reference labels are rewritten before appending the independent drills.
import {page} from './report-mistvale-v131.mjs'
import {dir} from './mistvale-v132-runtime.mjs'
import {src,sha,output} from './mistvale-parallel.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {evaluate} from './mistvale-v13-arena-metrics.mjs'
import assert from 'node:assert/strict'
const json=k=>JSON.parse(src(new URL(k+'.json',dir)))
const [a,b]=['final','prior'].map(k=>{
  const meta=json('confirm/'+k),text=src(new URL('confirm/'+k+'.jsonl',dir))
  assert.equal(sha(text),meta.sha)
  const data=text.trim().split('\n').map(JSON.parse)
  assert.deepEqual(meta.report,evaluate(data))
  for(const [name,n] of Object.entries({duel:2,three:3,four:4}))
    assert.deepEqual(meta.bySize[name],evaluate(data.filter(t=>t.config.sides===n)))
  return {meta,data}
})
assert.deepEqual(a.meta.paired,paired(a.data,b.data))
const audit=json('audit')
assert.equal(audit.heldOut.sha,a.meta.sha)
const args={digest:audit.code,controller:'V13.1',split:'test',sha256:a.meta.sha}
const views={summary:{...args,report:a.meta.report}}
for(const [pool,report] of Object.entries(a.meta.bySize))views[pool]={...args,pool,count:a.meta.count,report}
const original=page(views,{current:a.meta.sha,split:'test',previous:{summary:b.meta.report,...b.meta.bySize},report:a.meta.paired})
const i=original.indexOf('<script>')
assert.ok(i>0)
const report=original.slice(0,i)+original.slice(i)
  .replaceAll('V13.1','V13.2').replaceAll('V13.0','V13.1')
  .replace('操作与交易各限一次的地图均为全迷雾，无法单独判断两项限制的影响。','每回合只能操作一次的地图也包含局部迷雾和无雾场景。')
  .replace('All 1/1 maps use full fog, so these effects cannot be separated.','The 1/1 group also includes clear and partial-fog games.')
const sets=['','other-'].map(p=>json('drills/'+p+'summary').all)
function detail(sets,interventions,total){
  const title=document.getElementById('drillTitle'),zone=document.getElementById('drillZone')
  function draw(){
    const zh=document.documentElement.lang!=='en'
    const t=(a,b)=>zh?a:b
    document.getElementById('intervention').textContent=t(
      '全部 '+total+' 局中，有 '+interventions+' 局增加了预先布阵。V13.2 沿用 V13.1 原定的攻击和射击点，只在无雾局部接敌时考虑额外走位。下方小图试验独立计算。',
      'V13.2 added setup moves in '+interventions+' of '+total+' games. It retained V13.1 firing orders and considered extra moves only in local encounters without fog. The drills below are measured separately.')
    title.textContent=t('伏击测试 · 下一次交锋','Ambush trials · Next exchange')
    const key=t('比原地等待多保留的净生命值','Net HP compared with holding')
    zone.innerHTML=sets.map((s,i)=>{
      const group=i?t('改变出手顺序和攻击偏好','Different attack order and priorities'):t('初始对手','Original opponent')
      return '<div class="line"><b>'+group+' · '+s.hold.maps+t(' 张图',' maps')+'</b><small>'+key+'</small></div>'+
        '<dl class="summary">'+Object.entries({greedy:t('单人走位','Single move'),beam:t('双人协同','Two-unit beam'),response:t('推演回击','Reply search')}).map(([id,name])=>{
          const v=s[id],sign=v.deltaHP>0?'+':''
          return '<div><dt>'+name+'</dt><dd><strong class="'+(v.deltaHP>0?'high':'low')+'">'+sign+v.deltaHP.toFixed(2)+'</strong>'+
            '<small>'+t('改善 '+v.better+' · 变差 '+v.worse,v.better+' better · '+v.worse+' worse')+'</small></dd></div>'
        }).join('')+'</dl>'
    }).join('')+'<p class="note" style="margin-top:16px">'+t(
      '独立局部测试，每种布阵在同一张图用 6 组相同的随机种子实战。计算敌方行动和己方还击后双方剩余生命的差值。这里的对手为固定战术脚本，结果不计入上方胜率。',
      'Separate scenarios against scripted tactics. Each formation plays six common seeds per map. Net HP is friendly minus opposing health after their move and our reply. These trials are excluded from match win rates.')+'</p>'
  }
  document.getElementById('language').addEventListener('click',draw)
  draw()
}
const panel='<p id="intervention" class="note" style="margin-top:14px"></p><div class="line"><h2 id="drillTitle"></h2></div><section id="drillZone" class="panel"></section>'
assert.ok(report.includes('</main>')&&report.includes('V13.2 × V12.4'))
const html=report.replace('</main>',panel+'</main>').replace('</body>',()=>'<script>('+detail.toString().replaceAll('\r\n','\n')+')('+JSON.stringify(sets)+','+a.meta.changed+','+a.meta.games+')</script>\n</body>')
output(new URL('../release/Mistvale-V13.2.html',import.meta.url),html)
console.log('Mistvale-V13.2.html',sha(html))
