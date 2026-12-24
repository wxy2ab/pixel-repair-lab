// Adapted from SunneV / Eteru-ThreeJS-VFX, classic particleEmitter, particleAir,
// particleFire, particles and airflow. Apache-2.0, see public/licenses/eteru-vfx.txt.
// The legacy palettes below are linear RGB. The glen's loose pass owns tone mapping.
export type BreezeShader = { seed: number; name: string; vertex: string; fragment: string }

const common = /* glsl */`
  varying vec2 q;
  varying vec4 info;
  const float tau=6.2831853;
  float sat(float x) { return clamp(x,0.,1.); }
  float fade(float r) { return smoothstep(0.,.09,r)*(1.-smoothstep(.68,1.,r)); }
  vec2 polar(float a) { return vec2(cos(a),sin(a)); }
`
const vertex = common + /* glsl */`
  attribute vec4 seeds, offsets;
  uniform vec4 origins[SLOTS], routes[SLOTS];
  float ground(vec2 p) {
    return max(0.,texture2D(uAo,(p-uBox.xy)*uBox.zw).g*14.-2.);
  }
`
const fragment = common + /* glsl */`
  float edge(float x,float d) {
    float aa=max(.008,.66*fwidth(d));
    return 1.-smoothstep(x-aa,x+aa,d);
  }
  vec3 palette(vec3 lo,vec3 mid,vec3 hi,float h) {
    return mix(mix(lo,mid,sat(2.*h)),hi,sat(2.*h-1.));
  }
  void glow(vec3 col,float alpha) {
    #ifdef DIRECT
      gl_FragColor=vec4(toScreen(col)*alpha,0.);
    #else
      show(col*alpha,0.);
    #endif
  }
`

// Every instance has a birthplace and an age in seconds, independent of the day clock.
// route = direction in XZ, length in metres (zero for a local cast), seasonal or lamp variant.
const sprites = (move: string, shade: string) => ({
  vertex: vertex + /* glsl */`
    void main(){
      int slot=int(offsets.z);
      vec4 origin=origins[slot], route=routes[slot];
      float t=origin.w, band=offsets.w;
      float phase=fract(dot(origin.xz,vec2(.137,.311)));
      float a=fract(seeds.x+phase), b=seeds.y, c=fract(seeds.z+phase), d=seeds.w, e=offsets.x, f=offsets.y;
      vec2 wind=uWind.xy*uWind.z;
      vec3 p=origin.xyz;
      vec2 sz=vec2(.1);
      float r=0., h=b, alpha=1., angle=0.;
      ${move}
      q=position.xy;
      info=vec4(r,h,alpha,band);
      vec4 v=modelViewMatrix*vec4(p,1.);
      v.xy+=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*(q*sz);
      gl_Position=projectionMatrix*v;
    }
  `,
  fragment: fragment + /* glsl */`
    void main(){
      float r=info.x, h=info.y, alpha=info.z, band=info.w;
      ${shade}
    }
  `,
})

// #118 Burnt Paper. Keep the square, bent ash flecks and spiral of sparks. A short
// candle-sized version of the classic flame makes their source visible at dusk.
export const fire: BreezeShader = {
  name: 'Burnt Paper', seed: 118,
  ...sprites(/* glsl */`
    float flight=route.w, scale=mix(1.24,.68,flight);
    float lift=min(t,1.75);
    p.y+=flight*lift*(.34+.03*lift);
    p.xz+=flight*lift*(wind*vec2(.7,.4)-vec2(0.,.08));
    float gust=uGust.w*(1.-smoothstep(0.,max(1.,uGust.z),distance(p.xz,uGust.xy)));
    vec2 drift=wind+uWind.xy*(.35+gust);
    if(band<.5){
      float clock=t*MOTION;
      // Keep one tongue at the wick as the others lift and fade.
      bool wick=gl_InstanceID%COUNT==0;
      r=wick ? .14+.046*sin(clock*3.) : fract(a+clock*(.74+.48*b));
      vec2 path=polar(tau*c)*(.79-.59*r)*e+drift*.29*r*r;
      path+=polar(2.6*clock+a*tau+6.*r)*(.03+.19*r)*MOTION;
      p.xz+=path*(wick ? .06 : .29)*scale;
      p.y+=scale*(.03+.23*r*(1.85+1.93*b));
      angle=atan(-.21*wind.x*r+.19*sin(4.*r+clock*3.+e*13.)*MOTION,1.);
      sz=vec2(1.,1.98)*(wick ? .52 : .32+.35*d)*(1.-r*.78)*.49*scale;
      alpha=fade(r)*smoothstep(0.,.14,t)*(1.-smoothstep(1.1,2.5-flight*.65,t))*.9;
      h=clock+e*7.;
    }else{
      float paper=1.-step(1.5,band);
      r=sat((t-a*mix(1.62,1.27,paper))/mix(1.08+.85*b,2.28+.94*b,paper));
      float turn=tau*(c+r*(.29+e*.24)*MOTION);
      float rad=(.2+1.2*f)*(.48+r);
      vec2 spread=polar(turn)*rad+drift*.94*r*r+polar(t*2.+b*tau)*.09;
      p.xz+=spread*scale*MOTION*(.62+.33*paper);
      p.y+=r*(2.5+2.1*e)*scale*(.36+.38*MOTION);
      alpha=fade(r);
      if(paper>.5){
        float spin=t*(1.3+b)*MOTION+c*tau;
        angle=t*(1.8+c*3.)*MOTION+b*tau;
        sz=vec2(.064+.084*f,.036+.05*f)*vec2(1.,.31+.69*abs(cos(spin)))*scale;
        sz*=1.-.55*r;
      }else{
        angle=atan(.72*sin(turn)-wind.x*.16,1.);
        sz=vec2(.047+.07*d,.072+.135*d)*(1.-r*.58)*scale;
        h=.5+.5*f;
        alpha*=.9+.1*cos(t*9.*MOTION+c*17.);
      }
    }
  `, /* glsl */`
    const vec3 gold=vec3(1.,.292,.009), hot=vec3(1.,.922,.356);
    if(band<.5){
      float y=.5+.5*q.y;
      float swish=.22*sin(6.*y+h*4.9)*y*MOTION;
      float noise=nz(vec2(q.x*1.84,y*3.48-2.7*h)/32.).g-.5;
      float width=abs(q.x+swish);
      float d=mix(width*width,width,y)+.51*y+.94*q.y*q.y+noise*.46*y*MOTION;
      float heat=sat(1.-.84*d-.5*r);
      vec3 col=palette(vec3(.855,.034,.006),gold,hot,heat);
      lay(col*vec3(1.97,.85,.74),alpha*sat((1.-d)*2.14),.96);
    }else if(band<1.5){
      float bend=q.y-.19*q.x*q.x;
      float d=max(abs(q.x),abs(bend))+.08*sin(17.*q.y+h*31.);
      float rim=smoothstep(.51,.88,d)*sat(.5+.65*q.x+.35*bend);
      vec3 ash=palette(vec3(.02,.017,.024),vec3(.153,.136,.162),vec3(.456,.397,.342),h);
      vec3 col=ash+vec3(1.,.14,.007)*(.18+rim*2.6)*(1.-r);
      lay(col,alpha*edge(.93,d)*.93,.88);
    }else{
      float g=max(0.,1.-length(q));
      float d=length(vec2(q.x,q.y-clamp(q.y,-.45,.42)))-(.17+.088*q.y);
      float core=edge(.01,d);
      vec3 col=mix(gold,hot,core*h)*(.84+.76*edge(-.07,d));
      glow(col,alpha*(.72*g*g+core));
    }
  `),
}

// #855 Petal Step. A local flower cloud opens from the centre. The spring and
// autumn breeze carry the same folded petals and stars along the player's swipe.
export const petals: BreezeShader = {
  name: 'Petal Step', seed: 855,
  ...sprites(/* glsl */`
    vec2 dir=route.xy, side=vec2(-dir.y,dir.x);
    float spin=t*(1.3+b)*MOTION+c*tau;
    r=sat((t-.68*a)/(1.67+.84*d));
    float u=(r-.5)*8.;
    float crest=sin(r*3.1415926);
    if(route.z>.01){
      float travel=.5+(r-.5)*MOTION;
      p.xz+=dir*(travel*route.z)+side*((e-.5)*4.3+.67*MOTION*cos(spin));
      p.y=ground(p.xz)+.5+b*2.1+.4*sin(u*1.5+f*tau)*MOTION;
    }else{
      float opening=1.-pow(1.-r,3.);
      vec2 orbit=polar(c*tau+t*(.51+.7*b)*MOTION);
      p.xz+=(orbit*(.5+2.35*d)*opening+polar(r*11.+b*tau)*.3+wind*.68*r)*(.53+.47*MOTION);
      p.y=ground(p.xz)+.16+crest*(1.2+1.85*f)*(.53+.47*MOTION)+r*.62;
    }
    alpha=fade(r);
    h=b+route.w*2.;
    if(band<.5){
      angle=t*(1.8+c*3.)*MOTION+b*tau;
      sz=vec2(.064+.084*f,.036+.05*f)*vec2(1.,.31+.69*abs(cos(spin)))*1.43;
    }else{
      angle=.28*sin(t*2.*MOTION+b*tau);
      alpha*=.69+.31*sin(c*tau+t*(2.7+3.*e)*MOTION);
      sz=vec2(.16+.27*d*d)*(.33+.67*alpha);
    }
  `, /* glsl */`
    bool autumn=h>1.;
    vec3 lo=autumn?vec3(.54,.076,.019):vec3(.376,.009,.054);
    vec3 mid=autumn?vec3(.97,.33,.016):vec3(.871,.07,.202);
    vec3 hi=autumn?vec3(1.,.84,.23):vec3(1.,.571,.479);
    if(band<.5){
      float bend=q.y-.19*q.x*q.x;
      float d=abs(bend)*.98+q.x*q.x;
      vec3 col=palette(lo,mid,hi,.06+fract(h)*.71+step(0.,bend)*.2);
      col=mix(col,hi,.55*edge(.06,abs(bend)));
      lay(col*(1.18-.44*uNight),alpha*edge(.93,d),.97);
    }else{
      float core=edge(.94,abs(q.x*q.y)*46.+length(q));
      float halo=max(0.,1.-length(q));
      glow(mix(mid,hi,core)*1.6,alpha*(core+.59*halo*halo));
    }
  `),
}

// #146 Dungeon Draft. The low current curls under Air's high strands. Two
// samples of the same curve give the screen tangent even when viewed end-on.
export const draft: BreezeShader = {
  name: 'Dungeon Draft', seed: 146,
  vertex: vertex + /* glsl */`
    vec3 streamline(float a,float i,float t,vec4 origin,vec4 route){
      float lane=mod(i,2.),band=floor(i*.5);
      float b=t*1.51+lane*tau*.5+dot(origin.xz,vec2(.34,.25));
      float face=.82*sin(a*7.9-b*.51)+.38*cos(a*13.8+t*1.37);
      float phi=a*8.8-b+face*.41;
      float bunch=sin(3.1415926*a);
      float rad=(.48+1.12*bunch)*(.82+.21*sin(b+1.31))+band*.046;
      float ripple=sin(19.*a+.46*band-1.6*t)*MOTION;
      float x=a*route.z+.28*cos(phi)*bunch;
      float y=1.82+rad*sin(phi+face*.48)+face*.53+.17*ripple+.055*band;
      float z=rad*cos(phi)+.61*sin(a*4.3-b)+ripple*.16;
      vec2 p=origin.xz+route.xy*x+vec2(-route.y,route.x)*z*MOTION;
      return vec3(p.x,ground(p)+max(.13,y*.37),p.y);
    }
    void main(){
      int slot=int(offsets.z);
      vec4 origin=origins[slot], route=routes[slot];
      float i=float(gl_InstanceID % COUNT), band=floor(i*.5);
      float t=origin.w*(.61+.083*uWind.z)*MOTION;
      float a=.5+.5*position.x, p=origin.w/2.7;
      float flow=mix(.5,p*1.34-.18,MOTION);
      float crest=abs(a-flow);
      float width=exp(-19.*crest*crest);
      vec3 h=streamline(a,i,t,origin,route);
      vec4 v=modelViewMatrix*vec4(h,1.);
      vec2 tangent=(mat3(modelViewMatrix)*(streamline(a+.002,i,t,origin,route)-h)).xy;
      float radius=band<.5 ? .19+.17*width : .032+.047*seeds.x;
      v.xy+=normalize(vec2(-tangent.y,tangent.x)+vec2(.00001))*radius*position.y;
      float wet=pow(max(0.,sin(3.141593*a)),1.6)*(.25+.75*width);
      wet*=fade(p)*(1.-smoothstep(.15,.43,crest));
      q=vec2(a,position.y);
      info=vec4(t,band,wet,0.);
      gl_Position=projectionMatrix*v;
    }
  `,
  fragment: fragment + /* glsl */`
    void main(){
      float u=q.x,v=q.y,t=info.x;
      float h=abs(v+.068*sin(u*54.-4.*t));
      float w=max(.025,.68*fwidth(v));
      float bound=1.-smoothstep(.71,1.,abs(v));
      float powder=exp(-4.3*h*h);
      float spine=.054/max(w,.054)*(1.-smoothstep(0.,.062+w,h));
      float thread=abs(v-.32*sin(u*12.7-t*1.3));
      float strand=.024/max(w,.024)*(1.-smoothstep(0.,.034+w,thread));
      float light=powder*.125+spine*.92+strand*.49;
      if(info.y>.5) light=(powder*.14+spine*.62)/(1.+.21*info.y);
      vec3 stone=mix(vec3(.08,.068,.061),vec3(.279,.242,.216),.71);
      vec3 col=mix(stone,vec3(.799,.672,.474),smoothstep(.03,.61,light));
      glow(col*1.36,clamp(bound*light*info.z,0.,1.));
    }
  `,
}

export const dust: BreezeShader = {
  name: 'Entrained grains', seed: 146,
  ...sprites(/* glsl */`
    float clock=t*(.12+uWind.z*.019)*MOTION;
    r=sat(t/2.7*1.24-.24*a);
    float rad=(.11+2.01*b)*(.74+.26*sin(4.1*clock+a*7.3));
    float phi=a*14.1+r*7.3*MOTION-clock*1.91+b;
    vec2 dir=route.xy;
    p.xz+=dir*route.z*(.5+(r-.5)*MOTION)+vec2(-dir.y,dir.x)*rad*cos(phi);
    p.y=ground(p.xz)+max(.07,(2.38+rad*sin(phi)+.71*cos(phi*.43+b))*.37);
    vec2 heading=(mat3(modelViewMatrix)*vec3(dir.x,0.,dir.y)).xy;
    angle=atan(heading.y,heading.x+.0001);
    sz=vec2(.035+.088*b,.022+.019*c)*.83;
    alpha=(.25+.7*c)*smoothstep(0.,.26,r)*(1.-smoothstep(.69,1.,r));
  `, /* glsl */`
    vec3 dust=mix(vec3(.279,.242,.216),vec3(.799,.672,.474),.57);
    glow(dust*1.5,exp(-5.3*dot(q,q))*alpha);
  `),
}
