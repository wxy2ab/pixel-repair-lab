import { W,H, type Point } from './maps'
import { UNITS } from './content'
import type { Lens, Selection } from './lens'
import type { StageContext } from './stage'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'

const sky=['#57d7ff','#ff7963']
const banner=['#196add','#d93442']
export class Insignia {
  selected?: Selection
  aimRadius=0
  hide=false
  private field=document.createElement('canvas')
  private hits: { x:number;y:number;r:number;pick:Selection }[] = []
  private troops: typeof this.hits = []
  private c: CanvasRenderingContext2D
  private m: CanvasRenderingContext2D
  constructor(private ctx:StageContext,private lens:Lens,private canvas:HTMLCanvasElement,private map:HTMLCanvasElement) {
    this.c=canvas.getContext('2d')!
    this.m=map.getContext('2d')!
    this.field.width=map.width=W*4
    this.field.height=map.height=H*4
    const c=this.field.getContext('2d')!, {field}=ctx.battle
    c.scale(4,4)
    c.fillStyle='#6f8559'; c.fillRect(0,0,W,H)
    const line=(points:readonly Point[],color:string,width:number)=>{
      c.strokeStyle=color;c.lineWidth=width;c.beginPath()
      for(const p of points)c.lineTo(...p)
      c.stroke()
    }
    for(const hill of field.hills) {
      c.fillStyle=hill.kind==='lake'?'#469aaa':'#405646'
      c.beginPath();c.arc(...hill.at,hill.r,0,Math.PI*2);c.fill()
    }
    for(const lane of field.lanes) line([field.cores[0],...lane.way,field.cores[1]],'#b6a866',1.8)
    for(const river of field.rivers)line(river.points,field.map.theme==='lava'?'#e65d2e':'#388aaf',river.width)
    c.fillStyle='#ddc184'
    for(const {at,length,width} of field.bridges)c.fillRect(at[0]-length/2,at[1]-width/2,length,width)
  }
  resize() {
    const d=Math.min(devicePixelRatio,2)
    this.canvas.width=Math.round(this.canvas.clientWidth*d);this.canvas.height=Math.round(this.canvas.clientHeight*d)
    this.c.setTransform(d,0,0,d,0,0)
  }
  pick(x:number,y:number) {
    let pick: Selection|undefined, best=1
    for(const a of this.hits) {
      const score=((x-a.x)**2+(y-a.y)**2)/(a.r*a.r)
      if(score<best){best=score;pick=a.pick}
    }
    return pick && {...pick}
  }
  private ring(x:number,y:number,r:number,color:string) {
    const c=this.c
    c.strokeStyle=color; c.lineWidth=2; c.beginPath()
    for(let i=0;i<=48;i++) {
      const a=i*Math.PI/24, u=x+Math.cos(a)*r,v=y+Math.sin(a)*r
      const p=this.lens.project(u,v,this.ctx.ground(u,v)+.22)
      if(p.k<0) { c.beginPath();continue }
      c.lineTo(p.x,p.y)
    }
    c.stroke()
  }
  draw(dragons: Map<number,Vector3>) {
    const c=this.c,m=this.m,{battle:b,scale,ground}=this.ctx,{selected,lens}=this
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight
    c.clearRect(0,0,w,h)
    this.hits.length=0
    if(this.hide)return
    const bar=(x:number,y:number,width:number,side:number,hp:number)=>{
      c.fillStyle='#101925d9'; c.fillRect(x-width/2-1,y-1,width+2,5)
      c.fillStyle=sky[side]; c.fillRect(x-width/2,y,width*hp,3)
    }
    m.setTransform(1,0,0,1,0,0);m.drawImage(this.field,0,0)
    m.scale(4,4)
    const squad=selected?.kind==='unit' && selected.gen===b.gen[selected.id] && b.alive[selected.id] ?
      b.formationOf(selected.id):null
    for(let i=0;i<b.top;i++) if (b.alive[i]) {
      const x=b.x[i],y=b.y[i],side=b.side[i]
      m.fillStyle=sky[side];m.fillRect(x-.36,y-.36,.72,.72)
      if(lens.distance>scale*46)continue
      const air=UNITS[b.type[i]].armor==='air'
      const p=lens.project(x,y,ground(x,y)+(air?5:1.15))
      if(p.k<0||p.x<0||p.x>w||p.y<0||p.y>h)continue
      const hit=this.troops[i]??={x:0,y:0,r:0,pick:{kind:'unit',id:i}}
      hit.x=p.x;hit.y=p.y;hit.r=Math.min(48,Math.max(7,p.k*.76));hit.pick.gen=b.gen[i]
      this.hits.push(hit)
      const active=selected?.kind==='unit' && selected.id===i
      if(active || p.k>34 && b.hp[i]<b.max[i]*.21 && i%5===0)bar(p.x,p.y-(UNITS[b.type[i]].r>.4?2.4:1.6)*p.k,active?42:19,side,b.hp[i]/b.max[i])
      if(active && squad===b.formationOf(i))this.ring(x,y,.66,'#ffdc76')
      else if(squad && squad===b.formationOf(i))this.ring(x,y,.43,side?'#ffac93ce':'#87f4ffce')
    }
    for (const s of b.structs) if(s.alive) {
      if(s.wall) {
        m.lineWidth=1.1;m.strokeStyle=s.kind==='gate'?'#f8cca3':'#603541';m.beginPath()
        m.moveTo(s.wall.ax,s.wall.ay);m.lineTo(s.wall.bx,s.wall.by);m.stroke()
      } else {
        const r=s.kind==='core'?2.1:1.1
        m.fillStyle=banner[s.side];m.strokeStyle='#fff1be';m.lineWidth=.32
        m.fillRect(s.x-r,s.y-r,r*2,r*2);m.strokeRect(s.x-r,s.y-r,r*2,r*2)
      }
      const active=selected?.kind==='struct'&&selected.id===s.id
      const height=s.kind==='core'?15:s.kind==='wall'?4.5:s.kind==='gate'?8:6
      const base=ground(s.x,s.y), p=lens.project(s.x,s.y,base+height*scale*.21)
      const radius=Math.min(135,Math.max(11,p.k*scale*(s.kind==='core'?3.7:2.1)))
      if(p.k<=0||p.x< -radius||p.x>w+radius||p.y< -radius||p.y>h+radius)continue
      this.hits.push({x:p.x,y:p.y,r:radius,pick:{kind:'struct',id:s.id}})
      if (active) {
        this.ring(s.x,s.y,s.kind==='core'?4:2.35,'#fff297')
        const reach=s.arms?.range ?? s.def?.weapon?.range
        if(reach && reach<W)this.ring(s.x,s.y,reach,'#fff0a388')
      }
      if(active || s.kind==='core' || s.hp<s.max*.9) {
        const t=lens.project(s.x,s.y,base+(height+.6)*scale*.5)
        if(t.k>0)bar(t.x,t.y,s.kind==='core'?60:34,s.side,s.hp/s.max)
      }
    }
    for(const site of b.slots[lens.side]) if(!site.struct) {
      const {x,y,index}=site
      const p=lens.project(x,y,ground(x,y)+.38)
      const active=selected?.kind==='site'&&selected.id===index
      if(active)this.ring(x,y,2.2,'#fff397')
      if(p.k<0)continue
      this.hits.push({x:p.x,y:p.y,r:Math.max(13,p.k*scale*2.05),pick:{kind:'site',id:index}})
      if(lens.distance<scale*19) continue
      c.fillStyle=active?'#f7ba59':'#172936db';c.strokeStyle=active?'#fff6c4':'#f5d699'
      c.lineWidth=1.35;c.beginPath();c.arc(p.x,p.y,10,0,Math.PI*2);c.fill();c.stroke()
      c.lineWidth=2;c.beginPath();c.moveTo(p.x-5,p.y);c.lineTo(p.x+5,p.y);c.moveTo(p.x,p.y-5);c.lineTo(p.x,p.y+5);c.stroke()
    }
    for (const [id,v] of dragons) {
      const p=lens.project(v.x/scale,v.z/scale,v.y)
      if(p.k>0)this.hits.push({x:p.x,y:p.y,r:Math.max(14,p.k*2.7),pick:{kind:'struct',id}})
      m.fillStyle='#ffe491';m.beginPath();m.arc(v.x/scale,v.z/scale,.94,0,7);m.fill()
    }
    if(squad) {
      m.save()
      if(squad.detour || (squad.maneuver && b.ticks<squad.end)) {
        // Mark the current wheel point and the intended return into the line.
        const tx=squad.detour?squad.turnX:squad.maneuver===4?squad.rallyX:squad.preyX
        const ty=squad.detour?squad.turnY:squad.maneuver===4?squad.rallyY:squad.preyY
        m.lineWidth=.6;m.strokeStyle=squad.maneuver===4?'#a4ffda':'#ffe187';m.setLineDash([1.1,.6])
        m.beginPath();m.moveTo(squad.x,squad.y)
        if(!squad.detour && squad.maneuver<3)m.lineTo(squad.arcX,squad.arcY)
        m.lineTo(tx,ty);m.stroke()
        m.setLineDash([]);m.beginPath();m.arc(tx,ty,1,0,7);m.stroke()
      }
      m.strokeStyle='#ffe187';m.lineWidth=.46
      for(const i of squad.members)if(b.alive[i] && b.formationOf(i)===squad) {
        m.beginPath();m.arc(b.x[i],b.y[i],.63,0,7);m.stroke()
      }
      m.restore()
    }
    if(lens.aim&&this.aimRadius)this.ring(...lens.aim,this.aimRadius,'#ffc853')
    m.strokeStyle='white';m.lineWidth=.5;m.beginPath()
    m.moveTo(...lens.floor(0,0));m.lineTo(...lens.floor(w,0));m.lineTo(...lens.floor(w,h));m.lineTo(...lens.floor(0,h))
    m.closePath();m.stroke()
  }
}
