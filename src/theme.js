// Tuỳ chọn giao diện, nền động tự vẽ và logo
export const AURAS={cherry:['Anh Đào',0xff2d55],frost:['Băng Giá',0x35c8ff],toxic:['Lục Độc',0x7dff3a],gold:['Hoàng Kim',0xffc233],void:['Hư Không',0xa050ff]};
export const BOARDS={green:['Xanh lá',0xebecd0,0x739552],crimson:['Đỏ tối',0xd9a9a4,0x4a1c2c],jade:['Ngọc',0xbfe0b8,0x1f4436]};
export const SCENES={eclipse:'Nhật thực đỏ',rings:'Vòng xanh',grid:'Lưới lam',black:'Đen trơn'};
export const HATS={none:'Không đội',cowboy:'🤠 Cao bồi',crown:'👑 Vương miện',santa:'🎅 Noel'};
export const prefs={aura:'cherry',board:'green',scene:'eclipse',hat:'none',track:'moon',fx:true};
try{Object.assign(prefs,JSON.parse(localStorage.getItem('aura-prefs')))}catch{}
export const savePrefs=v=>{Object.assign(prefs,v);try{localStorage.setItem('aura-prefs',JSON.stringify(prefs))}catch{}};
export const auraColor=()=>AURAS[prefs.aura]?.[1]??0xff2d55;

// ---------- nền động (chỉ hiện trong trận khi bật hiệu ứng) ----------
const cv=document.getElementById('bg'),g=cv.getContext('2d');
const rnd=(a,b)=>a+Math.random()*(b-a);
const dots=[...Array(70)].map(()=>({x:Math.random(),y:Math.random(),s:rnd(1,4),v:rnd(.01,.05)}));
let still,key='';
function paintStill(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');
  const rad=(cx,cy,r,stops)=>{const q=x.createRadialGradient(cx,cy,0,cx,cy,r);for(const[o,col]of stops)q.addColorStop(o,col);x.fillStyle=q;x.fillRect(0,0,w,h)};
  x.fillStyle='#000';x.fillRect(0,0,w,h);
  if(prefs.scene==='eclipse'){
    rad(w/2,h/2,Math.max(w,h)*.7,[[0,'#4a0a16'],[1,'#0a0104']]);
    const ex=w*.84,ey=h*.36,r=Math.min(w,h)*.16;rad(ex,ey,r*2.2,[[0,'rgba(255,60,50,0)'],[.43,'rgba(255,40,50,.95)'],[.5,'rgba(190,10,40,.5)'],[1,'rgba(120,0,30,0)']]);
    x.fillStyle='#0b0204';x.beginPath();x.arc(ex,ey,r,0,7);x.fill();
    const branch=(bx,by,a,len,d)=>{if(!d){for(let i=0;i<70;i++){x.fillStyle=`hsl(${rnd(345,358)},${rnd(70,90)}%,${rnd(20,48)}%)`;x.beginPath();x.ellipse(bx+rnd(-34,34),by+rnd(-26,26),rnd(2,6),rnd(2,4),rnd(0,3),0,7);x.fill()}return}
      const nx=bx+Math.cos(a)*len,ny=by+Math.sin(a)*len;x.strokeStyle='#160308';x.lineWidth=d*2.6;x.lineCap='round';x.beginPath();x.moveTo(bx,by);x.lineTo(nx,ny);x.stroke();
      branch(nx,ny,a-rnd(.25,.7),len*.76,d-1);branch(nx,ny,a+rnd(.25,.7),len*.76,d-1)};
    branch(-20,h*.55,-.5,h*.16,5);branch(w+20,h*.98,3.9,h*.13,5);
  }else if(prefs.scene==='rings'){
    rad(w/2,h/2,Math.max(w,h)*.7,[[0,'#0f4a28'],[1,'#010a05']]);
    for(let i=1;i<9;i++){const r=i*Math.max(w,h)*.085;x.strokeStyle=`rgba(80,255,140,${.22-i*.018})`;x.lineWidth=7;x.beginPath();x.arc(w/2,h/2,r,0,7);x.stroke();
      for(let a=0;a<18;a++){x.fillStyle='rgba(190,255,160,.6)';x.beginPath();x.arc(w/2+Math.cos(a*.349+i)*r,h/2+Math.sin(a*.349+i)*r,rnd(1,3.5),0,7);x.fill()}}
  }else if(prefs.scene==='grid'){
    rad(w/2,h*.4,Math.max(w,h)*.6,[[0,'#17337a'],[1,'#02040f']]);
    x.strokeStyle='rgba(90,160,255,.28)';for(let i=-20;i<=20;i++){x.beginPath();x.moveTo(w/2+i*18,h*.72);x.lineTo(w/2+i*w*.13,h);x.stroke()}
    for(let i=0;i<9;i++){const y=h*.72+(i*i)*h*.0044;x.beginPath();x.moveTo(0,y);x.lineTo(w,y);x.stroke()}
  }
  return c;
}
let last=0;
export function drawScene(show,t){
  cv.hidden=!show||prefs.scene==='black';if(cv.hidden||t-last<40)return;last=t;
  const w=innerWidth,h=innerHeight,k=`${w}x${h}${prefs.scene}`;
  if(k!==key){key=k;cv.width=w;cv.height=h;still=paintStill(w,h)}
  g.drawImage(still,0,0);
  const col={eclipse:'#e8384f',rings:'#9dff9a',grid:'#8ec5ff'}[prefs.scene];g.fillStyle=col;
  for(const d of dots){const y=(d.y+t*.001*d.v)%1,x=(d.x+Math.sin(t*.0006+d.y*9)*.02)%1;g.globalAlpha=.25+d.s*.12;g.beginPath();g.ellipse(x*w,y*h,d.s*1.6,d.s*.8,t*.002*d.v*20+d.x*6,0,7);g.fill()}
  g.globalAlpha=1;
}

// ---------- logo tự vẽ ----------
export function logoSVG(){
  const leaf=(a,r,turn)=>`<path transform="rotate(${a} 150 140) translate(150 ${140+r}) rotate(${turn})" d="M0 0Q9-9 22 0Q9 9 0 0Z"/>`;
  let leaves='';for(let i=0;i<9;i++){const a=24+i*15;for(const s of[1,-1])leaves+=leaf(s*a,96,s>0?150:30)+leaf(s*(a+5),112,s>0?210:-30)}
  let checks='';for(let y=0;y<6;y++)for(let x=0;x<6;x++)if((x+y)%2)checks+=`<rect x="${78+x*24}" y="${68+y*24}" width="24" height="24"/>`;
  return`<svg viewBox="0 0 300 330" xmlns="http://www.w3.org/2000/svg" fill="#fff"><clipPath id="lc"><circle cx="150" cy="140" r="68"/></clipPath>
<g clip-path="url(#lc)" opacity=".18">${checks}</g><circle cx="150" cy="140" r="70" fill="none" stroke="#fff" stroke-width="5"/>
<circle cx="150" cy="108" r="19"/><path d="M128 128h44v11h-44zM137 142h26q2 30 18 42h-62q16-12 18-42zM112 188q38-12 76 0v14h-76z"/>
${leaves}<circle cx="150" cy="250" r="7"/><path d="M150 4l6 17h18l-15 11 6 17-15-11-15 11 6-17-15-11h18z"/>
<text x="150" y="308" text-anchor="middle" font-family="Gothic" font-size="52" letter-spacing="2">Chessaura</text></svg>`;
}
