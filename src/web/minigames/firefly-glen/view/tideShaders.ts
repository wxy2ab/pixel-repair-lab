// Adapted from SunneV / Eteru-ThreeJS-VFX, Heart of the Tide (#4767).
// Apache-2.0, see public/licenses/eteru-vfx.txt for provenance and changes.
// Specialised to the original water choreography, using the town's colour and focus passes.

// The same streamline drives the koi spine and every point of its wake.
// Sampling earlier times along it carries each turn from nose to tail to foam.
const course=`
  vec3 swimPath(float t,float side){
    float cycle=TAU*t/10.4;
    float climb=smoothstep(1.13,3.54,t+.18*side);
    float flight=climb*fade(3.64,5.36,t+.18*side);
    float coil=smoothstep(3.71,6.53,t)*fade(7.08,8.63,t);
    float dive=smoothstep(6.51,7.32,t)*fade(7.67,8.64,t);
    float turn=3.*cycle+.36*sin(2.*cycle+.39)+.18*side*sin(3.*cycle+seed);
    float a=orbit.x-.34+orbit.y*turn+(side<0.?PI:0.);
    float r=2.84+.32*cos(3.*cycle+side)+.17*side*sin(2.*cycle+seed);
    r=mix(r,1.58+.14*sin(2.*a),coil);
    r*=orbit.w*(1.-.24*flight)*(1.-.87*dive);
    float bank=.78*side*cos(3.*cycle+.42)+.47*sin(2.*a+seed);
    float y=.61+.17*sin(a*2.+side)+3.36*flight*orbit.z+2.01*coil;
    y+=bank*(.76*flight+coil);
    vec2 q=dir(a)*r;
    return vec3(q.x,y*(1.-.96*dive),q.y);
  }
`
const heart=course+`
  vec3 tide(float family,float u,float v,float layer,float arm){
    float side=arm<.5?-1.:1.;
    float roll=beat+seed+arm*2.7;
    float h=v*2.-1.,endWeight=sqrt(bell(u));
    float foam=sin(21.*u-roll*3.)+.46*sin(47.*u+roll*4.)+.28*cos(113.*u-roll*9.);
    float w=(.87+.081*foam+.087*layer)*endWeight;
    vec3 p=vec3(0.);
    if(family==0.){
      // A low trailing edge stays in the pool while the lip banks overhead.
      float wake=1.-u;
      float age=.11+wake*(1.57+.54*stage.z+.26*stage.w);
      p=swimPath(seconds-age,side);
      vec2 radial=p.xz/max(.01,length(p.xz));
      float ribbon=(1.-.45*stage.w)*w;
      float bank=.31+.76*sin(beat-3.1*wake+side)+.8*stage.z+.64*h;
      float fold=h*cos(bank)+.27*sin(PI*v)+.19*layer;
      p.xz+=radial*(ribbon*fold+.21*wake);
      p.y=mix(.16,p.y,smoothstep(.0,.48,u));
      p.y+=ribbon*(.87*h*sin(bank)+.17*foam+.23*layer-.19*wake);
      // Pull the hanging tail into the same cavity that receives the head.
      float sinkIn=smoothstep(6.69,7.49,seconds-.18*wake)*fade(7.81,9.49,seconds);
      p.xz*=1.-.82*sinkIn;
      p.y*=1.-.96*sinkIn;
    }else if(family==1.){
      // A recessed continuous bed and three shearing lips share the rotation.
      float turn=orbit.x+orbit.y*beat;
      float drawIn=stage.z*.18+stage.w*.37;
      float recoil=bell(sat(surge.y/1.94));
      float reach=orbit.w*(.94-drawIn+.11*recoil);
      if(arm>2.5){
        float a=u*TAU;
        float z=orbit.y*(a-turn)+5.6*v;
        float crest=.5+.5*sin(z*3.+.24*sin(5.*z+beat));
        float r=4.57*v;
        float y=.14+(.32+.26*crest+.19*recoil)*smoothstep(.0,.23,v)*fade(.37,1.,v);
        vec2 q=dir(a)*r*reach;
        p=vec3(q.x,y,q.y);
      }else{
        float a=turn+arm*TAU/3.-orbit.y*(5.6*u+.43*v+.044*foam);
        float r=.29+4.17*u+w*(.34*h+foam*.071-.19*sin(PI*v));
        float y=.14+w*(.26+.54*v+.14*foam+.33*recoil);
        y+=w*(.18*cos(2.*a+beat)+stage.z*v*.39);
        vec2 q=dir(a)*r*reach;
        p=vec3(q.x,y,q.y);
      }
    }else{
      // Condense from the eye of the whirlpool, fall, then flatten outwards.
      float a=TAU*u,theta=(v-.5)*PI;
      float l=cos(theta),y=sin(theta);
      float bend=sin(3.*a+theta*5.+beat*3.)+.46*cos(7.*a-theta*8.-beat*4.);
      float fall=surge.z,form=surge.w,squash=smoothstep(-.012,.17,surge.x);
      float r=(1.15+.094*bend+.09*noiseAt(dir(a)*2.+v*9.+beat).r)*l;
      vec2 q=dir(a)*r*form*(1.-.26*fall+1.69*squash);
      float centre=mix(.55,2.58,form)-1.12*fall;
      float height=centre+y*(1.04+.35*fall)*form;
      p=vec3(q.x,mix(height,.21+.16*y,squash),q.y);
      p.x+=.23*y*sin(beat+v*3.)*form*(1.-fall);
    }
    p+=chaos*vec3(.11,.18,.14)*(haze(p.xz*1.74+p.y+dir(beat)*1.6)-.5);
    return p;
  }
`

// Fields are evaluated in object space. The surface, its peeling edges and
// the droplets use the same path instead of tracing independent curves.
export const common=`
  uniform vec3 deep,sea,white;
  uniform vec2 breeze;
  uniform vec4 orbit,stage,surge;
  uniform float seconds,phase,beat,detail,seed,chaos,wet,lumens;
  uniform sampler2D grain;
  const float TAU=6.28318530718;
  const float PI=3.14159265359;
  float sat(float x){return clamp(x,0.,1.);}
  float sq(float x){return x*x;}
  float bell(float x){return sat(4.*x*(1.-x));}
  float fade(float a,float b,float x){return 1.-smoothstep(a,b,x);}
  vec2 dir(float a){return vec2(cos(a),sin(a));}
  vec3 unit(vec3 v){return v*inversesqrt(max(1.e-14,dot(v,v)));}
  vec2 noiseAt(vec2 p){return texture2D(grain,(p+.5)/128.).rg;}
  float haze(vec2 p){
    mat2 w=mat2(1.59,1.3,-1.3,1.59);
    return dot(noiseAt(p),vec2(.55,.08))+.26*noiseAt(w*p).x+.11*noiseAt(w*w*p).x;
  }
  uniform float family,life;
`
const field=`
  ${heart}
  // 0 sweep / 1 spiral / 2 tear / 3 primary crown / 4 secondary jets.
  // PARAM: along the stream, transversely across it, layer and arm number.
  vec3 currentAt(float family,float u,float v,float layer,float arm){
    vec3 p;
    if(family<3.)p=tide(family,u,v,layer,arm);
    else{
      // First shell carries a low outward wave. The second pulls out
      // independently timed, steep jets as the material begins to tear.
      float a=TAU*u;
      bool second=family>3.5;
      float age=max(0.,second?surge.y:surge.x);
      float points=second?4.:11.;
      if(second)age*=.84;
      points+=floor(5.*fract(seed*7.26))-2.;
      a+=.14*sin(a*3.+seed)+.057*cos(11.*a+seed*3.)+seed;
      float spout=pow(sat(.5+.5*cos(a*points+PI+.17*sin(3.*a))),second?4.7:2.1);
      float storm=sin(7.*a+2.1)+.52*cos(19.*a+.4)+.26*sin(37.*a-3.);
      float flight=sat(age*(second?.85:1.13)/(.64+.36*spout+.074*storm));
      float arc=bell(flight);
      float y=arc*(second?1.31+2.16*spout:1.17+.65*spout);
      y*=1.+.16*storm;
      float width=1.-exp(-age*(second?4.7:7.8));
      float r=.27+width*(2.65+.21*storm+spout*(second?1.6:.62));
      float radius=r*(.62+v*.39-.12*sin(PI*v))+.11*sin(a*17.+v*6.)*arc;
      float wavelet=sin(a*23.+v*9.-beat*6.)+.41*sin(37.*a+v*6.+2.*beat);
      // Surface tension curls the lip back towards its own wake.
      float tip=smoothstep(.71,1.,v);
      float curl=arc*spout;
      radius+=curl*(.44*tip-.42*sin(PI*v));
      float bend=.114*curl*sin(3.*a-.61)*v+.027*wavelet*arc;
      vec2 q=dir(a+bend)*(radius+.095*wavelet*arc);
      q+=breeze*.033*arc*v;
      if(second){
        float skew=sin(a*3.+seed);
        q*=1.-.72*(1.-smoothstep(.0,.32,age));
        q=mat2(dir(.86*age*v),dir(PI*.5+.86*age*v))*q;
        y*=1.14+.26*cos(a*2.+seed);
        q.x+=arc*v*skew*.57;
        y*=1.24+.32*skew;
      }else q*=1.-.61*smoothstep(.22,.56,age);
      p=vec3(q.x,.06+y*(v+.18*sin(PI*v))+.12*wavelet*v*arc-.18*tip*tip*curl,q.y);
    }
    // A small displacement feeds both the soft silhouette and the glints.
    float local=noiseAt(p.xz*1.8+p.y*vec2(.74,-.45)+dir(beat)*2.).x-.5;
    p+=chaos*local*vec3(.118,.134,.097)*(family==2.?.41:1.);
    return p;
  }
`

// The fins hinge around the moving spine and the forked tail amplifies its wave.
export const gliders=[
  `
    attribute vec2 part;
    varying vec4 skin;
    varying vec3 eye;
    ${course}
    void main(){
      float side=part.y,kind=part.x,u=uv.x;
      float v=uv.y*2.-1.,f=u;
      if(kind==1.)f=.76+.54*u;
      if(kind>=2.)f=.22+.32*u;
      // Derive the lag from the speed along the curve, including the climb.
      float speed=length(swimPath(seconds+.05,side)-swimPath(seconds-.05,side))*10.;
      float lag=clamp(1.69/max(.1,speed),.22,.55);
      float t=seconds-f*lag;
      vec3 p=swimPath(t,side),n=unit(swimPath(t+.012,side)-swimPath(t-.012,side));
      vec3 b=unit(cross(n,vec3(0.,1.,.04))),up=unit(cross(b,n));
      float flap=sin(f*7.7-beat*5.+side);
      float scale=(.65+.35*life)*(.96+.076*side);
      float radius=(.341-.29*f)*sqrt(bell(f));
      vec2 local=vec2(radius*cos(v*PI),radius*1.47*sin(v*PI));
      if(kind==1.){
        local=vec2(.113*v,.53*v*(u+.04))*(1.-.73*sq(1.-abs(v))*u);
        p+=n*(.38*sq(1.-abs(v))*u)*scale;
      }
      if(kind>=2.){
        float spread=kind==2.?1.:-1.;
        local=vec2(spread*(.16+.39*u*sqrt(bell(uv.y))),.15*v-.16*u+.12*flap);
      }
      p+=scale*(b*(local.x+.145*f*f*flap)+up*local.y);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      eye=mv.xyz;
      skin=vec4(u,v,kind,side);
      gl_Position=projectionMatrix*mv;
    }`,
  `
    varying vec4 skin;
    varying vec3 eye;
    void main(){
      vec3 n=unit(cross(dFdx(eye),dFdy(eye)));
      float edge=pow(1.-sat(abs(dot(unit(eye),n))),2.);
      float u=skin.x,v=skin.y;
      float wave=haze(skin.xy*vec2(4.,3.)+skin.w*5.);
      float ribs=.5+.5*cos(78.*u+7.*abs(v)+2.*wave);
      float line=exp(-54.*abs(sin(v*PI)-.12-.07*sin(u*11.)));
      bool fin=skin.z>.5;
      float light=.18+.49*sat(dot(n,unit(vec3(-.2,.78,.62))))+.41*wave;
      vec3 tint=skin.w<0.?mix(sea,white,.42):mix(vec3(1.,.26,.012),white,.08);
      vec3 col=mix(deep*.28,tint,light*light)*(.68+.19*ribs);
      float patches=smoothstep(.46,.69,wave+.12*sin(17.*u+v*5.));
      col=mix(col,white*.82,.64*patches);
      col+=tint*(line*.99+edge*1.58)+white*.42*pow(wave,3.);
      float alpha=.78;
      vec2 iris=vec2((u-.136)*6.7,sin(v*PI)-.31);
      float eyeSpot=length(iris);
      col+=tint*.38*exp(-270.*sq(eyeSpot-.158));
      col*=.091+.909*smoothstep(.108,.158,eyeSpot);
      col+=white*1.6*exp(-1170.*dot(iris+.042,iris+.042));
      if(fin){
        float ray=.5+.5*cos(v*40.+u*4.);
        col=mix(tint,white,.24*u)*(.61+ray*.72+edge);
        alpha=(1.-.76*u)*(.4+.56*ray)*fade(.92,1.,u);
      }
      lay(col,alpha*life,1.);
    }`
] as const

// In addition to wavefronts emitted at the two contacts, a projected
// interference pattern follows both the wind and the advancing water.
const rays=`
  float caustics(vec2 x,float time){
    vec2 p=x*2.7;
    vec2 st=vec2(cos(time),sin(time));
    p+=sin(p.yx*1.14+st*2.7+sin(p*.81-st));
    vec2 rays=sin(p*2.11-st*2.2)+cos(p.yx*1.74+st*2.);
    float d=abs(rays.x*rays.y-.064);
    float aa=clamp(fwidth(d)*.67,.029,.49);
    return (.059/(.059+d))*(1.-smoothstep(.15,.55,aa));
  }
`

export const pool=[
  `
    varying vec2 ground;
    void main(){
      ground=position.xy*6.16;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(ground.x,.074,ground.y,1.);
    }`,
  rays+`
    varying vec2 ground;
    float rings(float r,float radius,float len){
      float x=r-radius;
      float pressure=sin(17.3*x);
      float filterWidth=clamp(fwidth(x)*17.3,.0,3.8);
      float freq=mix(pow(sat(pressure),4.),.13,smoothstep(1.13,3.4,filterWidth));
      return fade(.02,len,abs(x))*(.02+freq*.43);
    }
    void main(){
      vec2 p=ground;
      float r=length(p);
      vec2 shift=dir(beat);
      float a=noiseAt(p*1.7+shift).x;
      vec2 q=p+.37*noiseAt(p*2.47+shift+a);
      float cloud=haze(q*1.38+shift);
      float w=haze(q*4.8+.51*shift);
      float wave=0.;
      {
        float turn=orbit.y*(atan(p.y,p.x)-orbit.x)-beat+1.32*r+.34*cloud;
        float trace=pow(.5+.5*cos(3.*turn),6.);
        wave=trace*stage.y*fade(3.21,5.11,r)*smoothstep(.41,2.,r);
      }
      float warp=r+.124*(w-.5);
      float imprint=stage.y*(.46+.33*cloud);
      float pull=.5+.5*cos(beat);
      float swirl=stage.y*rings(warp,3.48+pull,1.17);
      float impact=0.;
      if(surge.x>=0.){
        float stroke=surge.x;
        float echo=surge.y;
        impact=rings(warp,3.73*(1.-exp(-3.2*stroke))+stroke,1.19)*fade(.56,2.,stroke);
        if(echo>0.)impact+=rings(warp,3.7*(1.-exp(-2.85*echo))+.9*echo,1.53)*fade(.65,2.1,echo);
        impact+=.78*exp(-sq(warp-2.8)*1.5)*fade(.17,1.6,max(0.,echo))*smoothstep(.0,.11,stroke);
      }
      float area=fade(2.94,5.93,r+.87*(cloud-.5));
      float sheen=caustics(p+.24*shift+.14*noiseAt(q*3.4),beat);
      float caustic=sheen*(.082+.17*imprint+.16*impact)*area;
      float reflection=lumens*exp(-sq(p.x)*2.6-.41*sq(p.y-.52))*(.09+.27*cloud);
      float luster=(wave+swirl+impact)*(.117+.49*cloud);
      vec3 color=mix(deep,sea,.12+.18*cloud+.23*imprint);
      color+=white*(luster*.73+caustic+.041*w+reflection);
      float alpha=sat(.071+.28*cloud+.68*luster+.18*imprint+.51*impact+caustic+reflection);
      lay(color,wet*alpha*area,1.);
    }`
] as const

export const sheet=[
  field+`
    attribute vec2 stream;
    varying vec4 sheet;
    varying vec3 point,normalEye,eye;
    void main(){
      float layer=stream.x,arm=stream.y;
      float u=uv.x,v=uv.y;
      if(layer>.0){
        v=.5+.36*sin(u*6.28*1.7-beat*2.+layer*2.7)+(v-.5)*.24;
      }
      vec3 p=currentAt(family,u,v,layer,arm);
      point=p;
      vec4 mv=modelViewMatrix*vec4(p,1.);
      eye=mv.xyz;
      vec3 n=vec3(0.);
      if(detail>.5){
        float eps=.0028;
        vec3 dx=currentAt(family,u+eps,v,layer,arm)-p;
        vec3 dy=currentAt(family,u,v+eps,layer,arm)-p;
        n=unit(cross(dx,dy));
      }
      normalEye=normalMatrix*n;
      sheet=vec4(uv,layer,arm);
      gl_Position=projectionMatrix*mv;
    }`,
  `
    varying vec4 sheet;
    varying vec3 point,normalEye,eye;
    // Signed distances to the walls of individual bubbles within each crest.
    float suds(vec2 coord){
      vec2 grain=noiseAt(floor(coord));
      vec2 p=fract(coord)-.5+.25*(grain-.5);
      float d=length(p)-(.12+.26*grain.r);
      float aa=clamp(.65*fwidth(d),.025,.34);
      float wall=fade(.012,.036+aa,abs(d));
      return mix(.37+.62*smoothstep(-aa,aa,d)+.47*wall,1.,smoothstep(.19,.32,aa));
    }
    void main(){
      float x=sheet.x,y=sheet.y,layer=sheet.z;
      float v=2.*y-1.;
      bool crown=family>2.5;
      bool drop=family==2.;
      bool bowl=family==1.&&sheet.w>2.5;
      float age=family<3.5?surge.x:surge.y;
      vec2 advect=dir(beat)*vec2(.68,.24);
      vec2 flow=vec2(8.7*x,y*1.59)+vec2(0.,sheet.w*4.8+seed)+advect;
      if(drop||crown)flow=point.xz*1.4+vec2(.82,-.24)*point.y+advect;
      if(bowl){
        vec2 st=dir(orbit.y*(5.6*y-beat));
        flow=mat2(st,vec2(-st.y,st.x))*point.xz*1.16+.053*advect;
      }
      // Stretch the short-wave perturbations along the streamlines. A
      // second, finer field perforates the top film at the end of a flight.
      vec2 offset=noiseAt(2.17*flow);
      vec2 map=flow+offset*.27+.12*noiseAt(4.7*flow+offset*.92);
      float a=noiseAt(map*vec2(3.2,5.3)).x;
      vec2 mid=noiseAt(map*vec2(7.5,12.)+advect+.81*a);
      vec2 tiny=noiseAt(map*29.+mid*.7);
      float h=.49*a+.29*mid.r+.16*tiny.g+.06*tiny.r;
      float rip=.5*(mid.r+tiny.g);
      float waves=h-.5;
      float support=min(y,1.-y);
      float edgeDist=support-.024;
      float decay=.0;
      if(crown){
        decay=smoothstep(.22,.93,age);
        edgeDist=1.-y-.015;
      }
      edgeDist+=.21*waves+.067*(tiny.r-.5);
      float lace=fade(.015,.097,abs(edgeDist));
      float tear=h-.15+support*.21-.155*pow(abs(v),4.);
      if(crown)tear=h-.19-.35*decay-.16*pow(y,3.);
      if(drop){
        tear=h-.19-.11*pow(y,3.);
        lace=.18*pow(abs(v),5.);
        edgeDist=.45;
      }
      float aa=clamp(.57*fwidth(tear),.018,.17);
      float holes=smoothstep(-aa,aa,tear);
      float rim=fade(0.,.04+aa,abs(tear));
      float mask=smoothstep(-.012,.037+aa*.39,edgeDist)*holes;
      float body=1.;
      if(family==0.){
        float split=(1.-stage.x)*(.68+.32*cos(3.15*v));
        mask*=smoothstep(.0,.08,min(x,1.-x));
        mask*=smoothstep(-.29,.21,abs(x-.5)+.48*h-split*.86);
        body*=.3+.7*stage.x;
      }else if(family==1.){
        mask*=smoothstep(.0,.14,min(x,1.-x));
      }else if(crown){
        mask*=smoothstep(.0,.18,y)*fade(.56,1.,decay);
      }
      mask*=smoothstep(.014,.19,point.y)*life;
      // Use the surface frame for smooth highlights, then perturb it with
      // filtered normal detail. No normal or reflection maps are needed.
      vec3 V=unit(-eye);
      vec3 n=unit(cross(dFdx(eye),dFdy(eye)));
      vec3 surf=dot(normalEye,V)<0.?-normalEye:normalEye;
      if(detail>.5)n=unit(mix(n,surf,.91));
      vec2 shift=(mid-.5)*.64+(tiny-.5)*.35;
      n=unit(n+vec3(shift*chaos*(drop?.72:1.),.14*waves));
      float cosine=abs(dot(V,n));
      vec3 R=reflect(-V,n);
      vec3 T=refract(-V,n,.7502);
      float fresnel=.022+.978*pow(sat(1.-cosine),3.89);
      float sky=smoothstep(-.16,.33,R.y+.27*waves);
      vec3 lightA=unit(vec3(-.6,.59,.56)),lightB=unit(vec3(.4,.69,-.74));
      float hot=sat(dot(R,lightA)),rimLight=sat(dot(R,lightB));
      float spec=pow(hot,95.)*2.5+pow(rimLight,116.)*2.8;
      float crest=pow(hot,18.)+.83*pow(rimLight,23.);
      vec3 env=mix(deep*.21,white*(.24+.19*h),sky)+white*crest;
      // Beer attenuation through the body and focusing of transmitted light.
      float path=(.18+.63*bell(y)+.17*mid.g)/max(.37,abs(dot(n,T)));
      vec3 trans=exp(-vec3(2.4,.86,.46)*path);
      float caustic=exp2(-24.*abs(h-.59+.08*T.x));
      float burn=exp2(-45.*abs(h-.42-.11*offset.y));
      float back=.41+.51*sky+.34*waves;
      vec3 color=mix(deep*.36,sea*(.43+back*.51),trans*.78+.12);
      color+=white*(.011+.028*burn+.079*caustic)*trans;
      color=mix(color,env,.10+.48*fresnel);
      float foam=sat(.54*lace+.55*rim+.63*smoothstep(.625,.81,h+.106*mid.g));
      float filigree=fade(.008,.047,abs(.64-h-.17*mid.g));
      foam=sat(foam+.19*filigree*(.11+abs(v))+.16*layer);
      if(drop)foam*=.08+.5*pow(abs(v),6.);
      if(crown)foam=sat(foam+.64*pow(y,5.)+.13*decay);
      if(detail>.5)foam*=suds(map*14.5+mid*.54);
      color=mix(color,white*(.45+.53*back+.26*tiny.r),sat(foam));
      color+=white*(spec*.78+.12*crest+.14*fresnel+.08*rim);
      float transmission=.48+.22*h+.29*foam+.21*fresnel+.13*rim;
      if(crown)transmission+=.17;
      if(drop){
        float centerY=mix(.55,2.58,surge.w)-1.12*surge.z;
        float center=length(vec2(point.x,point.y-centerY));
        color+=white*(.26*exp(-2.87*center)+.21*fresnel);
        transmission+=.14;
      }
      if(bowl){
        float depth=smoothstep(.0,.54,y);
        mask=life*fade(.79,.99,y+.13*waves);
        transmission=.94;
        color=mix(deep*.036,color*.61,depth);
        color+=white*depth*(.08*filigree+.09*crest);
      }
      {
        float depthFade=smoothstep(.13,1.17,point.y);
        float network=exp(-31.*abs(h-.44+.093*mid.g));
        color*=.62+.31*depthFade+.21*sky;
        color+=sea*(.36+.44*network)*transmission;
        color+=white*(.19*network+.12*spec+.24*lace)*depthFade;
        transmission+=.15;
        if(family==0.){
          float silk=exp(-19.*abs(v-.47+.24*sin(9.*x+beat*2.)+.19*waves));
          vec3 gleam=sheet.w>.5?vec3(1.,.38,.048):sea;
          float tip=smoothstep(.15,.83,x);
          color=mix(color,gleam*(1.32+.56*crest),.38*tip*silk);
          color+=gleam*(.071+.94*silk)*tip;
        }
        if(bowl){
          float eyeDepth=smoothstep(.0,.27,y);
          color=mix(deep*.024,color*(.46+.33*y),eyeDepth);
          transmission=1.;
        }
      }
      lay(color,mask*body*sat(transmission),1.);
    }`
] as const

// Narrow glistening strands carry the eye along the outside of each arc.
// Width is expanded in view space, so the strands always stay rounded.
export const strands=[
  field+`
    attribute vec4 pick;
    varying vec4 edge;
    vec3 guide(float u){
      float layer=pick.w;
      float side=step(.5,pick.x);
      float v=mix(.069,.93,side)+.042*sin(21.*u+beat*2.+pick.y*TAU);
      float arm=family==1.?floor(pick.z*3.):floor(pick.z*2.);
      vec3 p=currentAt(family,u,v,layer,arm);
      p.y+=.14*pick.y*sin(PI*u);
      p.xz+=.144*pick.z*dir(beat+u*11.+pick.x*TAU);
      return p;
    }
    void main(){
      float u=uv.x;
      vec3 p=guide(u);
      vec3 d=mat3(modelViewMatrix)*(guide(min(u+.002,1.))-guide(max(u-.002,0.)));
      vec2 n=vec2(-d.y,d.x)/max(.000001,length(d.xy));
      vec4 mv=modelViewMatrix*vec4(p,1.);
      float w=(.013+.046*pick.y*pick.y)*sqrt(bell(u));
      mv.xy+=n*position.y*w*length(modelViewMatrix[0].xyz);
      edge=vec4(u,position.y,pick.y,p.y);
      gl_Position=projectionMatrix*mv;
    }`,
  `
    varying vec4 edge;
    void main(){
      float u=edge.x;
      float n=noiseAt(vec2(u*68.,edge.z*115.)+2.*dir(beat)).x;
      float core=exp(-sq(edge.y)*6.8);
      float a=bell(u)*core*(.093+.59*n)*life*smoothstep(.04,.31,edge.w);
      if(family==0.)a*=stage.x;
      shine(white*.57,a);
    }`
] as const

// Finite sprays do not integrate from frame to frame. Each bead has its
// own release time, initial velocity and flight through the wind field.
export const spray=[
  field+`
    attribute vec4 pick;
    varying vec4 mist;
    varying vec2 mote;
    void main(){
      float a=pick.x*TAU,b=pick.y,c=pick.z,f=pick.w;
      float age=fract(c+phase*(3.+floor(f*8.)));
      float large=step(.967,f);
      float leap=bell(age);
      vec3 p,velocity;
      float visibility=1.;
      if(family>2.5){
        float second=step(3.5,family);
        float ageS=mix(surge.x,surge.y,second);
        float maxTime=mix(1.,1.62,second);
        age=sat((ageS-.26*c*c)/(maxTime*(.42+.63*b)));
        leap=bell(age);
        float outward=(.88+age*(3.28+1.49*c))*(.48+.65*f);
        vec2 vec=dir(a);
        float amp=.24+sq(b)*(2.3+1.85*second);
        p=vec3(vec.x*outward,.11+leap*amp,vec.y*outward);
        {
          p.y*=1.04+.26*sin(a*3.+seed)+.26*second;
          if(second<.5)p.xz*=1.-.61*smoothstep(.22,.56,ageS);
        }
        velocity=vec3(vec.x,amp*(1.-2.*age),vec.y);
      }else{
        float u=pick.x,layer=step(.84,f);
        float v=mix(.064,.93,step(.5,b))+.06*(f-.5);
        float arm=family==1.?floor(f*3.):family==0.?floor(f*2.):0.;
        if(family==2.)v=.12+.88*b;
        p=currentAt(family,u,v,layer,arm);
        vec3 along=currentAt(family,u+.007,v,layer,arm)-p;
        float scatter=.27+.69*c;
        vec2 outwards=dir(34.*b+beat+u*5.);
        float leapHeight=leap*scatter;
        velocity=unit(along)*.56+vec3(outwards.x*.41,1.31-2.85*age,outwards.y*.41);
        if(family==2.){
          p.xz*=.91+age*.5;
          p.y+=leapHeight*.34*surge.w;
        }else{
          p+=velocity*age*scatter+vec3(0.,leapHeight*.47,0.);
          if(family==0.)visibility=stage.x;
        }
      }
      p.xz+=breeze*age*age*(.041+.099*large);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vec2 d=(mat3(modelViewMatrix)*velocity).xy;
      d/=max(.0001,length(d));
      float size=mix(.0051+.014*sq(sq(f)),.18+.42*b,large);
      float stretch=mix(1.2+1.18*length(velocity),1.,large);
      mv.xy+=(d*position.x*stretch+vec2(-d.y,d.x)*position.y)*size*length(modelViewMatrix[0].xyz);
      mist=vec4(position.xy,leap*smoothstep(.04,.31,p.y)*visibility,large);
      mote=vec2(age,b);
      gl_Position=projectionMatrix*mv;
    }`,
  `
    varying vec4 mist;
    varying vec2 mote;
    void main(){
      vec2 p=mist.xy;
      float d=length(p*vec2(1.,1.-.19*p.x));
      float aa=clamp(.65*fwidth(d),.037,.61);
      float r=d-.74;
      float alph=fade(-aa,aa,r);
      vec3 color=mix(sea,white,.43+.45*smoothstep(-.46,.0,r));
      color+=white*(.73*exp(-19.*dot(p-.18,p-.18))+.46*exp(-28.*r*r));
      if(mist.w>.5){
        float steam=haze(p*2.9+mote*17.+dir(beat));
        alph=fade(.06,.98,d)*(.23+.81*steam)*.038;
        color=mix(sea,white,.68);
      }
      shine(color,alph*mist.z*life*.57);
    }`
] as const

export const halo=[
  `
    varying vec2 delta;
    void main(){
      float height=mix(.55,2.58,surge.w)-1.12*surge.z;
      vec4 mv=modelViewMatrix*vec4(0.,mix(height,.43,smoothstep(-.037,.0,surge.x)),0.,1.);
      mv.xy+=position.xy*vec2(6.6,4.2)*length(modelViewMatrix[0].xyz);
      delta=position.xy*vec2(1.57,1.);
      gl_Position=projectionMatrix*mv;
    }`,
  `
    varying vec2 delta;
    void main(){
      float d=length(delta);
      float core=.00072/(.00058+sq(d));
      float glow=.35*exp(-d*7.);
      float flare=.41*exp(-260.*abs(delta.y)-2.9*abs(delta.x))*fade(.47,1.47,abs(delta.x));
      float beam=exp(-92.*abs(delta.x)-8.*abs(delta.y));
      float flash=step(0.,surge.x)*exp(-surge.x*12.)+step(0.,surge.y)*exp(-surge.y*9.);
      float gleam=core+glow+.57*flare+.21*beam+flash*.36*fade(0.,.79,d);
      shine(white*lumens*3.,gleam*fade(.67,1.,d)/3.);
    }`
] as const
