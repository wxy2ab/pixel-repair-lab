// Search-0 only. Replay saved orders with the game engine. Never instantiate a
// controller during replay or use an opponent's view to draw the board.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,readGames,setup,verified} from './mistvale-evolution-duty-games.mjs'

const file=join(home,'单位职责与掩护.html')
const point=({x,y})=>({x,y})
// The positional test is deliberately stricter than facing a forecast. Even
// if positive it says nothing about the actual choice of weapon next turn.
export function inspect(M,live,plan){
  const s=M.v4Visible(live),map=M.mapOf(s),{w,h,tiles}=map.layers?.[0]??map
  const known=p=>!s.fog||M.explored(s,p)
  const land=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>
    known({x,y,z:0})?tiles[y][x]:'?').join(''))
  const actors=s.units.filter(u=>!u.z&&known(u)&&u.hp>0)
  const units=actors.map(u=>{
    const {id,x,y,side,hp,acted,mp}=u,r=M.stats(u)
    return {id,x,y,side,hp,mp,acted:!!acted,max:r.hp,name:r.name.zh,
      gear:u.gear?M.items[u.gear].name.zh:null}
  })
  const rear=actors.find(u=>u.id===plan.gun),front=actors.find(u=>u.id===plan.guard)
  assert.ok(rear&&front&&!rear.side&&!front.side)
  const gap=M.distance(rear,front),mask=land.map(a=>a.replaceAll('?','m'))
  const sources=actors.filter(u=>u.side&&M.canScreen(u,rear,front)&&
    M.stats(u).attacks.some(w=>!w.magic&&w.reach>=M.distance(u,rear))&&
    M.sight(s,u,rear,mask)).map(u=>u.id)
  const facing=plan.goals.map(p=>M.canScreen({...p.foe,z:0},rear,front))
  return {units,land,gap,sources,facing}
}

// Read the actual recorded physical exchange in the acting seat's coordinate
// system. Count a counter only if a strike was actually resolved. Screen is a
// single modifier even if two protectors stand on distinct shortest paths.
function checkExchange(M,s,cmd,plan){
  if(cmd.kind!=='attack'||cmd.id!==plan.gun&&cmd.target!==plan.gun)return null
  const rear=s.units.find(u=>u.id===plan.gun),guard=s.units.find(u=>u.id===plan.guard)
  const counter=cmd.id===plan.gun
  const from=s.units.find(u=>u.id===(counter?cmd.target:cmd.id))
  if(!guard||!rear||!from||!M.canScreen(from,rear,guard))return null
  const odds=M.preview(s,cmd.id,cmd.target,cmd.attack)
  const hit=counter?odds?.defender:odds?.attacker
  if(!hit||hit.magic||!hit.tactics.some(t=>t.label.en==='Screen'&&t.percent===-25))return null
  return {counter,from:from.id}
}

export function replay(M,{row,proof,data}){
  const {i,seat,players,results,link}=row
  const game=open(proof.row.config),turns=[],events=new Map(data.events.map(e=>[e.offset,e]))
  let current=null,checking=null,remnant=false
  try{
    assert.equal(game.s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(game.view()).tiles),data.terrain)
    for(const [offset,[actor,round,action]] of data.trace.entries()){
      assert.equal(game.side,actor)
      assert.equal(game.s.round,round)
      // The FFA driver records a surviving army without its lord once per
      // turn, including loss of the lord in the middle of the turn.
      if(!remnant&&!game.s.units.some(u=>!u.side&&u.type==='leader')){
        remnant=true
        game.remnantTurns[actor]++
      }
      if(checking&&actor===seat&&round!==checking.round)checking=null
      const event=events.get(offset)
      if(event?.plan){
        const {plan,roles,forecast}=event
        assert.equal(actor,seat)
        const start=inspect(M,game.view(),plan)
        assert.deepEqual(roles.map(r=>r.id),start.units.filter(u=>!u.side).map(u=>u.id))
        current={round,offset,stars:[plan.gun,plan.guard],roles,
          goals:plan.goals,step:plan.x.step,chance:forecast?.chance??null,
          frames:[start],orders:[],proofs:[]}
        turns.push(current)
      }
      const incoming=checking?checkExchange(M,game.s,action,checking.plan):null
      const resolved=game.act(action)
      if(action.kind==='end'||game.side!==actor)remnant=false
      if(incoming){
        const hits=resolved.filter(q=>q.kind==='strike'&&q.id===incoming.from&&q.target===checking.plan.gun)
        if(hits.length)checking.proofs.push({offset,round,counter:incoming.counter,
          count:hits.length,damage:hits.reduce((a,q)=>a+q.damage,0)})
      }
      if(!event)continue
      assert.equal(actor,seat)
      assert.equal(current.round,round)
      const order={offset,stage:event.stage,action}
      if(event.stage==='guard'||event.stage==='rear'){
        const plan=events.get(current.offset).plan
        const path=resolved.find(e=>e.kind==='move'&&e.id===action.id)
        assert.ok(path)
        order.path=[path.from,...path.path].map(point)
        const frame=inspect(M,game.view(),plan)
        assert.equal(M.distance(frame.units.find(u=>u.id===action.id),action),0)
        current.frames.push(frame)
        if(event.stage==='guard'){
          assert.equal(frame.gap,1)
          assert.equal(M.distance(frame.units.find(u=>u.id===plan.gun),plan.rear),0)
          checking={round,plan,proofs:current.proofs}
        }
      }
      if(action.kind==='attack'){
        order.damage=resolved.filter(e=>e.kind==='strike'&&e.id===action.id).reduce((s,q)=>s+q.damage,0)
      }
      current.orders.push(order)
    }
    assert.notEqual(game.s.phase,'playing')
    assert.deepEqual(game.result(),data.result)
    return {i,seat,players,results,turns,link}
  }finally{game.dispose()}
}

export function pick(list){
  // No result filter. Sample distinct maps per pattern, followed by
  // natural-order backfill. Preserve task order in the final presentation.
  const selected=new Set(),maps=new Set()
  function take(f,limit,distinct=true){
    for(const t of list){
      if(selected.size>=9||limit<=0)break
      if(selected.has(t)||!f(t)||distinct&&maps.has(t.i))continue
      selected.add(t)
      maps.add(t.i)
      limit--
    }
  }
  take(t=>t.covered,2)
  take(t=>t.fire,2)
  take(t=>t.reply,3)
  take(t=>t.rear&&t.forecast,3)
  take(t=>t.rear,9)
  take(()=>true,9)
  take(()=>true,9,false)
  return list.filter(t=>selected.has(t))
}

export function archive(){
  const {plan,rows,summary}=readGames('search',0)
  const db=setup('search',0,true),M=runtime()
  assert.deepEqual(db.plan,plan)
  assert.equal(db.key,summary.plan)
  const list=[]
  for(const [j,row] of rows.entries()){
    if(!row.first)continue
    const t=plan.tasks[j],{data,link}=packed(db.file(t))
    assert.equal(link,row.link)
    assert.equal(link,digest([db.key,t,data]))
    const events=data.events
    if(!events.some(e=>e.stage==='guard'))continue
    const reply=events.some(e=>{
      if(!e.plan)return false
      for(let k=e.offset+1;k<data.trace.length;k++){
        const [seat,round,a]=data.trace[k]
        if(seat===t.seat&&round!==e.round)break
        if(a.kind==='attack'&&a.target===e.plan.gun)return true
      }
      return false
    })
    list.push({i:t.i,j,t,reply,covered:events.some(e=>e.plan?.x.covered>0),
      fire:events.some(e=>e.stage==='fire'),rear:events.some(e=>e.stage==='rear'),
      forecast:events.some(e=>e.plan?.goals.length)})
  }
  const remove=installKnownForts(M)
  try{
    const cases=pick(list).map(({j,t})=>{
      const record=verified(db,t)
      assert.deepEqual(record.row,rows[j])
      return replay(M,record)
    })
    assert.ok(cases.length>=6)
    const {maps,games,arms,pairs}=summary.stats.all
    return {hash:summary.hash,maps,games,arms,pair:pairs.dutyVsShared,cases}
  }finally{remove()}
}

function view(db){
  const $=id=>document.getElementById(id)
  const colors=['#386d76','#b5524b','#8c4b8f','#ad6123']
  const role={lord:'主将',guard:'护卫',front:'前排',medic:'治疗',harrier:'牵制',ranged:'远射',burst:'爆发',recover:'休整'}
  const stage={rear:'输出移位',guard:'盾兵补位',fire:'输出攻击',counterpress:'前排攻击',medic:'治疗跟进',harrier:'侧翼牵制'}
  const land={'.':['平地','#e0e6ce'],f:['森林','#95bd99'],r:['道路','#ebd39c'],w:['水域','#94cdd9'],
    b:['石桥','#ccb899'],v:['村庄','#edb778'],h:['山丘','#c9ae83'],c:['城墙','#bbbeba'],
    m:['险峰','#9fa6a1'],k:['主堡','#f3bd86'],'?':['未知','#cdd5d2']}
  const esc=s=>String(s).replace(/[<>&"]/g,q=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[q]))
  const percent=n=>Math.round(n*100)+'%'
  const result=r=>(r.win?'胜':r.timeout?'超时':'负')+' · '+r.rounds+' 回合 · 损失 '+r.losses
  const coord=p=>'('+p.x+', '+p.y+')'
  let game,turn,step,focus,whole=false
  const {cases,arms,games,maps,pair}=db
  const sample=cases.flatMap(t=>t.turns)
  const aligned=sample.filter(t=>t.frames.at(-1).facing[0]).length
  const confirmed=sample.filter(t=>t.proofs.length).length
  $('scope').textContent='选看 '+cases.length+' 席 · '+sample.length+' 次配合中，'+aligned+' 次朝向首选预测点，'+confirmed+' 次有实战掩护记录。'
  $('stats').innerHTML='<b>'+maps+' 图 · '+games+' 席</b><span>原策略 '+arms.shared.wins+' 胜</span><span>分工后 '+arms.duty.wins+' 胜</span><span>新增 '+pair.gained+'　回退 '+pair.lost+'</span>'
  $('meta').textContent='训练批次 search-0，共 '+maps+' 张图轮换所有席位。'+pair.changed+' 席改变指令。分工相对原策略的胜率差为 '+pair.deltaPP.toFixed(1)+' 个百分点，按人数分层、整图重采样的 95% 区间为 '+pair.ci95PP.map(x=>x.toFixed(1)).join(' 至 ')+' 个百分点。'
  $('cases').innerHTML=cases.map((t,i)=>'<option value="'+i+'">地图 '+t.i+'　席 '+t.seat+'　·　'+t.players+' 方</option>').join('')
  const xy=p=>[p.x*30,Math.sqrt(3)*20*(p.y+(p.x&1)*.5)]
  const polygon=Array.from({length:6},(_,i)=>[20*Math.cos(i*Math.PI/3),20*Math.sin(i*Math.PI/3)].join(',')).join(' ')
  const color=(u,t)=>u.id===t.stars[0]?'#aa540b':u.id===t.stars[1]?'#006957':colors[u.side]
  const name=u=>u?esc(u.name)+' #'+u.id:'—'
  function openCase(n){
    $('cases').value=String((n+cases.length)%cases.length)
    game=cases[+$('cases').value]
    const {shared,duty}=game.results
    $('before').textContent=result(shared)
    $('after').textContent=result(duty)
    $('trace').textContent='本席对局 '+game.link+' · 原指令 '+shared.hash+' · 分工后 '+duty.hash+' · 批次 '+db.hash
    $('turns').innerHTML=game.turns.map((t,i)=>'<button data-turn="'+i+'">第 '+t.round+' 回合</button>').join('')
    openTurn(0)
  }
  function openTurn(n){
    turn=game.turns[n]
    for(const b of $('turns').children)b.setAttribute('aria-pressed',String(+b.dataset.turn===n))
    step=turn.frames.length-1
    focus=turn.stars[0]
    whole=false
    paint()
  }
  function paint(){
    const f=turn.frames[step],gun=turn.stars[0],guard=turn.stars[1]
    const unit=id=>f.units.find(t=>t.id===id),a=unit(gun),b=unit(guard)
    const job=id=>turn.roles.find(t=>t.id===id)
    const stageOrders=turn.orders.filter(e=>e.path)
    const finish=step===turn.frames.length-1
    $('steps').innerHTML=turn.frames.map((fr,j)=>'<button data-step="'+j+'" aria-pressed="'+(step===j)+'">'+
      (j===0?'原位':stage[stageOrders[j-1].stage])+'</button>').join('<span>›</span>')
    $('seq').textContent='第 '+(step?stageOrders[step-1].offset+1:turn.offset+1)+' 条指令'+(step?'后':'前')
    $('baseline').textContent=turn===game.turns[0]?'首次分歧 · 原策略此处结束回合':'调整后的后续局面 · 已与原局分叉'
    $('pairing').innerHTML='<strong class="amber">'+name(a)+'</strong>　与　<strong class="teal">'+name(b)+'</strong>'
    $('position').textContent='相距 '+f.gap+' 格'+(f.gap===1?' · 已相邻':' · 尚未相邻')
    $('orient').textContent=turn.goals.length?'面向 '+f.facing.filter(Boolean).length+' / '+turn.goals.length+' 个预测点 · '+(f.facing[0]?'含首选':'未含首选'):'接触后按可见单位布阵，没有预测点'
    $('chance').textContent=turn.goals.length?'五步内主力交锋概率 '+percent(turn.chance)+' · 预计第 '+turn.step+' 步':''
    $('ray').textContent=f.sources.length?'符合物理掩护条件的射手 '+f.sources.map(id=>'#'+id).join('、'):'未确认有符合掩护条件的可见射手'
    $('ray').className=f.sources.length?'yes':''
    $('outcome').textContent=!finish?'切换到盾兵补位，查看随后一轮的交锋。':
      !turn.proofs.length?'本轮未录得该盾兵参与的物理掩护结算。':
      turn.proofs.map(p=>'第 '+p.round+' 回合第 '+(p.offset+1)+' 条指令，'+(p.counter?'反击':'来袭')+
        '发生 '+p.count+' 次打击判定，实际损失 '+p.damage+' 生命。').join('')
    $('outcome').className=finish&&turn.proofs.length?'yes':''
    $('orders').innerHTML=turn.orders.map((o,j)=>{
      const t=o.action
      const detail=o.path?coord(o.path[0])+' → '+coord(t):t.kind==='attack'?'目标 #'+t.target+' · 造成 '+o.damage+' 伤害':coord(t)
      const label='<strong>'+esc(stage[o.stage]??o.stage)+'</strong> #'+t.id+'　'+detail
      return o.path?'<button data-step="'+(j+1)+'" aria-pressed="'+(step===j+1)+'">'+label+'</button>':'<div>'+label+'</div>'
    }).join('')
    $('roles').innerHTML=turn.roles.map(q=>{
      const u=unit(q.id)
      return '<tr data-focus="'+q.id+'" class="'+(focus===q.id?'picked':'')+'"><td><button>'+
        name(u)+'</button></td><td>'+role[q.role]+'</td><td>'+name(unit(q.partner))+'</td><td>'+
        name(unit(q.target))+'</td><td>'+u.hp+'/'+u.max+'</td><td>'+(q.screen?'具备':'—')+
        '</td><td>'+q.heal+'</td><td>'+q.reach+'</td><td>'+u.mp+'/'+q.mobility+'</td><td>'+
        q.power.toFixed(1)+'</td><td>'+q.priority.toFixed(1)+'</td></tr>'
    }).join('')
    const current=unit(focus),q=job(focus)
    $('inspect').innerHTML='<b>'+name(current)+' · '+role[q.role]+'</b>　搭档 '+name(unit(q.partner))+
      '　目标 '+name(unit(q.target))+'　装备 '+esc(current.gear??'无')+'　'+coord(current)
    $('fit').textContent=whole?'看近景':'看全图'
    $('tip').textContent='点选友军或下方名册，查看搭档与目标。'
    const path=stageOrders.slice(0,step)
    const places=[a,b,...path.flatMap(t=>t.path),...f.sources.map(unit),current]
    const partner=unit(q.partner),target=unit(q.target)
    if(partner&&focus!==gun)places.push(partner)
    if(target&&focus!==gun)places.push(target)
    if($('predict').checked&&turn.goals.length)places.push(turn.goals[0].foe)
    const coords=places.map(xy),w=f.land[0].length,h=f.land.length
    let x=0,y=0,width=30*w+10,height=(h+.5)*34.641
    if(!whole){
      const xs=coords.map(p=>p[0]),ys=coords.map(p=>p[1])
      x=(Math.min(...xs)+Math.max(...xs))/2
      y=(Math.min(...ys)+Math.max(...ys))/2
      width=Math.max(382,Math.max(...xs)-Math.min(...xs)+116)
      height=Math.max(288,Math.max(...ys)-Math.min(...ys)+105)
    }else{x=width/2-20;y=height/2-17.32}
    const aspect=Math.max(.7,$('board').clientWidth/$('board').clientHeight)
    width=Math.max(width,height*aspect)
    height=width/aspect
    x=Math.max(-23,Math.min(30*w-width, x-width/2))
    y=Math.max(-20,Math.min((h+.5)*34.641-height,y-height/2))
    if(width>30*w+20)x=(30*(w-1)-width)/2
    if(height>34.641*(h+.5))y=(34.641*(h-.5)-height)/2
    $('board').setAttribute('viewBox',[x,y,width,height].join(' '))
    const parts=['<defs><polygon id="hex" points="'+polygon+'"/></defs>']
    const line=(points,c,dash='',size=2)=>'<polyline points="'+points.map(p=>xy(p).join(',')).join(' ')+'" stroke="'+c+'" stroke-width="'+size+'" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-dasharray="'+dash+'"/>'
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const [px,py]=xy({x:i,y:j})
      if(px<x-21||px>x+width+21||py<y-21||py>y+height+21)continue
      const k=f.land[j][i],desc=land[k]??[k,'#d4ded7']
      const symbol=({f:'♠',v:'⌂',m:'▲',h:'⌃',k:'♜','?':'·',w:'≈',b:'═',c:'▪'})[k]??''
      parts.push('<g transform="translate('+px+','+py+')" data-tip="'+desc[0]+' ('+i+', '+j+')"><use href="#hex" fill="'+desc[1]+'" stroke="#f6faf1" stroke-width=".85"/><text y="4" fill="#445749" opacity=".52">'+symbol+'</text></g>')
    }
    if($('predict').checked)turn.goals.forEach((g,i)=>{
      const z=g.foe
      parts.push(line([a,z],'#805198','4 5',i?1.2:2.1))
      const [px,py]=xy(z)
      parts.push('<g transform="translate('+px+','+py+')" data-tip="预测敌方点 '+(i+1)+' '+coord(z)+'"><use href="#hex" fill="#8d58ac" fill-opacity=".14" stroke="#803d9a" stroke-width="2" stroke-dasharray="5 3"/><text y="4" fill="#643579">预'+(i+1)+'</text></g>')
    })
    for(const o of path){
      const c=color(unit(o.action.id),turn)
      parts.push(line(o.path,'#fff', '',6),line(o.path,c,'',3))
      for(const p of o.path.slice(0,-1))parts.push('<circle cx="'+xy(p)[0]+'" cy="'+xy(p)[1]+'" r="3.6" stroke="'+c+'" stroke-width="2" fill="#fff"/>')
    }
    for(const id of f.sources)parts.push(line([unit(id),a],'#ba2745','6 3',3))
    if($('links').checked){
      if(partner)parts.push(line([current,partner],'#125465','2 4',2.6))
      if(target)parts.push(line([current,target],'#424156','7 5'))
    }
    for(const u of f.units){
      const [px,py]=xy(u)
      if(px<x-21||px>x+width+21||py<y-21||py>y+height+21)continue
      const fill=color(u,turn),tip=name(u)+' · '+(u.side?'敌方 '+u.side:role[job(u.id).role])+' · 生命 '+u.hp+'/'+u.max+' '+coord(u)
      const icon=u.id===guard?'<path d="M0 -14 L13 -9 V1 Q13 10 0 15 Q-13 10 -13 1 V-9Z"':u.side?'<rect x="-11" y="-11" width="22" height="22" rx="4"':'<circle r="12"'
      parts.push('<g transform="translate('+px+','+py+')" data-tip="'+tip+'" '+(!u.side?'data-focus="'+u.id+'"':'')+'>'+
        (u.id===focus?'<circle r="16" stroke="#193342" stroke-width="2" fill="#fff"/>':'')+
        icon+' fill="'+fill+'" stroke="#fff" stroke-width="1.4"/><text y="3.5" fill="#fff">'+u.id+'</text></g>')
    }
    $('board').innerHTML=parts.join('')
  }
  $('cases').onchange=e=>openCase(+e.target.value)
  $('next').onclick=()=>openCase(+$('cases').value+1)
  $('prev').onclick=()=>openCase(+$('cases').value-1)
  $('fit').onclick=()=>{whole=!whole;paint()}
  $('links').onchange=$('predict').onchange=()=>paint()
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-step],[data-turn],[data-focus]')
    if(!b)return
    if(b.dataset.turn!=null)return openTurn(+b.dataset.turn)
    if(b.dataset.step!=null)step=+b.dataset.step
    if(b.dataset.focus!=null)focus=+b.dataset.focus
    paint()
  })
  $('board').onpointerover=e=>{
    const g=e.target.closest('[data-tip]')
    if(g)$('tip').textContent=g.dataset.tip
  }
  openCase(0)
  let width=$('board').clientWidth
  window.addEventListener('resize',()=>{
    if(width!==$('board').clientWidth){width=$('board').clientWidth;paint()}
  })
}

export function render(db){
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>单位职责与掩护 · 雾河战术回放</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f3f3ec;color:#18393a;font:14px/1.55 'Microsoft YaHei UI','PingFang SC',sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1370px;margin:auto;padding:22px 28px 44px}header,.flex,.split,.tools,#turns,#steps,#stats,.legend{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
header,.split{justify-content:space-between}header{margin-bottom:18px}h1,h2,p{margin:0}h1{font-size:29px;font-family:STSong,'Songti SC',serif;letter-spacing:1px}
h2{font-size:16px}small,#seq,#tip,.legend,footer{color:#546d68;font-size:12px}small.label{font-size:12px;font-weight:700;letter-spacing:2px;color:#087464}
#stats{gap:16px}#stats b{color:#096555}#stats span{border-left:1px solid #b4c7bd;padding-left:15px}
button,select{background:#fffef9;color:inherit;cursor:pointer;font:inherit;border:1px solid #c7d5cb;border-radius:7px;padding:6px 11px}
button:hover,select:hover{border-color:#06776e}button[aria-pressed="true"]{color:white;background:#12685b;border-color:#12685b}
button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #c6891b}input{accent-color:#12685b;vertical-align:middle}
nav{background:#163f40;color:white;border-radius:15px 15px 0 0;padding:13px 17px}nav .flex{color:#163f40;gap:5px}
nav select{font-weight:700}nav span{display:inline-block;margin-left:10px}nav label{color:#afcec9;font-size:12px;margin-right:8px}
.rounds{border:1px solid #d6dfd5;border-top:0;padding:10px 17px;background:#fbfcf5;border-radius:0 0 14px 14px}
#turns button{font-size:13px;padding:4px 13px}
.layout{display:grid;grid-template-columns:minmax(0,1.75fr) minmax(350px,1fr);gap:16px;margin:16px 0}
article,aside,section{border-radius:14px;background:#fffef9;border:1px solid #d5ddd2;min-width:0}
article{overflow:hidden}article .tools{padding:12px 14px;justify-content:space-between}#steps{gap:6px;font-size:13px}
#board{display:block;background:#e1e9e0;width:100%;height:clamp(380px,48vh,550px);font-weight:700;font-size:10.7px;text-anchor:middle;border-block:1px solid #d5ddd2}
#board text{pointer-events:none} [data-focus]{cursor:pointer}#board [data-focus]:hover{filter:brightness(1.18)}
.legend{padding:10px 15px 4px;gap:5px 14px}#tip{margin:4px 15px 12px;min-height:20px}
#inspect{padding:10px 16px;background:#edf3ec;font-size:13px;overflow-wrap:anywhere}
aside{padding:17px 20px}#pairing{font-size:17px;margin:7px 0}#baseline{color:#496661;font-size:13px}
.amber{color:#a35011}.teal,.yes{color:#006c59}.violet{color:#793e8d}.red{color:#ae3a41}.yes{font-weight:bold}
.check{padding:10px 0;border-top:1px solid #e0e5db}.check b{display:block;font-size:12px;letter-spacing:1px;color:#657873;margin-bottom:3px}
#chance{display:block}#orders{display:grid;gap:5px;margin-top:8px}#orders>*{font-size:13px;text-align:left;padding:6px 9px}
#orders>div{background:#f2f4ec;border-radius:6px}section{padding:17px}section p{font-size:13px;color:#536961;margin:6px 0 12px}
.scroll{overflow:auto}table{border-collapse:collapse;width:100%;white-space:nowrap;font-size:13px;text-align:right}
th,td{padding:7px 10px;border-bottom:1px solid #e1e6df}th{color:#607770;background:#f0f4eb;font-weight:normal}
th:nth-child(-n+4),td:nth-child(-n+4){text-align:left}td button{padding:0;border:0;background:none;font-weight:600}
tr:hover,tr.picked{background:#def0e8}footer{padding:18px 2px;line-height:1.75}footer summary{cursor:pointer;font-weight:bold;font-size:14px}
footer p{margin:6px 0}#trace{font-family:monospace;overflow-wrap:anywhere}
@media(max-width:940px){.layout{grid-template-columns:1fr}main{padding:14px 12px}#stats{gap:8px}#stats span{padding-left:8px}}
@media(max-width:580px){nav{padding:11px}nav span{display:block;margin:3px 0}nav select{max-width:calc(100vw - 136px);font-size:13px}
h1{font-size:25px}#board{height:370px}#stats{font-size:12px}#steps button{padding:6px 8px}section{padding:11px}aside{padding:14px}}
</style>
<main><header><div><small class="label">雾河　/　训练回放　01</small><h1>单位职责与掩护</h1></div>
<div id="stats"></div></header>
<nav class="split"><div class="flex"><button id="prev" aria-label="上一局">‹</button>
<select id="cases" aria-label="选择对局"></select><button id="next" aria-label="下一局">›</button></div>
<div><span><label>原策略</label><b id="before"></b></span> <span><label>分工后</label><b id="after"></b></span></div></nav>
<div class="rounds split"><div id="turns" aria-label="选择干预回合"></div><small id="scope"></small></div>
<div class="layout"><article>
<div class="tools"><div id="steps"></div><div class="flex"><label><input type="checkbox" checked id="predict">预测</label><label><input type="checkbox" id="links">搭档与目标</label><button id="fit">看全图</button></div></div>
<svg id="board" xmlns="http://www.w3.org/2000/svg" aria-label="我方当时可见的六角棋盘"></svg>
<div class="legend"><b class="amber">● 输出位</b><b class="teal">⬟ 盾位</b><span>● 友军</span><b class="red">■ 敌军</b><b class="violet">┄ 预测敌方点</b><span>○━ 已走路线</span><span class="red">┄ 掩护射线</span></div>
<p id="tip"></p><div id="inspect"></div></article>
<aside><div class="split"><small class="label">本轮配合</small><span id="seq"></span></div>
<div id="pairing"></div><div id="baseline"></div><p id="position" style="margin:6px 0"></p>
<div class="check"><b>01　预测方向</b><p id="orient"></p><small id="chance"></small></div>
<div class="check"><b>02　当前阵型检验</b><p id="ray"></p><small>仅检查可见射手、物理射程、已知视线和盾位。</small></div>
<div class="check"><b>03　补位后至下次己方行动前</b><p id="outcome"></p><small>实际掩护须有来袭或反击的打击记录，且引擎确认掩护修正。</small></div>
<div class="check"><b>本轮追加指令 · 仅移动配对可分步查看</b><div id="orders"></div></div>
</aside></div>
<section><div class="split"><h2>我方单位分工</h2><small>点击单位定位 · 数字为单位编号</small></div>
<p>职责、搭档和目标来自下令前的分配，实际配对可因路径与风险调整。目标只说明关注对象。被动为相邻回复量，威力未扣命中与反击。生命与机动点随所选画面更新。</p>
<div class="scroll"><table><thead><tr><th>单位</th><th>职责</th><th>搭档</th><th>目标</th><th>生命</th><th>掩护资格</th><th>被动</th><th>射程</th><th>机动</th><th>威力</th><th>优先级</th></tr></thead><tbody id="roles"></tbody></table></div></section>
<footer><p id="meta"></p><details><summary>实验范围、判定与记录来源</summary>
<p>只含训练图。原策略为共享控制器，其他席位固定为 V13.12。首次分歧前两版指令逐条一致，之后最多连续五回合可在原回合末追加配合。终局差别包含此后所有决策与随机过程的影响，单个案例不能确定胜负原因。</p>
<p>九个案例按任务原序展示。优先纳入计划有掩护射线、输出开火、后续被普通攻击或预测推进的不同地图，再按原序补足。筛选不看胜负。上方汇总涵盖整批，地图只画分工后实战中的配对移动。坐标和席位从零开始，指令从一开始。深浅地形与未知点按当时的我方视野分别绘制。</p>
<p>预测虚线连接输出位和最多三个预测敌方端点。盾兵在输出位邻格、距来敌恰好近一格才符合方向要求。对两格以外（含两格）的非魔法普通攻击，符合条件的前排令伤害修正减 25 个百分点，多个守卫不叠加。盾兵未必是唯一提供者。显示的实损来自打击记录，不估算若无掩护会多损失多少。</p>
<p id="trace"></p></details></footer></main>
<script>(${view.toString()})(${JSON.stringify(db).replaceAll('<','\\u003c')})</script></html>\n`
}

export function report({verify=false}={}){
  const db=archive(),html=render(db)
  if(!verify&&!existsSync(file))writeFileSync(file,html,{encoding:'utf8',flag:'wx'})
  assert.equal(digest(readFileSync(file,'utf8')),digest(html),'Changed duty replay report')
  const turns=db.cases.flatMap(t=>t.turns)
  return {file,hash:digest(html),cases:db.cases.length,rounds:turns.length,
    rear:turns.filter(t=>t.frames.length===3).length,
    lines:turns.filter(t=>t.frames.at(-1).sources.length).length,
    triggers:turns.reduce((a,t)=>a+t.proofs.length,0)}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(JSON.stringify(report(values)))
}

