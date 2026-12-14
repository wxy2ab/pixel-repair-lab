// Hand-painted on the same 80-cell grid as the wild companions. Each unit
// has its own silhouette, insignia and portrait framing. The two promotions
// change the headpiece, trim and the fittings on equipment.
;(() => {
  'use strict'
  const M = globalThis.MV
  const ink='#101329',night='#262039',white='#fff7da',gold='#ffc765',bronze='#b06a3e'
  const bone='#f9e2b8',silver='#c5d4e4',steel='#637799',skin='#f1af78',tan='#a35548'
  function kit(b){
    return {...b,trim:b.rank===2?'#80f7ff':b.rank?gold:b.light, rim:b.rank===2?'#3566af':b.rank?bronze:b.shade}
  }
  function wings(b,ghost=false){
    const {poly:p,shape:s,line:l,rank,lit,main,shade,dark,pale,trim,mid}=b
    b.both(()=>{
      s(shade,39,42,27,25,12,18,4,6,4,23,9,35,20,47,29,48)
      for(let i=0;i<5;i++){
        const x=4+i*2,y=8+i*9
        s(i>2?mid:main,34,39+i*3,16+i*2,39+i*3,x,y,x+7,y+8,28,29+i*3)
        p(i>2?b.light:lit,x+2,y+5,x+7,y+10,30,35+i*3,x+8,y+14)
        l(i<2?pale:trim,1,x+2,y+5,x+7,y+10,x+10,y+11)
      }
      s(dark,30,32,20,25,13,16,22,21,28,21,36,27,39,41)
      p(ghost?lit:trim,31,31,22,24,17,20,28,23,32,26,36,38)
      l(pale,1,25,23,29,24,32,27)
      if(rank)b.stone(24,29,3)
    })
  }
  function boots(b){
    const {shape:s,poly:p,line:l,main,mid,shade,trim}=b
    for(const [x,y] of [[49,72],[32,74]]){
      s(night,x,49,x+11,52,x+7,y-5,x+8,y,x-10,y,x-9,y-4,x-3,y-7)
      p(shade,x-2,y-6,x+1,55,x+9,56,x+5,y-5)
      p(main,x-2,y-5,x+1,56,x+5,58,x+1,y-6,x-5,y-3)
      l(mid,1,x-8,y-2,x-1,y-3,x+3,y-3)
      l(trim,2,x,59,x+7,61)
    }
  }
  function torso(b,mounted=false){
    const {shape:s,poly:p,line:l,main,mid,shade,dark,light,trim,rim}=b
    if(!mounted){
      s(dark,36,29,58,31,65,48,74,57,65,55,67,66,48,60,20,62,24,53,29,40)
      p(mid,54,37,61,43,66,53,70,55,55,49,62,60,52,56)
      l(trim,1,53,57,64,63,61,52)
      boots(b)
      s(shade,32,43,53,42,59,57,44,61,25,57)
      p(mid,31,47,47,49,41,59,29,56)
      l(trim,2,28,56,41,59,54,56)
    }else{
      s(mid,42,30,52,28,61,33,74,28,69,35,76,37,62,41,51,34)
      l(trim,1,50,31,64,35,70,33)
    }
    s(shade,29,36,32,30,46,27,55,31,57,42,51,49,31,48)
    p(main,30,35,36,33,50,30,48,39,40,44,33,42)
    p(light,31,35,38,34,36,41,32,39)
    l(trim,2,31,34,40,38,53,32)
    l(rim,2,31,37,39,41,50,35)
    s(night,30,44,39,46,51,43,52,48,39,51,30,48)
    b.stone(38,47,3)
  }
  // Hood, brow or full-face visor. Accent colors give the two paths
  // different silhouettes even at the scale of the minimised field.
  function head(b,style){
    const {shape:s,poly:p,line:l,spark,main,mid,light,shade,dark,trim,rim,pale,rank,lit}=b
    const dwarf=style==='dwarf'||style==='fire',helm=style==='helm'||style==='skull'||style==='hawk'
    const leaf=style==='leaf'||style==='roots',sea=style==='fin'
    if(rank===1){
      s(rim,38,16,38,10,49,4,59,5,66,13,56,10,50,13,46,19)
      p(trim,40,13,44,9,53,6,60,8,54,8,48,11,44,16)
      l(white,1,48,8,53,6,58,7)
    }else if(rank===2){
      s(rim,36,18,32,5,40,10,46,3,46,13,51,9,47,22)
      p(trim,37,15,35,9,40,13,44,7,43,16)
      spark(53,9)
    }
    s(dark,29,25,30,17,36,12,44,11,52,16,55,25,53,36,43,33,34,35)
    p(mid,32,20,37,13,46,13,51,18,54,32,50,28,44,34)
    if(style==='skull'){
      s(bone,31,18,44,18,46,26,41,30,40,34,31,32,32,29,29,27)
      p(steel,41,21,45,22,44,26,39,29,39,33,36,32,36,28)
      l(ink,3,32,24,33,24)
      l(ink,4,37,25,42,24)
      l(lit,2,32,24,33,24)
      l(lit,2,37,25,40,24)
      l(ink,1,34,27,33,29,36,29,35,27)
      for(const x of [33,36,39])l(ink,1,x,31,x,33)
    }else if(helm){
      s(steel,29,20,46,19,45,30,36,35,29,30)
      p(silver,30,21,37,22,35,33,30,29)
      p(ink,29,21,35,23,45,21,44,25,35,27,29,25)
      l(trim,1,31,23,33,24)
      l(white,1,37,24,42,23)
      l(ink,1,34,28,34,31)
      l(ink,1,37,28,37,31)
      l(trim,1,30,29,35,33,41,30)
    }else{
      s(tan,30,19,43,18,46,26,41,32,36,34,30,30)
      p(sea?'#8fede5':skin,31,21,42,20,42,27,36,32,31,29)
      p(sea?'#38c9c7':'#d37c62',40,22,43,21,42,27,36,31,36,28)
      l(sea?'#deffe6':bone,2,32,24,32,27)
      l(ink,1,31,23,33,24)
      l(ink,2,36,24,41,23)
      l(ink,1,37,25,40,25)
      l(white,1,38,24,39,24)
      l(tan,1,33,29,36,29)
      if(dwarf){
        s(style==='fire'?'#ac3831':'#74402f',28,27,35,29,43,26,46,31,42,40,36,45,29,41,26,34)
        p(style==='fire'?'#ff803a':'#be7344',29,30,34,32,42,28,41,36,36,42,31,39)
        l(style==='fire'?gold:skin,2,31,32,33,38)
        l(style==='fire'?bone:tan,1,37,33,35,40)
        l(trim,2,32,39,38,39)
        l(tan,3,29,27,33,27)
      }else if(leaf||sea){
        s(sea?main:tan,43,21,58,16,54,24,45,28)
        p(sea?lit:skin,45,23,55,18,50,24,45,26)
        l(sea?pale:bone,1,46,22,54,19)
        if(sea){
          s(mid,48,27,58,23,53,28,59,31,48,32)
          l(lit,1,48,28,53,27)
        }
      }
    }
    s(shade,26,20,31,14,40,10,48,12,52,18,50,23,46,29,44,20,35,23)
    p(main,29,19,34,14,41,12,47,14,51,19,44,17,34,21)
    p(light,31,17,35,14,42,13,39,16)
    l(trim,2,28,19,35,22,45,18,47,24)
    l(pale,1,30,19,35,21,42,18)
    b.stone(35,19,rank?3:2)
    if(leaf||style==='hawk'){
      s(mid,47,20,58,10,55,16,62,12,58,19,51,22)
      p(trim,48,20,56,14,54,18,59,15,56,19,50,21)
    }else if(style==='skull'||dwarf){
      s(rim,47,17,55,14,58,8,60,16,57,22,51,24)
      p(trim,49,18,56,15,58,11,57,19,53,22)
    }
    if(sea){
      s('#b94156',44,14,51,6,55,5,54,12,62,11,55,16,47,18)
      l('#ff9975',2,47,14,52,9)
      l('#ffd899',1,49,16,57,13)
    }
    if(style==='roots'){
      l('#7e4940',4,48,19,54,12,54,6)
      l('#7e4940',3,52,14,61,9,62,5)
      l(gold,1,48,18,55,11,55,6)
      l(lit,2,60,9,66,7)
    }
  }
  function pauldron(b,x=52,y=36){
    const {shape:s,poly:p,line:l,main,mid,light,shade,trim,pale}=b
    s(shade,x-7,y+3,x-5,y-4,x+1,y-7,x+8,y-4,x+12,y+3,x+8,y+7,x-3,y+5)
    p(mid,x-5,y+2,x-3,y-4,x+3,y-5,x+8,y-1,x+9,y+4)
    p(main,x-4,y-1,x,y-5,x+5,y-4,x+7,y+1)
    p(light,x-4,y-1,x,y-5,x+4,y-4,x+1,y-2)
    l(trim,2,x-5,y+2,x+8,y+5,x+11,y+3)
    l(pale,1,x-4,y+1,x+1,y+2)
  }

  function shield(b,round){
    const {shape:s,poly:p,line:l,main,mid,light,shade,trim,pale,rim}=b
    if(round){
      b.oval(rim,52,49,14,15,true)
      b.oval(trim,52,49,13,14)
      b.oval(mid,52,49,11,12,true)
      l(main,2,46,44,50,40,54,40)
      for(const [x,y] of [[43,49],[61,49],[52,39],[52,59]])l(pale,2,x,y,x+1,y)
    }else{
      s(rim,39,41,52,35,66,41,63,56,54,67,43,59)
      p(mid,41,42,52,37,64,42,61,55,54,65,45,57)
      p(shade,52,37,64,42,61,55,54,65)
      p(main,42,43,52,38,52,55,46,56)
      l(trim,2,42,43,52,38,64,43,61,55,54,64,45,57,42,43)
      l(pale,1,43,42,52,38,57,40)
      l(light,1,54,62,53,40)
      l(trim,1,46,47,53,44,60,47)
    }
    b.stone(52,49,5)
  }
  function bow(b){
    const {shape:s,poly:p,line:l,trim,rim,mid,light}=b
    l(ink,7,35,35,19,33)
    l(mid,5,35,35,19,33)
    l(light,1,34,33,20,31)
    l(ink,2,25,12,30,32,19,56)
    l(white,1,25,12,30,32,19,56)
    l(ink,5,25,12,19,15,12,25,10,40,14,52,19,56)
    l(rim,3,25,12,19,15,12,25,10,40,14,52,19,56)
    l(trim,1,25,12,19,15,12,25,10,40,14,52,19,56)
    l(ink,3,6,30,32,32)
    l(bone,1,6,30,32,32)
    s(steel,3,30,9,27,8,33)
    p(white,4,30,8,28,8,30)
    b.oval(tan,12,34,4,3,true)
    l(skin,1,10,33,14,33)
    if(b.rank)b.stone(14,22,3)
  }
  function crossbow(b,reef){
    const {shape:s,poly:p,line:l,trim,rim,shade,main,pale}=b
    const metal=reef?'#ff7d6c':steel
    s(shade,5,42,20,40,63,50,59,56,18,48)
    l(rim,4,13,43,58,52)
    l(trim,1,13,42,58,51)
    l(ink,2,25,26,47,47,12,59)
    l(bone,1,25,26,47,47,12,59)
    s(metal,26,24,13,29,9,38,7,52,13,63,14,46,19,34)
    l(trim,2,23,26,15,30,12,38,10,51,12,57)
    l(ink,4,7,39,44,45)
    l(pale,2,7,39,44,45)
    s(silver,3,38,11,36,9,42)
    p(white,4,38,10,37,8,39)
    b.oval(main,23,47,5,4,true)
    b.oval(main,49,52,5,4,true)
    l(trim,2,20,45,24,46)
    l(trim,2,46,50,50,51)
    b.stone(15,41,3)
    if(reef){
      s(metal,14,32,15,20,19,25,23,18,22,28)
      l('#ffe7bb',1,16,25,16,30)
    }
  }
  function pole(b,kind){
    const {shape:s,poly:p,line:l,trim,lit,rim,main,mid,pale,rank}=b
    l(ink,6,16,16,23,72)
    l(rim,4,16,16,23,72)
    l(trim,1,15,16,22,72)
    l(ink,8,18,41,31,36)
    l(mid,6,18,41,31,36)
    b.oval(tan,19,41,4,4,true)
    l(skin,2,17,39,21,39)
    l(trim,2,21,65,25,65)
    if(kind==='lamp'){
      s(bronze,8,18,15,12,16,5,21,13,27,18,25,32,18,36,10,32)
      s('#ff9c40',11,18,24,18,22,31,13,31)
      p('#fff785',13,20,22,19,20,29,15,30)
      l(white,3,17,23,17,28)
      l(gold,2,10,17,24,17)
      l(gold,1,11,31,23,31)
      b.spark(7,24)
      b.spark(23,10)
    }else if(kind==='fire'||kind==='roots'){
      const fire=kind==='fire'
      s(rim,15,31,5,26,4,16,11,24,19,24,24,15,24,26,19,31)
      l(trim,2,7,23,13,27,19,27,23,22)
      if(fire){
        s('#dd4324',8,21,6,14,11,17,13,5,19,12,20,8,23,17,19,24,12,24)
        p('#ff9326',10,21,14,10,18,18,21,15,19,23,12,23)
        p('#fff494',12,23,15,16,18,23)
        b.spark(7,9)
      }else{
        b.shard(14,25,6,17,2)
        s(main,7,27,3,23,3,17,9,21)
        l(pale,1,4,19,7,24)
        l(lit,2,15,32,19,37,15,47,22,52,17,60)
        b.spark(22,11)
      }
    }else{
      s(steel,14,29,6,23,12,21,12,12,14,4,21,16,20,22,26,20,22,28)
      p(silver,14,22,14,6,19,17,18,22,22,24,17,27)
      l(white,1,14,7,14,18,12,22)
      if(kind==='crypt'){
        s(main,11,18,7,11,3,10,6,22,3,30,12,25)
        l(lit,2,6,14,8,22,6,26)
      }else{
        s(mid,16,27,8,29,4,35,13,33,16,37)
        l(trim,1,7,33,14,30)
      }
      b.stone(17,24,rank?4:3)
    }
  }
  function mount(b,kind){
    const {shape:s,poly:p,line:l,trim,rim,main,shade,light,pale}=b
    const stag=kind==='stag',sea=kind==='sea'
    const coat=stag?'#be7f48':sea?'#167d8a':'#88473b'
    const mane=stag?'#fff1be':sea?'#6cf9ef':'#eea76a'
    const low=stag?'#784431':sea?'#124163':'#4f2833'
    if(sea){
      s(shade,48,44,60,45,67,52,74,43,75,53,68,62,55,66,29,71,13,69,31,60)
      p(light,17,68,55,61,66,59,72,51,68,61,50,65,26,71)
      for(const x of [17,29,57,65]){
        s(main,x,69,x+6,65,x+10,59,x+9,69,x+4,72,x-6,72)
        l(pale,2,x-4,71,x+4,70,x+8,65)
      }
    }else{
      s(low,59,42,68,41,76,48,73,51,76,58,66,53)
      l(mane,2,63,43,69,44,73,48)
      for(const x of [28,58,20,51]){
        const shift=x===20?-5:x===51?6:0
        s(low,x,52,x+8,54,x+3,62,x+shift,70,x+shift+2,74,x+shift-8,74,x+shift-4,69,x-1,62)
        l(coat,3,x+2,56,x+1,62,x+shift-2,69)
        l(mane,1,x+shift-3,69,x+shift,69)
      }
    }
    s(low,11,43,15,32,25,30,36,43,58,41,65,45,68,54,60,61,43,59,28,62,18,57)
    p(coat,17,37,26,33,34,44,57,42,64,46,65,53,56,58,34,59,21,56)
    p(mane,22,34,25,32,35,43,57,43,61,46,32,45)
    s(shade,30,42,53,40,59,56,41,62,32,57)
    l(trim,2,32,53,41,59,55,55)
    s(low,21,32,9,34,4,46,6,50,14,49,22,45,26,39)
    p(coat,22,34,12,36,6,45,8,48,15,47,22,42)
    p(mane,14,34,10,37,7,44,10,44)
    l(ink,2,13,40,17,39)
    l(white,1,15,39,16,39)
    l(trim,1,9,43,14,47,30,46,36,40)
    if(stag){
      for(const x of [13,20]){
        l(ink,4,x,34,x-6,23,x-5,12)
        l(bone,2,x,34,x-6,23,x-5,12)
        l(bone,2,x-6,23,x,19,x+1,15)
      }
    }else if(sea){
      s('#eb5a68',16,32,22,21,23,29,31,26,30,37)
      l('#ffb46f',2,21,32,22,27)
    }else{
      s(coat,13,33,12,25,17,30,23,24,21,34)
      l(mane,2,22,30,27,32,31,38)
    }
    b.stone(21,38,3)
    s(rim,44,43,52,44,48,57,37,57,42,53)
    l(trim,2,45,46,50,47)
    l(ink,1,39,57,47,57)
  }
  function mounted(b,kind){
    torso(b,true)
    head(b,kind==='stag'?'leaf':kind==='sea'?'fin':'hood')
    pauldron(b,50,34)
    mount(b,kind)
    if(kind==='sea'){
      swerve(b)
      return
    }
    // Short recurved bow held above the mount's neck.
    b.line(ink,5,33,36,27,30,25,19,30,11)
    b.line(b.trim,2,33,36,27,30,25,19,30,11)
    b.line(white,1,30,11,29,23,33,36)
    b.line(ink,3,16,24,32,26)
    b.line(bone,1,16,24,32,26)
    b.shape(silver,12,24,19,21,18,27)
    b.line(b.mid,4,36,36,27,30)
    b.oval(skin,27,29,3,3,true)
  }
  function swerve(b){
    b.shape(steel,11,5,10,15,16,25,30,35,37,39,34,31,17,16)
    b.poly(silver,11,9,14,19,30,33,34,33,19,19)
    b.line(white,1,11,8,14,18,24,28)
    b.line(b.trim,3,26,38,36,28)
    b.stone(32,34,3)
  }

  function owl(b){
    const {shape:s,poly:p,line:l,oval,both,stone,spark,light,lit,pale,shade,main,dark,trim,rank}=b
    wings(b,true)
    s(dark,28,39,52,39,57,54,44,68,41,76,37,71,24,56)
    both(()=>{
      s(main,39,43,26,35,26,48,33,60,39,65)
      p(light,30,44,36,51,31,49,36,57,40,56,39,63,31,55)
      s(lit,24,32,21,13,30,19,39,17,40,39,33,43)
    })
    s(main,22,14,32,22,40,20,48,22,58,14,55,33,49,42,40,48,31,42,25,33)
    both(()=>{
      s(pale,24,19,34,24,40,28,39,42,34,40,27,34)
      oval(dark,33,31,6,6,true)
      oval(lit,33,31,4,4)
      oval(ink,34,31,2,3)
      l(white,2,32,30,33,30)
      l(trim,2,25,22,33,25,39,29)
      l(white,1,26,22,34,25)
      s(lit,12,70,10,65,13,58,16,64,20,61,19,68,16,71)
      p(pale,13,69,14,64,17,67,16,69)
      spark(24,60)
      if(rank)spark(19,18)
    })
    s(gold,36,36,40,34,44,36,40,44)
    l(bone,1,40,36,40,41)
    if(rank){
      s(shade,33,20,30,9,37,15,40,6,44,15,50,9,47,20)
      l(trim,2,33,13,36,19,44,19,48,13)
      stone(40,17,4)
    }
    stone(40,52,rank?6:4)
  }
  function mystic(b,fire){
    const {shape:s,poly:p,line:l,trim,main,mid,light,shade,lit}=b
    s(shade,29,32,57,31,61,52,70,68,52,73,43,67,26,74,17,69,28,48)
    p(mid,32,39,49,38,54,65,41,61,26,71)
    p(light,36,48,43,52,39,60,28,67)
    l(trim,2,22,68,27,70,43,63,51,69,65,67)
    torso(b)
    head(b,fire?'fire':'roots')
    pauldron(b)
    pole(b,fire?'fire':'roots')
    if(fire){
      s(shade,48,42,63,40,68,55,61,61,48,56)
      l(trim,2,59,44,64,53,60,57,50,54)
      b.stone(54,47,4)
      for(const x of [28,39,50])b.spark(x,61+x%4)
    }else{
      l(darkGreen,5,23,66,34,62,48,66,63,57,68,41,65,34)
      l(lit,2,23,65,34,62,48,66,63,57,68,41,65,34)
      for(const [x,y] of [[58,61],[65,47],[29,63]]){
        s(main,x,y,x-5,y-2,x-9,y-9,x-2,y-7)
        l(trim,1,x-2,y-2,x-7,y-8)
      }
    }
  }
  const darkGreen='#184842'
  function archer(b,kind){
    if(kind==='sky')wings(b)
    else{
      for(const [x,y] of [[57,17],[63,21],[69,26]]){
        b.line(ink,4,x,y,x-8,y+18)
        b.line(b.trim,2,x,y,x-8,y+18)
        b.line(b.pale,3,x,y,x-2,y+4)
      }
    }
    torso(b)
    head(b,kind==='sky'?'hawk':kind==='reef'?'fin':'dwarf')
    pauldron(b)
    if(kind==='sky')bow(b)
    else crossbow(b,kind==='reef')
  }
  function guard(b,kind){
    if(kind==='wind')wings(b)
    torso(b)
    head(b,kind==='crypt'?'skull':kind==='wind'?'hawk':'helm')
    pauldron(b)
    pole(b,kind)
    shield(b,kind==='crypt')
  }
  const plates = {
    outrider:    [b=>mounted(b,'horse'), [9,3,48], ['#263461','#267ab5','#78dfff']],
    lamplancer:  [b=>guard(b,'lamp'),    [7,5,51], ['#383e73','#6481ba','#ffcc68']],
    wispwing:    [owl,                   [15,6,50],['#321c5b','#6451ba','#3ef6c8']],
    gravepike:   [b=>guard(b,'crypt'),   [6,4,51], ['#38284e','#9b426c','#97edce']],
    briarbow:    [b=>mounted(b,'stag'),  [5,3,53], ['#184442','#329667','#dfef6a']],
    rootcaller:  [b=>mystic(b,false),    [9,4,49], ['#3a3f31','#7b9930','#90fcb3']],
    boltguard:   [b=>archer(b,'dwarf'),  [15,3,51],['#452c43','#b06035','#ffcc73']],
    cinderseer:  [b=>mystic(b,true),     [7,4,49], ['#4e253b','#cd4140','#ffb443']],
    reefbow:     [b=>archer(b,'reef'),   [13,3,52],['#162e63','#147cb2','#60fcde']],
    foamrider:   [b=>mounted(b,'sea'),   [7,4,54], ['#12425f','#16a8ac','#94ffec']],
    skybow:      [b=>archer(b,'sky'),    [9,1,51], ['#38488b','#4da0ee','#cfeeff']],
    windward:    [b=>guard(b,'wind'),    [8,2,52], ['#2c4670','#6992ad','#f2fbff']],
  }
  M.specialistArt=(u,portrait)=>{
    const [paint,crop,colors]=plates[u.type]
    return M.drawPixelTroop(u,portrait,[brush=>paint(kit(brush)),crop],colors,'specialist')
  }
})()
