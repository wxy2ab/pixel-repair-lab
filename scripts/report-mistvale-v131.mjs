// Extend the existing offline arena page with an optional same-seat comparison.
// Both versions play independent games against V12.4 on the same maps.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {arenaDir,pools} from './mistvale-v131-maps.mjs'
import {page as dashboard} from './report-mistvale-v13.mjs'
import {output,rows,sha,src} from './mistvale-parallel.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {evaluate} from './mistvale-v13-arena-metrics.mjs'

const path=key=>new URL('test-'+key,arenaDir)
const json=key=>JSON.parse(src(path(key+'.json')))
const keys=['summary',...Object.keys(pools)]
function compare(report){
  const el=id=>document.getElementById(id)
  function paint(){
    const lang=document.documentElement.lang
    const t=(a,b)=>lang==='en'?b:a
    const selected=document.querySelector('#sides [aria-pressed="true"]').value
    const v=report[selected==='summary'?'all':selected]
    const sign=value=>(value>0?'+':'')+value.toFixed(1)
    const interval=v.gapCI?'95% ['+v.gapCI.map(sign).join(', ')+']':t('样本不足或无变异','Sparse or constant')
    el('priorHeading').textContent=t('同图换用 V13.0','Same games with V13.0')
    el('priorScope').textContent=t('各版本 '+v.games+' 局',v.games+' games per version')
    el('oldRate').textContent=t('V13.0 胜率','V13.0 win rate')
    el('oldValue').textContent=v.previousRate.toFixed(1)+'%'
    el('oldScore').textContent=t(v.previousWins+' 胜',v.previousWins+' wins')
    el('deltaName').textContent=t('新赢 / 丢掉的胜局','Wins gained / lost')
    el('deltaValue').textContent=v.gained+' / '+v.lost
    el('deltaKept').textContent=t('两版都赢 '+v.kept+' 局',v.kept+' won by both')
    el('gainName').textContent=t('V13.1 胜率变化 · 百分点','V13.1 change · pp')
    el('gainValue').textContent=sign(v.gapPP)
    el('gainValue').className=!v.gapCI?'':v.gapCI[0]>0?'high':v.gapCI[1]<0?'low':''
    el('gainCI').textContent=interval
    el('pairNote').textContent=t('两版在相同地图、种族和席位分别对战 V12.4。只在其中一版获胜的场次计为新赢或丢掉的胜局。区间按地图配对重采样。下表的超时数按 V13.0 → V13.1 排列。操作与交易各限一次的地图均为全迷雾，无法单独判断两项限制的影响。','Both versions face V12.4 on identical maps, factions and seats. Gains and losses count games won by only one version. Intervals use paired map resampling. Timeouts appear in V13.0 → V13.1 order. All 1/1 maps use full fog, so these effects cannot be separated.')
  }
  for(const id of ['sides','language'])el(id).addEventListener('click',paint)
  paint()
}
const baseline=`<div class="line"><h2 id="priorHeading"></h2><small id="priorScope"></small></div>
<section class="panel" aria-labelledby="priorHeading">
  <dl class="summary">
    <div><dt id="oldRate"></dt><dd><strong id="oldValue"></strong><small id="oldScore"></small></dd></div>
    <div><dt id="deltaName"></dt><dd><strong id="deltaValue"></strong><small id="deltaKept"></small></dd></div>
    <div><dt id="gainName"></dt><dd><strong id="gainValue"></strong><small id="gainCI"></small></dd></div>
  </dl>
</section>
<p id="pairNote" class="note" style="margin-top:8px"></p>`

export function page(panels,comparison){
  for(const key of keys)assert.equal(panels[key].controller,'V13.1')
  if(comparison?.previous){
    panels=structuredClone(panels)
    for(const key of keys)for(const [group,stats] of Object.entries(panels[key].report)){
      const old=comparison.previous[key][group]
      assert.equal(old.games,stats.games)
      stats.before=[old.wins,old.timeouts]
    }
  }
  const original=dashboard(panels),start=original.indexOf('<script>')
  assert.ok(start>0)
  // Replace visible labels inside the dashboard only. The game crest above
  // it is an arbitrary base64 stream and must remain byte-for-byte intact.
  let html=original.slice(0,start)+original.slice(start)
    .replaceAll('V13','V13.1')
    .replace('制作各限 1 次。','制作各限 1 次。部分地图也限制工程每回合推进 1 次。')
    .replace('training and crafting.','training and crafting. Some also allow only one project stage per turn.')
    .replace("size(v)+'</small></div>'",`size(v)+'</small>'+(v.before?
      '<small>V13.0 '+pct(100*v.before[0]/v.games)+' · '+t('超时 ','Timeouts ')+v.before[1]+' → '+v.timeouts+'</small>':'')+'</div>'`)
  if(!comparison)return html
  assert.equal(comparison.current,panels.summary.sha256)
  assert.equal(comparison.split,'test')
  for(const key of keys){
    const t=comparison.report[key==='summary'?'all':key],r=panels[key].report.all
    assert.equal(t.games,r.games)
    assert.equal(t.wins,r.wins)
    assert.equal(t.wins,t.kept+t.gained)
    assert.equal(t.previousWins,t.kept+t.lost)
    assert.equal(t.games,t.gained+t.lost+t.kept+t.neither)
  }
  const data=JSON.stringify(comparison.report).replaceAll('<','\\u003c')
  return html.replace('<p class="note" id="rule"></p>',s=>s+'\n'+baseline)
    .replace('</body>',()=>'<script>('+compare.toString().replaceAll('\r\n','\n')+')('+data+')</script>\n</body>')
}
function reference(summary){
  if(!existsSync(path('paired.json')))return
  const info=json('paired'),prior=JSON.parse(src(new URL('reference/test-summary.json',arenaDir)))
  assert.equal(prior.controller,'V13.0')
  assert.equal(prior.split,'test')
  assert.equal(prior.sha256,info.reference)
  const panel=(prefix,meta)=>{
    const records=Object.keys(pools).flatMap(k=>rows(new URL(prefix+'test-'+k+'.jsonl',arenaDir)))
    assert.equal(sha(records.map(t=>JSON.stringify(t)+'\n').join('')),meta.sha256)
    return records
  }
  const base=panel('reference/',prior)
  assert.deepEqual(info.report,paired(panel('',summary),base))
  const previous={summary:evaluate(base)}
  assert.deepEqual(previous.summary,prior.report)
  for(const [name,n] of Object.entries(pools))previous[name]=evaluate(base.filter(t=>t.config.sides===n))
  return {...info,previous}
}
if(import.meta.main){
  const [mode,...extra]=process.argv.slice(2)
  assert.ok(!extra.length&&['--write','--verify'].includes(mode))
  const panels=Object.fromEntries(keys.map(k=>[k,json(k)]))
  const html=page(panels,reference(panels.summary)),name='Mistvale-V13.1.html'
  output(new URL('../release/'+name,import.meta.url),html,mode)
  console.log(mode,name,sha(html))
}
