// Map art and camera only. DOM hexes share the exact same coordinates as
// the canvas so pointer, keyboard and touch all select the displayed tile.
;(() => {
  'use strict'
  const M=globalThis.MV
  const $=id=>document.getElementById(id)
  M.center=(x,y)=>({x:64+72*x,y:72+84*y+42*(x&1)})
  const pos=u=>M.center(u.x,u.y)
  const hex=new Path2D('M-48 0 L-24 -42 H24 L48 0 24 42 H-24Z')
  const crown=new Path2D('M-13 -6 L-6 -2 0 -11 6 -2 13 -6 10 7 H-10Z')
  const clips=[[6,6,352,340],[378,4,332,344],[735,25,340,321],[1093,0,355,345],
    [0,350,360,354],[366,356,348,348],[720,356,357,351],[1118,387,312,316],
    [3,741,351,339],[378,723,329,360],[725,736,351,340],[1080,732,366,348]]
  const sprites=new Image(),clans=new Image()
  sprites.src='art/sprites.png'
  clans.src='art/clans.png'
  function frame(u){
    if(M.specialistUnits.includes(u.type))return [M.specialistArt(u,false),0,0,80,80]
    const type=u.tideLord?'siren':M.books[u.bookLord]?.art??u.type
    const i=M.clanUnits.indexOf(type)
    if(i!==-1){
      const w=clans.naturalWidth/4,h=clans.naturalHeight/4
      return [clans,i%4*w,Math.floor(i/4)*h,w,h]
    }
    const n=['leader','infantry','archer','priest','rider','mage'].indexOf(u.type)
    return [sprites,...clips[Math.max(0,n)+M.armyIndex(u)*6]]
  }
  function sprite(ctx,u,size){
    const [art,...rect]=frame(u)
    if(!art.width)return
    ctx.save()
    if(u.side)ctx.scale(-1,1)
    ctx.drawImage(art,...rect,-size/2,-size/2,size,size)
    ctx.restore()
  }
  function portrait(canvas,u){
    const c=canvas.getContext('2d'),w=canvas.width
    c.clearRect(0,0,w,w)
    c.save();c.translate(w/2,w/2);sprite(c,u,w);c.restore()
  }
  const ally='#65efe9',enemy='#ff8066',gold='#ffdc7b'
  const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
  const measure=([a,b])=>Math.hypot(b.x-a.x,b.y-a.y)
  const mid=([a,b])=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})
  const key=p=>p.x+','+p.y
  function create(pick,ready){
    const field=$('field'),world=$('world'),cells=$('cells'),canvas=$('map')
    const c=canvas.getContext('2d'),mini=$('mini'),mc=mini.getContext('2d')
    let map,bg,w,h,view,scale=1,min=1,left=0,top=0,overview=true
    let gesture,dragged=false,miniOn=true
    const pointers=new Map()
    function thumb(){
      mini.hidden=!miniOn||overview
      if(mini.hidden||!view)return
      const ratio=mini.width/w
      mc.save()
      mc.scale(ratio,ratio)
      mc.drawImage(bg,0,0)
      mc.fillStyle='#07122175'
      mc.fillRect(0,0,w,h)
      for(const p of view.goals){
        const a=pos(p)
        mc.fillStyle=gold;mc.fillRect(a.x-16,a.y-16,32,32)
      }
      for(const u of view.s.units){
        const a=pos(u)
        mc.fillStyle=u.side?enemy:ally
        mc.beginPath();mc.arc(a.x,a.y,u.type==='leader'?32:20,0,Math.PI*2);mc.fill()
      }
      mc.lineWidth=7
      mc.strokeStyle='#ffffed'
      mc.strokeRect(-left/scale,-top/scale,field.clientWidth/scale,field.clientHeight/scale)
      mc.restore()
    }
    function paint(){
      if(!bg)return
      const dx=field.clientWidth-w*scale,dy=field.clientHeight-h*scale
      left=dx>=0?dx/2:clamp(left,dx,0)
      top=dy>=0?dy/2:clamp(top,dy,0)
      overview=scale<=min+.0001
      world.style.transform='translate3d('+left+'px,'+top+'px,0) scale('+scale+')'
      $('zoom').textContent=Math.round(100*scale/min)+'%'
      $('out').disabled=overview
      $('in').disabled=scale>=max()-.001
      $('radar').disabled=overview
      thumb()
    }
    const max=()=>Math.max(1.65,min*1.6)
    const center=()=>({x:field.clientWidth/2,y:field.clientHeight/2})
    const toWorld=p=>({x:(p.x-left)/scale,y:(p.y-top)/scale})
    const local=e=>{
      const rect=field.getBoundingClientRect()
      return {x:e.clientX-rect.left,y:e.clientY-rect.top}
    }
    function place(point,at=center()){
      left=at.x-point.x*scale
      top=at.y-point.y*scale
      paint()
    }
    function zoom(n,at=center()){
      const point=toWorld(at)
      scale=clamp(scale*n,min,max())
      place(point,at)
    }
    function fit(){
      scale=min;paint()
    }
    function focus(p,ensure=false){
      if(!p||!bg)return
      if(ensure){
        if(overview)return
        const a=pos(p),x=left+a.x*scale,y=top+a.y*scale
        if(x>54*scale&&y>54*scale&&x<field.clientWidth-54*scale&&y<field.clientHeight-54*scale)return
      }else scale=Math.max(scale,.62)
      place(pos(p))
    }
    function resize(reset=false){
      if(!bg||!field.clientWidth||!field.clientHeight)return
      min=Math.min(field.clientWidth/w,field.clientHeight/h)
      if(reset||overview)return fit()
      scale=clamp(scale,min,max());paint()
    }
    new ResizeObserver(()=>resize()).observe(field)
    $('in').onclick=()=>zoom(1.35)
    $('out').onclick=()=>zoom(1/1.35)
    $('fit').onclick=fit
    $('radar').onclick=()=>{
      miniOn=!miniOn
      $('radar').setAttribute('aria-pressed',String(miniOn))
      thumb()
    }
    mini.addEventListener('click',e=>{
      const rect=mini.getBoundingClientRect()
      place({x:w*(e.clientX-rect.left)/rect.width,y:h*(e.clientY-rect.top)/rect.height})
    })
    field.addEventListener('wheel',e=>{
      e.preventDefault()
      zoom(Math.exp(clamp(-e.deltaY*.002,-.35,.35)),local(e))
    },{passive:false})
    function anchor(){
      const points=[...pointers.values()]
      if(points.length>1){
        const p=mid(points)
        gesture={point:toWorld(p),distance:Math.max(1,measure(points)),scale}
      }else if(points.length)gesture={point:toWorld(points[0]),origin:points[0]}
    }
    // Pointer capture keeps a drag alive outside the viewport. Only a
    // single stationary pointer can submit a hex selection.
    // A fast drag can start a native fling even with pointer capture.
    // Keep the next tap available for the toolbar after panning or zooming.
    field.addEventListener('touchmove',e=>{
      if(e.cancelable)e.preventDefault()
    },{passive:false})
    field.addEventListener('pointerdown',e=>{
      if(e.button!==0||e.target===mini)return
      if(!pointers.size)dragged=false
      pointers.set(e.pointerId,local(e))
      if(pointers.size>1)dragged=true
      field.setPointerCapture(e.pointerId)
      anchor()
    })
    field.addEventListener('pointermove',e=>{
      if(!pointers.has(e.pointerId))return
      const p=local(e)
      pointers.set(e.pointerId,p)
      if(pointers.size>=2){
        const points=[...pointers.values()]
        scale=clamp(gesture.scale*measure(points)/gesture.distance,min,max())
        place(gesture.point,mid(points))
      }else{
        if(measure([gesture.origin,p])>6)dragged=true
        if(dragged)place(gesture.point,p)
      }
    })
    function release(e){
      if(!pointers.delete(e.pointerId))return
      if(!dragged&&e.type==='pointerup'){
        const b=document.elementFromPoint(e.clientX,e.clientY)?.closest('#cells button')
        if(b)pick(point(b))
      }
      anchor()
    }
    for(const name of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(name,release)
    const point=b=>({x:+b.dataset.x,y:+b.dataset.y})
    cells.onclick=e=>{
      if(!e.detail&&e.target.closest('button'))pick(point(e.target.closest('button')))
    }
    cells.onkeydown=e=>{
      const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key]
      if(!step)return
      e.preventDefault()
      const p=point(e.target)
      const x=clamp(p.x+step[0],0,map.w-1),y=clamp(p.y+step[1],0,map.h-1)
      focus({x,y},true)
      const b=cells.children[x+y*map.w]
      e.target.tabIndex=-1;b.tabIndex=0;b.focus({preventScroll:true})
    }
    function mount(newMap){
      map=newMap
      bg=M.terrain(map)
      w=canvas.width=bg.width
      h=canvas.height=bg.height
      world.style.width=w+'px'
      world.style.height=h+'px'
      mini.width=230;mini.height=Math.round(mini.width*h/w)
      $('haze').getContext('2d').drawImage(bg,0,0,$('haze').width,$('haze').height)
      const buttons=[]
      for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
        const p=M.center(x,y)
        buttons.push('<button data-x="'+x+'" data-y="'+y+'" tabindex="'+(x||y?-1:0)+
          '" style="left:'+(p.x-48)+'px;top:'+(p.y-42)+'px"></button>')
      }
      cells.innerHTML=buttons.join('')
      view=null;resize(true)
    }

    function polygon(p,stroke,fill,width=2){
      const {x,y}=pos(p)
      c.save();c.translate(x,y)
      if(fill){c.fillStyle=fill;c.fill(hex)}
      c.strokeStyle=stroke;c.lineWidth=width;c.stroke(hex)
      c.restore()
    }
    function drawUnit(u){
      const {x,y}=pos(u),color=u.side?enemy:ally
      const spent=u.acted&&u.side===view.s.side,chosen=u===view.unit
      c.save();c.translate(x,y)
      c.beginPath();c.ellipse(0,19,33,14,0,0,Math.PI*2)
      c.fillStyle=u.side?'#741f2d':'#0b435b';c.fill()
      c.strokeStyle=color;c.lineWidth=4;c.stroke()
      c.shadowBlur=6;c.shadowColor='#0c0d14'
      c.save()
      if(spent)c.globalAlpha=.65
      c.translate(0,-9)
      sprite(c,u,chosen?76:68)
      c.restore()
      c.shadowBlur=0
      c.fillStyle='#07141d';c.fillRect(-30,26,60,11)
      c.fillStyle=color;c.fillRect(-27,29,54*u.hp/M.stats(u).hp,5)
      if(u.type==='leader'){
        c.save();c.translate(-20,-29)
        c.strokeStyle='#4a2714';c.lineWidth=4;c.stroke(crown)
        c.fillStyle=gold;c.fill(crown);c.restore()
      }
      if(spent||M.promotable(u)){
        c.lineWidth=4;c.strokeStyle='#122230'
        c.font='bold 25px sans-serif';c.fillStyle=M.promotable(u)?gold:'#fff'
        const flag=M.promotable(u)?'↑':'✓'
        c.strokeText(flag,12,-10);c.fillText(flag,12,-10)
      }
      c.restore()
    }
    function draw(viewState){
      view=viewState
      const {s,moves,targets,goals,unit,target,dest,cellTitle,trail}=view
      const pieces=new Map(s.units.map(u=>[key(u),u]))
      const active=new Map(moves.map(p=>[key(p),p]))
      const markers=new Set(goals.map(key))
      c.drawImage(bg,0,0)
      M.flags(c,map,s)
      for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
        const p={x,y},k=key(p),v=pieces.get(k),m=active.get(k),button=cells.children[x+y*map.w]
        const candidate=targets.includes(v?.id)
        const loc=pos(p)
        const title=cellTitle(p,v,m)
        button.title=title;button.setAttribute('aria-label',title)
        if(v)button.dataset.unit=v.id
        else delete button.dataset.unit
        if(m)button.dataset.cost=m.cost
        else delete button.dataset.cost
        button.toggleAttribute('data-target',candidate)
        polygon(p,'#11283169',null,1.6)
        if(m){
          polygon(p,'#c0fff583','#50ffeb24')
          c.beginPath();c.arc(loc.x,loc.y,5,0,Math.PI*2)
          c.fillStyle='#e6fff1';c.fill()
        }
        if(markers.has(k)){
          c.save();c.setLineDash([10,6])
          polygon(p,gold,'#efc36024',5);c.restore()
        }
        if(candidate)polygon(p,v.side?enemy:ally,v.side?'#f3291929':'#33eeca36',5)
        if(v&&(v===unit||v===target)||dest&&key(dest)===k)polygon(p,gold,'#ffbf452f',5)
      }
      const route=dest?.path&&unit?[unit,...dest.path]:trail
      if(route?.length>1){
        c.save();c.beginPath()
        for(const p of route)c.lineTo(pos(p).x,pos(p).y)
        c.lineWidth=9;c.strokeStyle='#20272aab';c.stroke()
        c.lineWidth=5;c.setLineDash([12,6]);c.strokeStyle=gold;c.stroke();c.restore()
      }
      for(const u of s.units)drawUnit(u)
      thumb()
    }
    for(const image of [sprites,clans])image.addEventListener('load',()=>{if(view)ready()})
    return {mount,draw,fit,focus,portrait,overview:()=>overview}
  }
  M.createFrontView=create
})()
