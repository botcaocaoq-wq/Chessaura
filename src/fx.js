// Camera điện ảnh, hiệu ứng aura, vỡ quân và âm thanh (tự tổng hợp bằng WebAudio)
import * as THREE from 'three';
import{RoomEnvironment}from'three/examples/jsm/environments/RoomEnvironment.js';
export const opt={fx:true};
export const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(42,1,.1,100);
export const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
scene.environment=new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.04).texture;
scene.environmentIntensity=.3;
scene.add(new THREE.HemisphereLight(0xffffff,0x332218,.45));
const sun=new THREE.DirectionalLight(0xffffff,.8);sun.position.set(-4,9,5);scene.add(sun);

const tweens=[];let shake=0,side=1,cine=null,clock=0;
const goal=new THREE.Vector3(0,13,.01),camPos=goal.clone(),look=new THREE.Vector3(),zero=new THREE.Vector3();
export function setView(flat,s=1){side=s;cine=null;goal.set(0,flat?13:9.6,(flat?.01:9.2)*s)}
export function snap(){camPos.copy(goal);look.copy(zero)}
// lao vào ô vừa ăn quân theo góc nghiêng 3D rồi tự lùi về
export function zoom(pos,dur=1.4,dist=4.2){
  if(!opt.fx)return;
  const a=(Math.random()-.5)*1.1;
  cine={until:clock+dur,t:pos.clone().setY(.2),p:pos.clone().add(new THREE.Vector3(Math.sin(a)*dist*.6,dist*.75,Math.cos(a)*dist*.8*side))};
}
export function tween(dur,fn){return new Promise(res=>tweens.push({t:0,dur,fn,res}))}
export const wait=s=>tween(s,()=>{});
export function resize(el){const w=el.clientWidth,h=el.clientHeight;renderer.setSize(w,h);camera.aspect=w/h;camera.fov=w<h?42*Math.min(1.5,h/w):42;camera.updateProjectionMatrix()}
let prev=0;
renderer.setAnimationLoop(t=>{const dt=Math.min((t-prev)/1000,.05);prev=t;clock+=dt;
  for(const w of tweens.slice()){w.t+=dt;const k=Math.min(w.t/w.dur,1);w.fn(k,dt);if(k===1){tweens.splice(tweens.indexOf(w),1);w.res()}}
  if(cine&&clock>cine.until)cine=null;
  const ease=1-Math.pow(cine?.004:.02,dt);camPos.lerp(cine?cine.p:goal,ease);look.lerp(cine?cine.t:zero,ease);
  camera.position.copy(camPos);
  if(shake>0){shake-=dt;camera.position.x+=(Math.random()-.5)*shake*.35;camera.position.y+=(Math.random()-.5)*shake*.35}
  camera.up.set(0,0,-side);camera.lookAt(look);renderer.render(scene,camera)});

const radial=stops=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);for(const[o,col]of stops)r.addColorStop(o,col);g.fillStyle=r;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)};
const glowTex=radial([[0,'rgba(255,255,255,1)'],[.25,'rgba(255,255,255,.55)'],[1,'rgba(255,255,255,0)']]);
const ringTex=radial([[0,'rgba(255,255,255,0)'],[.65,'rgba(255,255,255,0)'],[.86,'rgba(255,255,255,1)'],[1,'rgba(255,255,255,0)']]);
export const shadowTex=radial([[0,'rgba(0,0,0,.55)'],[.6,'rgba(0,0,0,.35)'],[1,'rgba(0,0,0,0)']]);
const add={transparent:true,blending:THREE.AdditiveBlending,depthWrite:false};
const glow=(color,size)=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color,...add}));s.scale.setScalar(size);return s};

export function ripple(pos,color=0xffffff,size=2,dur=.6,alpha=.8){
  if(!opt.fx)return;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:ringTex,color,transparent:true,depthWrite:false}));
  m.rotation.x=-Math.PI/2;m.position.copy(pos);m.position.y=.06;scene.add(m);
  tween(dur,k=>{m.scale.setScalar(.3+(1-(1-k)**3)*size);m.material.opacity=alpha*(1-k)}).then(()=>scene.remove(m));
}
function sparks(pos,color,count,speed){
  const list=[...Array(count)].map(()=>{const s=glow(color,.1+Math.random()*.16),a=Math.random()*6.28,v=speed*(.4+Math.random());s.position.copy(pos);s.position.y+=.2;s.userData=new THREE.Vector3(Math.cos(a)*v,1.5+Math.random()*3,Math.sin(a)*v);scene.add(s);return s});
  tween(1.1,(k,dt)=>{for(const s of list){s.userData.y-=8*dt;s.position.addScaledVector(s.userData,dt);if(s.position.y<.05){s.position.y=.05;s.userData.multiplyScalar(.5);s.userData.y*=-1}s.material.opacity=1-k*k}}).then(()=>list.forEach(s=>scene.remove(s)));
}
function flash(pos,color,size){const s=glow(color,size);s.position.copy(pos);s.position.y+=.4;scene.add(s);tween(.35,k=>{s.scale.setScalar(size*(.4+k));s.material.opacity=1-k}).then(()=>scene.remove(s))}
function bolt(pos,color){
  const pts=[new THREE.Vector3(pos.x+(Math.random()-.5)*3,6,pos.z+(Math.random()-.5)*3)];
  for(let i=1;i<=8;i++){const p=pts[0].clone().lerp(pos,i/8);if(i<8){p.x+=(Math.random()-.5)*.6;p.z+=(Math.random()-.5)*.6}pts.push(p)}
  const path=new THREE.CatmullRomCurve3(pts,false,'catmullrom',0),make=(r,c,o)=>new THREE.Mesh(new THREE.TubeGeometry(path,32,r,5),new THREE.MeshBasicMaterial({color:c,opacity:o,...add}));
  const g=new THREE.Group();g.add(make(.015,0xffffff,1),make(.08,color,.5));scene.add(g);
  tween(.4,k=>{g.visible=Math.random()>k*.7}).then(()=>scene.remove(g));
}
export function aura(pos,color=0xffb300,label=''){
  if(!opt.fx)return;
  shake=.5;music();banner(label);flash(pos,color,3.5);
  for(let i=0;i<4;i++)wait(i*.16+.01).then(()=>bolt(pos,color));
  for(let i=0;i<3;i++)wait(i*.22+.01).then(()=>ripple(pos,color,4+i,.9));
  const g=new THREE.Group();g.position.copy(pos);scene.add(g);
  const flames=[...Array(140)].map(()=>{const s=glow(color,.25+Math.random()*.4);s.userData={a:Math.random()*6.28,r:.15+Math.random()*.4,o:Math.random(),v:.8+Math.random()};g.add(s);return s});
  tween(2.2,k=>{const fade=Math.min(1,(1-k)*2);
    for(const f of flames){const u=f.userData,h=(u.o+k*u.v*3)%1,a=u.a+k*7+h*3,r=u.r*(1-h*.6);f.position.set(Math.cos(a)*r,h*2.2,Math.sin(a)*r);f.material.opacity=(1-h)*fade*.8}
  }).then(()=>scene.remove(g));
}
// Cắt một hình phẳng thành các mảnh nứt không đều. top(x,y) là độ dày tại điểm đó
export function crackPieces(outline,top,bottom,mats,uv){
  return outline.map(tri=>{
    const cx=(tri[0][0]+tri[1][0]+tri[2][0])/3,cy=(tri[0][1]+tri[1][1]+tri[2][1])/3;
    const v=[],t=[],groups=[];const T=tri.map(([x,y])=>[x,y,top(x,y)]),B=tri.map(([x,y])=>[x,y,bottom]);
    const face=(a,b,c,g)=>{for(const q of[a,b,c]){v.push(q[0]-cx,q[1]-cy,q[2]);t.push(...uv(q[0],q[1]))}groups.push(g)};
    face(T[0],T[1],T[2],0);face(B[0],B[2],B[1],1);
    for(let i=0;i<3;i++){const j=(i+1)%3;face(T[i],B[i],B[j],1);face(T[i],B[j],T[j],1)}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(t,2));
    groups.forEach((g,i)=>geo.addGroup(i*3,3,g));geo.computeVertexNormals();
    return{mesh:new THREE.Mesh(geo,mats),center:new THREE.Vector3(cx,cy,0),edge:T.map(q=>new THREE.Vector3(q[0]-cx,q[1]-cy,q[2]+.004))};
  });
}
export function shatter(mesh,always=false){
  mesh.updateWorldMatrix(true,true);
  const pos=mesh.getWorldPosition(new THREE.Vector3()),make=mesh.userData.shards;
  const parent=mesh.parent;
  if((!opt.fx&&!always)||!make){parent?.remove(mesh);return}
  const{list,frame}=make(),q=frame.getWorldQuaternion(new THREE.Quaternion()),sc=frame.getWorldScale(new THREE.Vector3());
  const dark=mesh.userData.dark,hot=dark?0xa56bff:0xffc04d;
  const lineMat=new THREE.LineBasicMaterial({color:hot,...add});
  for(const b of list){
    b.mesh.position.copy(frame.localToWorld(b.center.clone()));b.mesh.quaternion.copy(q);b.mesh.scale.copy(sc);
    b.mesh.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(b.edge),lineMat));
    const out=b.mesh.position.clone().sub(pos);out.y=0;const d=out.length();out.normalize();
    const v=1+Math.random()*2.2+(.5-Math.min(d,.5));
    b.v=new THREE.Vector3(out.x*v,1.6+Math.random()*2.8,out.z*v);
    b.axis=new THREE.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize();b.w=4+Math.random()*9;b.start=b.mesh.position.clone();
    scene.add(b.mesh);
  }
  parent?.remove(mesh);
  flash(pos,hot,1.6);
  // giai đoạn 1: nứt sáng, mảnh hé ra; giai đoạn 2: nổ tung, nảy trên bàn rồi tan
  tween(.22,k=>{for(const b of list){b.mesh.position.copy(b.start).addScaledVector(b.v,k*.012);b.mesh.position.x+=(Math.random()-.5)*.02*k}}).then(()=>{
    crash();shake=Math.max(shake,.3);ripple(pos,hot,2.8,.7);sparks(pos,hot,34,2.6);flash(pos,0xffffff,.8);
    return tween(1.9,(k,dt)=>{lineMat.opacity=Math.max(0,1-k*2.2);
      for(const b of list){b.v.y-=10*dt;b.mesh.position.addScaledVector(b.v,dt);
        if(b.mesh.position.y<.09){b.mesh.position.y=.09;b.v.y*=-.32;b.v.x*=.7;b.v.z*=.7;b.w*=.6}
        b.mesh.rotateOnAxis(b.axis,b.w*dt);if(k>.6)b.mesh.scale.copy(sc).multiplyScalar((1-k)/.4)}});
  }).then(()=>list.forEach(b=>{scene.remove(b.mesh);b.mesh.geometry.dispose()}));
}
// lưới điểm xô lệch -> các tam giác (đường nứt)
export function jitterGrid(w,h,nx,ny){
  const P=[...Array(ny+1)].map((_,j)=>[...Array(nx+1)].map((_,i)=>[(i+(i&&i<nx?(Math.random()-.5)*.8:0))/nx*w-w/2,(j+(j&&j<ny?(Math.random()-.5)*.8:0))/ny*h])),out=[];
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=P[j][i],b=P[j][i+1],c=P[j+1][i+1],d=P[j+1][i];Math.random()<.5?out.push([a,b,c],[a,c,d]):out.push([a,b,d],[b,c,d])}
  return out;
}
export function jitterDisc(r){
  const n=9,ring=(k,o)=>[...Array(n)].map((_,i)=>{const a=(i+o+(Math.random()-.5)*.6)/n*6.283,d=r*k*(k<1?.85+Math.random()*.3:1);return[Math.cos(a)*d,Math.sin(a)*d]});
  const A=ring(.5,0),B=ring(1,.5),c=[(Math.random()-.5)*r*.3,(Math.random()-.5)*r*.3],out=[];
  for(let i=0;i<n;i++){const j=(i+1)%n;out.push([c,A[i],A[j]],[A[i],B[i],A[j]],[A[j],B[i],B[j]])}
  return out;
}
export function banner(text){if(!text)return;const el=document.getElementById('banner');el.textContent=text;el.classList.remove('show');void el.offsetWidth;el.classList.add('show')}

let ac;
const audio=()=>{ac??=new AudioContext();ac.resume();return ac};
addEventListener('pointerdown',audio,{once:true});
function tone(f,at,dur,type,vol,to){const a=audio(),o=a.createOscillator(),g=a.createGain(),t=a.currentTime+at;o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g).connect(a.destination);o.start(t);o.stop(t+dur)}
export function music(){if(!opt.fx)return;
  for(let i=0;i<6;i++)tone(150,i*.32,.3,'sine',.5,40);
  [55,55,65.4,49].forEach((f,i)=>tone(f,i*.48,.5,'sawtooth',.12));
  [440,523,415,330,440,659].forEach((f,i)=>tone(f,.1+i*.28,.25,'square',.05));}
export const click=()=>{tone(620,0,.06,'triangle',.25,180);tone(1800,0,.03,'sine',.08,900)};
function crash(){tone(90,0,.35,'sine',.6,30);for(let i=0;i<10;i++)tone(900+Math.random()*3000,i*.02,.14,'square',.04,100)}
export {THREE};
