// Canvas-only combat feedback. Paths and particles are derived from the
// animation clock. No visual effect rolls dice or touches the committed save.
;(() => {
  'use strict'
  const M=globalThis.MV
  const tau=Math.PI*2,clamp=t=>Math.min(1,Math.max(0,t)),ease=t=>1-(1-clamp(t))**3
  const palette={
    crit:['#ff862e','#ffe083'],precision:['#9582ff','#a4faff'],
    heal:['#26d986','#adffd4'],restore:['#2988fb','#9fecff'],
    buff:['#e89c30','#fff09e'],debuff:['#af387f','#ffaacb'],
    fire:['#f2442e','#ffb269'],storm:['#4797ff','#cbfaff'],
    treasure:['#ffbf48','#ffe7a5'],bond:['#57eece','#baffee'],fragment:['#f5ce83','#ffebbc'],
    outpost:['#88d475','#cdffa5'],city:['#9fbbff','#d2e3ff'],contested:['#f5765f','#ffbaa6'],
    eclipse:['#8530da','#f1b9ff'],stone:['#d67939','#ffdda0'],shot:['#70dae0','#e7fdff']
  }
  function element(skill) {
    if(skill.kind!=='attack')return skill.kind
    if(['skybolt','art_kolan'].includes(skill.id))return 'storm'
    if(['swiftshot','piercingtip','art_corven'].includes(skill.id))return 'shot'
    if(['impact','earthshaker','art_tamu'].includes(skill.id))return 'stone'
    if(['eclipse','soulshard','art_sethi'].includes(skill.id))return 'eclipse'
    return 'fire'
  }
  const glyphs={
    heal:new Path2D('M-4 -12 H4 V-4 H12 V4 H4 V12 H-4 V4 H-12 V-4 H-4Z'),
    restore:new Path2D('M0 -14 Q17 5 0 12 Q-17 5 0 -14Z'),
    guard:new Path2D('M0 -13 L11 -9 V-1 Q10 8 0 14 Q-10 8 -11 -1 V-9Z'),
    arrow:new Path2D('M0 -12 L13 0 V7 L0 -1 -13 7 V0Z'),
    gem:new Path2D('M0 -13 L8 0 0 13 -8 0 Z'),
    star:new Path2D('M0 -21 L3 -3 14 0 3 3 0 21 -3 3 -14 0 -3 -3 Z')
  }
  const mix=(a,b,t)=>a+(b-a)*t
  function glow(c,x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,color+'dd');g.addColorStop(.45,color+'66');g.addColorStop(1,color+'00')
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
  }
  function ring(c,r,color,width,start=0,span=tau){
    c.beginPath();c.arc(0,0,r,start,start+span)
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  // Four hooked brackets converge on a perfect strike. The second ring
  // spins in the opposite direction as the impact opens up.
  function lock(c,r,t,light){
    c.save();c.rotate((1-t)*.5)
    for(let i=0;i<4;i++){
      c.beginPath();c.moveTo(r+4,-10);c.lineTo(r-5,0);c.lineTo(r+4,10)
      c.strokeStyle='#271e50';c.lineWidth=5;c.stroke()
      c.strokeStyle=light;c.lineWidth=2.5;c.stroke()
      ring(c,r+7,'#ffffffcc',1,.18+t*.2,1)
      c.rotate(tau/4)
    }
    c.restore()
  }
  function bolt(c,x,y,dx,dy,t,base,light){
    c.beginPath();c.moveTo(x,y)
    const count=8,phase=Math.floor(t*8)
    for(let i=1;i<count;i++){
      const wave=Math.sin(i*8+phase)*9
      c.lineTo(x+dx*i/count+(Math.abs(dy)>10?wave:0),y+dy*i/count+wave)
    }
    c.lineTo(x+dx,y+dy)
    c.lineJoin='round';c.strokeStyle=base+'99';c.lineWidth=7;c.stroke()
    c.strokeStyle=light;c.lineWidth=3;c.stroke()
    c.strokeStyle='white';c.lineWidth=1.1;c.stroke()
  }
  function windup(c,fx){
    const {t,source:a,point:b,element:k,impact}=fx
    const [base,light]=palette[k??impact]
    const x=b.x-a.x,y=b.y-a.y
    if(impact==='precision')lock(c,68-36*ease(t),t,palette.precision[1])
    c.translate(-x,-y)
    if(k){
      glow(c,0,0,38,base)
      ring(c,17+19*ease(t),light,2)
      for(let i=0;i<4;i++)ring(c,40,base,3,t*3+i*tau/4,.91)
    }
    if(!k&&!fx.ranged)return
    const u=clamp((t-.12)/.88)
    if(k==='storm'){
      bolt(c,0,0,x*u,y*u,t,base,light)
      return
    }
    // The glowing trail follows the very same trajectory as its leading star.
    const arch=k==='shot'||k==='stone'?0:k==='fire'?46:24
    for(let i=9;i>=0;i--){
      const v=Math.max(0,u-i*.046),r=1-i*.09
      const px=x*v,py=y*v-arch*Math.sin(v*Math.PI)
      c.fillStyle=i<3?light:base
      c.beginPath();c.arc(px,py,6*r,0,tau);c.fill()
      if(i===0){
        c.translate(px,py);glow(c,0,0,20,base);c.rotate(u*2)
        c.fillStyle='white';c.fill(glyphs.star)
      }
    }
  }
  function shards(c,t,k,base,light){
    const count=k==='precision'?20:14
    for(let i=0;i<count;i++){
      const a=tau*i/count+.21,r=(38+((i*7)%9)*5)*ease(t)
      c.save();c.translate(Math.cos(a)*r,Math.sin(a)*r+17*t*t)
      c.rotate(a+tau/4)
      const size=(1-t)*(.32+i%4*.14)
      c.scale(size*.42,size)
      c.fillStyle=i%3?light:base;c.fill(glyphs.gem);c.restore()
    }
  }
  function cleave(c,t,base,light){
    const r=18+ease(t)*50
    c.rotate(-.75)
    c.beginPath()
    c.moveTo(-r,13);c.quadraticCurveTo(0,-20,r,-8)
    c.quadraticCurveTo(0,-4,-r,13)
    c.fillStyle=base;c.strokeStyle=base+'66';c.lineWidth=9;c.stroke();c.fill()
    c.save();c.scale(1,.48);c.fillStyle=light;c.fill();c.restore()
    c.rotate(.75)
  }
  function flourish(c,t,k,skill,base,light){
    const down=k==='debuff',direction=down?-1:1
    const seal=glyphs[k]??(skill.stat==='crit'?glyphs.star:
      ['guard','physicalDefense','magicDefense'].includes(skill.stat)&&!down?glyphs.guard:glyphs.arrow)
    c.save();c.scale(1,.44);c.translate(0,65)
    ring(c,27+ease(t)*16,light,3)
    ring(c,20+ease(t)*18,base,2)
    c.restore()
    for(let i=0;i<8;i++){
      const u=(t+i/8)%1
      c.save()
      c.translate((i%2?-1:1)*(18+i*3),direction*(36-u*82))
      const size=.44*Math.sin(u*Math.PI)
      c.scale(size,size)
      c.fillStyle=i%2?light:'#fff';c.fill(k==='heal'?glyphs.heal:glyphs.star)
      c.restore()
    }
    c.translate(0,direction*(15-48*ease(t)))
    c.scale(1.18,1.18*direction)
    c.lineWidth=5;c.strokeStyle='#101420dd';c.stroke(seal)
    c.fillStyle=base;c.fill(seal);c.strokeStyle=light;c.lineWidth=2;c.stroke(seal)
  }
  function draw(c,fx){
    const {t,point,kick,impact,element:k}=fx
    c.save();c.translate(point.x,point.y);c.lineJoin='round'
    if(!kick)windup(c,fx)
    else{
      const theme=impact??k,[base,light]=palette[theme]
      c.globalAlpha=1-clamp((t-.44)/.56)
      if(fx.still){
        ring(c,36,base,4);ring(c,40,light,2)
      }else if(fx.skill&&fx.skill.kind!=='attack'){
        glow(c,0,7,56,base)
        flourish(c,t,k,fx.skill,base,light)
      }else{
        glow(c,0,0,67*(1-.4*t),base)
        if(k==='storm')bolt(c,-62,-97,62,97,t,...palette.storm)
        else if(k==='eclipse'){
          const r=26*(1-t)
          c.fillStyle='#180e38';c.beginPath();c.arc(0,0,r,0,tau);c.fill()
          ring(c,r,palette.eclipse[1],3)
        }
        ring(c,5+ease(t)*47,light,3*(1-t)+.5)
        shards(c,t,theme,base,light)
        if(impact==='precision'){
          lock(c,25+ease(t)*31,1-t,light)
          cleave(c,t,base,light)
          c.rotate(tau/4);cleave(c,t,base,light)
        }else if(impact==='crit'){
          c.save();c.rotate(-.75)
          ring(c,33+16*ease(t),base,6,.37,2.33)
          ring(c,39+18*ease(t),light,1.5,.65,2)
          c.restore()
          cleave(c,t,base,light)
        }else if(k==='shot')cleave(c,t,base,light)
        else if(k==='stone'){
          c.translate(0,29);c.scale(1,.37);ring(c,10+ease(t)*54,light,4)
        }
        const r=(1-t)*(impact?1.8:1.15)
        c.scale(r,r)
        c.fillStyle='#fffefa';c.fill(glyphs.star)
      }
    }
    c.restore()
  }
  // Draw the caption at display scale so it remains readable on a phone and
  // at minimum zoom. Reserve the space used by the command strip and minimap.
  function caption(board,c,f,t,occupied){
    const [base,light]=palette[f.theme]
    const scale=Math.min(1.24,Math.max(.86,board.scale)),mid=board.x+f.x*board.scale
    const y=board.y+(f.y-64)*board.scale-(f.still?22:18+22*ease(t))
    const cap=(a,n,b)=>Math.min(b,Math.max(a,n))
    c.save();c.setTransform(board.dpr,0,0,board.dpr,0,0)
    const font=f.impact?'900 20px system-ui':'bold 17px system-ui'
    c.font=font
    const length=c.measureText(f.label).width
    c.font='bold 13px system-ui'
    const detail=f.detail?c.measureText(f.detail).width:0
    const r=Math.min(Math.max(length,detail)/2+16,(board.w-24)/(scale*2))
    const h=f.detail?26:17
    let x=cap(8+r*scale,mid,board.w-8-r*scale)
    const mini=board.mini.parentElement
    let top=board.top+4+h*scale,bottom=board.h-board.bottom-5-h*scale
    if(!mini.hidden&&x+r*scale>board.w-mini.offsetWidth-14)bottom=Math.min(bottom,board.h-mini.offsetHeight-22-h*scale)
    if(bottom<top){
      x=Math.min(x,board.w-mini.offsetWidth-r*scale-18)
      x=Math.max(x,8+r*scale)
      bottom=board.h-board.bottom-5-h*scale
    }
    // Older splash labels move up before a new one lands, including when
    // the two recipients share a row. The latest result has priority.
    const offset=h*scale+4
    const left=x-r*scale-3,right=x+r*scale+3
    // At the northern edge there may be no room above a chest or flag.
    // Place its caption below the tile instead of obscuring the artwork.
    const anchor=board.y+f.y*board.scale
    const below=anchor+34*board.scale+offset
    const under=f.reward&&anchor-54*board.scale-offset<top&&below<=bottom
    const baseY=cap(top,under?below:y,Math.max(top,bottom))
    const neighbors=occupied.filter(rect=>rect.left<right&&left<rect.right)
    const row=[baseY,...neighbors.map(rect=>rect.top-offset),...neighbors.map(rect=>rect.bottom+offset)]
      .find(value=>value>=top&&value<=Math.max(top,bottom)&&neighbors.every(rect=>
        value+offset<=rect.top||value-offset>=rect.bottom))
    if(row===undefined){c.restore();return}
    occupied.push({left,right,top:row-offset,bottom:row+offset})
    c.translate(x,row);c.scale(scale,scale)
    c.globalAlpha=clamp((1-t)*4)
    c.lineJoin='round';c.textAlign='center';c.textBaseline='middle'
    c.beginPath();c.moveTo(-r,0);c.lineTo(-r+8,-h);c.lineTo(r-8,-h);c.lineTo(r,0)
    c.lineTo(r-8,h);c.lineTo(-r+8,h);c.closePath()
    c.fillStyle='#0a1226ed';c.fill()
    c.strokeStyle='#18101abc';c.lineWidth=4;c.stroke()
    c.strokeStyle=base;c.lineWidth=2;c.stroke()
    if(f.detail){
      c.fillStyle='#fff';c.fillText(f.detail,0,-11,2*r-21)
    }
    c.font=font;c.fillStyle=light;c.fillText(f.label,0,f.detail?9:0,2*r-21)
    c.restore()
  }
  function feedback(s,u,ev,skill){
    const en=document.documentElement.lang.startsWith('en')
    const values=[],details=[]
    if(skill)details.push(skill.name[en?'en':'zh'])
    if(ev.miss)values.push(en?'Miss':'未命中')
    if(ev.impact==='precision')values.push(en?'Perfect strike':'会心一击')
    if(ev.impact==='crit')values.push(en?'Critical':'暴击')
    if(ev.damage)values.push('−'+ev.damage)
    if(ev.amount)values.push('HP +'+ev.amount)
    if(ev.sp)values.push('SP +'+ev.sp)
    if(ev.move)values.push((en?'Move +':'移动 +')+ev.move)
    if(skill?.kind==='buff'||skill?.kind==='debuff'){
      const n=M.skillInfo(u,ev.skill,undefined,s).power
      const name={damage:['伤害','Damage'],guard:['减伤','Guard'],accuracy:['命中','Accuracy'],evade:['闪避','Evasion'],
        crit:['暴击','Crit'],physicalDefense:['物防','Phys def'],magicDefense:['魔防','Magic def'],
        physicalDamage:['物伤','Phys dmg'],magicDamage:['魔伤','Magic dmg']}[skill.stat]
      if(name)values.push(name[+en]+(n>0?' +':' −')+Math.abs(n)+(['accuracy','evade'].includes(skill.stat)?'':'%'))
    }
    if(ev.dispels)details.push((en?'Dispel ×':'驱散 ×')+ev.dispels)
    if(ev.cleanses)details.push((en?'Cleanse ×':'净化 ×')+ev.cleanses)
    return {label:values.join(' ')||details.pop(),detail:details.join(' · ')}
  }
  // Each animation receives a visual clone. A chain forks from its first
  // visible recipient, never from a unit still hidden on another hex.
  async function play(board,ev,u,v,origin,tween,fast,still){
    const fx=board.effect,skill=ev.kind==='skill'?M.skills[ev.skill]:null
    const impact=ev.impact,kind=skill?element(skill):null,chain=origin!==u
    const coords=p=>({ ...M.center(p.x,p.y),z:p.z??0 })
    const a=coords(origin),b=coords(v),ranged=ev.range==='ranged'
    Object.assign(fx,{action:true,skill,impact,element:kind,source:{x:a.x,y:a.y-13},
      point:{x:b.x,y:b.y-13},ranged,still})
    board.reveal(v,board.overviewing||board.scale<.5||board.y+b.y*board.scale<board.top+94)
    if(skill&&!chain)M.sound(kind)
    if(ev.selfCost){
      u.hp-=ev.selfCost
      board.effects.push({...coords(u),label:'−'+ev.selfCost,color:'#ff9b99',time:performance.now(),duration:fast?410:770})
    }
    if(!still)await tween(skill?(chain?150:255):impact==='precision'?230:165,t=>{
      fx.t=t
      if(!skill){
        const thrust=ease((t-.15)/.85)*(ranged?.08:.47)
        fx.dx=(b.x-a.x)*thrust;fx.dy=(b.y-a.y)*thrust-5*Math.sin(t*Math.PI)
      }
    })
    const {dx=0,dy=0}=fx
    fx.target=v.id;fx.t=0;fx.kick=true
    if(skill)v.hp+=(ev.amount??0)-(ev.damage??0)
    else v.hp=ev.hp
    if(impact)M.sound(impact)
    if(ev.miss)M.sound('miss')
    // The newest hit at a hex replaces a previous caption at high playback speed.
    board.effects=board.effects.filter(f=>f.z!==b.z||f.x!==b.x||f.y!==b.y)
    board.effects.push({...b,...feedback(board.s,u,ev,skill),impact,theme:impact??kind,still,
      time:performance.now(),duration:fast?450:950})
    await tween(still?210:impact==='precision'?455:chain?270:390,t=>{
      fx.t=t;fx.dx=dx*(1-ease(t));fx.dy=dy*(1-ease(t))
      if(!still&&ev.damage)fx.shake=Math.sin(t*20)*(impact?10:6)*(1-t)**2
    })
  }
  M.battleFX={play,draw,caption}
})()
