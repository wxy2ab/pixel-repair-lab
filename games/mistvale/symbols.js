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
    hall:['#223857','#336ab1','#a2eaff'],armory:['#742f22','#d24f20','#ffce4e'],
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
    else if(type==='hall'){
      b(2,20,20,2,'#ba8753');r(3,20,17,1,'#ffebbd')
      b(4,9,16,10,dark);b(9,13,6,6,ink);r(10,12,4,2,ink)
      for(const x of [5,16]){
        b(x,11,3,8,'#bb8259');r(x,11,2,8,'#ffebbd')
        r(x-1,11,5,1,'#efa23e');r(x-1,18,5,2,'#efa23e')
      }
      for(let i=0;i<5;i++){
        const x=10-2*i
        r(x-1,3+i,2,2,ink);r(23-x,3+i,2,2,ink)
        r(x,4+i,12-x,1,mid);r(x,4+i,1,1,hi);r(12,4+i,12-x,1,dark)
      }
      b(2,9,20,1,'#ffdc86')
      b(10,4,4,7,'#bb2436');r(11,11,2,2,'#811935')
      r(11,5,2,5,'#ffdc86');r(10,6,4,1,'#fff5ba')
      b(11,1,2,2,'#ffdc86')
    }else if(type==='armory'){
      for(const x of [4,16]){
        b(x,4,4,12,dark);r(x,5,1,8,mid);b(x-1,3,6,2,'#637088')
        r(x,3,4,1,'#bdd9de')
      }
      b(3,10,18,11,dark);b(6,8,12,11,mid);b(8,6,8,10,dark)
      r(7,11,10,6,mid);r(9,9,6,7,mid);r(9,12,6,5,hi);r(11,10,2,6,hi)
      r(11,13,2,3,'#fff7c3')
      b(2,20,20,2,'#55566b');b(4,15,15,2,'#6f84a0');r(4,15,15,1,'#deffff')
      r(6,17,11,1,ink);b(9,17,6,3,'#475575');r(8,17,8,1,'#8296ae')
      r(8,19,8,1,'#8296ae');r(7,20,10,1,'#b7d4e6')
    }else if(['lights','runes','pipes','orbits'].includes(type)){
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

  // Each masterwork has its own silhouette. Keep the same pixel scale as the
  // travelling supplies in the pack, item guide and workshop.
  const patterns={
    oathblade:['#3d467e','#558ecf','#9cf0ff',[
      '............xxx',
      '..........xxlwx',
      '.........xlwwlx',
      '........xlwwmdx',
      '.......xlwwmdx.',
      '...x..xlwwmdx..',
      '..xgxxlwwmdx...',
      '..xwgxwwmdx....',
      '...xgggmdx.....',
      '....xglggxx....',
      '...xmdxggwgx...',
      '..xmdx.xxgx....',
      '.xgdx....x.....',
      'xwgx...........',
      '.xx............']],
    mistorb:['#174364','#15b6af','#87ffe1',[
      '.....xxxxx.....',
      '...xxlllmmxx...',
      '..xllwwllmmmx..',
      '.xlwwlmmlmmdmx.',
      '.xlwlmmmmlmdmx.',
      'xlwlmmlmmmlmmdx',
      'xlmmlwwlmmlmmdx',
      'xmmllmlmmmllmdx',
      '.xmmddmmmllmdx.',
      'xgxmllmlllmdxgx',
      '.xggxmmdmdxggx.',
      '..xxgggwgggxx..',
      '....xxglgxx....',
      '...xggmlmggx...',
      '...xxxxxxxxx...']],
    sunlance:['#772237','#cd3825','#ffdc67',[
      '.......x......x',
      '.......g....xgx',
      '.....g.....xglx',
      '.........xxglwx',
      '.........xglwgx',
      '......x.xglwgx.',
      '.....xggxgwgx..',
      '......xgllgx...',
      '.....xlgxggmmxx',
      '....xlgx.xmdmmx',
      '...xlgx..xmmddx',
      '..xlgx....xmx..',
      '.xlgx.....xmx..',
      'xlgx.......x...',
      '.xx............']],
    moonaegis:['#273780','#476fda','#ace9ff',[
      '.......x.......',
      '.....xxgxx.....',
      '..xxxggwggxxx..',
      '.xgggllmmlgggx.',
      '.xglmdwldddmgx.',
      '.xgmdwwddddmgx.',
      '.xgmlwwdddlmgx.',
      '.xgmlwwldwlmgx.',
      '..xgmwwwllmgx..',
      '..xglmlllmmgx..',
      '...xgmmmmmgx...',
      '....xglmlgx....',
      '.....xglgx.....',
      '......xgx......',
      '.......x.......']],
    lionheart:['#733030','#c05124','#ffda7a',[
      '...xxx...xxx...',
      '..xglgxxxglgx..',
      '.xglmgdddgmlgx.',
      'xglmmlggglmmlgx',
      'xlgdxlgmgldxglx',
      'xgdxglggglgxdgx',
      '.xxglwdgdwlgxx.',
      '...xgldgdlgx...',
      '...xmlgxglmx...',
      '...xmdllldmx...',
      '...xggmlmggx...',
      '...xmdgggdmx...',
      '..xglmdgdmglx..',
      '..xxxgglggxxx..',
      '.....xxxxx.....']],
    starveil:['#35206e','#8f4ac5','#ddaaff',[
      '.....xxxxx.....',
      '....xlmmmlx....',
      '...xlmdddmlx...',
      '..xlmgdddgmlx..',
      '..xlllgwglllx..',
      '.xlmdmgwgmdmlx.',
      '.xmlxdmlmdxlmx.',
      'xllmxddwddxmllx',
      'xmgxmmwwwmmxgmx',
      '.xx.xldwdlx.xx.',
      '...xlmdddmlx...',
      '...xmldgdlmx...',
      '..xlmdgwgdmlx..',
      '.xggggglgggggx.',
      '.xxxxxxxxxxxxx.']],
    emberseal:['#841c38','#ea3824','#ff9350',[
      '.......x.......',
      '......xgx......',
      '.....xgwgx.....',
      '..xxxgdddgxxx..',
      '.xgggdmlmdgggx.',
      '..xgdmlwlmdgx..',
      '...xdmlwlmdx...',
      '..xgdllwllldgx.',
      '.xgdllwwwlldgx.',
      '.xgdmwwwwlmdgx.',
      '..xgdmlllmdgx..',
      '...xggdddggx...',
      '..xggxgggxggx..',
      '..xxx.xgx.xxx..',
      '.......x.......']],
    drakeplate:['#652546','#ae384c','#ff8253',[
      '..xxx.....xxx..',
      '.xglgxxxxxglgx.',
      'xglmdgdddgdlmgx',
      'xgmdxgggggxdmgx',
      'xgdxllmdmllxdgx',
      '.xxlmmgggmmlxx.',
      '..xmmgwwwgmmx..',
      '..xdmdgwgdmdx..',
      '...xglmgmlgx...',
      '...xmmldlmmx...',
      '...xggmdmggx...',
      '..xlddgggddlx..',
      '..xdmmmdmmmdx..',
      '..xxddgxgddxx..',
      '....xx...xx....']],
    cloudstep:['#274987','#398ec8','#83f1ff',[
      '.........xxxxx.',
      '.....xx.xggwwgx',
      '.....xlxmgmgggx',
      '.xx..xwlxmlmdx.',
      '.xlxxwlwllmdx..',
      '..xwlwwllmgdx..',
      '...xwllmmggdx..',
      '..xxllmmgmdx...',
      '..xwllggmmdx...',
      '...xxglmmmmdx..',
      '..xllwmmddmdx..',
      '.xlmmlmddgggx..',
      'xllllmdggxxxx..',
      'xggggggxx......',
      '.xxxxxx........']],
    starlamp:['#22494d','#39c7ae','#b7ffbb',[
      '......xxx......',
      '.....xgwgx.....',
      '.....xgxgx.....',
      '....xxgggxx....',
      '...xgllwllgx...',
      '..xgggggggggx..',
      '...xgdmlmdgx...',
      '...xgmlwlmgx...',
      '...xglwwwlgx...',
      '...xgmlwlmgx...',
      '...xgdmlmdgx...',
      '..xgggggggggx..',
      '...xxgggggxx...',
      '.....xgwgx.....',
      '......xxx......']],
    tailwind:['#3b3376','#8769da','#9de7ff',[
      '.........l.....',
      '...ll...lwll...',
      '..lw....l..wl..',
      '...llwl...ll...',
      '.....lwlll.....',
      '....ll..l......',
      '.......x.......',
      '....xxxgxxx....',
      '...xgggwgggx...',
      '..xmlmdmdmlmx..',
      '.xgggggggggggx.',
      '..xdmlmwlmmdx..',
      '...xdmmgmmdx...',
      '....xgggggx....',
      '...xxx...xxx...']],
    skyhorn:['#325f87','#5db7dd','#ecfcff',[
      '..........xx...',
      '.........xggx..',
      '........xglwgx.',
      '.......xgmllwgx',
      '......xgmmllmgx',
      '.....xgmllmdgx.',
      '....xggllmdgx..',
      '....xlgmdgdxx..',
      '...xllmgdxxgx..',
      '..xglmmgxxmmx..',
      '.xggldgx.xdlx..',
      'xglgggx..xgmx..',
      'xggxx....xgdx..',
      '.xx......xldx..',
      '.........x.x...']],
    laurel:['#23584b','#55a15c','#cbf37c',[
      '.......w.......',
      '....xx.g.xx....',
      '..xxlxx.xxlxx..',
      '.xlmmx...xmmlx.',
      '.xmgx.....xgmx.',
      'xlxgx.....xgxlx',
      'xllmx.....xmllx',
      '.xmgxx...xxgmx.',
      'xlxglmxxxmlgxlx',
      '.xllmggxggmllx.',
      '..xxmllgllmxx..',
      '....xxgwgxx....',
      '....xgmxmlx....',
      '...xmdx.xdmx...',
      '...xxx...xxx...']],
    daybreak:['#933954','#fa7522','#ffe877',[
      '......xxx......',
      '..w..xgwgx..w..',
      '....xgggggx....',
      '.....xlllx.....',
      '.....xwllx.....',
      '....xgggggx....',
      '...xlwlllmlx...',
      '..xlwmmmmlmmx..',
      '..xwmmlwlmmdx..',
      '..xlmlwwwlmdx..',
      '..xlmmlwlmmdx..',
      '..xmmllmlmmdx..',
      '...xgmmdddgx...',
      '....xgggggx....',
      '.....xxxxx.....']],
  }
  const drawBase=M.drawLoot, baseColor=M.tokenColor, masterSprites=new Map()
  M.tokenColor=item=>Object.hasOwn(patterns,item)?patterns[item][2]:baseColor(item)
  M.drawLoot=(ctx,item,x,y,ms=0)=>{
    if(!Object.hasOwn(patterns,item))return drawBase(ctx,item,x,y,ms)
    const [d,m,l,rows]=patterns[item]
    if(!masterSprites.has(item)){
      const tile=document.createElement('canvas')
      tile.width=tile.height=15
      const c=tile.getContext('2d'),palette={d,m,l,x:'#19162a',g:'#eeb65d',w:'#fffde6'}
      rows.forEach((row,j)=>[...row].forEach((k,i)=>{
        if(k==='.')return
        c.fillStyle=palette[k]
        c.fillRect(i,j,1,1)
      }))
      masterSprites.set(item,tile)
    }
    ctx.save()
    ctx.imageSmoothingEnabled=false
    ctx.shadowColor=l;ctx.shadowBlur=6
    ctx.drawImage(masterSprites.get(item),x-22,y-22,45,45)
    ctx.fillStyle='#fff8c8'
    const size=3+Math.round(Math.sin(ms/210))
    ctx.fillRect(x+17-size,y-17,size*2+1,2)
    ctx.fillRect(x+16,y-17-size,2,size*2+1)
    ctx.restore()
  }
})()
