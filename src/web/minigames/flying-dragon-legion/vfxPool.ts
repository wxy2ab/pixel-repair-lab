// GameFactory's event / pool / simulation-clock split, with a native Babylon
// backend. Four instance attributes carry the emitter, ballistic motion, colour,
// and envelope. The GPU evolves live particles, even on the WebGL2 path.
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Scene } from '@babylonjs/core/scene'

export enum Shape {
  Spark, Smoke, Flame, Beam, Arrow, Wave, Seal, Scorch, Shard, Flash, Cut, Crystal, Focus, Jet,
  Gust, Bash, BowWave, Skid, Cinders, Spall, Shock, FireFront, EarthFront, Ember, Clash, Scoria,
  Backwash, Slipstream, Splinter,
}

// Only the declarations and stage inputs differ between the two little
// programs. Generate native WGSL directly, without a remote GLSL transpiler.
function shader(webgpu: boolean) {
  const variable = (type: string, name: string) => webgpu ? 'var '+name+': '+type : type+' '+name
  const vec = (size: number, name: string) => variable('vec'+size,name)
  const num = (name: string) => variable('float',name)
  const vectors = (src: string) => !webgpu ? src : src.replace(/\bvec([234])\b/g,'vec$1f').replace(/\bfloat\b/g,'f32')
  const io = webgpu ? 'varying pigment: vec4f;\nvarying params: vec4f;\n' : 'varying vec4 pigment;\nvarying vec4 params;\n'
  const vertexSource = io + (webgpu ? `
attribute position: vec3f;
attribute world0: vec4f;
attribute world1: vec4f;
attribute world2: vec4f;
attribute world3: vec4f;
uniform view: mat4x4f;
uniform projection: mat4x4f;
uniform clock: f32;
@vertex
fn main(input: VertexInputs)->FragmentInputs {
  let eye = uniforms.view;
  let proj = uniforms.projection;
  let anchor = input.world0;
  let velocity = input.world1;
  let dye = input.world2;
  let attrs = input.world3;
  let elapsed = uniforms.clock-anchor.w;
  let quad = input.position.xy;
` : `
attribute vec3 position;
attribute vec4 world0;
attribute vec4 world1;
attribute vec4 world2;
attribute vec4 world3;
uniform mat4 view;
uniform mat4 projection;
uniform float clock;
void main() {
  mat4 eye = view;
  mat4 proj = projection;
  vec4 anchor = world0;
  vec4 velocity = world1;
  vec4 dye = world2;
  vec4 attrs = world3;
  float elapsed = clock-anchor.w;
  vec2 quad = position.xy;
`) + vectors(`
  ${num('age')} = clamp(elapsed / max(velocity.w,0.001),0.0,1.0);
  ${num('form')} = attrs.x;
  ${num('height')} = 4.0*age*(1.0-age)*attrs.z;
  ${num('width')} = dye.w;
  ${vec(3,'center')} = anchor.xyz+velocity.xyz*age+vec3(0.0,height,0.0);
  ${vec(4,'point')} = eye*vec4(center,1.0);
  ${vec(2,'uv')} = quad;
  ${num('opacity')} = attrs.w*(1.0-age);
  if (form == 10.0) {
    ${vec(3,'forward')} = vec3(velocity.x,0.0,velocity.z);
    ${vec(3,'blade')} = vec3(velocity.z*attrs.y,velocity.y,-velocity.x*attrs.y);
    ${num('reach')} = quad.y-0.68+0.11*age;
    point = eye*vec4(anchor.xyz+width*(forward*reach+blade*quad.x),1.0);
  } else if (form == 26.0) {
    ${num('travel')} = quad.x*0.5+0.5;
    ${num('lift')} = quad.y*0.5+0.5;
    ${vec(3,'side')} = vec3(-velocity.z,0.0,velocity.x)*attrs.y*lift;
    point = eye*vec4(anchor.xyz+velocity.xyz*travel+side+vec3(0.0,width*lift,0.0),1.0);
    opacity = attrs.w*(1.0-smoothstep(0.19,1.0,age));
    uv = vec2(travel,lift);
  } else if (form == 25.0) {
    ${num('radial')} = quad.y*0.5+0.5;
    ${vec(2,'push')} = normalize(velocity.xz+vec2(0.00001,0.0));
    ${vec(2,'side')} = vec2(-push.y,push.x)*width*quad.x;
    point = eye*vec4(anchor.xyz+velocity.xyz*radial+vec3(side.x,0.0,side.y),1.0);
    opacity = attrs.w*(1.0-smoothstep(0.24,1.0,age));
    uv = vec2(quad.x,radial);
  } else if (form == 21.0 || form == 22.0) {
    ${num('lift')} = quad.y*0.5+0.5;
    ${num('travel')} = 0.09+age*(1.76-0.85*age);
    ${vec(2,'push')} = normalize(velocity.xz+vec2(0.00001,0.0));
    ${vec(2,'side')} = vec2(-push.y,push.x)*width*quad.x*(0.21+0.79*travel);
    ${vec(2,'sweep')} = side+push*lift*attrs.y*(0.18-age);
    ${num('rise')} = lift*attrs.z*(0.47+2.62*age*(1.0-age));
    point = eye*vec4(anchor.xyz+velocity.xyz*travel+vec3(sweep.x,rise,sweep.y),1.0);
    opacity = attrs.w*(1.0-smoothstep(0.33,1.0,age));
    uv = vec2(quad.x,lift);
  } else if (form == 19.0 || form == 28.0) {
    ${num('angle')} = attrs.y+age*5.2;
    ${vec(2,'chip')} = vec2(quad.x,quad.y*0.72);
    if (form == 28.0) { chip = vec2(quad.x*1.76,quad.y*0.27); }
    point += vec4(width*vec2(chip.x*cos(angle)-chip.y*sin(angle),chip.x*sin(angle)+chip.y*cos(angle)),0.0,0.0);
    opacity = attrs.w*(1.0-smoothstep(0.71,1.0,age));
  } else if (form == 20.0) {
    ${num('extent')} = width*(0.24+age*(1.67-0.91*age));
    ${vec(3,'wall')} = vec3(-velocity.z*quad.x,quad.y,velocity.x*quad.x);
    point = eye*vec4(anchor.xyz+wall*extent+velocity.xyz*age*attrs.y,1.0);
  } else if (form == 16.0 || form == 17.0) {
    ${vec(2,'heading')} = velocity.xz;
    ${vec(2,'fan')} = heading*quad.y+vec2(-heading.y,heading.x)*quad.x;
    ${num('advance')} = width*(0.16+age*(1.72-0.88*age));
    if (form == 17.0) { advance = width; }
    point = eye*vec4(anchor.xyz+vec3(fan.x*advance,height,fan.y*advance),1.0);
  } else if ((form >= 5.0 && form <= 7.0) || form == 14.0 || form == 18.0) {
    if (form == 5.0) { width *= 0.2+0.88*(1.0-(1.0-age)*(1.0-age)); }
    if (form == 6.0) { opacity = attrs.w*(1.0-smoothstep(0.61,1.0,age)); }
    if (form == 14.0) { width *= 0.25+age*(1.48-0.73*age); }
    if (form == 18.0) { width *= 0.23+0.77*smoothstep(0.0,0.16,age); }
    if ((form == 7.0 || form == 18.0) && attrs.z != 0.0) {
      uv = vec2(0.5*(quad.x+attrs.z),quad.y);
      ${num('grade')} = velocity.y*abs(uv.x)*width/max(0.001,dye.w);
      point = eye*vec4(anchor.xyz+vec3(width*uv.x,grade,width*uv.y),1.0);
    } else {
      point = eye*vec4(center+width*vec3(quad.x,0.0,quad.y),1.0);
    }
  } else if (form == 3.0 || form == 13.0 || form == 27.0) {
    ${vec(4,'base')} = eye*vec4(anchor.xyz,1.0);
    ${vec(4,'tip')} = eye*vec4(anchor.xyz+velocity.xyz,1.0);
    ${vec(2,'axis')} = normalize(tip.xy-base.xy+vec2(0.00001,0.0));
    if (form == 27.0) {
      ${num('growth')} = 0.34+0.66*smoothstep(0.0,0.53,age);
      ${num('reach')} = (quad.x*0.5+0.5)*growth+age*attrs.y;
      point = mix(base,tip,reach)+vec4(width*vec2(-axis.y,axis.x)*quad.y,0.0,0.0);
    } else if (form == 13.0) {
      point = mix(base,tip,quad.x*0.5+0.5)+vec4(width*vec2(-axis.y,axis.x)*quad.y,0.0,0.0);
      age = attrs.y+age*0.8;
    } else {
      point = mix(base,tip,quad.x*0.52+0.5)+vec4(width*vec2(-axis.y,axis.x)*quad.y,0.0,0.0);
    }
  } else {
    ${vec(2,'offset')} = width*quad;
    if (form == 0.0 || form == 4.0 || form == 11.0 || form == 23.0 || form == 24.0) {
      ${vec(3,'dir')} = velocity.xyz+vec3(0.0,4.0*attrs.z*(1.0-2.0*age),0.0);
      ${vec(2,'axis')} = normalize((eye*vec4(dir,0.0)).xy+vec2(0.00001,0.0));
      offset = width*(axis*quad.x*attrs.y+vec2(-axis.y,axis.x)*quad.y);
      if (form == 4.0) { opacity = attrs.w*(1.0-smoothstep(0.86,1.0,age)); }
      if (form == 11.0) { offset *= 1.0-smoothstep(0.65,1.0,age); }
      if (form == 23.0) { opacity = attrs.w*(1.0-smoothstep(0.37,1.0,age)); }
      if (form == 24.0) {
        point = eye*vec4(anchor.xyz+0.16*velocity.xyz*age,1.0);
        offset *= 0.58+1.05*age;
      }
    } else if (form == 15.0) {
      offset *= 0.34+age*0.91;
    } else if (form < 3.0 || form == 8.0) {
      ${num('rotation')} = attrs.y+age*2.7;
      offset = vec2(quad.x*cos(rotation)-quad.y*sin(rotation),quad.x*sin(rotation)+quad.y*cos(rotation))*width;
      if (form != 8.0) { offset *= 0.53 + age*1.23; }
    }
    point = point + vec4(offset,0.0,0.0);
  }
  if (elapsed < 0.0 || elapsed >= velocity.w) { point = vec4(0.0,0.0,1.0,1.0); }
  ${webgpu ? 'vertexOutputs.position' : 'gl_Position'} = proj*point;
  ${webgpu ? 'vertexOutputs.pigment' : 'pigment'} = vec4(dye.rgb,opacity);
  ${webgpu ? 'vertexOutputs.params' : 'params'} = vec4(uv,form,age);
}`)
  const fragmentSource = io + (webgpu ? `
@fragment
fn main(input: FragmentInputs)->FragmentOutputs {
  let uv = input.params.xy;
  let form = input.params.z;
  let age = input.params.w;
  var color = input.pigment.xyz;
  var opacity = input.pigment.w;
` : `
void main() {
  vec2 uv = params.xy;
  float form = params.z;
  float age = params.w;
  vec3 color = pigment.xyz;
  float opacity = pigment.w;
`) + vectors(`
  ${num('d')} = length(uv);
  if (form == 1.0 || form == 2.0 || form == 7.0) {
    ${num('grain')} = 0.081*sin(17.0*uv.x+8.0*uv.y+age*3.0)+0.07*cos(21.0*uv.y-5.0*uv.x);
    opacity *= 1.0-smoothstep(0.21,0.95,d+grain);
    if (form == 2.0) {
      color = mix(color,vec3(1.0,0.97,0.73),0.72*(1.0-age)*(1.0-smoothstep(0.0,0.76,d)));
    }
  } else if (form == 0.0 || form == 3.0) {
    opacity *= 1.0-smoothstep(0.1,1.0,abs(uv.y));
    if (form == 0.0) { opacity *= 1.0-smoothstep(0.4,1.0,d); }
  } else if (form == 4.0) {
    opacity *= 1.0-smoothstep(0.32,0.93,abs(uv.y));
    if (uv.x < -0.66) { color *= 0.39; }
  } else if (form == 5.0 || form == 6.0) {
    opacity *= 1.0-smoothstep(0.97,1.0,d);
    ${num('edge')} = abs(d-0.936);
    if (form == 6.0) {
      ${num('az')} = ${webgpu?'atan2':'atan'}(uv.y,uv.x)+age*0.86;
      edge = min(edge,abs(d-0.826));
      edge = min(edge,abs(d-0.61-0.15*abs(sin(az*3.0))));
      edge = min(edge,abs(d-0.882)+0.17*abs(sin(az*12.0)));
    }
    opacity *= 0.066+0.6*(1.0-smoothstep(0.01,0.16,edge))+0.54*(1.0-smoothstep(0.006,0.036,edge));
  } else if (form == 8.0) {
    if (uv.x+uv.y>1.24) { discard; }
    if (uv.x<uv.y) { color *= 0.65; }
  } else if (form == 13.0) {
    ${num('travel')} = (uv.x+1.0)*0.5;
    ${num('tongue')} = sin(travel*22.0-age*1.5+uv.y*8.0)*0.071+sin(travel*37.0-age*2.0-uv.y*12.0)*0.035;
    ${num('curl')} = sin(46.0*travel-2.0*age+uv.y*4.0);
    ${num('spread')} = 0.12+travel*(0.79+tongue*1.36+0.084*curl);
    ${num('dist')} = abs(uv.y+travel*tongue)/spread;
    ${num('core')} = 1.0-smoothstep(0.02,0.25,dist);
    ${num('twist')} = sin(17.0*travel-1.5*age+uv.y*7.0);
    ${num('strand')} = 1.0-smoothstep(0.018,0.19,abs(dist-0.54-0.15*twist));
    color = mix(color,vec3(1.0,0.94,0.68),0.78*core+0.42*strand);
    opacity *= (1.0-smoothstep(0.23,1.0,dist)+0.38*strand)*(1.0-smoothstep(0.66,1.04,travel+tongue+twist*0.064));
  } else if (form == 26.0) {
    ${num('u')} = uv.x+0.21*uv.y-age*1.51;
    ${num('eddy')} = sin(17.0*u+5.0*uv.y)+0.58*sin(32.0*u-9.0*uv.y+color.g*23.0);
    ${num('slope')} = 0.14+uv.x*0.64+0.129*eddy;
    ${num('flame')} = uv.y/max(0.086,slope);
    ${num('flow')} = uv.x+0.27*uv.y-age*1.12;
    opacity *= (1.0-smoothstep(0.47,1.0,flame))*smoothstep(-0.17,0.08,flow);
    opacity *= 1.0-smoothstep(0.19,0.52,flow+0.041*eddy);
    opacity *= smoothstep(0.0,0.06,uv.y)*(1.0-smoothstep(0.73,1.0,uv.x));
    color = mix(color,vec3(1.0,0.87,0.31),1.0-smoothstep(0.13,0.61,flame));
  } else if (form == 27.0) {
    ${num('s')} = uv.x*0.5+0.5;
    ${num('bend')} = abs(uv.y-0.45*uv.x*uv.x+0.18);
    opacity *= smoothstep(0.0,0.33,s)*(1.0-smoothstep(0.67,1.0,s));
    opacity *= 1.0-smoothstep(0.015,0.05+0.63*s,bend);
  } else if (form == 25.0) {
    ${num('reach')} = min(1.0,age*3.7);
    ${num('hot')} = abs(uv.x+0.14*sin(17.0*uv.y+color.g*19.0)+0.06*cos(41.0*uv.y));
    ${num('tongue')} = 1.0-smoothstep(0.02,0.79-0.73*uv.y,hot);
    color = mix(vec3(0.17,0.064,0.028),color,tongue*(1.0-smoothstep(0.42,0.91,age)));
    opacity *= (1.0-smoothstep(0.14,0.91,hot))*smoothstep(0.09,0.28,uv.y)*(1.0-smoothstep(reach-0.2,reach,uv.y));
  } else if (form == 21.0 || form == 22.0) {
    ${num('phase')} = color.g*53.0-7.7*age;
    ${num('roll')} = sin(uv.x*6.0+phase+uv.y*3.4)+0.61*sin(uv.x*14.0-phase+uv.y*4.7);
    ${num('profile')} = 0.71-0.29*uv.x*uv.x+0.17*roll;
    opacity *= (1.0-smoothstep(0.47,1.0,abs(uv.x)))*smoothstep(0.0,0.14,uv.y);
    if (form == 21.0) {
      ${num('fuel')} = uv.y-0.14*roll;
      color = mix(color,vec3(1.0,0.87,0.29),1.0-smoothstep(0.05,0.43,fuel));
      color = mix(color,vec3(0.84,0.12,0.018),smoothstep(0.29,0.86,fuel));
      opacity *= 1.0-smoothstep(profile-0.29,profile,uv.y+0.09*cos(uv.x*21.0+phase-uv.y*7.0));
    } else {
      color *= 0.64+0.89*uv.y+0.11*roll;
      opacity *= 1.0-smoothstep(0.23,max(0.28,profile),uv.y);
    }
  } else if (form == 23.0) {
    ${num('flicker')} = sin(age*23.0+color.g*31.0);
    color = mix(color,vec3(1.0,0.12,0.01),smoothstep(0.12,0.81,age));
    opacity *= (0.81+0.19*flicker)*(1.0-smoothstep(0.12,0.93,abs(uv.x)+abs(uv.y)*0.79));
  } else if (form == 24.0) {
    ${num('fork')} = min(abs(uv.y-uv.x*0.58),abs(uv.y+uv.x*0.58));
    ${num('barb')} = 1.0-smoothstep(0.026,0.14,fork+0.13*d);
    ${num('edge')} = 1.0-smoothstep(0.018,0.16,abs(uv.y)+0.13*abs(uv.x));
    color = mix(color,vec3(1.0,0.98,0.79),0.74*edge);
    opacity *= (1.0-smoothstep(0.36,1.0,d))*(edge+0.81*barb+0.44*(1.0-smoothstep(0.04,0.43,d)));
  } else if (form == 19.0 || form == 28.0) {
    if (abs(uv.x-0.16*uv.y)+0.67*abs(uv.y+0.23)>1.22 || uv.x+uv.y>1.17) { discard; }
    if (uv.y<0.24*uv.x-0.18) { color *= 0.55; }
    else if (uv.y-0.36*uv.x>0.52) { color = mix(color,vec3(1.0,0.94,0.81),0.49); }
    if (uv.x>0.47+0.22*uv.y) { color *= 0.78; }
  } else if (form == 20.0) {
    ${num('az')} = ${webgpu?'atan2':'atan'}(uv.y,uv.x+0.00001);
    ${num('sliver')} = abs(sin(9.0*az+sin(az*7.0)));
    ${num('rim')} = abs(d-0.63-0.032*sin(az*11.0));
    ${num('streak')} = (1.0-smoothstep(0.02,0.2,sliver))*(1.0-smoothstep(0.41,0.99,d));
    opacity *= (0.81*(1.0-smoothstep(0.006,0.108,rim))+streak)*smoothstep(0.16,0.41,d);
    color = mix(color,vec3(1.0,0.93,0.71),0.67*streak);
  } else if (form == 17.0) {
    ${num('run')} = uv.y*0.5+0.5;
    ${num('rut')} = abs(uv.x+0.022*sin(21.0*uv.y))-0.12-0.51*run*run;
    ${num('furrow')} = min(abs(rut),abs(uv.x+0.034*cos(16.0*uv.y))+0.068*run);
    color = mix(color,vec3(0.95,0.76,0.48),smoothstep(0.02,0.11,rut));
    opacity *= (1.0-smoothstep(0.018,0.162-0.098*run,furrow))*smoothstep(0.0,0.19,run);
    opacity *= 1.0-smoothstep(0.03,0.32,run-min(0.68,age*5.4));
  } else if (form == 18.0) {
    ${num('az')} = ${webgpu?'atan2':'atan'}(uv.y,uv.x+0.00001);
    ${num('crack')} = 0.94*abs(fract(d*5.2+uv.x*1.6)-0.5)+0.6*abs(fract(d*11.0+uv.y*3.1)-0.5);
    ${num('fault')} = abs(sin(5.0*az+sin(3.0*az+8.0*d)*0.47+crack))*(d+0.07);
    ${num('rim')} = abs(d-0.73+0.092*sin(az*8.0)+0.051*cos(az*19.0)+0.11*crack);
    ${num('heat')} = 1.0-smoothstep(0.003,0.091,min(fault,rim));
    color = mix(color,vec3(1.0,0.96,0.79),0.68*(1.0-smoothstep(0.0,0.023,min(fault,rim))));
    opacity *= (0.14+0.86*heat)*(1.0-smoothstep(0.55,0.95,d));
  } else if (form == 16.0) {
    ${num('rim')} = abs(d-0.89);
    ${num('wave')} = 1.0-smoothstep(0.015,0.091,rim);
    ${num('wash')} = 1.0-smoothstep(0.025,0.21,abs(d-0.74));
    opacity *= (wave+0.29*wash)*smoothstep(0.02,0.68,uv.y);
    color = mix(color,vec3(1.0,0.94,0.75),wave*0.46);
  } else if (form == 14.0) {
    ${num('ripple')} = sin(uv.x*19.0+uv.y*13.0)+cos(uv.x*12.0-uv.y*22.0);
    ${num('ring')} = abs(d-0.87+0.024*ripple);
    opacity *= (0.32+0.68*smoothstep(-1.1,0.44,ripple))*(1.0-smoothstep(0.016,0.135,ring));
  } else if (form == 15.0) {
    ${num('rays')} = abs(sin(7.0*${webgpu?'atan2':'atan'}(uv.y,uv.x+0.00001)));
    opacity *= (1.0-smoothstep(0.01,0.113,abs(d-0.67)))+0.82*(1.0-smoothstep(0.035,0.22,rays))*(1.0-smoothstep(0.38,0.97,d));
  } else if (form == 10.0) {
    ${num('blade')} = abs(d-0.79+0.054*uv.x);
    ${num('taper')} = smoothstep(-0.11,0.85,uv.y);
    color = mix(color,vec3(1.0,0.97,0.86),0.86*(1.0-smoothstep(0.015,0.049,blade)));
    ${num('glint')} = 1.0-smoothstep(0.005,0.046,abs(d-0.575+0.12*uv.x));
    opacity *= (1.0-smoothstep(0.009,0.027+0.122*taper,blade)+glint*0.66)*smoothstep(-0.07,0.48,uv.y);
    opacity *= 1.0-smoothstep(0.27,1.09,abs(uv.x-age*1.44+0.55));
  } else if (form == 12.0) {
    ${num('core')} = 1.0-smoothstep(0.12,0.63,d);
    color = mix(color,vec3(1.0,0.96,0.8),0.67*core);
    opacity *= core+0.62*(1.0-smoothstep(0.0,0.038,abs(uv.x*uv.y)))*(1.0-smoothstep(0.25,1.0,d));
  } else if (form == 11.0) {
    if (uv.x+abs(uv.y)*0.6 > 1.0 || uv.x-abs(uv.y)*0.35 < -1.0) { discard; }
    if (uv.y < -0.18) { color *= 0.56; }
    else if (uv.x > 0.43 || uv.y > 0.36) { color = mix(color,vec3(1.0),0.73); }
  } else {
    opacity *= max(0.0,1.0-d)*max(0.0,1.0-d);
  }
  ${webgpu ? 'fragmentOutputs.color' : 'gl_FragColor'} = vec4(color,opacity);
}`)
  return {vertexSource,fragmentSource}
}

export class FxPool {
  private readonly data: Float32Array
  private readonly mesh: Mesh
  private readonly material: ShaderMaterial
  private cursor = 0
  private pending = 0
  private count = 0
  private end = 0
  constructor(scene: Scene, private readonly capacity: number, luminous: boolean) {
    const name = luminous ? 'Legion • sparks' : 'Legion • cinders'
    const m = this.mesh = new Mesh(name,scene)
    m.setVerticesData('position',[-1,-1,0,1,-1,0,1,1,0,-1,1,0])
    m.setIndices([0,1,2,0,2,3])
    m.isPickable = false
    m.alwaysSelectAsActiveMesh = true
    m.doNotSyncBoundingInfo = true
    m.alphaIndex = luminous ? 52 : 51
    m.thinInstanceSetBuffer('matrix',this.data=new Float32Array(capacity*16),16,false)
    m.isVisible = false
    const webgpu = scene.getEngine().isWebGPU
    this.material = new ShaderMaterial(name,scene,shader(webgpu),{
      attributes:['position'], uniforms:['view','projection','clock'],
      shaderLanguage: webgpu ? ShaderLanguage.WGSL : ShaderLanguage.GLSL,
      needAlphaBlending: true,
    })
    this.material.backFaceCulling = false
    this.material.disableDepthWrite = true
    this.material.alphaMode = luminous ? Constants.ALPHA_ADD : Constants.ALPHA_COMBINE
    m.material = this.material
  }
  put(now:number,form:Shape,x:number,y:number,z:number,dx:number,dy:number,dz:number,life:number,
    color:number,radius:number,opacity:number,stretch = 1,arc = 0) {
    const b = this.data, n = this.cursor*16
    b[n]=x; b[n+1]=y; b[n+2]=z; b[n+3]=now
    b[n+4]=dx; b[n+5]=dy; b[n+6]=dz; b[n+7]=life
    b[n+8]=(color>>16)/255; b[n+9]=((color>>8)&255)/255; b[n+10]=(color&255)/255; b[n+11]=radius
    b[n+12]=form; b[n+13]=stretch; b[n+14]=arc; b[n+15]=opacity
    this.end = Math.max(this.end,now+life)
    this.count = Math.max(this.count,this.cursor+1)
    this.cursor = (this.cursor+1)%this.capacity
    this.pending++
  }
  render(now: number) {
    if (now >= this.end) { this.mesh.isVisible=false; this.cursor=this.count=this.pending=0; return }
    this.material.setFloat('clock',now)
    this.mesh.isVisible=true
    if (this.pending) {
      this.mesh.thinInstanceCount = this.count
      // Existing trajectories run entirely on the GPU. Only the contiguous
      // span written since the last frame changed, split once on wraparound.
      if (this.pending>=this.capacity) this.mesh.thinInstanceBufferUpdated('matrix')
      else {
        const first=this.cursor-this.pending
        if (first<0) this.mesh.thinInstancePartialBufferUpdate('matrix',-first,this.capacity+first)
        const start=Math.max(0,first)
        if (this.cursor>start) this.mesh.thinInstancePartialBufferUpdate('matrix',this.cursor-start,start)
      }
      this.pending=0
    }
  }
}
