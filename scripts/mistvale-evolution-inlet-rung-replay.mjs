// One sealed SEARCH example. Re-apply the orders verbatim in the game engine.
// No AI rollouts, candidate selection from future games or live driver changes.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {constants,setPriority} from 'node:os'
import {home as inlet,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {save,sha} from './mistvale-evolution-inlet-harbor-pair-web.mjs'

export const folder=join(inlet,'..','inlet-rung-replay')
const page='Mistvale-468000.html'
const revision='499470035efaf1088963a5ac58fee25df14076761e6cc5ae8ee765ecb56c1575'
const pinned='47be5466c18ff250d9f3c28dd4989c97fcd7f93b8a25c21e65672131abd48714'
const eq=assert.deepEqual
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>o[k]!==undefined).map(k=>[k,o[k]]))
function snapshot(M,v){
  const s=M.v4Visible(v),map=M.mapOf(s),t=map.layers?.[0]??map
  const tiles=Array.from({length:t.h},(_,y)=>Array.from({length:t.w},(_,x)=>
    !s.fog||M.explored(s,{x,y,z:0})?t.tiles[y][x]:'?').join(''))
  const units=s.units.filter(u=>u.hp>0&&!u.guard&&!u.z&&!u.transport&&tiles[u.y]?.[u.x]!=='?').map(u=>{
    const r=M.stats(u)
    return {id:u.id,name:r.name.zh,x:u.x,y:u.y,hp:u.hp,side:+!!u.side,
      reach:r.reach,acted:!!u.acted,leader:u.type==='leader',tile:tiles[u.y][u.x]}
  })
  return {tiles,units}
}
function weapon(w){
  if(!w)return null
  return {name:w.name.zh,...pick(w,['damage','strikes','chance','crit','reach','guard','ground','counter','falloff','fort','power','evade','accuracy']),
    tactics:w.tactics?.map(t=>[t.label.zh,t.percent])??[]}
}
function forecast(M,v,a){
  const s=M.v4Visible(v),p=M.preview(s,a.id,a.target,a.attack)
  assert.ok(p)
  return {attack:weapon(p.attacker),counter:weapon(p.defender),distance:p.distance}
}
function observe(mask,g,seat,f){
  const v=g.view()
  v.config.seed=0
  eq([v.side,v.seat],[0,seat])
  return mask.wrap(s=>({next:()=>f(s)}))(v).next(v)
}
function walk({M,open,mask,decide},m,{data:d,marks}){
  const g=open(m.config)
  try{
    g.s.rng=g.s.rng>>>0
    eq([g.s.rng,digest(M.mapOf(g.view()).tiles),d.repairs,d.terrain],[d.combat,m.terrain,[],m.terrain])
    let orphan=false
    const shots=m.seats.map(()=>0)
    for(const [i,[seat,round,a]] of d.trace.entries()){
      eq([g.side,g.s.round],[seat,round])
      const prev=d.trace[i-1]
      if(!prev||prev[0]!==seat||prev[1]!==round)orphan=false
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true
        g.remnantTurns[seat]++
      }
      const mark=marks.get(i)
      if(mark){
        eq([orphan,a.kind],[false,'attack'])
        mark.shot=shots[seat]
        observe(mask,g,seat,v=>{
          mark.board=snapshot(M,v)
          mark.forecast=forecast(M,v,a)
          if(mark.prior)mark.event=decide(M,v,a)
        })
      }
      if(a.kind==='attack')shots[seat]++
      const events=g.act(a)
      assert.ok(events)
      if(mark){
        mark.strikes=events.filter(e=>(e.id===a.id||e.id===a.target)&&['strike','miss','death','revive','heal','promote'].includes(e.kind))
          .map(e=>pick(e,['kind','id','target','damage','hp','impact','chance']))
        mark.after=observe(mask,g,seat,v=>snapshot(M,v))
      }
    }
    eq(g.result(),d.result)
  }finally{g.dispose()}
}
export async function extract(){
  const root=join(inlet,'ladder-climb',revision),dir=join(root,'map-0')
  const seal=get(root,'closed-0'),p=get(root,'plan'),rows=get(dir,'rows')
  eq(digest(seal),pinned)
  eq([seal.j,seal.chain,p.split,p.revision],[0,digest(p),'search',revision])
  for(const k of ['rows','labels','model','ticket'])eq(seal[k],digest(get(dir,k)))
  const {read,initial}=await import('./mistvale-evolution-inlet-ladder-source.mjs')
  const {verified}=await import('./mistvale-evolution-cairn-arena.mjs')
  const {native}=await import('./mistvale-evolution-toll-eval-control.mjs')
  const {open}=await import('./mistvale-v138-ffa.mjs')
  const {installKnownForts}=await import('./mistvale-evolution-known-forts.mjs')
  const {protectedView}=await import('./mistvale-evolution-inlet-sight.mjs')
  const {terminal}=await import('./mistvale-evolution-fork-play.mjs')
  const {verifyPrefix}=await import('./mistvale-evolution-inlet-watchtower-trial.mjs')
  const {action,decide}=await import('./mistvale-evolution-inlet-watchtower-policy.mjs')
  const {improves}=await import('./mistvale-evolution-inlet-shoal-policy.mjs')
  const input=read(0,initial()),{m,ref,traces,source}=input
  eq([initial(),source,m.i,m.seats,m.players],[p.source,seal.source,468000,[0,1],2])
  const tapes=new Map(),pairs=[]
  function mark(q,offset,prior){
    if(!tapes.has(q.link))tapes.set(q.link,{data:q.one.data,marks:new Map()})
    const {marks}=tapes.get(q.link)
    if(!marks.has(offset))marks.set(offset,{prior})
    return marks.get(offset)
  }
  const seats=rows.map(r=>{
    const {seat,b}=r
    eq([r.i,b],[m.i,terminal(ref.one.data,seat)])
    const stages=[],path=[]
    let parent=ref,y=b
    function stage(trials,chosen,choices){
      const list=trials.map(({q,edit,arm,acceptedByRank=false})=>{
        const d=parent.one.data,z=q.one.data
        eq([q.receipt.repairs,z.terrain],[0,m.terrain])
        verifyPrefix(d,z,seat,edit,edit.action)
        const next=terminal(z,seat),accepted=chosen===q.link
        const item={arm,edit,accepted,ranked:acceptedByRank,better:improves(y,next),y:next,link:q.link,
          prefix:digest(d.trace.slice(0,edit.offset))}
        pairs.push({item,a:mark(parent,edit.offset,true),b:mark(q,edit.offset,false)})
        return item
      })
      const best=list.filter(x=>x.better).sort((a,b)=>a.y.rounds-b.y.rounds||a.y.losses-b.y.losses)[0]
      eq(best?.link??null,chosen)
      stages.push({choices,y,link:parent.link,list})
      if(best){
        path.push(best.edit)
        parent=trials.find(t=>t.q.link===chosen).q
        y=best.y
      }
    }
    stage(traces[seat].map(({t,q})=>{
      const e=input.rows[seat].events[t.ordinal]
      const shot=ref.one.data.trace.slice(0,t.offset).filter(([k,,a])=>k===seat&&a.kind==='attack').length
      return {q,arm:t.arm,edit:{shot,offset:t.offset,round:e.round,prior:e.prior,k:t.k,action:t.a}}
    }),r.start.link,null)
    eq([path[0],y],[r.start.edit,r.start.y])
    for(const s of r.steps){
      eq([parent.link,y],[s.link,s.y])
      const trials=s.trials.map(t=>{
        const q=verified(dir,seal.ticket,m,seat,t.arm)
        eq([q.link,terminal(q.one.data,seat),improves(y,t.y)],[t.link,t.y,t.better])
        return {q,edit:t.edit,arm:t.arm,acceptedByRank:t.ranked}
      })
      stage(trials,s.trials.find(t=>t.arm===s.accepted)?.link??null,s.choices)
    }
    eq([path,y,parent.link],[r.end.plan,r.end.y,r.end.link])
    return {seat,b,stages,end:y}
  })
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    for(const t of tapes.values())walk({M,open,mask,decide},m,t)
  }finally{mask.close();undo()}
  for(const {a,b,item} of pairs){
    const {shot,k,action:changed}=item.edit,e=a.event
    eq([a.shot,b.shot,action(e,k)],[shot,shot,changed])
    eq(a.board,b.board)
    item.before=a.board
    item.frames=[a,b].map((f,j)=>{
      const option=e.options[j?e.picks[k]:e.index]
      for(const id of [changed.id,option.target])assert.ok(a.board.units.some(u=>u.id===id))
      return {option,forecast:f.forecast,strikes:f.strikes,after:f.after}
    })
  }
  const commands=[...tapes.values()].reduce((n,t)=>n+t.data.trace.length,0)
  const accepted=pairs.filter(t=>t.item.accepted).length
  eq([seats.length,tapes.size,pairs.length,accepted],[2,13,12,5])
  return {map:m.i,revision,seal:pinned,source,terrain:m.terrain,tapes:tapes.size,commands,accepted,seats}
}
function render(d){
  const $=id=>document.getElementById(id)
  const terrain={'.':['草地','#c5d698'],r:['道路','#e9cf9b'],f:['森林','#71ad84'],h:['山丘','#d4b47c'],
    w:['水域','#73b7c4'],b:['桥梁','#c28e60'],k:['主堡','#beafb9'],c:['城墙','#bbc3bd'],
    v:['村庄','#f2d49a'],m:['山峰','#929da1'],'?':['未探索','#355658']}
  const glyph={f:'M-5 10V5h-6l5-7h-3l6-9 5 9h-3l5 7h-8 M7 9V4H4l4-7 4 7H8',h:'M-13 5Q-5-8 2 5M-2 1Q4-6 13 4',
    m:'M-13 7L-3-9 6 7ZM3 1L7-6 14 7H6 M-7-2L-4 0 -2-2 1-1',v:'M-11-1L0-9 11-1M-8-2V8H8V-2M-2 8V2H2V8',
    r:'M-12 2L-5-4 3-1 11-6M-12 7L-5 1 3 4 11-1',w:'M-12-3q3 4 8 0t8 0t8 0M-12 4q3 4 8 0t8 0t8 0',
    b:'M-7-10V10M7-10V10M-7-7H7M-7-2H7M-7 3H7M-7 8H7',c:'M-10 6V-5H10V6ZM-10 0H10M0-5V0M-5 0V6M5 0V6',
    k:'M-10 8V-8H-6V-4H-2V-8H2V-4H6V-8H10V8ZM-2 8V1H2V8'}
  const desc=u=>u.name+' #'+u.id
  const xy=u=>'('+u.x+', '+u.y+')'
  const tile=u=>terrain[u.tile][0]
  const unit=(b,id)=>b.units.find(u=>u.id===id)
  const winner=y=>y.win?'胜':y.timeout?'超时':'败'
  const outcome=y=>winner(y)+' · '+y.rounds+' 回合 · 损失 '+y.losses
  const signed=n=>n>0?'+'+n:n<0?'−'+Math.abs(n):'持平'
  const fmt=n=>n.toFixed(1)
  const pct=n=>n>0&&n<.0005?'<0.05%':n<1&&n>.9995?'>99.95%':fmt(n*100)+'%'
  const style=e=>e.k==='protect'?'保护':'交换'
  const sw=(c,n)=>'<span><i class="sw" style="background:'+c+'"></i>'+n+'</span>'
  const button=(attr,on,label)=>'<button type="button" '+attr+' aria-pressed="'+on+'">'+label+'</button>'
  const metric=(k,v)=>'<div class="metric"><span>'+k+'</span><b>'+v+'</b></div>'
  let seat=0,index=0,trial=0,phase=0,wide=false
  const current=()=>d.seats[seat].stages[index]
  const item=()=>current().list[trial]
  function select(i){
    index=i
    trial=Math.max(0,current().list.findIndex(t=>t.accepted))
    phase=0
    wide=false
    draw()
  }
  function board(){
    const t=item(),e=t.edit,b=phase?t.frames[phase-1].after:t.before
    const a=unit(t.before,e.prior.id),o=unit(t.before,e.prior.target),n=unit(t.before,e.action.target)
    const slots=new Map(b.units.map(u=>[xy(u),u])),plots=new Set()
    const W=b.tiles[0].length,H=b.tiles.length
    const x0=wide?0:Math.max(0,Math.min(W-11,Math.floor((Math.min(o.x,n.x,a.x)+Math.max(o.x,n.x,a.x))/2)-5))
    const y0=wide?0:Math.max(0,Math.min(H-7,Math.floor((Math.min(o.y,n.y,a.y)+Math.max(o.y,n.y,a.y))/2)-3))
    const nx=wide?W:Math.min(W,11),ny=wide?H:Math.min(H,7)
    const R=28,h=R*Math.sqrt(3),cx=x=>R+28+1.5*R*(x-x0),cy=(x,y)=>25+h*(.5+y-y0+.5*(x&1))
    const pts=Array.from({length:6},(_,i)=>[R*Math.cos(i*Math.PI/3),R*Math.sin(i*Math.PI/3)].join(',')).join(' ')
    const txt=(x,y,label,size=12,color='#c8dfd7')=>'<text x="'+x+'" y="'+y+'" fill="'+color+'" text-anchor="middle" font-size="'+size+'">'+label+'</text>'
    const wh=[cx(x0+nx-1)+R+10,cy(1,y0+ny-1)+R+12]
    let cells='',people='',labels=''
    for(let y=y0;y<y0+ny;y++){
      labels+=txt(14,cy(0,y)+4,y)
      for(let x=x0;x<x0+nx;x++){
        const code=b.tiles[y][x],u=slots.get(xy({x,y})),X=cx(x),Y=cy(x,y),at=' transform="translate('+X+' '+Y+')"'
        plots.add(code)
        if(y===y0)labels+=txt(X,17,x)
        cells+='<g data-cell="'+x+','+y+'"'+at+'><polygon points="'+pts+'" fill="'+terrain[code][1]+'" stroke="#274e4a" stroke-width="1.3"/>'
        if(glyph[code]&&!u)cells+='<path d="'+glyph[code]+'" stroke="#294f45" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" opacity=".65" fill="none"/>'
        if(code==='?')cells+=txt(0,4,'?')
        cells+='</g>'
        if(u){
          people+='<g'+at+'><circle r="15.6" fill="'+(u.side?'#a43d2e':'#185486')+'" stroke="'+(u.leader?'#fff179':'white')+'" stroke-width="'+(u.leader?3:1.4)+'"/>'+txt(0,4.5,u.id,13,'#fff')+'</g>'
        }
      }
    }
    const mark=(u,label,color,dash)=>{
      let str='<g transform="translate('+cx(u.x)+' '+cy(u.x,u.y)+')">'
      str+='<circle r="19" fill="none" stroke="#173333" stroke-width="5"/><circle r="19" fill="none" stroke="'+color+'" stroke-width="3" stroke-dasharray="'+(dash?'5 3':'none')+'"/>'
      if(!unit(b,u.id))str+=txt(0,5,'×',19,'#5a2120')
      return str+'<rect x="-13" y="-25" width="26" height="13" rx="4" fill="'+color+'"/>'+txt(0,-14,label,11,'#132f32')+'</g>'
    }
    let marks=mark(a,'攻','#ffdb5f',false)
    if(!phase||phase===1)marks+=mark(o,'原','#ffba85',true)
    if(!phase||phase===2)marks+=mark(n,'改','#64f6dc',false)
    $('map').className='map'+(wide?' wide':'')
    $('map').innerHTML='<svg viewBox="0 0 '+wh.join(' ')+'" aria-label="己方可见六角棋盘，横轴为 x，纵轴为 y，奇数列向下偏半格">'+cells+'<g pointer-events="none" font-weight="bold">'+labels+people+marks+'</g></svg>'
    $('land').innerHTML=Array.from(plots,c=>sw(terrain[c][1],terrain[c][0])).join('')
    function inspect(x,y){
      const u=slots.get(xy({x,y}))
      $('hint').textContent=xy({x,y})+' · '+terrain[b.tiles[y][x]][0]+'　'+(u?(u.side?'敌方 ':'己方 ')+desc(u)+(u.leader?' 主将':'')+' · 生命 '+u.hp+' · 射程 '+u.reach:'')
    }
    inspect(a.x,a.y)
    $('phases').innerHTML=['出手前','原指令后','改动后'].map((n,j)=>button('data-phase="'+j+'"',j===phase,n)).join('')
    $('zoom').innerHTML=button('id="panorama"',wide,wide?'局部':'全图')
    const here=event=>{
      const c=event.target.closest('[data-cell]')
      if(c)inspect(...c.dataset.cell.split(',').map(Number))
    }
    $('map').onpointerover=here
    $('map').onclick=here
  }
  function changedHP(u,f){
    const v=unit(f.after,u.id)
    return u.hp+' → '+(v?v.hp:f.strikes.some(s=>s.kind==='death'&&s.id===u.id)?'0':'离开视野')
  }
  function card(t,f,j){
    const {option:x,forecast:p}=f,a=unit(t.before,t.edit.prior.id),v=unit(t.before,x.target),y=j?t.y:current().y
    const weapon=w=>w?w.damage+' × '+w.strikes+' · '+w.chance+'%':'无'
    return '<div class="card '+(j?'alt':'')+'"><div class="eyebrow">'+(j?'改动后':'原指令')+' · '+p.attack.name+'</div><h3>'+desc(v)+'</h3><div class="sub">'+tile(v)+' '+xy(v)+' · '+p.distance+' 格</div><div class="line"></div>'+
      metric('攻击',weapon(p.attack))+metric('反击',weapon(p.counter))+metric('预计伤害',fmt(x.dealt))+metric('预计承伤',fmt(x.taken))+metric('击杀概率',pct(x.kill))+metric('阵亡风险',pct(x.loss))+
      '<div class="line"></div>'+metric('敌方威胁',fmt(x.threat))+metric(style(t.edit)+'评分',fmt(x[t.edit.k]))+
      '<div class="line"></div><div class="eyebrow">实际交锋</div>'+metric('目标生命',changedHP(v,f))+metric('我方生命',changedHP(a,f))+
      '<div class="line"></div><strong class="outcome">'+outcome(y)+'</strong></div>'
  }
  function exchange(f,j){
    const title=j?'改动后':'原指令'
    const buffs=w=>{
      if(!w)return '没有可用的反击'
      const effects=[['ground','地形'],['counter','克制'],['falloff','射程衰减'],['fort','城防']].filter(([k])=>w[k]).map(([k,n])=>n+' '+signed(['fort','falloff'].includes(k)?-w[k]:w[k])+'%')
      for(const [name,n] of w.tactics)effects.push(name+' '+signed(n)+'%')
      return [w.name,'射程 '+w.reach,...effects].join(' · ')
    }
    const hits=f.strikes.map(s=>{
      const who='#'+s.id+' '
      if(s.kind!=='strike')return '<li>'+who+({death:'阵亡',revive:'复活',heal:'恢复',promote:'晋级'}[s.kind])+'</li>'
      return '<li>'+who+'→ #'+s.target+'　'+(s.damage?(s.impact==='crit'?'暴击 ':s.impact?'精准打击 ':'')+'伤害 '+s.damage:'未命中')+'，剩 '+s.hp+' 生命</li>'
    }).join('')
    return '<div class="detailcol"><b>'+title+'</b><p>'+buffs(f.forecast.attack)+'</p><p>'+buffs(f.forecast.counter)+'</p><ol>'+hits+'</ol></div>'
  }
  function draw(){
    const row=d.seats[seat],s=current(),t=item(),e=t.edit,a=unit(t.before,e.prior.id)
    $('seats').innerHTML=d.seats.map(r=>button('data-seat="'+r.seat+'"',seat===r.seat,'席位 '+r.seat+'　'+winner(r.b)+' → '+winner(r.end)+'<b>'+r.end.rounds+' 回合 · 损失 '+r.end.losses+'</b>')).join('')
    $('route').innerHTML='<div class="start"><span>V13.12　共同起局</span><strong>'+outcome(row.b)+'</strong></div>'+
      row.stages.map((z,j)=>{
        if(!z.list.length)return ''
        const win=z.list.find(q=>q.accepted)
        return button('data-step="'+j+'"'+(win?'':' class="idle"'),index===j,
          '<span>'+(win?(j?'续改 '+j:'首改')+'　回合 '+win.edit.round+' · '+style(win.edit):'追加尝试　未采纳')+'</span><strong>'+
            (win?outcome(win.y):'保留上一局 '+z.y.rounds+' 回合')+'</strong>')
      }).join('')
    $('headline').innerHTML='第 '+e.round+' 回合　'+desc(a)+' <span class="tag">'+style(e)+'评分</span>'
    $('intro').textContent=tile(a)+' '+xy(a)+' · 生命 '+a.hp+' · 射程 '+a.reach+'　保持攻击者和位置，目标从 #'+e.prior.target+' 改为 #'+e.action.target+'。'
    $('choices').innerHTML=s.list.map((q,j)=>button('data-trial="'+j+'"',trial===j,(q.accepted?'采纳':'对照')+' · 第 '+q.edit.round+' 回合　#'+q.edit.action.target)).join('')
    $('pool').textContent=s.choices===null?'首轮两条分支均从原局开始。':'本轮有 '+s.choices+' 个候选，实际试走 '+s.list.length+' 个，均从上一条采纳路线开始。'
    board()
    $('cards').innerHTML=t.frames.map((f,j)=>card(t,f,j)).join('')
    const why=t.accepted?(!s.y.win?'由败转胜':'改进胜局'):t.better?'另一条改进更快':!t.y.win?'未获胜':t.y.rounds===s.y.rounds&&t.y.losses===s.y.losses?'回合与损失均不变':'回合或损失增加'
    const diff=(a,b)=>a===b?'持平':a>b?'减少 '+(a-b):'增加 '+(b-a)
    const reason=(t.accepted?'采纳':'未采纳')+' · '+why
    $('result').innerHTML='<b class="'+(t.accepted?'good':'bad')+'">'+reason+'</b>　回合'+diff(s.y.rounds,t.y.rounds)+'，损失'+diff(s.y.losses,t.y.losses)+'。<p>'+
      (t.accepted?[
        ['两个目标都能击杀。改打只剩 3 点生命的敌人，预计承伤从 10.7 降到 1.7。','原目标承受 48 点伤害后仍有 6 点生命。改打残血目标可直接击杀，预览承伤不到 1 点。','原目标只剩 1 点生命。新目标有 99 点生命，预览很难击杀，实际打出 65 点伤害。'],
        ['原攻击击杀了目标，但自己也受到 9 点伤害。新攻击同样击杀了目标，自己没有受伤。','原攻击打出 33 点伤害，目标还剩 12 点生命。改打另一名敌人，9 点伤害就能将其击杀。']
      ][seat][index]:'该分支仅作比较，后续改动不沿用这一步。')+'</p>'
    $('exchange').innerHTML=t.frames.map(exchange).join('')
    const last=row.stages.at(-1)
    $('stop').textContent='席位 '+seat+' 从 '+outcome(row.b)+' 变为 '+outcome(row.end)+'。'+(last.choices?'最后一轮从 '+last.choices+' 个候选中试了 '+last.list.length+' 个，均未改进。其余候选尚未试走。':'最后一次采纳后，按本次规则未找到后续候选。')
    const hashes=[['共同指令前缀',t.prefix],['原轨迹',s.y.hash],['改动轨迹',t.y.hash],['原档案',s.link],['改动档案',t.link],['地形',d.terrain],['首轮封存',d.source],['续改封存',d.seal],['搜索版本',d.revision]]
    $('proof').innerHTML='<p>双方前 '+e.offset+' 条指令完全一致。第 '+(e.offset+1)+' 条指令是席位 '+seat+' 的第 '+(e.shot+1)+' 次攻击。分支代号 <code>'+t.arm+'</code>。原局共 '+s.y.actions+' 条指令，改动局共 '+t.y.actions+' 条。</p><p>原指令 <code>'+JSON.stringify(e.prior)+'</code>　改动指令 <code>'+JSON.stringify(e.action)+'</code></p>'+
      hashes.map(([k,h])=>'<p>'+k+'　<code>'+h+'</code></p>').join('')
  }
  document.addEventListener('click',event=>{
    const b=event.target.closest('button')
    if(!b)return
    const x=b.dataset
    if('seat' in x){seat=Number(x.seat);select(0)}
    if('step' in x)select(Number(x.step))
    if('trial' in x){trial=Number(x.trial);phase=0;wide=false;draw()}
    if('phase' in x){phase=Number(x.phase);board()}
    if(b.id==='panorama'){wide=!wide;board()}
  })
  $('legend').innerHTML=sw('#185486','己方')+sw('#a43d2e','敌方')+sw('#ffdb5f','攻击者')+sw('#ffba85','原目标')+sw('#64f6dc','新目标')+'<span>× 已离场</span>'
  select(0)
}

const css=`*{box-sizing:border-box}body{margin:0;background:#f5f3eb;color:#173c3d;font:15px/1.55 'Microsoft YaHei UI','PingFang SC',system-ui,sans-serif;font-variant-numeric:tabular-nums}b,strong,h1,h2,h3{font-weight:700}h1,h2,h3,p{margin:0}h1{font-size:clamp(22px,3vw,34px);line-height:1.45;letter-spacing:.02em}h2{font-size:21px}h3{font-size:17px}button,select{font:inherit;color:inherit;cursor:pointer;border:1px solid #d2ddd4;background:#fff;border-radius:9px;padding:.43em .85em}button:hover,select:hover{border-color:#258474}button[aria-pressed=true]{background:#156356;color:white;border-color:#156356}button:focus-visible,summary:focus-visible,select:focus-visible{outline:3px solid #dea239;outline-offset:2px}small,.sub{font-size:13px;color:#536b6b}.wrap{width:min(1216px,94%);margin:auto}header{background:#0d3738;color:white;padding:26px 0 23px}header p{color:#bbd4ce;font-size:14px;margin-top:5px}.kicker{font-size:12px;letter-spacing:.15em;color:#f2cd89;font-weight:650;margin-bottom:5px}.flex{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px}.seats{display:flex;gap:10px}.seats button{text-align:left;color:#eef7ee;background:#174545;border-color:#477475;font-size:14px}.seats button[aria-pressed=true]{background:#f8e5b9;color:#223c37}.seats button b{font-size:17px;display:block}.route{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin:18px 0}.route button,.start{position:relative;text-align:left;padding:12px 18px;border-radius:12px}.start{background:#e6e8df}.route span{display:block;opacity:.85;font-size:13px}.route button strong,.start strong{display:block;font-size:17px;margin-top:3px}.route button[aria-pressed=true] span{opacity:1;color:#d1efe7}.route button.idle{border-style:dashed}.panel{margin-top:14px;padding:20px;background:#fffef9;border:1px solid #dfdfd5;border-radius:16px}.choice{display:flex;gap:6px;flex-wrap:wrap}.choice button{font-size:13px}.choice button[aria-pressed=true]{background:#28494c}.topline{border-bottom:1px solid #e4e6dd;padding-bottom:14px;margin-bottom:14px}.lead{font-size:14px;margin:5px 0 0;color:#4b6868}.comparison{display:grid;grid-template-columns:1.12fr 1fr;gap:22px;align-items:start}.comparison>*{min-width:0}.boardhead{margin:0 0 8px}.boardhead button{font-size:13px;padding:.36em .65em}.map{background:#143f41;border-radius:13px;display:grid;overflow:auto}.map svg{display:block;width:100%}.map [data-cell]{cursor:pointer}.map [data-cell]:hover polygon{stroke:white;stroke-width:3px}.legend{display:flex;flex-wrap:wrap;gap:5px 12px;font-size:12px;color:#405957;margin:9px 0}.legend span{display:flex;align-items:center;gap:5px}.sw{display:inline-block;width:12px;height:12px;border-radius:50%;border:1px solid #0002}.land .sw{border-radius:3px}.hint{min-height:43px;background:#eaf0e8;border-radius:9px;padding:9px 13px;font-size:14px}.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.card{border:1px solid #e4ded1;border-top:4px solid #a36239;background:#faf7ef;border-radius:11px;padding:12px}.card.alt{border-color:#cedfd1;border-top-color:#11675b;background:#eff7ef}.eyebrow{font-size:13px;font-weight:bold;color:#8e4d27}.alt .eyebrow,.good{color:#096354}.bad{color:#9c3d24}.card h3{margin:5px 0 2px}.metric{display:flex;justify-content:space-between;align-items:baseline;gap:4px;font-size:14px;line-height:1.9}.metric span{color:#536b6b}.line{border-top:1px solid #25352b21;margin:9px 0}.outcome{font-size:16px}.result{padding:12px 14px;background:#e8efe7;border-radius:10px;margin:10px 0 0;font-size:14px}.result p{margin-top:4px}.note{color:#556967;margin-top:8px;font-size:13px}.nowrap{white-space:nowrap}.tag{background:#f4e4c4;padding:3px 8px;border-radius:6px;color:#694719;font-size:13px}summary{cursor:pointer;font-weight:bold;margin:12px 0 6px}details{font-size:14px}ol{margin:6px 0;padding-left:1.5em}.trace{font-size:13px;overflow-wrap:anywhere}code{font-family:Consolas,monospace;word-break:break-all;background:#f2f1eb;padding:2px 4px}footer{padding:14px 0 35px;font-size:13px;color:#526969}#details{margin-top:12px;padding-top:5px;border-top:1px solid #e4e6dd}.inline{display:flex;flex-wrap:wrap;gap:6px;align-items:center}#panorama{padding:.35em .65em}#panorama[aria-pressed=true]{background:#12554b}.wide svg{min-width:900px}.minor{font-size:12px;color:#617570}.foot{margin-top:12px}.detailcol{padding:7px 11px;border-left:2px solid #dadfd4}@media(max-width:990px){.comparison{grid-template-columns:1fr;gap:16px}.map:not(.wide) svg{max-width:630px;margin:auto}.route{grid-template-columns:repeat(2,minmax(0,1fr))}.panel{padding:14px}}@media(max-width:560px){body{font-size:14px}.panel{padding:10px}.wrap{width:95%}.card{padding:8px}.route{gap:6px;margin:12px 0}.route button,.start{padding:9px}.route button strong,.start strong{font-size:14px}.route span{font-size:12px}.metric,.note,.sub,small{font-size:12px}.card h3{font-size:15px}.outcome{font-size:14px}.seats{width:100%;gap:5px}.seats button{flex:1;font-size:12px;padding:6px 10px}.seats button b{font-size:15px}.cards{gap:6px}.choice button{font-size:12px;padding:6px}.hint{font-size:13px}h2{font-size:18px}header{padding:18px 0}.boardhead button{padding:.4em .6em}}`
const positionsHash='950b986cda4e27d90820ac67f2946bf526dcc4b56c6735c0e8fbde38cc4ab9d3'
export function html(data){
  eq(digest(data),positionsHash)
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'">'+
    '<title>雾河战记 · 第 468000 图逐手复盘</title><style>'+css+'</style></head><body>'+
    '<header><div class="wrap flex"><div><div class="kicker">雾河战记　/　SEARCH　468000　/　双人歼灭战</div><h1>一场胜局，还能怎样改进？</h1>'+
    '<p>从同一场原局出发，分别替两个席位试走。两条胜局发生在不同分支。</p></div><nav id="seats" class="seats" aria-label="选择席位"></nav></div></header>'+
    '<main class="wrap"><nav id="route" class="route" aria-label="沿采纳路线逐步查看"></nav>'+
    '<section class="panel"><div class="flex topline"><div><h2 id="headline"></h2><p id="intro" class="lead"></p></div><div><div id="choices" class="choice"></div><div id="pool" class="note"></div></div></div>'+
    '<div class="comparison"><div><div class="flex boardhead"><div class="inline" id="phases"></div><div id="zoom"></div></div><div id="map" class="map"></div>'+
    '<div id="legend" class="legend"></div><div id="land" class="legend land"></div><div id="hint" class="hint"></div><p class="note">点选格子可查单位与地形。数字是单位编号，左上角为原点，奇数列下移半格。棋盘只显示该席位当时看得见的单位与已探索地形。</p></div>'+
    '<div><div class="cards" id="cards"></div><div class="result" id="result" aria-live="polite"></div><p class="note">攻击与反击显示单击伤害 × 次数和初始命中率。预计伤害与承伤计入命中、暴击、反击及提前击杀。损失按己方整局阵亡数计算。</p></div></div>'+
    '<div id="details"><details><summary>逐击记录与攻防修正</summary><div id="exchange" class="cards"></div><p class="note">这里列出预览中的地形、克制、距离、城防和战术修正。单击伤害已由引擎综合结算，不能再叠加这些百分比。</p></details>'+
    '<details><summary>评分与采纳办法</summary><p>交换评分综合预计伤害、击杀价值、承伤和阵亡风险。保护评分更看重己方损失，也会奖励消除当前威胁。敌方威胁取该目标原地攻击我军时最有利的一次预估收益，包含反击成本。这些分数用于提议动作，不能当成胜率。</p>'+
    '<p class="foot">败局先争取转胜。胜局只有在保持获胜、回合数与损失都不增加，且至少一项减少时才算改进。有多个改进时，优先回合更短，再比较损失。每次只干预一个攻击指令，后续双方继续决策，同一初始随机状态也可能走出不同的交锋序列。</p></details>'+
    '<details><summary>指令、轨迹和封存摘要</summary><div id="proof" class="trace"></div></details></div></section>'+
    '<footer><p id="stop"></p><p>仅复盘一张已使用的搜索图。已按原指令重放 '+data.tapes+' 条完整轨迹，共 '+data.commands.toLocaleString('en-US')+' 条指令，核对了 12 个分支的共同前缀、出手前视野与终局。结果不能推算新地图胜率。</p></footer>'+
    '</main><script>('+render.toString()+')('+JSON.stringify(data).replaceAll('<','\\u003c')+')</script></body></html>\n'
}

async function browserCheck(file,d){
  const {chromium}=await import('@playwright/test')
  const browser=await chromium.launch({headless:true}).catch(()=>chromium.launch({headless:true,channel:'msedge'}))
  try{
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block',viewport:{width:1280,height:916}})
    const tab=await ctx.newPage(),errors=[],requests=[]
    tab.on('pageerror',e=>errors.push(e.message))
    tab.on('request',r=>{if(!r.url().startsWith('file:'))requests.push(r.url())})
    await tab.goto(pathToFileURL(file).href)
    eq(errors,[])
    let checked=0
    const click=(key,j)=>tab.locator('[data-'+key+'="'+j+'"]').click()
    for(const seat of d.seats){
      await click('seat',seat.seat)
      for(const [i,s] of seat.stages.entries())if(s.list.length){
        await click('step',i)
        for(const [j,t] of s.list.entries()){
          await click('trial',j)
          const names=await tab.locator('#cards h3').allTextContents()
          eq(names,t.frames.map(({option:x})=>t.before.units.find(u=>u.id===x.target).name+' #'+x.target))
          assert.ok((await tab.locator('#proof').textContent()).includes(t.prefix))
          for(let k=0;k<3;k++){
            await click('phase',k)
            eq(await tab.locator('#map [data-cell]').count(),77)
            await tab.locator('#panorama').click()
            const b=k?t.frames[k-1].after:t.before
            eq(await tab.locator('#map [data-cell]').count(),b.tiles.length*b.tiles[0].length)
            eq(await tab.locator('#map [fill="#a43d2e"],#map [fill="#185486"]').count(),b.units.length)
            await tab.locator('#panorama').click()
            checked++
          }
        }
      }
    }
    await tab.setViewportSize({width:375,height:812})
    await click('seat',0)
    await tab.locator('details').last().locator('summary').click()
    eq(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    eq([checked,errors,requests],[36,[],[]])
    return {phases:checked,localAndFullMap:true,offline:true,mobileWidth:375,errors,requests}
  }finally{await browser.close()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const mode=process.argv[2]
  assert.ok(['--run','--verify','--render','--check'].includes(mode),'--run | --verify | --render | --check')
  const replay=mode==='--run'||mode==='--verify'
  const data=replay?await extract():get(folder,'positions')
  const body=html(data),file=join(folder,page),verify=mode==='--verify'||mode==='--check'
  if(!verify)mkdirSync(folder,{recursive:true})
  if(replay)save(folder,'positions.json',JSON.stringify(data)+'\n',verify)
  save(folder,page,body,verify)
  const summary={map:data.map,split:'search',tapes:data.tapes,commands:data.commands,edits:12,accepted:data.accepted,
    inputs:positionsHash,html:sha(body),source:sha(readFileSync(new URL(import.meta.url))),seats:data.seats.map(s=>({
      seat:s.seat,start:s.b,path:s.stages.flatMap(z=>z.list.filter(t=>t.accepted).map(t=>({edit:t.edit,end:t.y})))
    }))}
  if(mode==='--check'){
    const checked=await browserCheck(file,data)
    save(folder,'offline.json',JSON.stringify({html:summary.html,...checked},null,2)+'\n',false)
    console.log(checked)
  }
  save(folder,'manifest.json',JSON.stringify(summary,null,2)+'\n',verify)
  console.log({file,tapes:data.tapes,commands:data.commands,accepted:data.accepted,html:summary.html})
}
