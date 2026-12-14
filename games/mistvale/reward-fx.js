// One short vignette per reward. All paths use the battlefield's hex scale.
// Progress is supplied by the board, never by a timer or a game RNG roll.
;(() => {
  'use strict'
  const M=globalThis.MV
  const tau=2*Math.PI,ink='#271727',gold='#ffd475',ivory='#fff5c9'
  const colors={treasure:'#ffbf48',bond:'#57eece',fragment:'#f5ce83',outpost:'#a1ed8d',city:'#9fbbff'}
  const clamp=t=>Math.max(0,Math.min(t,1))
  const ease=t=>1-(1-clamp(t))**3
  const paths=new Map()
  function paint(c,shape,fill,edge=ink,width=2){
    if(!paths.has(shape))paths.set(shape,new Path2D(shape))
    const path=paths.get(shape)
    if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(path)}
    if(fill){c.fillStyle=fill;c.fill(path)}
  }
  function wash(c,y,end,...colors){
    const gradient=c.createLinearGradient(0,y,0,end)
    colors.forEach((color,i)=>gradient.addColorStop(i/(colors.length-1),color))
    return gradient
  }
  function disk(c,x,y,r,color){
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill()
  }
  function glow(c,x,y,r,color){
    const light=c.createRadialGradient(x,y,0,x,y,r)
    light.addColorStop(0,color+'e0');light.addColorStop(.5,color+'66');light.addColorStop(1,color+'00')
    c.fillStyle=light;c.fillRect(x-r,y-r,2*r,2*r)
  }
  function star(c,x,y,size,color=ivory){
    c.save();c.translate(x,y);c.scale(size,size)
    paint(c,'M0 -9 Q1 -1 7 0 Q1 1 0 9 Q-1 1 -7 0 Q-1 -1 0 -9Z',color,null)
    c.restore()
  }
  function rays(c,t,color){
    c.save();c.translate(0,8)
    const beam=wash(c,-53,3,color+'00',color+'88',ivory+'ee')
    c.rotate(-1.08)
    for(let i=0;i<9;i++){
      c.save();c.scale(1,.77+.23*Math.cos(i*3+t*8))
      paint(c,'M-5 -56 L5 -56 1 0 H-1 Z',beam,null);c.restore()
      c.rotate(.27)
    }
    c.restore()
  }
  function crown(c){
    paint(c,'M-16 -9 L-7 -2 0 -13 7 -2 16 -9 13 8 H-13 Z',wash(c,-10,9,ivory,gold,'#bd631e'),ink,4)
    paint(c,'M-12 4 H12 M-12 7 H12',null,'#90421d',1.6)
    paint(c,'M0 -5 L4 0 0 4 -4 0Z','#eb3954','#753040')
    for(const x of [-15,0,15])disk(c,x,x?-9:-13,2,ivory)
  }
  // The normal token for a secret relic is a closed chest. Show the
  // actual relic here, once the player has opened it.
  function prize(c,{item,resource},t){
    if(item==='crown')crown(c)
    else if(item==='phoenix'){
      paint(c,'M-10 12 Q-13 6 -9 0 L-6 1 -8 -4 Q-4 -14 13 -17 L10 -6 5 -3 9 -4 Q6 10 -10 12Z',
        wash(c,-16,12,ivory,'#ff882d','#be2251'),ink,4)
      paint(c,'M-14 16 Q-1 0 8 -11 M-5 6 L3 4 M1 -2 L0 -7',null,ivory,2)
    }else if(item==='hourglass'){
      paint(c,'M-10 -12 H10 Q9 -4 2 0 Q10 6 10 12 H-10 Q-10 6 -2 0 Q-9 -4 -10 -12Z','#8e78bc',ink,4)
      paint(c,'M-7 -7 H7 L0 0Z M-8 11 L0 5 8 11 Z',ivory,null)
      paint(c,'M-12 -13 H12 M-12 13 H12',null,ink,7)
      paint(c,'M-12 -13 H12 M-12 13 H12',null,gold,4)
    }else if(item==='aurora'){
      paint(c,'M-13 -12 H13 Q11 0 3 3 V10 L11 13 V15 H-11 V13 L-3 10 V3 Q-11 0 -13 -12Z',
        wash(c,-14,12,ivory,'#47e7bd','#137677'),ink,4)
      paint(c,'M-12 -11 H12 M-4 3 H4 M-9 13 H9',null,gold,3)
      star(c,0,-5,.55)
    }else if(resource){
      M.drawSite(c,{x:0,y:4},{kind:'cache',type:resource},false,t*850)
    }else if(M.items[item]){
      c.scale(.57,.57);M.drawLoot(c,item,0,0,t*850)
    }else{
      paint(c,'M-15 -4 L-8 -12 H8 L15 -4 0 13 Z','#30bac4',ink,4)
      paint(c,'M-15 -4 L-8 -12 H8 L15 -4Z M-5 -4 H5 L0 13Z','#befff9',null)
    }
  }
  function treasure(c,t,fx){
    const open=ease((t-.1)/.36),lift=ease((t-.25)/.43)
    c.save();c.translate(0,6)
    // As the lid tips back, the brass bands give way to the red lining.
    c.translate(0,-open*10)
    paint(c,'M-25 1 V-7 Q-25 -17 -13 -17 H13 Q25 -17 25 -7 V1Z',
      wash(c,-17,0,'#d79048','#8b421f','#482332'),ink,5)
    paint(c,'M-18 0 V-11 L-14 -16 M18 0 V-11 L14 -16',null,gold,4)
    if(open>.25)paint(c,'M-22 0 Q-22 -11 -15 -11 H15 Q22 -11 22 0Z','#751f39','#d29649',3)
    c.restore()
    c.save();c.globalAlpha*=open;rays(c,t,colors.treasure)
    glow(c,0,5,38,colors.treasure);c.restore()
    paint(c,'M-26 6 L-23 25 H23 L26 6Z',wash(c,5,25,'#df8743','#8b3b20','#55282d'),ink,5)
    paint(c,'M-25 7 H25 M-21 23 H21 M-18 8 L-17 22 M18 8 L17 22',null,gold,3)
    paint(c,'M-6 6 H6 V15 L0 18 -6 15 Z',gold,ink,3)
    disk(c,0,11,2.6,'#761e38')
    if(lift){
      c.save();c.translate(0,5-25*lift);c.scale(lift,lift)
      glow(c,0,0,29,'#fff59f');prize(c,fx,t);c.restore()
    }
  }
  // Two different metals slide together. Redraw the lower overlap of
  // the first ring in front so that the links visibly interlock.
  function bond(c,t){
    const close=ease(t/.5),join=ease((t-.29)/.32)
    const x=30-20*close
    function link(offset,base,light,start=0,end=tau){
      c.beginPath();c.arc(offset,4,16,start,end)
      for(const [color,width] of [[ink,10],[base,6],[light,2]]){
        c.strokeStyle=color;c.lineWidth=width;c.stroke()
      }
    }
    link(-x,'#d48132',ivory)
    link(x,'#139087','#bbfff0')
    link(-x,'#d48132',ivory,.53,1.38)
    if(!join)return
    c.save();c.translate(0,1-21*join);c.scale(join,join)
    glow(c,0,1,26,colors.bond)
    paint(c,'M0 12 C-26 -4 -8 -17 0 -7 C8 -17 26 -4 0 12Z',wash(c,-10,11,'#fff0d1','#ff7c83','#c33559'),ink,4)
    star(c,-6,-5,.48);c.restore()
    c.save();c.rotate(t*.92)
    for(let i=0;i<2;i++){
      c.beginPath();c.ellipse(0,0,39,31,0,.3,.3+join*1.76)
      c.lineWidth=2;c.strokeStyle=i?gold:'#81ffe1';c.stroke()
      star(c,37,9,join*.89);c.rotate(Math.PI)
    }
    c.restore()
  }
  const pieces=[
    'M-25 -18 H-9 L-12 -9 -5 -4 -11 5 -7 18 H-25Z',
    'M-9 -18 H9 L5 -11 11 -1 6 8 10 18 H-7 L-11 5 -5 -4 -12 -9Z',
    'M9 -18 H25 V18 H10 L6 8 11 -1 5 -11Z',
  ]
  function fragment(c,t,{count=1}){
    const fit=ease((t-.08)/.45),complete=ease((t-.46)/.25)
    const paper=wash(c,-18,18,'#f7c671','#fff3bd','#edba67')
    paint(c,'M-28 -20 H28 V20 H-28 Z','#795233',ink,5)
    for(const s of [-1,1]){
      c.save();c.scale(s,1)
      paint(c,'M24 -23 H32 V23 H24Z',wash(c,-23,23,ivory,'#d79747',gold),'#452127',4)
      paint(c,'M25 -16 H31 M25 16 H31',null,'#a64b28',3)
      disk(c,28,22,2.4,'#84401d');c.restore()
    }
    for(const [i,p] of pieces.entries()){
      if(i>=count){paint(c,p,'#b8834f','#7b432c');continue}
      c.save()
      if(i===count-1){
        c.translate(16*(1-fit),-25*(1-fit));c.rotate((1-fit)*.33)
      }
      paint(c,p,paper,'#7d472c')
      if(i===0)paint(c,'M-23 1 L-18 -12 -13 1 -17 -2Z','#967248',null)
      if(i===1)paint(c,'M-3 12 L0 4 3 12 M0 7 V14',null,'#538250',2)
      c.restore()
    }
    c.save();c.globalAlpha*=fit
    disk(c,-19,10,2.5,'#b65b32')
    c.setLineDash([2,4]);c.lineDashOffset=1-t*7
    paint(c,['M-19 10 Q-15 8 -12 6','M-19 10 C-7 9 -10 -10 4 -10',
      'M-19 10 C-7 9 -10 -10 4 -10 Q15 -12 17 5'][count-1],null,'#a63c29',2.4)
    c.restore()
    if(count===3&&complete){
      c.save();c.translate(16,7);c.scale(complete,complete)
      glow(c,0,0,18,'#ffd368')
      paint(c,'M-5 -6 L5 5 M5 -6 L-5 5',null,'#c02d23',4)
      star(c,6,-6,.75);c.restore()
    }
    for(let i=0;i<3;i++){
      c.save();c.translate((i-1)*12,23)
      paint(c,'M0 -5 L5 0 0 5 -5 0Z',i<count?gold:'#76403d',ink,3)
      c.restore()
    }
  }
  // The cloth unfurls from the pole and rises as its lower edge ripples.
  function banner(c,t,color){
    const raise=ease((t-.06)/.57)
    c.save();c.translate(0,36*(1-raise));c.scale(.16+.84*raise,1)
    const wave=3*Math.sin(13*t)
    c.beginPath();c.moveTo(0,0)
    c.bezierCurveTo(17,-5-wave,21,5+wave,39,0)
    c.lineTo(31,11+wave);c.lineTo(39,22)
    c.bezierCurveTo(22,27+wave,17,17-wave,0,22)
    c.closePath();c.lineWidth=4;c.strokeStyle=ink;c.stroke()
    c.fillStyle=color;c.fill()
    c.fillStyle=wash(c,-3,24,'#ffffff66','#1a243a00','#22254266');c.fill()
    paint(c,'M15 3 L20 10 15 18 10 10Z',ivory,ink,2)
    paint(c,'M25 3 L23 19',null,'#22182e47',2)
    c.restore()
  }
  function outpost(c,t,fx,color){
    paint(c,'M-32 16 L0 7 32 16 V24 L0 33 -32 24Z','#7c4b2b',ink,4)
    paint(c,'M-33 15 L0 6 33 15 0 25Z',wash(c,6,24,'#4b822c','#9aca52'),ink,3)
    for(const s of [-1,1]){
      c.save();c.scale(s,1);c.translate(11,2)
      paint(c,'M0 17 V1 L4 -3 8 1 V14 L10 12 V1 L14 -3 18 1 V13 L0 17Z',
        wash(c,-3,15,'#f7c075','#7c3924'),ink,3)
      paint(c,'M0 8 H19',null,'#58352b',4)
      c.restore()
    }
    c.translate(-12,-29)
    banner(c,t,color)
    paint(c,'M0 46 V-3',null,ink,7)
    paint(c,'M0 46 V-3',null,gold,3)
    disk(c,0,-3,4.7,ink);disk(c,0,-3,3,gold)
    star(c,-2,-5,.7)
  }
  function city(c,t,fx,color){
    const rise=ease(t/.45),open=ease((t-.25)/.35),claim=ease((t-.42)/.3)
    c.translate(0,13*(1-rise))
    if(claim){
      c.save();c.globalAlpha*=claim;rays(c,t,colors.city);c.restore()
    }
    for(const s of [-1,1]){
      c.save();c.scale(s,1);c.translate(24,-31)
      c.save();c.scale(.48,.56);banner(c,t,color);c.restore()
      paint(c,'M0 -2 V25',null,ink,4)
      paint(c,'M0 -2 V25',null,gold,2)
      disk(c,0,-2,2.5,gold)
      c.restore()
    }
    const granite=wash(c,-12,26,'#fbefd5','#93a6c6','#414669')
    paint(c,'M-29 27 V-6 H29 V27Z',granite,ink,4)
    for(const s of [-1,1]){
      c.save();c.scale(s,1);c.translate(23,-10+10*(1-rise))
      paint(c,'M-7 36 V9 L-10 6 V-5 H-5 V0 H-2 V-5 H2 V0 H5 V-5 H10 V6 L7 9 V36Z',granite,ink,4)
      paint(c,'M-8 6 H8 M0 13 V19 M-7 25 H7',null,'#313451',3)
      paint(c,'M-9 -4 H-6 M-1 -4 H1 M6 -4 H9 M-8 4 H8',null,ivory,1.6)
      c.restore()
    }
    paint(c,'M-14 27 V6 Q-14 -7 0 -9 Q14 -7 14 6 V27Z',granite,ink,3)
    const door='M-10 26 V9 Q-10 1 0 -3 Q10 1 10 9 V26Z'
    paint(c,door,wash(c,-3,26,'#914119',gold,ivory),ink,3)
    c.save();c.clip(paths.get(door))
    for(const s of [-1,1]){
      c.save();c.scale(s,1);c.translate(open*9,0)
      paint(c,'M0 -4 H12 V27 H0 Z','#8b4327')
      paint(c,'M0 12 H10 M0 21 H10',null,gold,2);c.restore()
    }
    c.restore()
    if(claim){
      c.save();c.translate(0,-30+12*claim);c.scale(claim,claim)
      glow(c,0,0,24,'#ffe67d');crown(c);c.restore()
    }
  }
  const painters={treasure,bond,fragment,outpost,city}
  function draw(c,fx){
    const {point,reward,still,side=0}=fx
    const t=still?.78:clamp(fx.t),color=colors[reward]
    if(!color)return
    c.save()
    c.translate(point.x,point.y-9)
    c.lineJoin='round';c.lineCap='round'
    c.globalAlpha*=clamp((1-t)/.18)
    const size=.75+.25*ease(t/.24)
    c.scale(size,size)
    glow(c,0,0,61,color)
    c.beginPath();c.ellipse(0,23,33,8,0,0,tau)
    c.fillStyle='#110f2980';c.fill()
    c.save();painters[reward](c,t,fx,M.colors[side]??M.colors[0]);c.restore()
    for(let i=0;i<7;i++){
      const a=tau*(i+.22)/7,r=37+8*Math.sin(t*3+i)
      const size=clamp(Math.sin(7*t+i*3))*1.05
      if(size)star(c,Math.cos(a)*r,Math.sin(a)*r*.85,size,i%2?ivory:color)
    }
    c.restore()
  }
  M.rewardFX={draw}
})()
