// Camera điện ảnh, hiệu ứng aura, vỡ quân và âm thanh (tự tổng hợp bằng WebAudio)
import * as THREE from 'three';
import{prefs,savePrefs,auraColor,drawScene}from'./theme.js';
import{RoomEnvironment}from'three/examples/jsm/environments/RoomEnvironment.js';
export const opt={fx:prefs.fx};
export const stage={playing:false};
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
  camera.up.set(0,0,-side);camera.lookAt(look);drawScene(opt.fx&&stage.playing,t);renderer.render(scene,camera)});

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
// tia sét gãy khúc có nhánh
function jag(a,b,depth,spread){if(!depth)return[a,b];const m=a.clone().lerp(b,.5);m.x+=(Math.random()-.5)*spread;m.z+=(Math.random()-.5)*spread;m.y+=(Math.random()-.5)*spread*.4;return[...jag(a,m,depth-1,spread*.55),...jag(m,b,depth-1,spread*.55).slice(1)]}
function bolt(pos,color){
  const g=new THREE.Group(),white=new THREE.MeshBasicMaterial({color:0xffffff,...add}),halo=new THREE.MeshBasicMaterial({color,opacity:.35,...add});
  const seg=(a,b,r,m)=>{const d=b.clone().sub(a),c=new THREE.Mesh(new THREE.CylinderGeometry(r*.6,r,d.length(),5,1,true),m);c.position.copy(a).addScaledVector(d,.5);c.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());g.add(c)};
  const line=(pts,r)=>{for(let i=1;i<pts.length;i++){seg(pts[i-1],pts[i],r,white);seg(pts[i-1],pts[i],r*4,halo)}};
  const top=pos.clone().add(new THREE.Vector3((Math.random()-.5)*4,5,(Math.random()-.5)*4)),main=jag(top,pos.clone(),5,2.2);line(main,.014);
  for(let i=0;i<3;i++){const p=main[4+Math.random()*24|0];line(jag(p,p.clone().add(new THREE.Vector3((Math.random()-.5)*2.4,-Math.random(),(Math.random()-.5)*2.4)),3,.7),.007)}
  scene.add(g);tween(.34,k=>{g.visible=k<.2||(k>.32&&k<.55)||(k>.7&&k<.8);halo.opacity=.35*(1-k)}).then(()=>{scene.remove(g);g.children.forEach(c=>c.geometry.dispose())});
}
// lốc xoáy aura ôm quanh quân
const swirlTex=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.translate(128,128);
  for(let i=0;i<520;i++){const a=Math.random()*6.283,r=40+Math.random()**.8*70;x.strokeStyle=`rgba(255,255,255,${.04+Math.random()*.2*(1-(r-40)/90)})`;x.lineWidth=2+Math.random()*9;x.lineCap='round';x.beginPath();
    for(let k=0;k<=8;k++){const b=a+k*.12,q=r-k*2.6;k?x.lineTo(Math.cos(b)*q,Math.sin(b)*q):x.moveTo(Math.cos(b)*q,Math.sin(b)*q)}x.stroke()}
  return new THREE.CanvasTexture(c)})();
function swirl(color,size){
  const g=new THREE.Group(),layers=[1,.72].map((s,i)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(size*s,size*s),new THREE.MeshBasicMaterial({map:swirlTex,color,...add}));m.rotation.x=-Math.PI/2;m.position.y=.03+i*.01;m.userData=i?-3.4:2.2;g.add(m);return m});
  return{g,spin(dt,opacity){for(const m of layers){m.rotation.z+=m.userData*dt;m.material.opacity=opacity}}};
}
// aura nhẹ bám theo quân vừa đi (nước nào cũng có)
let trailing;
export function mark(mesh,size=1.5){
  unmark();if(!opt.fx)return;
  const s=swirl(auraColor(),size),me=trailing={s,alive:true};scene.add(s.g);
  const step=()=>{if(!me.alive)return;s.g.position.set(mesh.position.x,0,mesh.position.z);tween(.05,(k,dt)=>k<1||s.spin(.05,.75)).then(step)};step();
}
export function unmark(){if(trailing){trailing.alive=false;scene.remove(trailing.s.g);trailing=null}}
export function trail(mesh,dur){
  if(!opt.fx)return;const color=auraColor();let acc=0;
  tween(dur,(k,dt)=>{acc+=dt;if(acc<.022)return;acc=0;const s=glow(color,.5);s.position.copy(mesh.position);s.position.y+=.15;scene.add(s);tween(.45,q=>{s.material.opacity=.8*(1-q);s.scale.setScalar(.5*(1-q)+.05)}).then(()=>scene.remove(s))});
}
function vignette(color){const v=document.getElementById('vignette');v.style.setProperty('--c','#'+color.toString(16).padStart(6,'0'));v.classList.remove('show');void v.offsetWidth;v.classList.add('show')}
export function aura(pos,color=auraColor(),label=''){
  if(!opt.fx)return;
  shake=.5;music(label.startsWith('CHIẾU')?1:.45);banner(label);vignette(color);flash(pos,color,3);
  for(let i=0;i<3;i++)wait(i*.24+.01).then(()=>bolt(pos,color));
  for(let i=0;i<3;i++)wait(i*.22+.01).then(()=>ripple(pos,color,4+i,.9));
  const s=swirl(color,3.6);s.g.position.set(pos.x,.02,pos.z);scene.add(s.g);
  tween(2.4,(k,dt)=>{s.spin(dt*1.8,Math.min(1,(1-k)*2.5));s.g.scale.setScalar(.3+Math.min(1,k*5)*.7)}).then(()=>scene.remove(s.g));
  const orbit=[...Array(44)].map((_,i)=>{const d=glow(i%3?color:0xffffff,.1+Math.random()*.12);d.userData={a:i/44*6.283,r:.9+Math.random()*.7,h:Math.random()};scene.add(d);return d});
  tween(2.4,k=>{for(const d of orbit){const u=d.userData,a=u.a+k*6,r=u.r*(1-k*.4);d.position.set(pos.x+Math.cos(a)*r,.2+((u.h+k)%1)*1.4,pos.z+Math.sin(a)*r);d.material.opacity=Math.min(1,(1-k)*2)}}).then(()=>orbit.forEach(d=>scene.remove(d)));
}
// hố đen hút khi chiếu hết
export function blackHole(pos){
  if(!opt.fx)return;const s=swirl(0xff3a4e,5),core=new THREE.Mesh(new THREE.CircleGeometry(.9,48),new THREE.MeshBasicMaterial({color:0x050002,transparent:true})),rim=new THREE.Mesh(new THREE.RingGeometry(.9,1.05,64),new THREE.MeshBasicMaterial({color:0xff4b3a,...add}));
  core.rotation.x=rim.rotation.x=-Math.PI/2;core.position.y=.05;rim.position.y=.06;s.g.add(core,rim);s.g.position.set(pos.x,.02,pos.z);scene.add(s.g);
  tween(3.2,(k,dt)=>{s.spin(dt*2,Math.min(1,(1-k)*3));const z=Math.min(1,k*3)*Math.min(1,(1-k)*4);s.g.scale.setScalar(z+.001)}).then(()=>scene.remove(s.g));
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
  const cuts=[...Array(4)].map(()=>{const a=Math.random()*3.14,m=new THREE.Mesh(new THREE.PlaneGeometry(1.15,.035),new THREE.MeshBasicMaterial({color:0xffffff,...add,depthTest:false}));m.rotation.set(-Math.PI/2,0,a);m.position.set(pos.x+(Math.random()-.5)*.25,.4,pos.z+(Math.random()-.5)*.25);scene.add(m);return m});
  cuts.forEach((m,i)=>{m.visible=false;wait(i*.05+.01).then(()=>{m.visible=true;return tween(.3,k=>{m.scale.set(Math.min(1,k*3),1-k,1);m.material.opacity=1-k*k})}).then(()=>scene.remove(m))});
  // giai đoạn 1: nứt sáng, mảnh hé ra; giai đoạn 2: nổ tung, nảy trên bàn rồi tan
  tween(.34,k=>{for(const b of list){b.mesh.position.copy(b.start).addScaledVector(b.v,k*.012);b.mesh.position.x+=(Math.random()-.5)*.02*k}}).then(()=>{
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

// ---------- âm thanh: nhạc nền nhỏ, nước đi nhỏ, chiếu thì to ----------
export const sound={on:true,volume:.5};
export function setFx(on){opt.fx=on;savePrefs({fx:on});if(!on){unmark();cine=null}playUser()}
try{Object.assign(sound,JSON.parse(localStorage.getItem('aura-sound')))}catch{}
let ac,bgGain,step=0,nextAt=0,userBg,userAura,auraTimer;
const audio=()=>{ac??=new AudioContext();ac.resume();return ac};
function tone(f,at,dur,type,vol,to,out){const a=audio(),o=a.createOscillator(),g=a.createGain(),t=a.currentTime+at;o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g).connect(out||a.destination);o.start(t);o.stop(t+dur+.05)}
const CHORDS=[[220,262,330],[175,220,262],[196,247,294],[165,196,247]],MELODY=[659,0,784,880,0,784,659,0,587,0,659,523,0,587,440,0];
export const TRACKS={
  moon:{name:'Huyết Nguyệt',tag:'PHONK',color:'#ff2d55',beat:.115,bass:[55,55,65.4,49],bell:[659,0,0,659,0,587,0,523,0,0,440,0,523,0,587,0]},
  jade:{name:'Lục Vũ',tag:'PHONK',color:'#4be870',beat:.105,bass:[49,58.3,43.7,49],bell:[784,0,784,0,932,0,784,0,698,0,587,698,0,587,0,0]},
  ice:{name:'Băng Giá',tag:'SLOWED',color:'#35c8ff',beat:.17,bass:[41.2,41.2,49,36.7],bell:[494,0,0,0,587,0,494,0,440,0,0,0,370,0,0,0]},
  calm:{name:'Êm Dịu',tag:'CHILL',color:'#c9a227',beat:.42}};
let noiseBuf;
function hat(at,vol,out){noiseBuf??=(()=>{const b=ac.createBuffer(1,ac.sampleRate*.05,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);return b})();
  const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noiseBuf;f.type='highpass';f.frequency.value=7000;g.gain.value=vol;s.connect(f).connect(g).connect(out);s.start(ac.currentTime+at)}
function tickBg(){
  if(!ac||ac.state!=='running')return;
  if(!bgGain){bgGain=ac.createGain();bgGain.connect(ac.destination)}
  const on=sound.on&&opt.fx&&stage.playing&&!userBg;
  if(!on){nextAt=0;return}
  const tr=TRACKS[prefs.track]||TRACKS.moon;
  while(nextAt<ac.currentTime+.6){const at=Math.max(0,nextAt-ac.currentTime),i=step%16;
    if(!tr.bass){const c=CHORDS[(step>>3)%4];if(step%8===0)for(const f of c)tone(f/2,at,3.4,'sine',.05,0,bgGain);tone(c[step%3]*2,at,.5,'triangle',.025,0,bgGain);if(MELODY[i])tone(MELODY[i],at+.02,.7,'sine',.05,0,bgGain)}
    else{const root=tr.bass[(step>>4)%4];
      if(i===0||i===6||i===10)tone(140,at,.2,'sine',.22,42,bgGain);
      if(i===0||i===3||i===8||i===11){tone(root,at,tr.beat*3,'sawtooth',.045,0,bgGain);tone(root,at,tr.beat*3,'sine',.11,0,bgGain)}
      if(i===4||i===12)hat(at,.16,bgGain);if(i%2===0)hat(at,.05,bgGain);
      if(tr.bell[i]){tone(tr.bell[i],at,.16,'square',.022,0,bgGain);tone(tr.bell[i]*1.48,at,.12,'square',.014,0,bgGain)}}
    step++;nextAt=Math.max(nextAt,ac.currentTime)+tr.beat}
}
setInterval(tickBg,150);
function playUser(){if(userBg){userBg.volume=sound.volume*.5;sound.on&&opt.fx&&stage.playing?userBg.play().catch(()=>{}):userBg.pause()}}
export function setPlaying(v){stage.playing=v;if(!v){unmark();userAura?.pause()}playUser()}
addEventListener('pointerdown',()=>{audio();playUser()});
export function setSound(v){Object.assign(sound,v);try{localStorage.setItem('aura-sound',JSON.stringify(sound))}catch{}if(bgGain)bgGain.gain.value=sound.on?sound.volume:0;playUser();if(!sound.on)userAura?.pause()}
function duck(sec){if(bgGain){const t=ac.currentTime;bgGain.gain.cancelScheduledValues(t);bgGain.gain.setValueAtTime(sound.volume*.15,t);bgGain.gain.setValueAtTime(sound.volume,t+sec)}
  if(userBg){userBg.volume=sound.volume*.08;clearTimeout(auraTimer);auraTimer=setTimeout(()=>{playUser();userAura?.pause()},sec*1000)}}
export function music(level=1){if(!opt.fx||!sound.on)return;
  const v=level*Math.min(1,sound.volume*2);
  if(userAura&&level===1){duck(7);userAura.currentTime=0;userAura.volume=Math.min(1,v);userAura.play().catch(()=>{});if(!userBg){clearTimeout(auraTimer);auraTimer=setTimeout(()=>userAura.pause(),7000)}return}
  duck(2.5);
  for(let i=0;i<7;i++)tone(150,i*.3,.32,'sine',.75*v,40);
  [55,55,65.4,49].forEach((f,i)=>tone(f,i*.48,.55,'sawtooth',.2*v));
  [440,523,415,330,440,659,880].forEach((f,i)=>tone(f,.1+i*.26,.28,'square',.09*v));}
export const click=()=>{if(!sound.on)return;audio();tone(520,0,.05,'triangle',.07*sound.volume*2,180)};
function crash(){if(!sound.on)return;const v=sound.volume*2;tone(90,0,.3,'sine',.3*v,30);for(let i=0;i<8;i++)tone(900+Math.random()*3000,i*.02,.12,'square',.018*v,100)}
// nhạc riêng của người chơi, chỉ lưu trên máy này
const db=()=>new Promise((res,rej)=>{const r=indexedDB.open('aura',1);r.onupgradeneeded=()=>r.result.createObjectStore('music');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
function useTrack(slot,blob){
  const old=slot==='bg'?userBg:userAura;old?.pause();
  const el=blob?new Audio(URL.createObjectURL(blob)):null;
  if(slot==='bg'){userBg=el;if(el){el.loop=true;if(bgGain)bgGain.gain.value=0;playUser()}}else userAura=el;
}
export async function saveTrack(slot,file){useTrack(slot,file);try{const s=(await db()).transaction('music','readwrite').objectStore('music');file?s.put(file,slot):s.delete(slot)}catch{}}
for(const slot of['bg','aura'])db().then(d=>{const r=d.transaction('music').objectStore('music').get(slot);r.onsuccess=()=>r.result&&useTrack(slot,r.result)}).catch(()=>{});
export {THREE};
