// All hit testing, animation and the minimap share the same world coordinates.
;(() => {
  'use strict'
  const M = globalThis.MV
  M.center = (x,y) => ({x:64+72*x,y:72+84*y+42*(x&1)})
  const layer = p => p.z ?? 0
  const same = (a,b) => a && b && a.x===b.x && a.y===b.y && layer(a)===layer(b)
  const pos = p => M.center(p.x,p.y)
  const cap = (a,v,b) => Math.max(a,Math.min(v,b))
  const mix = (a,b,f) => a+(b-a)*f
  const sprites = new Image()
  sprites.src = 'art/sprites.png'
  const frames = [
    [6,6,352,340],[378,4,332,344],[735,25,340,321],[1093,0,355,345],
    [0,350,360,354],[366,356,348,348],[720,356,357,351],[1118,387,312,316],
    [3,741,351,339],[378,723,329,360],[725,736,351,340],[1080,732,366,348],
  ]
  function pick(map,x,y,z) {
    const col=Math.round((x-64)/72)
    for(let i=col-1;i<=col+1;i++){
      const row=Math.floor((y-30-42*(i&1))/84)
      if(row<0||row>=map.h||i<0||i>=map.w) continue
      const p=M.center(i,row), dy=Math.abs(y-p.y)
      if(dy<=42 && Math.abs(x-p.x)+dy*24/42<=48.01) return {x:i,y:row,z}
    }
  }
  const hex = new Path2D('M-48 0 L-24 -42 H24 L48 0 24 42 H-24Z')
  const watchtower = new Path2D('M-9 -8 H-5 V-4 H-2 V-8 H2 V-4 H5 V-8 H9 V0 H7 V8 H-7 V0 H-9 Z')
  const shield = new Path2D('M0 -13 L11 -9 V-2 Q11 7 0 13 Q-11 7 -11 -2 V-9Z')
  const palisade = new Path2D('M-19 35 V25 L-16 22 -13 25 V28 H-11 V25 L-8 22 -5 25 V28 H-3 V25 L0 22 3 25 V28 H5 V25 L8 22 11 25 V28 H13 V25 L16 22 19 25 V35Z')
  const parapet = new Path2D('M-20 36 V24 H-13 V28 H-8 V24 H-3 V28 H3 V24 H8 V28 H13 V24 H20 V36Z')
  const pennant = new Path2D('M-9 -10 H12 L9 -2 L12 6 H-9 Z')
  const diamond = new Path2D('M0 -8 L7 0 0 8 -7 0Z')
  const star = new Path2D('M0 -10 L3 -3 10 0 3 3 0 10 -3 3 -10 0 -3 -3Z')
  const gateColors={cave:'#ffb174',wind:'#79f4ff',rift:'#eea3ff'}
  const known=(s,p)=>!s.fog||M.explored(s,p)
  // Tileable, low-contrast banks of mist. Nothing in this texture depends on
  // the hidden terrain, the turn clock or the simulation's random stream.
  const clouds=[]
  function cloudTile(z){
    if(clouds[z])return clouds[z]
    const tile=document.createElement('canvas'),size=256
    tile.width=tile.height=size
    const c=tile.getContext('2d'),image=c.createImageData(size,size)
    const base=[[16,29,46],[24,21,46],[28,45,70]][z]
    let seed=641+z
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216
    const noise=Float32Array.from({length:size*size},random)
    const value=(x,y)=>noise[(x&255)+256*(y&255)]
    function octave(x,y,n){
      const a=Math.floor(x),b=Math.floor(y),mask=n-1
      const row=j=>mix(value(a&mask,j&mask),value((a+1)&mask,j&mask),x-a)
      return mix(row(b),row(b+1),y-b)
    }
    for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++){
      const v=y/32+.9*octave(x/64,y/64,4)
      const t=.46*octave(x/64,v,4)+.28*octave(x/32,v*2,8)+
        .16*octave(x/16,v*4,16)+.10*value(x,y)
      const light=Math.round(t*14)/14
      image.data[i++]=base[0]+light*35
      image.data[i++]=base[1]+light*50
      image.data[i++]=base[2]+light*56
      image.data[i++]=255
    }
    c.putImageData(image,0,0)
    return clouds[z]=tile
  }
  // One half-resolution overlay serves all three views. Cut explored cells
  // out in a single fill to avoid thin seams between neighboring hexes.
  const corners=[[-24,-42],[24,-42],[48,0],[24,42],[-24,42],[-48,0]]
  function fogSheet(map,bg,z,mask){
    if(!mask?.includes(1))return null
    const sheet=document.createElement('canvas')
    sheet.width=bg.width/2;sheet.height=bg.height/2
    const c=sheet.getContext('2d'),open=new Path2D(),rim=new Path2D(),bank=new Path2D()
    const pattern=c.createPattern(cloudTile(z),'repeat')
    c.fillStyle=pattern
    c.fillRect(0,0,sheet.width,sheet.height)
    c.save();c.scale(2.65,2.25);c.globalAlpha=.39
    c.fillRect(0,0,sheet.width,sheet.height);c.restore()
    c.scale(.5,.5)
    for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
      if(mask[x+y*map.w])continue
      const p=M.center(x,y)
      open.addPath(hex,new DOMMatrix().translateSelf(p.x,p.y))
      M.neighbors(x,y).forEach((q,i)=>{
        if(q.x>=0&&q.y>=0&&q.x<map.w&&q.y<map.h&&!mask[q.x+map.w*q.y])return
        const [ax,ay]=corners[i],[bx,by]=corners[(i+1)%6]
        rim.moveTo(p.x+ax,p.y+ay);rim.lineTo(p.x+bx,p.y+by)
        if(i===3&&q.y<map.h){
          bank.moveTo(p.x+10,p.y+ay);bank.lineTo(p.x-10,p.y+by)
        }
      })
    }
    c.lineCap='round'
    for(const [width,color] of [[40,'#88bcd022'],[24,'#a1d0e023'],[10,'#adcfe937']]){
      c.strokeStyle=color;c.lineWidth=width;c.stroke(rim)
    }
    c.globalCompositeOperation='destination-out'
    c.fillStyle='#000';c.fill(open)
    c.globalCompositeOperation='source-over'
    for(const [width,color] of [[26,'#101a365e'],[12,'#09192f66'],[3,'#a4d2e3bb']]){
      c.strokeStyle=color;c.lineWidth=width;c.stroke(rim)
    }
    // Tall roofs and peaks in the prepainted terrain can extend above the
    // northern edge of a hidden hex. Feather that lip irrespective of terrain.
    c.globalCompositeOperation='destination-over'
    pattern.setTransform(new DOMMatrix().scaleSelf(2))
    c.strokeStyle=pattern
    for(const [width,alpha] of [[60,1],[66,.8],[72,.45],[78,.2]]){
      c.globalAlpha=alpha;c.lineWidth=width;c.stroke(bank)
    }
    return sheet
  }
  // The rim identifies the holder. Gold bars give the defense rank, distinct
  // from building tiers on pennants and numbered flags on mission sites.
  function fortShield(c,p){
    c.lineJoin='round'
    c.strokeStyle='#0d1421';c.lineWidth=5;c.stroke(shield)
    c.fillStyle='#162539';c.fill(shield)
    c.strokeStyle=M.colors[p.side];c.lineWidth=2.5;c.stroke(shield)
    c.fillStyle='#ffeb9d'
    for(let i=0;i<p.level;i++)c.fillRect((i-(p.level-1)/2)*4.5-1.3,-6,2.6,11)
  }
  function fortWall(c,p){
    const {x,y}=pos(p),wood=p.level===1,wall=wood?palisade:parapet
    c.save();c.translate(x,y)
    c.strokeStyle='#1d202d';c.lineWidth=3;c.lineJoin='round';c.stroke(wall)
    c.fillStyle=wood?'#9b5024':p.level===2?'#586474':'#59467c';c.fill(wall)
    c.fillStyle=wood?'#ffca70':'#f8efd0'
    if(wood)for(let i=-17;i<17;i+=8)c.fillRect(i,24,2,10)
    else{
      for(const x of [-20,-8,3,13])c.fillRect(x,24,5,2)
      c.fillStyle='#292e3d'
      for(const x of [-14,-3,8])c.fillRect(x,31,2,5)
    }
    c.fillStyle=M.colors[p.side];c.fillRect(-20,29,40,2)
    if(p.level===3)for(const edge of [-17,17]){
      c.save();c.translate(edge,24);c.scale(.72,.85)
      c.stroke(diamond);c.fillStyle='#8a8cff';c.fill(diamond)
      c.fillStyle='#afffff';c.fillRect(-3,-4,3,8)
      c.restore()
    }
    c.restore()
  }
  // A garrison changes the banner, not the city's construction path. Keep
  // the unit, HP bar and original flying banner clear when the keep is held.
  function capital(c,s,p,overview){
    const {x,y}=pos(p),level=M.capitalLevel(s,p.side)
    c.save()
    c.imageSmoothingEnabled=false
    if(overview||level<=1)c.drawImage(p.art,x-48,y-96,96,128)
    else{
      const image=M.buildingArt('capital',level,s.eco.capitals[p.side].type)
      const occupied=s.units.some(u=>same(u,p))
      // The original pennant was anchored to a tall tower. Continue its
      // pole behind the new roof, which varies in height between branches.
      c.fillStyle='#50382a';c.fillRect(x+28,y-46,4,occupied?22:45)
      c.fillStyle='#fbdb82';c.fillRect(x+28,y-46,2,occupied?22:45)
      if(occupied)c.drawImage(image,x+11,y-54,42,42)
      else c.drawImage(image,x-44,y-64,88,88)
    }
    // A capital can house one faction building. Keep the lord and pennant
    // visible, and leave overview thumbnails independent of live ownership.
    const local=s.eco?.heritage?.[p.side]
    if(!overview&&local)c.drawImage(M.buildingArt(local.type,local.level),x-48,y-49,35,35)
    c.restore()
  }
  // A guardian covers the tile's own marker. Keep the replacement visible
  // at its feet, separate from the numbered flag, temper and health bar.
  const badges=new Map()
  M.guardianBadge=({kind,resource})=>{
    const key=kind+'/'+resource
    if(badges.has(key))return badges.get(key)
    const image=document.createElement('canvas')
    image.width=image.height=64
    const c=image.getContext('2d')
    c.imageSmoothingEnabled=false
    const ink='#111d28',rim={village:'#ffce7d',node:'#84f0cc',fragment:'#ffe287',cache:'#afe1ff',camp:'#ffbd85'}[kind]
    const box=(x,y,w,h,k)=>{c.fillStyle=k;c.fillRect(x,y,w,h)}
    c.beginPath();c.arc(32,32,27,0,Math.PI*2)
    c.fillStyle=ink;c.fill()
    c.lineWidth=10;c.strokeStyle=ink;c.stroke()
    c.lineWidth=4;c.strokeStyle=rim;c.stroke()
    if(kind==='fragment')M.drawLoot(c,'fragment',32,33)
    else if(kind==='camp'){
      for(let i=0;i<9;i++){
        box(30-2*i,14+4*i,4+4*i,4,'#cc7347')
        box(30-2*i,14+4*i,4+2*i,4,'#ffd588')
        if(i>4)box(31-i,14+4*i,2*i-5,4,ink)
      }
      box(10,49,44,3,'#f3cc85')
      box(26,10,4,7,'#fff4c7');box(34,10,4,7,'#fff4c7')
    }else if(kind==='village'){
      box(16,30,32,18,'#df9848');box(16,32,26,16,'#fff2bf')
      box(26,36,9,12,'#522d25');box(37,35,6,6,'#825643')
      for(let i=0;i<5;i++){
        box(12+4*i,28-4*i,40-8*i,5,'#df583a')
        box(12+4*i,28-4*i,8,4,'#ffad6d')
      }
    }else{
      c.drawImage(M.stamp(resource),5,8,48,48)
      c.strokeStyle=ink;c.lineWidth=5;c.lineJoin='round'
      if(kind==='node'){
        c.translate(47,16)
        box(-12,-11,8,36,ink);box(-10,-9,4,32,'#ffeba6')
        c.stroke(pennant);c.fillStyle=rim;c.fill(pennant)
      }else{
        c.translate(48,14);c.stroke(star);c.fillStyle='#fff3a6';c.fill(star)
      }
    }
    badges.set(key,image)
    return image
  }
  // Translate committed events into map feedback. A guardian's envoy can be
  // several cells away, and the final fragment can open a chest on another layer.
  function rewardInfo(s,ev,count,en){
    const T=(zh,english)=>en?english:zh
    const L=name=>en?name.en:name.zh
    const side=ev.side??0
    const claimed=side?T('敌军占领','Rival claim'):T('已占领','Claimed')
    if(ev.kind==='bound'){
      const ally=s.units.find(u=>u.id===ev.ally)
      if(!ally)return
      return {reward:'bond',at:ally,label:L(M.creatures[ev.type].name),
        detail:ally.acted?T('收服成功 · 下回合行动','Recruited · Ready next turn'):T('收服成功 · 可立即行动','Recruited · Ready now')}
    }
    if(ev.kind==='loot'){
      const item=M.items[ev.item]
      if(ev.item==='fragment')return {reward:'fragment',at:ev,count,
        label:L(item.name)+'  '+count+'/3',detail:count===3?T('藏宝图已拼合','Map complete'):T('收集进度','Collected')}
      return {reward:'treasure',at:ev,item:ev.item,label:L(item.name)+(ev.item==='purse'?T('  +12 金币','  +12 gold'):''),
        detail:item.rare?T('获得秘宝','Relic found'):T('获得宝物','Treasure found')}
    }
    if(ev.kind==='economy'&&ev.op==='collect')return {reward:'treasure',at:ev,resource:ev.type,
      label:L(M.ecoResourceNames[ev.type])+' +'+ev.amount,detail:side?T('敌军拾取','Rival supplies'):T('拾取物资','Supplies')}
    if(ev.kind==='capture')return {reward:'outpost',at:ev,label:T('村庄','Village'),
      detail:claimed+' · +'+M.villageIncome(s,ev)+T(' 金币/回合',' gold/round')}
    if(ev.kind==='economy'&&ev.op==='occupy'){
      const site=M.ecoInspect(s,ev)
      const change=site.kind==='node'?' · '+L(M.ecoResourceNames[ev.type])+' +'+site.amount+T('/回合','/round'):ev.reset?T(' · 退回一级',' · Reset to tier I'):''
      return {reward:'outpost',at:ev,label:L(site.title),detail:claimed+change}
    }
    if(ev.kind==='objective'&&ev.op==='domain'&&ev.level===1){
      const site=M.domainMarkers(s)[ev.index]
      return {reward:'outpost',at:site,label:L(site.name),detail:claimed+T(' · 范围 ',' · Radius ')+site.radius}
    }
    if(ev.kind==='city')return {reward:'city',at:ev,label:side?T('敌军占城','Rival occupation'):T('占据主城','Keep occupied'),
      detail:ev.home===0?T('我方主城失守','Our keep has fallen'):T('驻军期间控制','Held while garrisoned')}
  }
  class Board {
    constructor(onTap,onHover) {
      this.el=document.querySelector('#board')
      this.mini=document.querySelector('#mini')
      this.commands=document.querySelector('#commandbar')
      this.ctx=this.el.getContext('2d',{alpha:false})
      this.onTap=onTap
      this.onHover=onHover
      this.z=0
      this.scale=1
      this.overviewing=false
      this.w=0; this.h=0
      this.moves=[]; this.targets=[]; this.recruits=[]
      this.effects=[]; this.grid=true
      new ResizeObserver(()=>this.resize()).observe(this.el)
      this.bindInput()
      let prior=0
      const tick=ms=>{
        if(this.map && (this.effect || ms-prior>(this.overviewing?100:47) || this.dirty)) {
          this.draw(ms)
          prior=ms; this.dirty=false
        }
        requestAnimationFrame(tick)
      }
      tick(0)
    }
    load(s) {
      this.chapter=M.mapOf(s)
      this.s=s
      this.views=[]
      this.effects=[]
      this.map=null
      this.select(s,null)
      this.setLayer(layer(s.units.find(u=>!u.side && u.type==='leader')||{}))
    }
    setLayer(z) {
      if(!M.realms(this.chapter).includes(z) || (this.z===z && this.map===M.atLayer(this.s,z))) return
      const map=M.atLayer?.(this.s,z) ?? this.chapter.layers?.[z] ?? (z===0 ? this.chapter : null)
      if(!map) return
      if(this.map && this.w) this.views[this.z]={
        x:(this.w/2-this.x)/this.scale, y:(this.h/2-this.y)/this.scale, scale:this.scale,
        overview:this.overviewing,
      }
      this.z=z
      this.map=map
      this.fogMask=this.mist=null
      this.large=map.w>=22 || map.h>=17
      this.bg=M.terrain(this.map,!!this.s.eco)
      this.deep=[]
      this.keeps=[]
      const here=p=>layer(p)===z
      const lords=(this.chapter.spawns||[]).filter(u=>u.type==='leader'&&here(u))
      for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
        if(map.tiles[y][x]==='w'&&M.waterKind(this.s,x,y,z)==='deep')this.deep.push({x,y,z})
        if(map.tiles[y][x]==='k'){
          const p={x,y,z}
          const side=lords.find(u=>same(u,p))?.side
          this.keeps.push({...p,side,art:M.keepArt(this.map,side)})
        }
      }
      // Terrain variants get a matching thumbnail without losing the camera.
      this.mini.height=cap(154,Math.round(this.mini.width*this.bg.height/this.bg.width),300)
      this.thumbnail=document.createElement('canvas')
      this.thumbnail.width=this.mini.width
      this.thumbnail.height=this.mini.height
      const thumb=this.thumbnail.getContext('2d')
      thumb.imageSmoothingQuality='high'
      thumb.drawImage(this.bg,0,0,this.mini.width,this.mini.height)
      thumb.scale(this.mini.width/this.bg.width,this.mini.height/this.bg.height)
      for(const p of this.keeps)if(p.art)capital(thumb,this.s,p,true)
      this.portals=(this.chapter.portals||[]).flatMap(({a,b,kind})=>[a,b].filter(here).map(p=>({...p,kind})))
      this.landmarks=(this.chapter.landmarks||[]).map((p,i)=>({
        ...p,number:i+1,beacon:this.chapter.beacons?.some(q=>same(p,q)),
      })).filter(here)
      this.loot=[...(this.chapter.loot||[]),this.chapter.treasure].filter(p=>p && here(p))
      this.markerState=null
      this.focus=this.s.units.find(u=>!u.side && u.type==='leader' && here(u)) ||
        this.s.units.find(u=>!u.side && here(u)) || this.portals.find(p=>known(this.s,p)) ||
        this.landmarks.find(p=>known(this.s,p)) ||
        {x:(map.w-1)/2,y:(map.h-1)/2}
      if(this.hover) this.onHover(null)
      this.hover=null
      this.resize(true)
      const view=this.views[z]
      if(view?.overview) this.overviewMap()
      else if(view && this.w) {
        const zoom=cap(this.min,view.scale,this.max)
        this.camera(this.w/2-view.x*zoom,this.h/2-view.y*zoom,zoom,true)
      }
      this.dirty=true
      this.onLayer?.(z)
    }
    resize(reset) {
      if(!this.bg) return
      const w=this.el.clientWidth, h=this.el.clientHeight
      if(!w||!h) return
      const oldWidth=this.w, oldHeight=this.h
      this.dpr=Math.min(2,window.devicePixelRatio||1)
      this.w=w;this.h=h
      this.el.width=Math.round(w*this.dpr); this.el.height=Math.round(h*this.dpr)
      this.fit=Math.min(w/this.bg.width,h/this.bg.height)
      this.max=Math.max(this.fit*2.1,1.72)
      this.measureView()
      if(reset || !oldWidth) this.home()
      else if(this.overviewing) this.overviewMap()
      else if((w>h)!==(oldWidth>oldHeight)||Math.abs(h-oldHeight)>100||Math.abs(w-oldWidth)>160){
        if(!this.large)this.home()
        else this.camera(this.x+(w-oldWidth)/2,this.y+(h-oldHeight)/2,this.scale,true)
        if(this.selected && layer(this.selected)===this.z) this.reveal(this.selected)
      }
      else this.camera(this.x+(w-oldWidth)/2,this.y+(h-oldHeight)/2,cap(this.min,this.scale,this.max),true)
    }
    measureView() {
      // The command strip can wrap below the realm selector in a short landscape frame.
      const {w,h,bg}=this
      const compact=w<=830
      this.top=w>h && this.commands?.childElementCount
        ?Math.min(h*.5,this.commands.offsetTop+this.commands.offsetHeight+6)
        :Math.min(h*.31,compact?102:64)
      this.bottom=Math.min(h*.29,compact?56:68)
      this.min=Math.min((w-16)/bg.width,(h-this.top-this.bottom)/bg.height)
    }
    overviewMap() {
      if(!this.w || !this.map) return
      this.measureView()
      const {w,h,bg,top,bottom}=this
      // A wide monitor often leaves room for the minimap beside the world.
      const mini=this.mini.parentElement
      const right=mini.hidden?8:mini.offsetWidth+22
      const room=mini.hidden?0:mini.offsetHeight+22
      const above=Math.min(this.min,(h-top-room)/bg.height)
      const beside=Math.min(this.min,(w-right-8)/bg.width)
      const zoom=Math.max(above,beside)
      const foot=above>=beside?Math.max(bottom,room):bottom
      this.x=(w-bg.width*zoom)/2
      if(beside>above)this.x=Math.min(this.x,w-right-bg.width*zoom)
      this.y=top+(h-top-foot-bg.height*zoom)/2
      this.scale=zoom
      const changed=!this.overviewing
      this.overviewing=true
      this.dirty=true
      if(this.hover||changed){this.hover=null;this.onHover(null)}
    }
    detailZoom() {
      return cap(this.fit, this.w<580?.72:.86, this.max)
    }
    focusAt(x,y,zoom=this.scale) {
      this.camera(this.w/2-x*zoom, (this.h+this.top-this.bottom)/2-y*zoom, zoom, true)
    }
    home() {
      const {w,h,bg}=this
      const focus=pos(this.focus)
      if(this.large) {
        const zoom=this.detailZoom()
        this.focusAt(focus.x+cap(-this.w*.16/zoom,bg.width/2-focus.x,this.w*.16/zoom),focus.y,zoom)
        return
      }
      const fill=Math.max(w/bg.width,h/bg.height)
      const zoom=Math.min(this.max,Math.max(.72,Math.min(fill,Math.max(this.fit*1.9,1))))
      const overview=(this.s.chapter===0&&!this.s.config) || this.z>0
      this.camera(w/2-(overview && w>=760 ? bg.width*.5 : focus.x+55)*zoom,
        h/2-(overview && h>=420 ? bg.height*.49 : focus.y-20)*zoom,zoom)
    }
    camera(x,y,zoom=this.scale,drag=false) {
      // Leave room to pull an edge hex out from under the controls or minimap.
      const clamp=(offset,space,start,end=start)=>space>=start+end ? (space+start-end)/2 : cap(space-end,offset,start)
      const mini=drag&&!this.mini.parentElement.hidden
      const right=mini?Math.min(this.w*.36, this.mini.parentElement.offsetWidth+22):0
      this.x=clamp(x,this.w-this.bg.width*zoom,drag?18:0,right)
      this.y=clamp(y,this.h-this.bg.height*zoom,drag?this.top:0,drag?this.bottom:0)
      this.scale=zoom
      if(this.overviewing){
        this.overviewing=false
        this.hover=null;this.onHover(null)
      }
      this.dirty=true
    }
    zoom(by,x=this.w/2,y=this.h/2) {
      if(!this.map)return
      if(by<1 && this.scale*by<=this.min) return this.overviewMap()
      const z=cap(this.min,this.scale*by,this.max)
      this.camera(x+(this.x-x)*z/this.scale,y+(this.y-y)*z/this.scale,z,true)
    }
    reveal(unit,center=false) {
      if(!unit||!known(this.s,unit))return
      if(layer(unit)!==this.z) this.setLayer(layer(unit))
      if(layer(unit)!==this.z)return
      const {x,y}=pos(unit)
      if(this.overviewing && !center)return
      if(center && (this.overviewing||this.large && this.scale<.5))return this.focusAt(x,y,this.detailZoom())
      const px=this.x+x*this.scale, py=this.y+y*this.scale
      const mini=this.mini.parentElement
      if(center || px<40 || px>this.w-40 || py<this.top+14 || py>this.h-this.bottom-12 ||
        (!mini.hidden && px>this.w-mini.offsetWidth-42 && py>this.h-mini.offsetHeight-42)) this.focusAt(x,y)
    }
    select(s,unit,cells=[],cast='') {
      this.s=s
      if(this.map&&this.chapter!==M.mapOf(s)){
        this.chapter=M.mapOf(s)
        this.setLayer(this.z)
      }
      if(unit&&!known(s,unit))unit=null
      this.selected=unit
      this.recruits=s.fog?cells.filter(p=>known(s,p)):cells
      this.guardians=M.wildUnits(s)
      this.guardianBadges=[]
      for(const u of this.guardians){
        const site=M.wildSite?.(s,u.wild)
        if(site)this.guardianBadges[u.wild]=M.guardianBadge(site)
      }
      this.cast=cast
      this.skillTargets=unit&&cast?M.skillTargets(s,unit.id,cast):[]
      const ready=unit&&!unit.side&&!s.side&&!cells.length&&!cast
      this.moves=ready?M.moves(s,unit.id):[]
      for(const p of this.moves){
        if(!known(s,p))continue
        if(s.fieldwork)p.terrainPlay=M.terrainPlay(s,unit,p)
        if(s.campaign==='tide'&&s.chapter===9)p.burn=Math.min(unit.hp-1,M.tideGlare(s,unit,p))
      }
      this.targets=ready?M.targets(s,unit.id):[]
      if(s.fog&&(this.targets.length||this.skillTargets.length)){
        const ids=new Set(s.units.filter(p=>known(s,p)).map(u=>u.id))
        this.targets=this.targets.filter(id=>ids.has(id))
        this.skillTargets=this.skillTargets.filter(id=>ids.has(id))
      }
      this.pincers=[]
      if(this.moves.length&&!unit.rushed&&M.stats(unit).attacks.some(a=>a.range==='melee')){
        const foes=s.units.filter(v=>v.side!==unit.side&&known(s,v)&&M.distance(v,unit)<=unit.mp+1)
        for(const p of this.moves){
          if(!known(s,p))continue
          const ghost={...p,side:unit.side,id:unit.id}
          const foe=foes.find(v=>M.pincerPartner(ghost,v,s.units))
          if(foe&&!M.defensePreview?.(s,unit,p)?.failed)this.pincers.push({p,foe})
        }
      }
      this.transit=new Map()
      for(const dest of this.moves)for(const p of dest.path){
        if(!M.canStand(s,p,unit))this.transit.set(M.villageKey(p),p)
      }
      this.aura=unit&&M.auraOf(unit)
      this.dirty=true
    }
    bindInput() {
      const el=this.el, active=new Map()
      const xy=e=>{ const r=el.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top} }
      const flagAt=point=>this.landmarks.find(p=>{
        if(!known(this.s,p))return false
        const {x,y,size}=this.flagPosition(p,this.scale)
        return Math.abs(point.x-this.x-x)<=11*size && Math.abs(point.y-this.y-y+2*size)<=9*size
      })
      const tile=p=>{
        const flag=flagAt(p)
        return flag?{x:flag.x,y:flag.y,z:this.z}:pick(this.map,(p.x-this.x)/this.scale,(p.y-this.y)/this.scale,this.z)
      }
      const pair=()=>{
        const [a,b]=[...active.values()]
        return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}
      }
      let start,drag
      el.addEventListener('pointerdown',e=>{
        if(e.button!==0) return
        el.setPointerCapture(e.pointerId)
        start=xy(e);active.set(e.pointerId,start)
        drag=active.size>1
      })
      el.addEventListener('pointermove',e=>{
        if(!this.map) return
        const p=xy(e), last=active.get(e.pointerId)
        if(!last) {
          const hit=tile(p)
          if(!same(hit,this.hover)) {this.hover=hit;this.onHover(hit);this.dirty=true}
          return
        }
        if(active.size===2) {
          const prev=pair()
          active.set(e.pointerId,p)
          const next=pair()
          this.zoom(next.d/Math.max(prev.d,1),prev.x,prev.y)
          if(!this.overviewing)this.camera(this.x+next.x-prev.x,this.y+next.y-prev.y,this.scale,true)
        }else{
          active.set(e.pointerId,p)
          if(!drag && Math.hypot(p.x-start.x,p.y-start.y)>5) drag=true
          if(drag&&!this.overviewing) this.camera(this.x+p.x-last.x,this.y+p.y-last.y,this.scale,true)
        }
        if(drag) {
          el.style.cursor='grabbing'
          if(this.hover) {this.hover=null;this.onHover(null)}
        }
      })
      el.addEventListener('pointerup',e=>{
        if(active.delete(e.pointerId) && !drag && this.map) {
          const p=xy(e)
          if(Math.hypot(p.x-start.x,p.y-start.y)<=7){
            if(this.overviewing){
              const flag=flagAt(p)
              const {x,y}=flag?pos(flag):{x:(p.x-this.x)/this.scale,y:(p.y-this.y)/this.scale}
              if(x>=0&&x<this.bg.width&&y>=0&&y<this.bg.height)this.focusAt(x,y,this.detailZoom())
            }else this.onTap(tile(p))
          }
        }
        el.style.cursor=''
      })
      el.addEventListener('pointercancel',e=>{active.delete(e.pointerId);drag=true;el.style.cursor=''})
      el.addEventListener('pointerleave',()=>{this.hover=null;this.onHover(null)})
      el.addEventListener('wheel',e=>{
        e.preventDefault()
        const {x,y}=xy(e)
        this.zoom(Math.exp(cap(-.3,-e.deltaY*.0015,.3)),x,y)
      },{passive:false})
      const pan=e=>{
        if(!this.map)return
        const r=this.mini.getBoundingClientRect()
        const x=cap(0,(e.clientX-r.left)/r.width,1)*this.bg.width
        const y=cap(0,(e.clientY-r.top)/r.height,1)*this.bg.height
        this.focusAt(x,y,this.overviewing||this.scale<.5?this.detailZoom():this.scale)
        if(this.hover){this.hover=null;this.onHover(null)}
      }
      this.mini.onpointerdown=e=>{if(!e.button){this.mini.setPointerCapture(e.pointerId);pan(e)}}
      this.mini.onpointermove=e=>{if(this.mini.hasPointerCapture(e.pointerId))pan(e)}
    }
    mark(p,color,fill,width=2,size=1) {
      if(layer(p)!==this.z||!known(this.s,p)) return
      const c=this.ctx,{x,y}=pos(p)
      c.save(); c.translate(x,y); c.scale(size,size)
      if(fill){c.fillStyle=fill;c.fill(hex)}
      c.strokeStyle=color;c.lineWidth=width;c.stroke(hex);c.restore()
    }
    markers() {
      // The game commits an action by replacing the state. Tokens are stable
      // between commits, including while panning a large, densely built map.
      if(this.markerState===this.s&&this.markerWards===this.s.wards&&this.markerFog===this.s.fog)return
      this.markerState=this.s
      this.markerFog=this.s.fog
      this.markerWards=this.s.wards
      this.rays=this.s.echo?M.books.dusk.rayCells(this.s):[]
      this.listen=this.s.echo?M.books.dusk.listening(this.s):[]
      this.forts=[]
      // Fort keys always include the layer, even on the surface.
      for(const [key,fort] of Object.entries(this.s.eco?.forts??{})){
        if(!key.startsWith(this.z+':'))continue
        const [x,y]=key.slice(2).split(',').map(Number)
        this.forts.push({x,y,z:this.z,...fort})
      }
      this.arrivals=[]
      for(const wave of this.chapter.waves||[])if(wave.round===this.s.round+1){
        if(this.chapter.sealSupply&&!this.s.units.some(u=>u.side&&u.type==='leader'))continue
        const turned=this.chapter.sealSupply&&wave.cut!==undefined&&M.sealEnvoy(this.s,wave.cut)
        if(!turned&&wave.cut!==undefined&&M.landmarkDone(this.s,wave.cut))continue
        for(const p of wave.spawns)if(layer(p)===this.z)this.arrivals.push({p,friendly:p.side===0||!!turned})
      }
      this.tokens=this.portals.map(p=>({p,kind:p.kind}))
      this.sites=M.worldMarkers(this.s).filter(p=>layer(p)===this.z&&known(this.s,p))
      for(const p of this.sites)this.tokens.push({p,kind:p.kind,color:p.color,field:true})
      this.unstable=[]
      if(this.s.shifts)this.chapter.terrainEvents.forEach((e,i)=>{
        for(const p of e.changes)if(layer(p)===this.z&&
          (!this.s.shifts.fired.includes(i)||this.s.shifts.waiting.includes(M.villageKey(p))))this.unstable.push(p)
      })
      for(const p of this.chapter.beacons||[]) if(layer(p)===this.z)this.tokens.push({p,kind:'beacon'})
      for(const p of this.loot){
        if(this.guardians.some(u=>same(u,p)))continue
        const loot=M.lootAt?.(this.s,p)
        if(loot)this.tokens.push({p,kind:same(p,this.chapter.treasure)?'treasure':loot.item})
      }
      for(const p of M.markers(this.s))if(layer(p)===this.z){
        if((p.kind==='node'||p.kind==='cache')&&this.guardians.some(u=>same(u,p)&&this.guardianBadges[u.wild]))continue
        const color=M.colors[p.side]??(p.kind==='mission'?(p.done?'#7cffae':'#ff912a'):p.kind==='puzzle'?'#affffc':'#e6cf75')
        this.tokens.push({p,kind:p.kind,color,site:true})
      }
      if(this.s.fog){
        const seen=p=>known(this.s,p)
        this.tokens=this.tokens.filter(({p})=>seen(p))
        this.arrivals=this.arrivals.filter(({p})=>seen(p))
        this.unstable=this.unstable.filter(seen)
        this.forts=this.forts.filter(seen)
      }
    }
    updateFog() {
      const mask=this.s.fog?M.fogMap(this.s,this.z):null
      const old=this.fogMask
      if(mask===old)return
      this.fogMask=mask
      // Cloning a save may produce an identical mask for every enemy command.
      if(mask&&old&&mask.length===old.length&&mask.every((v,i)=>v===old[i]))return
      this.mist=fogSheet(this.map,this.bg,this.z,mask)
      this.miniReady=false
    }
    scoutDot(p) {
      const hover=same(p,this.hover)
      if(!hover&&!M.neighbors(p.x,p.y,this.z).some(q=>
        q.x>=0&&q.y>=0&&q.x<this.map.w&&q.y<this.map.h&&known(this.s,q)))return
      const c=this.ctx,{x,y}=pos(p)
      c.beginPath();c.arc(x,y,hover?8:5,0,Math.PI*2)
      c.strokeStyle=hover?'#ffedb0':'#a0d6dfad';c.lineWidth=2;c.stroke()
      c.fillStyle=hover?'#ffe5a674':'#82cde33a';c.fill()
    }
    draw(ms) {
      const {ctx:c,dpr,scale:z,map,bg,s,selected}=this
      c.setTransform(dpr,0,0,dpr,0,0)
      c.fillStyle=['#101e25','#120e26','#528abd'][this.z];c.fillRect(0,0,this.w,this.h)
      c.translate(this.x,this.y);c.scale(z,z)
      c.imageSmoothingEnabled=z<.5
      c.drawImage(bg,0,0)
      for(const p of this.keeps)if(p.art&&known(s,p))capital(c,s,p,this.overviewing)
      M.flags(c,map,s,ms)
      c.fillStyle=(this.z===1 ? ['#7134a410','#63b4fa0e','#5a195d19','#19073730'] :
        ['#ffc17412','#ffde6407','#ab3e3036','#17205576'])[M.time(s)]
      c.fillRect(0,0,bg.width,bg.height)
      const x0=Math.max(0,Math.floor((-this.x/z-128)/72)),x1=Math.min(map.w,Math.ceil((this.w-this.x)/z/72)+1)
      const y0=Math.max(0,Math.floor((-this.y/z-192)/84)),y1=Math.min(map.h,Math.ceil((this.h-this.y)/z/84)+1)
      const onScreen=p=>p.x>=x0&&p.x<x1&&p.y>=y0&&p.y<y1
      const visible=p=>onScreen(p)&&known(s,p)
      this.updateFog()
      this.markers()
      const units=[...s.units,...this.guardians].filter(u=>layer(u)===this.z&&known(s,u))
      if(this.mist)c.drawImage(this.mist,0,0,bg.width,bg.height)
      if(this.overviewing){
        c.scale(1/z,1/z)
        this.pins(c,z,z,units,false)
        this.overview(units)
        this.effects=this.effects.filter(f=>ms-f.time<f.duration)
        return
      }
      if(this.grid && z>=.36) {
        c.save();c.strokeStyle=this.z===1?'#c7e2ff40':'rgba(29,40,34,.24)';c.lineWidth=.85/z
        for(let i=x0;i<x1;i++) for(let j=y0;j<y1;j++){
          if(this.fogMask?.[i+j*map.w])continue
          const {x,y}=M.center(i,j)
          c.translate(x,y);c.stroke(hex);c.translate(-x,-y)
        }
        c.restore()
      }
      for(const p of this.deep)if(visible(p))this.mark(p,'#1a496246','#0b28545e',1,.99)
      if(this.unstable.length){
        c.save();c.setLineDash([8,5])
        for(const p of this.unstable)if(visible(p))this.mark(p,'#ffad64','#ee742017',2.7,.82)
        c.restore()
      }
      const area=this.sites.find(p=>p.radius&&(same(p,this.hover)||!this.hover&&same(p,selected)))
      if(area)for(let x=x0;x<x1;x++)for(let y=y0;y<y1;y++){
        const p={x,y,z:this.z}
        const d=M.distance(p,area)
        if(d<=area.radius)this.mark(p,d===area.radius?area.color:'transparent',area.color+'28',1.8,.98)
      }
      for(const p of this.moves)if(onScreen(p)&&layer(p)===this.z){
        if(!known(s,p)){this.scoutDot(p);continue}
        if(p.burn)this.mark(p,'#ff9b63','#ee521d4f',2.2,.91)
        else if(p.terrainPlay)this.mark(p,'#ffe07b','#edb53442',2.5,.9)
        else this.mark(p,'#acfbf496','#50c4dc39',1.35,.98)
      }
      for(const p of this.rays)if(visible(p))this.mark(p,'#ffd567','#f7bf3450',2.3,.90)
      for(const p of this.listen)if(visible(p)){
        if(p.danger)this.mark(p,'#ff837b','#f335293b',2.3,.87)
        else this.mark(p,'#9af9dc','#4ff1ae4a',2.6,.86)
      }
      if(s.echo&&M.duskRecall(s,selected)){
        const anchor=M.duskAnchor(s,selected)
        this.mark(anchor,'#ebbdff','#bb62f14f',3.6,.93)
        this.mark(anchor,'#ffd6ff',null,1.5,.81)
      }
      for(const {p,foe} of this.pincers)if(visible(p)){
        this.mark(p,'#ffe08d','#edc24444',2.7,.92)
        const {x,y}=pos(p),end=pos(foe)
        c.save()
        c.translate(x,y);c.rotate(Math.atan2(end.y-y,end.x-x))
        c.lineCap='round';c.lineJoin='round'
        c.beginPath()
        for(const sign of [-1,1]){
          c.moveTo(sign*16,-8);c.lineTo(sign*6,0);c.lineTo(sign*16,8)
        }
        c.lineWidth=7;c.strokeStyle='#362512';c.stroke()
        c.lineWidth=4;c.strokeStyle='#ffe18b';c.stroke()
        c.restore()
      }
      for(const p of this.transit.values()){
        if(p.z!==this.z||!visible(p))continue
        const {x,y}=pos(p)
        c.save();c.lineWidth=3;c.lineCap='round';c.strokeStyle='#acf6ff'
        for(const d of [-6,3]){
          c.beginPath();c.moveTo(x+d-3,y-7);c.lineTo(x+d+3,y);c.lineTo(x+d-3,y+7);c.stroke()
        }
        c.restore()
      }
      for(const p of this.recruits) this.mark(p,'#fffaba','#ffce4766',3,.93)
      const nearby=units.filter(visible).sort((a,b)=>pos(a).y-pos(b).y)
      if(this.s.campaign==='tide'&&M.bellDamage(this.s)){
        for(const u of nearby)if(!u.side&&M.bellDamage(this.s,u))this.mark(u,'#ff8e65','#f44e3433',4,.98)
      }
      if(s.campaign==='tide'&&s.chapter===9&&!s.side){
        for(const u of nearby)if(!u.side&&u.hp>1&&M.tideGlare(s,u))this.mark(u,'#ff8e65','#f44e3433',4,.98)
      }
      const occupied=new Set(nearby.map(M.villageKey))
      for(const {p,kind,site,field} of this.tokens){
        if(!visible(p))continue
        const taken=occupied.has(M.villageKey(p))
        if(field){M.worldToken(c,pos(p),p,taken);continue}
        if(site){M.drawSite(c,pos(p),p,taken,ms);continue}
        if(kind!=='beacon'){M.drawToken(c,pos(p),kind,ms,taken,same(p,this.hover));continue}
        const {x,y}=pos(p)
        c.save()
        const tagged=this.landmarks.some(q=>same(p,q))
        c.translate(x-(tagged?9:26),y-(tagged?45:28)+2*Math.sin(ms/400))
        if(tagged)c.scale(.84,.84)
        c.strokeStyle='#552726'; c.lineWidth=4; c.fillStyle='#ffde59'
        c.beginPath()
        for(let i=0;i<8;i++){c.lineTo(0,i%2?4:12);c.rotate(Math.PI/4)}
        c.closePath();c.stroke();c.fill()
        c.fillStyle='#fff6d4';c.fillRect(-2,-2,4,4);c.restore()
      }
      for(const p of this.forts)if(visible(p)&&!occupied.has(M.villageKey(p)))fortWall(c,p)
      for(const {p,friendly} of this.arrivals){
        if(!visible(p))continue
        this.mark(p,friendly?'#8dedff':'#ff9064',friendly?'#2a88ee6b':'#ce35355e',3,.95)
        const {x,y}=pos(p),text=friendly?'+':'!'
        c.save()
        c.font='bold 26px system-ui';c.textAlign='center';c.lineWidth=5
        c.strokeStyle=friendly?'#153e92':'#842829';c.fillStyle=friendly?'#aff4ff':'#ffec8c'
        c.strokeText(text,x,y+8);c.fillText(text,x,y+8)
        c.restore()
      }
      if(this.hover) {
        const step=this.moves.find(p=>same(p,this.hover))
        if(step) {
          c.save()
          c.lineCap='round';c.setLineDash([1,10]);c.lineWidth=5;c.strokeStyle='#fffbcc'
          c.beginPath()
          for(const p of [selected,...step.path]) {
            if(!p||layer(p)!==this.z||!known(s,p))break
            const {x,y}=pos(p);c.lineTo(x,y)
          }
          c.stroke();c.restore()
        }
        this.mark(this.hover,'#fff7d4','#ffe18d28',2,.96)
      }
      if(selected) {
        this.mark(selected,'#67432299','#ffd66435',6,.94)
        this.mark(selected,'#fff2a3',null,3,.94)
      }
      for(const u of nearby){
        if(this.targets.includes(u.id))this.mark(u,'#ff785c','#e23c342f',3,.95)
        else if(this.skillTargets.includes(u.id)){
          const bad=M.skills[this.cast].enemy
          this.mark(u,bad?'#ff9cbd':'#9fffd7',bad?'#b8257540':'#39efaa40',4,.95)
        }else if(this.aura&&!this.cast&&u!==selected&&u.side===selected.side&&M.distance(selected,u)<=this.aura.reach){
          this.mark(u,'#ffed9fbb',null,2,.82)
        }
        if(u.wild!==undefined)this.mark(u,M.wildAlert(s,u.wild)?'#ff6f52':'#ffe189','#da8e1926',2,.91)
      }
      for(const u of nearby)this.paintUnit(u,ms)
      c.save();c.scale(1/z,1/z)
      c.imageSmoothingEnabled=true
      for(const u of nearby)if(this.guardianBadges[u.wild]){
        const p=pos(u),r=Math.min(24*z,Math.max(9,14*z))
        const x=p.x*z-Math.min(24*z,40*z-r),y=p.y*z+Math.min(10*z,25*z-r)
        c.drawImage(this.guardianBadges[u.wild],x-r,y-r,2*r,2*r)
      }
      for(const p of this.forts)if(visible(p)){
        const {x,y}=pos(p),size=Math.min(1.24*z,Math.max(.73,.93*z))
        c.save();c.translate(x*z-Math.min(29*z,44*z-15*size),y*z+7*z)
        c.scale(size,size);fortShield(c,p);c.restore()
      }
      for(const p of this.landmarks)if(visible(p))this.flag(c,p,z)
      c.restore()
      this.drawEffects(ms)
      this.overview(units)
    }
    // A travelling objective must stay visible after the player selects
    // another unit. The badge follows the carrier through a handoff or gate.
    campaignBadge(c,u,bob){
      const t=this.s.tide
      if(u.tideLord||u.bookLord){
        c.save()
        c.translate(0,bob-44)
        c.beginPath()
        c.moveTo(-10,4);c.lineTo(-13,-7);c.lineTo(-5,-2);c.lineTo(0,-12)
        c.lineTo(5,-2);c.lineTo(13,-7);c.lineTo(10,4);c.closePath()
        c.lineWidth=3;c.lineJoin='round';c.strokeStyle='#482543';c.stroke()
        c.fillStyle='#f3b545';c.fill()
        c.lineWidth=1.5;c.strokeStyle='#fff3a2';c.stroke()
        c.fillStyle='#165563';c.fillRect(-4,-4,8,8)
        c.fillStyle=({grove:'#a6ff6e',forge:'#ff9853',sky:'#bbbcff',dusk:'#e8baff'})[u.bookLord]??'#8ffff2'
        c.fillRect(-2,-3,4,5)
        c.restore()
      }
      if(!t){
        if(!M.bookCarriers(this.s).includes(u.id))return
        c.save();c.translate(24,-39)
        c.beginPath();c.moveTo(0,-12);c.lineTo(11,0);c.lineTo(0,12);c.lineTo(-11,0);c.closePath()
        c.fillStyle='#142433';c.fill();c.strokeStyle='#ffe09a';c.lineWidth=2;c.stroke()
        c.beginPath();c.arc(0,0,4,0,Math.PI*2);c.fillStyle='#ffdd77';c.fill()
        c.restore()
        return
      }
      const boat=t.boats?.indexOf(u.id)??-1
      if(boat<0&&t.carrier!==u.id)return
      c.save()
      c.translate(24,-39)
      c.beginPath();c.arc(0,0,12,0,Math.PI*2)
      c.fillStyle='#083748';c.fill()
      c.strokeStyle='#9cfff1';c.lineWidth=2;c.stroke()
      c.fillStyle='#ffdf85'
      if(boat>=0){
        c.textAlign='center';c.textBaseline='middle';c.font='bold 14px Georgia'
        c.fillText(String(boat+1),0,-2)
        c.beginPath();c.moveTo(-8,4);c.lineTo(8,4);c.lineTo(5,8);c.lineTo(-5,8);c.closePath();c.fill()
      }else if(t.letter){
        c.fillRect(-8,-6,16,12);c.strokeStyle='#7c472a'
        c.beginPath();c.moveTo(-8,-5);c.lineTo(0,1);c.lineTo(8,-5);c.stroke()
      }else{
        c.beginPath();c.arc(0,-2,5,Math.PI,0);c.lineTo(7,4);c.lineTo(-7,4);c.fill()
        c.fillRect(-2,5,4,3);c.fillRect(-1,-9,2,3)
      }
      c.restore()
    }
    paintUnit(u,ms) {
      const c=this.ctx,e=this.effect,p=pos(u)
      const chosen=this.selected?.id===u.id
      const own=!u.side, tired=own && u.acted && this.s.side===0
      const w=u.type==='leader'||u.type==='rider'||M.creatures[u.type]?73:64
      let alpha=1, bob=Math.round(Math.sin(ms*.0028+u.id)*1.1)
      if(e?.id===u.id) {
        p.x+=e.dx||0;p.y+=e.dy||0
        if(e.fade!==undefined) alpha=e.fade
      }
      if(e?.target===u.id) p.x+=e.shake||0
      c.save()
      c.translate(p.x,p.y);c.globalAlpha=alpha
      c.beginPath();c.ellipse(0,16,29,10,0,0,Math.PI*2)
      c.fillStyle='#102024bf';c.fill()
      const color=u.wild!==undefined?'#ffcd6a':M.colors[u.side]
      c.lineWidth=3;c.strokeStyle=color;c.stroke()
      if(u.order){
        c.fillStyle=u.order==='charge'?'#ffd86b':'#a9fbf6';c.strokeStyle='#162031';c.lineWidth=4
        c.font='bold 20px Georgia';c.textAlign='center'
        const sign=u.order==='charge'?'✦':'◆'
        const y=this.forts.some(f=>same(f,u))?-11:15
        c.strokeText(sign,-24,y);c.fillText(sign,-24,y)
      }
      if(tired) c.globalAlpha*=.73
      const mount=M.travelMode(this.s,u)
      if(mount==='air'){bob-=7;M.drawMount(c,mount)}
      const custom=M.frameFor?.(u)
      const frame=custom?.rect || frames[M.index(u)]
      const sheet=custom?.image || sprites
      if((sheet.naturalWidth??sheet.width) && frame) {
        c.imageSmoothingEnabled=true
        c.imageSmoothingQuality='high'
        c.drawImage(sheet,...frame,-Math.floor(w/2),20-w+bob,w,w)
      }
      c.globalAlpha=alpha
      if(mount==='ship')M.drawMount(c,mount)
      if(own&&(this.s.tide||this.s.quest))this.campaignBadge(c,u,bob)
      if(u.wild!==undefined||u.effects?.length){
        const angry=u.wild!==undefined&&M.wildAlert(this.s,u.wild)
        const bad=u.effects?.some(e=>M.skills[e.skill].enemy)
        const sign=u.wild!==undefined?(angry?'!':'◆'):(bad?'−':'+')
        c.strokeStyle='#162034';c.lineWidth=4;c.fillStyle=angry||bad?'#ff887a':u.wild!==undefined?color:'#93ffca'
        c.font='bold 22px Georgia';c.textAlign='center'
        c.strokeText(sign,26,-20);c.fillText(sign,26,-20)
      }
      const hp=u.hp/M.stats(u).hp
      c.fillStyle='#111d26';c.fillRect(-24,25,48,8)
      c.fillStyle='#6b352a';c.fillRect(-22,27,44,4)
      c.fillStyle=hp<.3?'#ff604f':hp<.6?'#ffcb52':own?'#89df74':color
      c.fillRect(-22,27,Math.ceil(hp*44),4)
      c.fillStyle='rgba(255,255,219,.44)';c.fillRect(-22,27,Math.ceil(hp*44),1)
      if(own&&(u.hero||u.type==='leader')){
        c.save();c.translate(-24,-26)
        c.fillStyle='#182939';c.strokeStyle='#f5d889';c.lineWidth=1.5
        c.beginPath();c.arc(0,0,11,0,2*Math.PI);c.fill();c.stroke()
        c.fillStyle='#ffe18b';c.textAlign='center';c.textBaseline='middle'
        c.font='bold 13px Georgia';c.fillText(String(u.hero?.level??1),0,1)
        c.restore()
      }
      // The lord of a rival wears a crown in the same place. Many battles end with its fall.
      if(!own&&u.type==='leader'){
        c.save();c.translate(-24,-26)
        c.fillStyle='#182939';c.strokeStyle='#f5d889';c.lineWidth=1.5
        c.beginPath();c.arc(0,0,11,0,2*Math.PI);c.fill();c.stroke()
        c.fillStyle='#ffe18b';c.beginPath()
        for(const [x,y] of [[-7,5],[-7,-4],[-3,0],[0,-6],[3,0],[7,-4],[7,5]])c.lineTo(x,y)
        c.fill()
        c.restore()
      }
      if(chosen) {
        const y=13-w+Math.sin(ms*.005)*2
        c.beginPath(); c.moveTo(-9,y-10);c.lineTo(0,y);c.lineTo(9,y-10);c.closePath()
        c.strokeStyle='#744420';c.lineWidth=3;c.stroke();c.fillStyle='#fff4a6';c.fill()
      }
      if(u.branch||M.promotable(u)||tired){
        c.font='bold 19px Georgia';c.textAlign='center'
        c.strokeStyle='#13212c';c.lineWidth=4
        const char=M.promotable(u)?'↑':u.branch?'★':'✓'
        c.strokeText(char,26,26);c.fillStyle=tired?'#bccdd6':'#ffd860';c.fillText(char,26,26)
      }
      c.restore()
    }
    flagPosition(p,z) {
      const {x,y}=pos(p)
      // A village's own banner waves to the right. Leave both the roof and
      // the unit in the middle readable, even when a landmark has a garrison.
      const size=this.overviewing?.97:cap(.88,z*1.14,1.51)
      const px=x*z-Math.max(12,39*z),py=y*z-Math.max(13,34*z)
      return {x:Math.max(10*size,px),y:Math.max(12*size,py),size}
    }
    flag(c,p,z) {
      if(!known(this.s,p))return
      const {x,y,size}=this.flagPosition(p,z)
      const complete=M.landmarkDone?.(this.s,p.number-1)
      const quiet=this.chapter.mission==='cipher'&&!complete
      c.save()
      c.translate(x,y)
      c.scale(size,size)
      c.lineJoin='round'
      c.strokeStyle='#382116';c.lineWidth=3.5
      c.fillStyle='#432419';c.fillRect(-11,-13,4,29)
      c.fillStyle='#ffeab1';c.fillRect(-10,-12,2,27)
      c.stroke(pennant)
      c.fillStyle=quiet?'#395770':complete?'#77efb1':'#ffcb55';c.fill(pennant)
      c.fillStyle=quiet?'#96bcd4':complete?'#daffea':'#fff1a6';c.fillRect(-9,-10,20,2)
      c.font='900 13px system-ui';c.textAlign='center';c.textBaseline='middle'
      c.fillStyle=quiet?'#eff4ff':'#452215';c.fillText(String(p.number),0,-1,16)
      c.restore()
    }
    // Draw icons in display pixels. A keep remains distinct from a troop
    // even on a forty-column map fitted into a phone's width.
    pins(g,kx,ky,units,mini) {
      const sz=mini?1:cap(.72,kx*3,1.25)
      const pin=(p,fn)=>{
        if(!known(this.s,p))return
        const {x,y}=pos(p)
        g.save();g.translate(x*kx,y*ky);g.scale(sz,sz);fn();g.restore()
      }
      g.save()
      g.lineJoin='round';g.strokeStyle='#081923';g.lineWidth=3
      for(const {p,kind,color} of this.tokens){
        if(kind==='cache'||gateColors[kind]||['mission','beacon','puzzle'].includes(kind))continue
        pin(p,()=>{
          g.fillStyle=color??M.tokenColor(kind)
          if(kind==='node'||kind==='building'){
            g.strokeRect(-2,-2,4,4);g.fillRect(-2,-2,4,4)
          }else{
            g.scale(.63,.63);g.stroke(diamond);g.fill(diamond)
          }
        })
      }
      for(const p of this.forts)pin(p,()=>{
        if(mini){
          g.translate(-4,3);g.scale(.36,.36)
          g.fillStyle=M.colors[p.side];g.lineWidth=6;g.stroke(shield);g.fill(shield)
        }else{
          g.translate(-8,7);g.scale(.62,.62);fortShield(g,p)
        }
      })
      for(const u of units)pin(u,()=>{
        if(!mini&&this.guardianBadges[u.wild]){
          g.imageSmoothingEnabled=true
          g.drawImage(this.guardianBadges[u.wild],-9,-9,18,18)
          return
        }
        const leader=u.type==='leader', radius=leader?7:4
        g.fillStyle=u.wild!==undefined?'#ffcd6a':M.colors[u.side]
        g.beginPath();g.arc(0,0,radius,0,7);g.stroke();g.fill()
        if(leader||u.id===this.selected?.id){
          g.lineWidth=2;g.strokeStyle='#fff7c7';g.stroke()
        }
      })
      for(const p of this.keeps)pin(p,()=>{
        g.fillStyle=M.colors[M.keepSide(this.s,p,p.side)]??'#d9d6cd'
        g.stroke(watchtower);g.fill(watchtower)
        g.fillStyle='#182438';g.fillRect(-2,2,4,6)
        g.fillStyle='#fff4cd';g.fillRect(-7,-2,14,2)
      })
      for(const {p,friendly} of this.arrivals)pin(p,()=>{
        g.lineWidth=3;g.strokeStyle=friendly?'#88e4ff':'#ff6c57'
        g.strokeRect(-5,-5,10,10)
      })
      for(const {p,kind,color} of this.tokens){
        if(gateColors[kind])pin(p,()=>{
          g.beginPath();g.arc(0,0,7,0,7);g.stroke();g.fillStyle=gateColors[kind];g.fill()
          g.fillStyle='#162638';g.beginPath();g.arc(0,0,3.5,0,7);g.fill()
        })
        else if(['beacon','mission','puzzle'].includes(kind))pin(p,()=>{
          const shape=kind==='beacon'?star:diamond
          g.fillStyle=color??'#ffde59';g.stroke(shape);g.fill(shape)
        })
      }
      for(const p of this.landmarks){
        if(!mini)this.flag(g,p,kx)
        else pin(p,()=>{
          g.translate(-8,-9);g.scale(.73,.73)
          g.fillStyle='#ffda63';g.stroke(pennant);g.fill(pennant)
          g.fillRect(-10,-10,3,23)
        })
      }
      g.restore()
    }
    overview(units) {
      if(this.mini.parentElement.hidden){this.miniReady=false;return}
      if(this.miniReady && !this.dirty && !this.effect && this.miniState===this.s)return
      this.miniReady=true
      this.miniState=this.s
      const g=this.mini.getContext('2d'),{bg,scale:z}=this
      const {width:w,height:h}=this.mini,kx=w/bg.width,ky=h/bg.height
      g.resetTransform()
      g.drawImage(this.thumbnail,0,0)
      if(this.mist)g.drawImage(this.mist,0,0,w,h)
      g.fillStyle='#0e213449';g.fillRect(0,0,w,h)
      this.pins(g,kx,ky,units,true)
      // Clip the frame to the actual map, including the padded edges.
      const x=cap(1.5,-this.x/z*kx,w-1.5), y=cap(1.5,-this.y/z*ky,h-1.5)
      const right=cap(x,(this.w-this.x)/z*kx,w-1.5),bottom=cap(y,(this.h-this.y)/z*ky,h-1.5)
      g.fillStyle='#07142840'
      g.fillRect(0,0,w,y);g.fillRect(0,bottom,w,h-bottom)
      g.fillRect(0,y,x,bottom-y);g.fillRect(right,y,w-right,bottom-y)
      g.strokeStyle='#ffefba';g.lineWidth=3
      g.strokeRect(x,y,right-x,bottom-y)
    }
    drawEffects(ms) {
      const c=this.ctx
      const e=this.effect
      if(e?.defense&&e.z===this.z){
        // Each corner closes in on the arrival tile. The flash then spreads
        // out from the impact, leaving the damage number visible above it.
        const {x,y,side,level}=e.defense
        const radius=e.spark ? .25+e.t : 1-e.charge*.75
        const tail=46*radius+(e.spark?-6:6)
        c.save();c.translate(x,y-8)
        c.globalAlpha=1-e.t
        c.strokeStyle=e.color??M.colors[side]
        c.lineWidth=2+level
        c.beginPath()
        for(let i=0;i<6;i++){
          c.moveTo(tail,-7);c.lineTo(46*radius,0);c.lineTo(tail,7)
          c.rotate(Math.PI/3)
        }
        c.stroke()
        c.scale(radius,radius);c.strokeStyle='#fff4bc';c.lineWidth=2/radius;c.stroke(hex)
        c.restore()
      }
      if(e?.action&&e.z===this.z)M.battleFX.draw(c,e)
      if(e?.reward&&e.z===this.z)M.rewardFX.draw(c,e)
      this.effects=this.effects.filter(f=>ms-f.time<f.duration)
      const occupied=[]
      for(let i=this.effects.length-1;i>=0;i--){
        const f=this.effects[i]
        if(layer(f)!==this.z)continue
        const t=Math.max(0,(ms-f.time)/f.duration)
        if(f.theme){M.battleFX.caption(this,c,f,t,occupied);continue}
        c.save()
        c.translate(f.x,f.y-38-t*38);c.globalAlpha=Math.min(1,(1-t)*3)
        c.font='bold 21px system-ui';c.textAlign='center';c.strokeStyle='#17212a';c.lineWidth=5
        c.strokeText(f.label,0,0);c.fillStyle=f.color;c.fillText(f.label,0,0)
        c.restore()
      }
      if(!e || e.z!==this.z) return
      if(e.orb) {
        c.fillStyle='#fff3a7';c.shadowColor='#47cbff';c.shadowBlur=12
        c.beginPath();c.arc(e.orb.x,e.orb.y,6,0,Math.PI*2);c.fill();c.shadowBlur=0
      }
      if(e.spark) {
        c.save();c.translate(e.spark.x,e.spark.y)
        c.fillStyle=e.color
        for(let i=0;i<10;i++) {c.rotate(2.4);c.fillRect(0,8+e.t*(20+i*3),3,8*(1-e.t))}
        c.restore()
      }
    }
    // Work on a throwaway visual copy. Save data always contains a complete action.
    async animate(before,after,events,fast,miss) {
      const s=structuredClone(before)
      // Include discoveries made by this command, including a ranged attacker
      // revealed on contact. Unveil a player's walk one step at a time.
      const scouting=s.fog&&!s.side&&events.some(e=>e.kind==='move'&&e.id>0)
      if(after.fog&&!scouting)s.fog=after.fog
      this.select(s,null)
      const find=id=>s.units.find(u=>u.id===id)??this.guardians.find(u=>u.id===id)
      const tween=(duration,frame)=>new Promise(resolve=>{
        const start=performance.now()
        const step=ms=>{
          const t=cap(0,(ms-start)*(fast?3.5:1)/duration,1)
          frame(t);this.dirty=true
          if(t<1) requestAnimationFrame(step)
          else resolve()
        }
        requestAnimationFrame(step)
      })
      const label=(u,word,color)=>this.effects.push({...pos(u),z:layer(u),label:word,color,time:performance.now(),duration:fast?360:690})
      let spellOrigin,fragments
      const en=document.documentElement.lang.startsWith('en')
      const still=matchMedia('(prefers-reduced-motion: reduce)').matches
      for(const ev of events) {
        const u=find(ev.id)
        if(s.fog&&ev.kind!=='move'&&ev.kind!=='travel'){
          const source=u??after.units.find(v=>v.id===ev.id)
          if(source&&!known(s,source)||ev.x!==undefined&&!known(s,ev)||
            ev.target!==undefined&&!known(s,find(ev.target)))continue
        }
        const fx=this.effect={id:ev.id,z:layer(u||ev),t:0}
        if(ev.kind==='loot'&&ev.item==='fragment')fragments=(fragments??M.fragments(before))+1
        const prize=rewardInfo(after,ev,fragments,en)
        if(prize){
          const {at,reward,label,detail,item,count,resource}=prize
          if(!known(after,at)){this.effect=null;continue}
          const side=ev.side??0,point=pos(at),z=layer(at)
          if(ev.kind==='bound'){
            this.guardians=this.guardians.filter(v=>v.wild!==ev.den)
            s.units.push(structuredClone(at))
          }
          // Refresh only the markers affected by this step on the visual copy.
          // Combatants, remaining moves and future reinforcements still animate in order.
          if(ev.kind==='loot'){s.taken=after.taken;s.opened=after.opened}
          if(ev.kind==='capture')s.villages[M.villageKey(at)]=side
          if(ev.kind==='economy'||ev.kind==='capture')s.eco=after.eco
          if(ev.op==='domain')s.domains=after.domains
          this.markerState=null
          this.reveal(at,this.overviewing||this.scale<.5)
          Object.assign(fx,{reward,point,z,side,item,count,resource,en,still})
          const theme=side?'contested':reward
          const milestone=reward==='city'||count===3||M.items[item]?.rare
          const duration=still?330:side?450:milestone?1040:reward==='outpost'||resource?680:830
          M.sound(count===3?'assembled':theme)
          this.effects.push({...point,z,label,detail,theme,reward,still,time:performance.now(),duration:fast?440:duration+150})
          await tween(duration,t=>{fx.t=t})
        }else if(ev.kind==='move'){
          for(const step of ev.path) {
            if(scouting)M.revealFog(s,u,[{...ev,path:[step]}])
            if(!known(s,step)){Object.assign(u,step);continue}
            this.reveal(step)
            if(!known(s,u)){
              Object.assign(u,step)
              await tween(132,t=>{fx.fade=t})
              continue
            }
            const a=pos(u),b=pos(step)
            M.sound('move')
            await tween(132,t=>{fx.dx=(b.x-a.x)*t;fx.dy=(b.y-a.y)*t-9*Math.sin(t*Math.PI)})
            Object.assign(u,step); fx.dx=fx.dy=0
          }
          if(scouting)s.fog=after.fog
        }else if(ev.kind==='travel'){
          fx.color=ev.portal==='recall'?'#e1bbff':M.tokenColor(ev.portal)
          if(known(s,ev.from)){
            this.reveal(ev.from)
            M.sound('promote')
            fx.spark=pos(ev.from)
            await tween(240,t=>{fx.t=t;fx.fade=1-t;fx.dy=-18*t})
          }
          Object.assign(u,ev.to)
          if(known(s,ev.to)){
            fx.z=layer(ev.to);fx.spark=pos(ev.to)
            this.reveal(ev.to,true)
            await tween(260,t=>{fx.t=t;fx.fade=t;fx.dy=-18*(1-t)})
          }
        }else if(ev.kind==='defense'){
          this.reveal(ev,this.overviewing||this.scale<.5)
          const p=pos(ev)
          fx.defense={...p,side:ev.side,level:ev.level}
          fx.charge=0
          await tween(170,t=>{fx.charge=t})
          if(u)u.hp=ev.hp
          fx.target=ev.id;fx.spark={x:p.x,y:p.y-8}
          fx.color=ev.failed?'#ff8770':'#ffd389'
          const failed=document.documentElement.lang.startsWith('en')?'Repelled ':'占领失败 '
          label(ev,(ev.failed?failed:'')+'−'+ev.damage,fx.color)
          M.sound('strike')
          await tween(ev.failed?370:280,t=>{
            fx.t=t;fx.shake=Math.sin(t*18)*(6+ev.level)*(1-t)
          })
        }else if(ev.kind==='skill'||(ev.kind==='strike'&&ev.impact)){
          const v=find(ev.target)
          await M.battleFX.play(this,ev,u,v,spellOrigin??u,tween,fast,still)
          if(ev.kind==='skill')spellOrigin??=v
        }else if(ev.kind==='strike'){
          this.reveal(ev)
          const a=pos(u),b=pos(ev),v=find(ev.target)
          const ranged=ev.range==='ranged'
          if(!still)await tween(132,t=>{
            fx.dx=(b.x-a.x)*t*(ranged?.12:.45)
            fx.dy=(b.y-a.y)*t*(ranged?.12:.45)-4*Math.sin(t*Math.PI)
            if(ranged) fx.orb={x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)-15-18*Math.sin(t*Math.PI)}
          })
          fx.orb=null;fx.target=v.id
          v.hp=ev.hp
          M.sound(ev.damage?'strike':'miss')
          label(v,ev.damage?'−'+ev.damage:miss,ev.damage?'#ffd297':'#eff6ff')
          const {dx=0,dy=0}=fx
          if(!still&&ev.damage) {fx.spark={x:b.x,y:b.y-8};fx.color='#ffe08b'}
          await tween(214,t=>{
            fx.dx=dx*(1-t);fx.dy=dy*(1-t);fx.t=t
            if(!still)fx.shake=(ev.damage?Math.sin(t*18)*7:15*Math.sin(t*Math.PI))*(1-t)
          })
        }else if(ev.kind==='death'&&u){
          await tween(280,t=>{fx.fade=1-t;fx.dy=t*14})
          if(u.wild!==undefined)this.guardians=this.guardians.filter(v=>v!==u)
          else s.units.splice(s.units.indexOf(u),1)
        }else if(ev.kind==='heal'){
          u.hp=ev.hp;label(u,'+'+ev.amount,'#99ff9b')
        }else if(ev.kind==='item'||ev.kind==='revive'){
          if(ev.kind==='revive') u.hp=ev.hp
          this.reveal(u)
          M.sound('capture')
          fx.spark=pos(u);fx.color='#ffec88'
          await tween(200,t=>{fx.t=t})
        }else if(ev.kind==='promote'||ev.kind==='recruit'){
          M.sound(ev.kind)
          const created=after.units.find(v=>v.id===ev.id)
          if(!u)s.units.push(created)
          fx.z=layer(created)
          this.reveal(created);fx.spark=pos(created);fx.color='#fff1a1'
          await tween(390,t=>{fx.t=t;fx.fade=t})
        }else if(ev.kind==='terrain'&&ev.x!==undefined){
          this.select(after,null)
          this.reveal(ev)
          M.sound('strike');fx.spark=pos(ev);fx.color='#ffc777'
          await tween(390,t=>{fx.t=t})
        }else if(ev.kind==='turn' && !ev.side) M.sound('turn')
        this.effect=null
      }
      this.s=after
      this.guardians=M.wildUnits(after)
      this.dirty=true
    }
  }
  M.Board=Board
})()
