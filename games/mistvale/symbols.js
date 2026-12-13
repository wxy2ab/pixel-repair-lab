// Small canvas stamps use the same palette in the ledger and on the map.
;(() => {
  const M=globalThis.MV, sprites=new Map()
  const colors={
    post1:['#7d2f23','#ffa62e','#fff3ba'],post2:['#7d2f23','#ffa62e','#fff3ba'],
    wood:['#703918','#c87932','#ffcd74'],metal:['#354265','#8195ba','#deffff'],
    stone:['#554b51','#a3918b','#f5e5cb'],gem:['#992249','#fa5469','#ffd1ae'],
    crystal:['#472487','#9a5cff','#d0ffff'],mill:['#344c27','#658847','#cef083'],
    quarry:['#655145','#ab8877','#ffdaa1'],forge:['#76221c','#da4827','#ffc356'],
    academy:['#243d85','#4b8de7','#97ecff'],sanctum:['#5d257d','#9646c9','#ffc8ff'],
    market:['#874724','#d88e38','#fff08a'],
    lights:['#693e15','#ffaf29','#fff3a2'],pipes:['#074e60','#03bcc3','#bdffff'],
    runes:['#674291','#bd8cff','#ffe6ff'],orbits:['#98452f','#fc8b42','#fff49e'],
  }
  function stamp(type){
    if(sprites.has(type))return sprites.get(type)
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=24
    const c=canvas.getContext('2d')
    const ink='#1a1722', [dark,mid,hi]=colors[type]??colors.stone
    const r=(x,y,w,h,k)=>{c.fillStyle=k;c.fillRect(x,y,w,h)}
    const b=(x,y,w,h,k)=>{r(x-1,y-1,w+2,h+2,ink);r(x,y,w,h,k)}
    function log(x,y){
      for(let i=0;i<5;i++){
        b(x+i*2,y-i,4,5,dark)
        r(x+2*i,y-i,4,2,mid)
        r(x+2*i+1,y-i,2,1,hi)
      }
      b(x-1,y,5,5,mid);r(x,y,3,4,hi);r(x+1,y+1,2,2,dark)
    }
    function rock(x,y,w,h){
      b(x,y+2,w,h-2,dark);b(x+2,y,w-4,h-2,mid)
      r(x,y+2,w-4,h-3,mid);r(x+2,y,w-5,2,hi);r(x+1,y+2,2,h-3,hi)
      r(x+w-4,y+2,2,h-2,dark)
    }
    function shard(x,y,h){
      b(x,y+3,5,h-3,dark);b(x+1,y+1,3,4,mid)
      r(x+2,y,1,h,mid);r(x+1,y+2,1,h-3,hi);r(x+2,y+1,1,3,'#fff')
    }
    if(type==='post1'||type==='post2'){
      b(5,2,2,20,'#cb9347');b(4,2,4,3,hi);b(7,4,14,12,dark)
      r(8,5,12,10,mid);r(9,5,10,9,'#843536')
      for(const x of type==='post1'?[13]:[11,15]){
        r(x,7,2,6,hi);r(x-1,7,4,1,hi);r(x-1,12,4,1,hi)
      }
      b(3,20,6,2,'#ba9470')
    }
    else if(type==='wood'){log(4,15);log(10,16);log(6,10)}
    else if(type==='stone'){rock(7,4,11,9);rock(11,12,10,8);rock(2,11,10,9)}
    else if(type==='metal'){
      for(const [x,y] of [[2,14],[13,14],[7,7]]){
        b(x,y,9,5,dark);r(x+1,y-1,7,3,mid);r(x+2,y-1,6,1,hi)
        r(x,y+2,5,2,mid);r(x+1,y+1,5,1,hi)
      }
    }else if(type==='gem'){
      for(let j=0;j<17;j++){
        const w=j<5?5+j:Math.max(0,9-Math.floor((j-4)*.8))
        r(11-w,3+j,w*2+3,2,ink);r(12-w,3+j,w*2+1,1,j<5?mid:dark)
        r(12-Math.floor(w*.55),3+j,Math.floor(w*.8),1,j<5?hi:mid)
      }
      r(4,8,17,1,hi); r(9,5,2,2,'#fff')
    }else if(type==='crystal'){shard(4,10,10);shard(15,7,12);shard(9,2,19)}
    else if(['lights','runes','pipes','orbits'].includes(type)){
      b(2,18,20,3,'#776059');r(3,18,18,1,'#ffdb88')
      b(4,6,16,12,dark);b(6,4,12,14,'#233244')
      r(5,5,1,12,mid);r(18,5,1,12,mid);b(8,2,8,2,mid)
      r(10,2,4,1,hi)
      if(type==='lights')for(const x of [8,13])for(const y of [7,12])r(x,y,3,3,x===13&&y===12?dark:hi)
      if(type==='runes'){r(11,6,2,10,mid);r(8,8,8,2,hi);r(9,12,6,2,hi)}
      if(type==='pipes'){r(7,8,6,2,hi);r(11,8,2,6,hi);r(11,13,6,2,hi);r(10,9,4,4,mid)}
      if(type==='orbits')for(let i=0;i<24;i++){r(11+Math.round(4*Math.sin(i*.265)),10+Math.round(4*Math.cos(i*.265)),2,2,mid);r(11,10,2,2,hi)}
    }else{
      b(4,11,16,10,'#906646');r(5,12,11,8,'#efcf93')
      if(type==='forge'||type==='quarry')b(16,4,3,8,'#886356')
      for(let i=0;i<7;i++){
        const w=2+Math.floor(i*1.24)
        r(11-w,5+i,2*w+2,2,ink);r(12-w,5+i,2*w,1,mid);r(12,5+i,w,1,dark)
        r(12-w,5+i,2,1,hi)
        if(type==='market')r(10,5+i,2,1,'#ffffcb')
      }
      b(10,15,4,6,'#57362a');r(6,14,2,3,ink);r(16,14,2,3,ink);r(6,14,2,2,hi);r(16,14,2,2,hi)
      if(type==='mill')for(let i=-5;i<=5;i++){r(9+i,9+i,2,2,ink);r(9+i,9-i,2,2,ink);r(9+i,9+i,1,1,hi);r(9+i,9-i,1,1,hi)}
      if(type==='forge')r(11,17,2,4,hi)
      if(type==='academy'||type==='sanctum'){b(11,1,2,4,mid);r(10,2,4,2,hi)}
    }
    sprites.set(type,canvas)
    return canvas
  }
  M.drawSite=(c,center,p,occupied,ms)=>{
    const puzzle=p.kind==='puzzle'||p.kind==='mission'
    const color=M.colors[p.side]??(puzzle?'#fee29e':'#e9dac1')
    c.save();c.translate(center.x,center.y)
    if(occupied){c.translate(28,-16);c.scale(.62,.62)}
    const cache=p.kind==='cache',size=cache?32:p.kind==='building'?61:49
    const bottom=cache?12:18
    c.fillStyle='#12172699'
    c.beginPath();c.ellipse(0,bottom-2,size*.42,7,0,0,7);c.fill()
    if(!cache){
      c.fillStyle='#1c202e';c.fillRect(-18,bottom-4,36,7);c.fillRect(-14,bottom+3,28,2)
      c.fillStyle=color;c.fillRect(-16,bottom-2,32,3)
    }
    if(puzzle&&!p.done){
      c.shadowBlur=9+4*Math.sin(ms/450)
      c.shadowColor=colors[p.type][1]
    }
    c.imageSmoothingEnabled=false
    if(p.done)c.globalAlpha=.7
    c.drawImage(stamp(p.type),-size/2,bottom-size,size,size)
    c.shadowBlur=0
    if(p.kind==='node'||p.kind==='building'){
      c.fillStyle='#282335';c.fillRect(15,-24,3,34);c.fillRect(16,-24,15,12)
      c.fillStyle=color;c.fillRect(17,-23,13,9);c.fillRect(17,-25,1,16)
      c.fillStyle='#fff';c.fillRect(17,-27,2,3)
      if(p.level>1)for(let i=0;i<p.level;i++){c.fillStyle='#392a28';c.fillRect(19+3*i,-21,2,5)}
    }
    if(cache||puzzle&&!p.done){
      const x=cache?13:19,y=-14+Math.round(Math.sin(ms/380)*4)
      c.fillStyle='#fffbd1';c.fillRect(x-4,y,10,2);c.fillRect(x,y-4,2,10)
    }
    if(p.done){
      c.fillStyle='#142b29';c.fillRect(6,-31,20,20)
      c.strokeStyle='#80f8a6';c.lineWidth=3;c.beginPath();c.moveTo(9,-22);c.lineTo(14,-17);c.lineTo(22,-26);c.stroke()
    }
    c.restore()
  }
  M.markers=s=>[
    ...(s.eco?M.ecoMarkers(s):[]),
    ...(M.mapOf(s).sites??[]).map((p,i)=>({...p,type:'post'+(i+1),kind:'mission',done:M.siteDone(s,i)})),
    ...(M.mapOf(s).puzzles??[]).map(p=>({...p,type:p.kind,kind:'puzzle',done:M.puzzleSolved(s,p.id)})),
  ]
  M.stamp=stamp
})()
