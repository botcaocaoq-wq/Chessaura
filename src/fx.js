// Bàn 3D, hiệu ứng aura, mảnh vỡ và nhạc (tổng hợp bằng WebAudio, không dùng nhạc có bản quyền)
import * as THREE from 'three';
export const opt={fx:true};
export const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(42,1,.1,100);
export const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
scene.add(new THREE.HemisphereLight(0xffffff,0x332218,1.3));
const sun=new THREE.DirectionalLight(0xffffff,1.6);sun.position.set(4,9,6);scene.add(sun);
const tweens=[];let shake=0,flat=false;
const camPos=new THREE.Vector3(0,9,8),goal=camPos.clone();
export function setView(isFlat,side=1){flat=isFlat;goal.set(0,isFlat?13:8.6,(isFlat?.01:8.2)*side)}
export function tween(dur,fn){return new Promise(res=>tweens.push({t:0,dur,fn,res}))}
export function resize(el){const w=el.clientWidth,h=el.clientHeight;renderer.setSize(w,h);camera.aspect=w/h;camera.fov=w<h?42*Math.min(1.5,h/w):42;camera.updateProjectionMatrix()}
let prev=0;
renderer.setAnimationLoop(t=>{const dt=Math.min((t-prev)/1000,.05);prev=t;
  for(const w of tweens.slice()){w.t+=dt;const k=Math.min(w.t/w.dur,1);w.fn(k,dt);if(k===1){tweens.splice(tweens.indexOf(w),1);w.res()}}
  camPos.lerp(goal,1-Math.pow(.02,dt));camera.position.copy(camPos);
  if(shake>0){shake-=dt;camera.position.x+=(Math.random()-.5)*shake*.5;camera.position.y+=(Math.random()-.5)*shake*.5}
  camera.lookAt(0,0,0);renderer.render(scene,camera)});

const glowTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'#fff');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
const glow=(color,size)=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));s.scale.setScalar(size);return s};

export function aura(pos,color=0xffb300,label=''){
  if(!opt.fx)return;
  shake=.5;music();banner(label);
  const g=new THREE.Group();g.position.copy(pos);scene.add(g);
  const flames=[...Array(90)].map(()=>{const s=glow(color,.5);s.userData={a:Math.random()*6.28,r:.2+Math.random()*.45,o:Math.random(),v:.8+Math.random()};g.add(s);return s});
  const rings=[0,1,2].map(()=>{const m=new THREE.Mesh(new THREE.RingGeometry(.9,1,64),new THREE.MeshBasicMaterial({color,transparent:true,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,depthWrite:false}));m.rotation.x=-Math.PI/2;g.add(m);return m});
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.35,.5,8,24,1,true),new THREE.MeshBasicMaterial({color,transparent:true,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,depthWrite:false}));beam.position.y=4;g.add(beam);
  tween(2.2,k=>{const fade=1-k*k;
    for(const f of flames){const u=f.userData,h=(u.o+k*u.v*3)%1;f.position.set(Math.cos(u.a+k*5)*u.r*(1-h*.5),h*2.4,Math.sin(u.a+k*5)*u.r*(1-h*.5));f.material.opacity=(1-h)*fade}
    rings.forEach((r,i)=>{const h=Math.max(0,k*2-i*.25)%1;r.scale.setScalar(.2+h*5);r.position.y=.05;r.material.opacity=(1-h)*fade});
    beam.material.opacity=.45*fade;beam.scale.x=beam.scale.z=1-k*.7;
  }).then(()=>scene.remove(g));
}
export function shatter(mesh,always=false){
  const pos=mesh.getWorldPosition(new THREE.Vector3());mesh.parent?.remove(mesh);
  if(!opt.fx&&!always)return;
  let color=mesh.userData.color??0x222222;if(mesh.userData.color===undefined)mesh.traverse(o=>{if(o.material)color=o.material.color.getHex()});
  const mat=new THREE.MeshStandardMaterial({color,roughness:.3,metalness:.3});
  const bits=[...Array(28)].map(()=>{const m=new THREE.Mesh(new THREE.TetrahedronGeometry(.07+Math.random()*.1),mat);m.position.copy(pos).add(new THREE.Vector3((Math.random()-.5)*.4,Math.random()*.7,(Math.random()-.5)*.4));m.userData.v=new THREE.Vector3((Math.random()-.5)*4,2+Math.random()*4,(Math.random()-.5)*4);scene.add(m);return m});
  crash();
  tween(2.4,(k,dt)=>{for(const b of bits){b.userData.v.y-=9*dt;b.position.addScaledVector(b.userData.v,dt);b.rotation.x+=dt*7;b.rotation.y+=dt*5;if(k>.7)b.scale.setScalar((1-k)/.3)}}).then(()=>bits.forEach(b=>scene.remove(b)));
}
export function banner(text){if(!text)return;const el=document.getElementById('banner');el.textContent=text;el.classList.remove('show');void el.offsetWidth;el.classList.add('show')}

let ac;
const audio=()=>{ac??=new AudioContext();ac.resume();return ac};
addEventListener('pointerdown',audio,{once:true});
function tone(f,at,dur,type,vol,to){const a=audio(),o=a.createOscillator(),g=a.createGain(),t=a.currentTime+at;o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g).connect(a.destination);o.start(t);o.stop(t+dur)}
export function music(){if(!opt.fx)return; // trống 808 + bass + giai điệu tối kiểu "aura"
  for(let i=0;i<6;i++)tone(150,i*.32,.3,'sine',.5,40);
  [55,55,65.4,49].forEach((f,i)=>tone(f,i*.48,.5,'sawtooth',.12));
  [440,523,415,330,440,659].forEach((f,i)=>tone(f,.1+i*.28,.25,'square',.05));}
export const click=()=>tone(600,0,.07,'triangle',.2,200);
function crash(){for(let i=0;i<8;i++)tone(900+Math.random()*2500,i*.025,.15,'square',.05,100)}
export {THREE};
