// Binary rollout container shared by the league collector and the NumPy
// learner (mistvale_rl_league_learn.py). One gzip member holds the magic,
// the header length, a JSON header and 8-byte aligned little-endian arrays.
//
// The earlier JSON + base64 rows were sized for three games per update. This
// layout keeps a batch of a few hundred games readable in seconds. The
// per-frame scalars come first so a reader can stop before the wide arrays.
import {gzipSync,gunzipSync} from 'node:zlib'

export const MAGIC='MVLG',FORMAT='mistvale-rl-league-rollout'
if(new Uint8Array(new Uint16Array([1]).buffer)[0]!==1)throw Error('Little-endian host required')

// A policy frame is a sampled decision of the learner. A teacher frame is a
// command of the frozen opponent and is used for imitation only.
export const POLICY=0,TEACHER=1
// `hint` is the slate index of the command v13.12 gives in the same position:
// its own command on a teacher frame, its advice on a policy frame, or NONE.
export const NONE=65535

const types={'<i1':Int8Array,'<u1':Uint8Array,'<i2':Int16Array,'<u2':Uint16Array,'<f4':Float32Array}
function finite(a){
  for(let i=0;i<a.length;i++)if(!Number.isFinite(a[i]))return false
  return true
}
// The wide arrays of a game, in bytes. With whole menus a long game comes near 3 GB, and the gzip call
// takes one buffer of less than 4 GB.
export const LIMIT=3.5e9

// `limit` is the size the wide arrays may reach. A frame that does not fit is refused, and so is every later
// one, so that each seat keeps an unbroken run of decisions from its first one on.
export function recorder(S,A,H,limit=LIMIT){
  for(const n of [S,A,H])if(!Number.isInteger(n)||n<1)throw Error('Invalid rollout shape')
  if(!(limit>0))throw Error('Invalid rollout limit')
  const seat=[],round=[],kind=[],count=[],chosen=[],shown=[],legal=[],logp=[],value=[]
  const state=[],memory=[],bias=[],feat=[]
  let m=0,bytes=0,full=false
  return {
    get n(){return seat.length},
    get m(){return m},
    get full(){return full},
    // `previous` is the recurrent state before this decision (absent on a
    // seat's first one). `raw` is the size of the full legal menu.
    // Returns whether the frame was stored.
    add({k,r,mode,input,pick,logp:lp,value:v,previous,raw,hint=null}){
      const {state:x,features,bias:b}=input,c=features.length
      if(x.length!==S||b.length!==c||c<2||c>=NONE||!Number.isInteger(pick)||pick<0||pick>=c||
        !Number.isInteger(k)||k<0||k>3||!Number.isInteger(r)||r<1||r>32767||(mode!==POLICY&&mode!==TEACHER)||
        (hint!==null&&(!Number.isInteger(hint)||hint<0||hint>=c||(mode===TEACHER&&hint!==pick))))
        throw Error('Invalid rollout frame')
      const size=4*(S+H+c*(A+1))
      if(full||bytes+size>limit){full=true;return false}
      const xs=Float32Array.from(x),bs=Float32Array.from(b),fs=new Float32Array(c*A),hs=new Float32Array(H)
      for(let i=0;i<c;i++){
        if(features[i].length!==A)throw Error('Invalid action width')
        fs.set(features[i],i*A)
      }
      if(previous){
        if(previous.length!==H)throw Error('Invalid memory width')
        hs.set(previous)
      }
      if(!finite(xs)||!finite(bs)||!finite(fs)||!finite(hs)||!Number.isFinite(lp+v))
        throw Error('Non-finite rollout frame')
      seat.push(k);round.push(r);kind.push(mode);count.push(c);chosen.push(pick)
      shown.push(mode===TEACHER?pick:hint??NONE)
      legal.push(Math.min(raw??c,65535));logp.push(lp);value.push(v)
      state.push(xs);memory.push(hs);bias.push(bs);feat.push(fs)
      m+=c;bytes+=size
      return true
    },
    finish(meta={}){
      const n=seat.length
      const list=[
        ['seat','<i1',Int8Array.from(seat),[n]],
        ['round','<i2',Int16Array.from(round),[n]],
        ['kind','<u1',Uint8Array.from(kind),[n]],
        ['count','<u2',Uint16Array.from(count),[n]],
        ['chosen','<u2',Uint16Array.from(chosen),[n]],
        ['hint','<u2',Uint16Array.from(shown),[n]],
        ['raw','<u2',Uint16Array.from(legal),[n]],
        ['logp','<f4',Float32Array.from(logp),[n]],
        ['value','<f4',Float32Array.from(value),[n]],
        ['state','<f4',state,[n,S]],
        ['h0','<f4',memory,[n,H]],
        ['bias','<f4',bias,[m]],
        ['feat','<f4',feat,[m,A]]
      ]
      const arrays={},parts=[]
      let offset=0
      for(const [name,dtype,data,shape] of list){
        const pad=(8-offset%8)%8
        if(pad){parts.push(Buffer.alloc(pad));offset+=pad}
        // A wide array stays in the pieces of its frames: they are joined once, with everything else.
        const pieces=Array.isArray(data)?data:[data]
        let size=0
        for(const piece of pieces){
          parts.push(Buffer.from(piece.buffer,piece.byteOffset,piece.byteLength))
          size+=piece.byteLength
        }
        if(size!==4*shape.reduce((a,b)=>a*b,1)&&Array.isArray(data))throw Error('Rollout size mismatch')
        arrays[name]={dtype,shape,offset,bytes:size}
        offset+=size
      }
      const header=Buffer.from(JSON.stringify({format:FORMAT,version:1,S,A,H,n,m,arrays,meta}),'utf8')
      const head=Buffer.alloc(8+header.length+(8-(8+header.length)%8)%8)
      head.write(MAGIC,0,'latin1')
      head.writeUInt32LE(header.length,4)
      header.copy(head,8)
      return gzipSync(Buffer.concat([head,...parts]),{level:1})
    }
  }
}

// Reader for tests and debugging. The learner has its own NumPy reader.
export function parse(file){
  const raw=gunzipSync(file)
  if(raw.toString('latin1',0,4)!==MAGIC)throw Error('Not a rollout')
  const size=raw.readUInt32LE(4),header=JSON.parse(raw.toString('utf8',8,8+size))
  if(header.format!==FORMAT||header.version!==1)throw Error('Unknown rollout version')
  const start=8+size+(8-(8+size)%8)%8,arrays={}
  for(const [name,{dtype,offset,bytes}] of Object.entries(header.arrays)){
    const from=raw.byteOffset+start+offset
    // Copy so the typed view is aligned whatever the pooled Buffer offset is.
    arrays[name]=new types[dtype](raw.buffer.slice(from,from+bytes))
  }
  return {header,arrays}
}
