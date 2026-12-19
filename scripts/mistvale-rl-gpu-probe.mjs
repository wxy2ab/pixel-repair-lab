// One untuned WebGPU dispatch, no training data, server or browser profile.
// Integer inputs keep every product and partial sum exactly representable.
import {existsSync} from 'node:fs'
import {chromium} from '@playwright/test'

async function multiply(){
  const result={offline:!navigator.onLine,secure:isSecureContext,adapter:'unavailable'}
  if(!result.offline||!result.secure||!navigator.gpu)return result
  const gpu=await navigator.gpu.requestAdapter({powerPreference:'high-performance'})
  if(!gpu)return result
  const {vendor,architecture,device,description,isFallbackAdapter}=gpu.info
  const fallback=isFallbackAdapter??gpu.isFallbackAdapter
  result.info={vendor,architecture,device,description,fallback}
  const identity=[vendor,architecture,device,description].join(' ')
  const sw=/swiftshader|software|basic render|llvmpipe|lavapipe|\bwarp\b|\bcpu\b/i
  const hw=/nvidia|radeon|amd|intel|apple|qualcomm|mali/i
  result.adapter=fallback||sw.test(identity)?'software':hw.test(identity)?'hardware':'unknown'
  const d=await gpu.requestDevice()
  try{
    const rows=96,inner=80,cols=64
    const a=Float32Array.from({length:rows*inner},(_,i)=>(i*71)%17-8)
    const b=Float32Array.from({length:inner*cols},(_,i)=>(i*23)%13-6)
    const U=GPUBufferUsage,size=rows*cols*4
    function put(values){
      const buf=d.createBuffer({size:values.byteLength,usage:U.STORAGE|U.COPY_DST})
      d.queue.writeBuffer(buf,0,values)
      return buf
    }
    const out=d.createBuffer({size,usage:U.STORAGE|U.COPY_SRC})
    const read=d.createBuffer({size,usage:U.MAP_READ|U.COPY_DST})
    const module=d.createShaderModule({code:`
      @group(0) @binding(0) var<storage,read> a:array<f32>;
      @group(0) @binding(1) var<storage,read> b:array<f32>;
      @group(0) @binding(2) var<storage,read_write> c:array<f32>;
      @compute @workgroup_size(8,8)
      fn main(@builtin(global_invocation_id) p:vec3<u32>){
        var s=0.0;
        for(var k=0u;k<${inner}u;k++){
          s+=a[p.y*${inner}u+k]*b[k*${cols}u+p.x];
        }
        c[p.y*${cols}u+p.x]=s;
      }`})
    const pipe=await d.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}})
    const group=d.createBindGroup({layout:pipe.getBindGroupLayout(0),
      entries:[put(a),put(b),out].map((buffer,binding)=>({binding,resource:{buffer}}))})
    const enc=d.createCommandEncoder(),pass=enc.beginComputePass()
    pass.setPipeline(pipe)
    pass.setBindGroup(0,group)
    pass.dispatchWorkgroups(cols/8,rows/8)
    pass.end()
    enc.copyBufferToBuffer(out,0,read,0,size)
    d.queue.submit([enc.finish()])
    await read.mapAsync(GPUMapMode.READ)
    const got=new Float32Array(read.getMappedRange())
    let mismatches=0,maxAbsError=0
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
      let expected=0
      for(let k=0;k<inner;k++)expected+=a[y*inner+k]*b[k*cols+x]
      const actual=got[y*cols+x]
      if(expected!==actual)mismatches++
      maxAbsError=Math.max(maxAbsError,Math.abs(actual-expected))
    }
    result.f32={rows,inner,cols,checked:got.length,mismatches,maxAbsError,first:Array.from(got.slice(0,5))}
    read.unmap()
    return result
  }finally{d.destroy()}
}

export async function probe(){
  const channel=existsSync(chromium.executablePath())?'chromium':'chrome'
  const browser=await chromium.launch({channel,headless:true,timeout:12000,
    ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu',
      '--disable-background-networking','--disable-component-update','--renderer-process-limit=1']})
  let timer
  try{
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block'})
    let externalRequests=0
    await ctx.route(/^https?:/,route=>{externalRequests++;return route.abort('internetdisconnected')})
    const page=await ctx.newPage()
    // Local non-executable file gives WebGPU a trustworthy file:// origin.
    await page.goto(new URL('../package.json',import.meta.url).href,{timeout:5000})
    const result=await Promise.race([page.evaluate(multiply),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('WebGPU probe timed out')),12000)
    })])
    return {channel,version:browser.version(),externalRequests,...result}
  }finally{clearTimeout(timer);await browser.close()}
}
if(import.meta.main){
  const answer=await probe()
  console.log(JSON.stringify(answer,null,2))
  if(answer.externalRequests||answer.f32?.mismatches!==0)process.exitCode=1
}
