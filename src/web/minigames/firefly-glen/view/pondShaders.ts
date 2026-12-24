// Adapted from SunneV / Eteru-ThreeJS-VFX, Mycelial Nocturne Bloom (#4815).
// Apache-2.0, see public/licenses/eteru-vfx.txt for provenance and changes.
// Local pond clock and Glen's linear, premultiplied lighting pass.
const palette = /* glsl */ `
  float sat(float x){return clamp(x,0.,1.);}

  vec3 rampPalette(float t, vec3 c0, vec3 c1, vec3 c2){
    float s = sat(t);
    vec3 col = s < 0.5 ? mix(c0, c1, s * 2.0) : mix(c1, c2, (s - 0.5) * 2.0);
    return col;
  }
  void emitLight(vec3 col,float a) {
    #ifdef DIRECT
      gl_FragColor = vec4(toScreen(col) * a, 0.);
    #else
      gl_FragColor = vec4(col * a, 0.);
    #endif
  }
`
const grain = /* glsl */ `
  float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
  float fbm(vec2 p){return .57*noise(p)+.29*noise(p*2.08+17.28)+.14*noise(p*4.77);}
`

export const webShader = {
  vertex:`
    varying vec2 vXZ;
    void main(){
      vXZ=position.xz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `,
  fragment:`
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uPondTime,uEnv,uIntensity,uRadius,uClear,uPulseRate,uGrowth,uSeed;
    varying vec2 vXZ;
    ${palette}
    ${grain}
    void main(){
      float r=length(vXZ);
      float maxR=uRadius*uGrowth;
      if(r>maxR||r<uClear*0.75)discard;
      float clearMask=uClear>0.001?smoothstep(uClear*0.75,uClear*1.15,r):1.0;
      float outerMask=1.0-smoothstep(maxR*0.68,maxR,r);
      float a=atan(vXZ.y,vXZ.x);
      float warp=fbm(vXZ*1.85+uSeed);
      // Multi-order branching dendritic hyphae filaments with deep forest contrast
      float branch1=pow(abs(cos(a*4.0+r*1.9+(warp-0.5)*3.4)),14.0);
      float branch2=pow(abs(cos(a*9.0-r*2.8+(warp-0.5)*5.0)),18.0)*smoothstep(0.12,0.55,r/max(0.2,uRadius));
      float fine=pow(abs(cos(a*18.0+warp*7.0)),22.0)*0.45;
      float hyphae=sat(branch1+branch2*0.85+fine);
      // Heartbeat bioluminescent nutrient pulse traveling outward along roots
      float beat=0.52+0.48*sin(r*4.2-uPondTime*uPulseRate*3.6);
      float softGlow=exp(-r*1.55)*0.10*(uClear>0.01?clearMask:1.0);
      float lum=(hyphae*(0.42+0.62*beat)+softGlow)*clearMask*outerMask;
      float alpha=sat(lum*uEnv*0.88);
      if(alpha<0.01)discard;
      vec3 col=rampPalette(sat(0.18+hyphae*0.48+beat*0.28),uShadow,uMid,uHigh);
      emitLight(col*uIntensity*0.64,alpha);
    }
  `
}

export const rootShader = {
  vertex:`
    varying vec2 vUv;
    void main(){
      vUv=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `,
  fragment:`
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uPondTime,uEnv,uIntensity,uPulseRate,uGrowth;
    varying vec2 vUv;
    ${palette}
    void main(){
      if(vUv.x>uGrowth)discard;
      float tipFade=1.0-smoothstep(max(0.0,uGrowth-0.18),uGrowth,vUv.x);
      float pulse=0.5+0.5*sin(vUv.x*9.0-uPondTime*uPulseRate*3.8);
      vec3 col=rampPalette(sat(0.3+0.65*pulse),uShadow,uMid,uHigh);
      emitLight(col*uIntensity*(0.8+0.9*pulse),sat(tipFade*uEnv*0.88));
    }
  `
}

export const chaliceShader = {
  vertex:`
    varying vec3 vN;
    varying vec3 vV;
    varying vec3 vLocal;
    void main(){
      vLocal=position;
      vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.0);
      vN=normalize(normalMatrix*mat3(instanceMatrix)*normal);
      vV=normalize(-mv.xyz);
      gl_Position=projectionMatrix*mv;
    }
  `,
  fragment:`
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uPondTime,uEnv,uIntensity,uPulseRate;
    varying vec3 vN;
    varying vec3 vV;
    varying vec3 vLocal;
    ${palette}
    void main(){
      float ndv=sat(abs(dot(normalize(vN),normalize(vV))));
      float fres=pow(1.0-ndv,1.85);
      float capZone=smoothstep(0.32,0.54,vLocal.y);
      float a=atan(vLocal.z,vLocal.x);
      float gills=abs(cos(a*14.0))*capZone;
      float breath=0.74+0.26*sin(uPondTime*uPulseRate*3.2-vLocal.y*4.0);
      vec3 capCol=rampPalette(sat(0.24+capZone*0.38+fres*0.35),uShadow,uMid,uHigh);
      vec3 gillWarm=mix(uMid,vec3(1.0,0.78,0.36),0.65);
      vec3 col=mix(capCol,gillWarm,gills*0.58);
      float lum=(0.42+0.78*fres+0.42*gills)*breath;
      float alpha=sat((0.54+0.42*fres)*uEnv);
      lay(col*uIntensity*lum,alpha,1.);
    }
  `
}

export const sporeShader = {
  vertex:`
    varying float vBell;
    varying vec3 vN;
    varying vec3 vV;
    uniform float uPondTime,uPulseRate;
    void main(){
      vBell=smoothstep(-0.08,0.05,position.y);
      vec3 p=position;
      float swim=sin(uPondTime*uPulseRate*4.5+instanceMatrix[3][1]*5.0);
      p.xz*=1.0+0.22*(1.0-vBell)*swim;
      p.y+=0.015*vBell*swim;
      vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.0);
      vN=normalize(normalMatrix*mat3(instanceMatrix)*normal);
      vV=normalize(-mv.xyz);
      gl_Position=projectionMatrix*mv;
    }
  `,
  fragment:`
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uEnv,uIntensity;
    varying float vBell;
    varying vec3 vN;
    varying vec3 vV;
    ${palette}
    void main(){
      float fres=pow(1.0-sat(abs(dot(normalize(vN),normalize(vV)))),1.6);
      vec3 col=rampPalette(sat(0.45+0.45*vBell+0.25*fres),uShadow,uMid,uHigh);
      float alpha=sat((0.35+0.62*fres)*uEnv);
      emitLight(col*uIntensity*(1.1+0.9*fres),alpha);
    }
  `
}

export const coneShader = {
  vertex:`
    uniform float uRadius, uHeight;
    varying vec2 vUv;
    varying vec3 vNorm, vView;
    void main(){
      vUv = uv;
      vec3 p = vec3(position.x * uRadius, position.y * uHeight, position.z * uRadius);
      vNorm = normalize(normalMatrix * normal);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vView = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragment:`
    uniform vec3 uShadow, uMid, uHigh;
    uniform float uPondTime, uEnv, uIntensity, uSeed;
    varying vec2 vUv;
    varying vec3 vNorm, vView;
    ${palette}
    void main(){
      float softEdge = pow(abs(dot(normalize(vNorm), normalize(vView))), 1.45);
      float rays = 0.65 + 0.35 * sin(vUv.x * 25.1327 + uPondTime * 0.4 + uSeed);
      float vFade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
      vec3 col = rampPalette(sat(vUv.y * 0.5 + 0.4), uShadow, uMid, uHigh);
      emitLight(col * uIntensity, sat(softEdge * rays * vFade * 0.42 * uEnv));
    }
  `
}

export const moteShader = {
  vertex:`
    uniform float uPondTime, uRadius, uHeight;
    attribute vec4 aSeed;
    varying vec2 vUv;
    varying float vTwinkle;
    vec4 billboardMV(vec3 worldPos, vec2 offset){
    vec4 mv = modelViewMatrix * vec4(worldPos, 1.0);
    mv.xy += offset;
    return mv;
  }
    void main(){
      vUv = uv;
      float h = fract(aSeed.x + uPondTime * 0.06);
      float a = aSeed.y * 6.2831853 + sin(uPondTime * 0.4 + aSeed.z * 8.0) * 0.4;
      float r = uRadius * mix(1.1, 0.45, h) * (0.15 + 0.8 * aSeed.z);
      vec3 p = vec3(cos(a) * r, h * uHeight, sin(a) * r);
      vTwinkle = 0.45 + 0.55 * sin(uPondTime * 2.2 + aSeed.w * 20.0);
      float sz = 0.03 + 0.04 * aSeed.w;
      gl_Position = projectionMatrix * billboardMV(p, position.xy * sz);
    }
  `,
  fragment:`
    uniform vec3 uShadow, uMid, uHigh;
    uniform float uEnv, uIntensity;
    varying vec2 vUv;
    varying float vTwinkle;
    ${palette}
    void main(){
      vec2 d = (vUv - 0.5) * 2.0;
      float m = exp(-dot(d, d) * 4.0);
      vec3 col = rampPalette(vTwinkle, uShadow, uMid, uHigh);
      emitLight(col * uIntensity, sat(m * vTwinkle * 0.85 * uEnv));
    }
  `
}
