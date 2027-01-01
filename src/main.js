import{Chess}from'chess.js';
import{THREE,opt,scene,camera,renderer,setView,resize,tween,aura,shatter,banner,click,music}from'./fx.js';
import*as Go from'./go.js';
import{firebaseConfig}from'./firebase-config.js';
const $=id=>document.getElementById(id), V=(x,y,z)=>new THREE.Vector3(x,y,z);

// ---------- dựng bàn và quân ----------
const board=new THREE.Group(),pieces=new THREE.Group(),marks=new THREE.Group();scene.add(board,pieces,marks);
const mat=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.35,metalness:.2,...o});
const box=(w,h,d,c,x,y,z,p=board)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));m.position.set(x,y,z);p.add(m);return m};
let kind='chess';
const cell=i=>kind==='chess'?V(i%8-3.5,0,(i/8|0)-3.5):V((i%9-4)*.85,0,((i/9|0)-4)*.85);
function buildBoard(){
  board.clear();
  if(kind==='chess'){box(8.8,.3,8.8,0x5b3a1e,0,-.2,0);for(let i=0;i<64;i++){const p=cell(i);box(1,.1,1,((i%8)+(i/8|0))%2?0x8a5a36:0xead2a8,p.x,-.05,p.z)}}
  else{box(8,.4,8,0xffffff,0,-.2,0).material=new THREE.MeshStandardMaterial({map:wood,roughness:.55});for(let i=0;i<9;i++){const o=(i-4)*.85;box(6.82,.02,.025,0x3a2510,0,.01,o);box(.025,.02,6.82,0x3a2510,o,.01,0)}
    for(const i of[20,22,24,38,40,42,56,58,60]){const p=cell(i);box(.14,.03,.14,0x3a2510,p.x,.01,p.z)}}
}
// Quân cờ: tranh 2D bóng (docs/pieces) được đắp dày theo viền ảnh thành khối 3D
const art={};
await Promise.all([...'wb'].flatMap(c=>[...'kqbnrp'].map(async t=>{const im=new Image();im.src=`pieces/${c}${t}.png`;await im.decode();art[c+t]=shape(im)})));
function shape(im){
  const{width:w,height:h}=im,cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d');g.drawImage(im,0,0);
  const d=g.getImageData(0,0,w,h).data,k=1.55/634,left=[],right=[];
  for(let y=0;y<h;y+=3){let a=-1,b;for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>128){if(a<0)a=x;b=x}if(a>=0){const Y=(h-y)*k;left.push(new THREE.Vector2((a+2-w/2)*k,Y));right.push(new THREE.Vector2((b-2-w/2)*k,Y))}}
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  return{tex,w:w*k,h:h*k,geo:new THREE.ExtrudeGeometry(new THREE.Shape([...left,...right.reverse()]),{depth:.14,bevelEnabled:true,bevelSize:.012,bevelThickness:.025,bevelSegments:3})};
}
function chessPiece(t,white){
  const a=art[(white?'w':'b')+t],g=new THREE.Group(),stand=new THREE.Group();g.add(stand);
  const side=new THREE.Mesh(a.geo,mat(white?0x8d8884:0x2d2724,{roughness:.6,metalness:0}));side.position.z=-.07;stand.add(side);
  const face=new THREE.MeshBasicMaterial({map:a.tex,alphaTest:.5,toneMapped:false});
  for(const s of[1,-1]){const m=new THREE.Mesh(new THREE.PlaneGeometry(a.w,a.h),face);m.position.set(0,a.h/2,s*.1);if(s<0)m.rotation.y=Math.PI;stand.add(m)}
  // quân nằm úp phẳng trên ô; đen online thì xoay 180 độ
  stand.rotation.x=-Math.PI/2;stand.position.set(0,.12,a.h/2);
  g.rotation.y=mode==='online'&&mySide===2?Math.PI:0;
  g.userData.color=white?0xf2ead8:0x17171c;
  return g;
}
const wood=new THREE.TextureLoader().load('wood.png');wood.colorSpace=THREE.SRGBColorSpace;wood.anisotropy=8;
const stone=c=>{const g=new THREE.Group(),m=new THREE.Mesh(new THREE.SphereGeometry(.39,32,20),mat(c===1?0x111114:0xf4f1ea,{roughness:.2}));m.scale.y=.45;m.position.y=.18;g.add(m);return g};

// ---------- trạng thái ----------
let chess,go,sel=null,mode='ai',mySide=1,busy=false,over=false,meshes={},gameId=0,room=null,age=0;
const sq=i=>'abcdefgh'[i%8]+(8-(i/8|0)), idx=s=>(8-s[1])*8+'abcdefgh'.indexOf(s[0]);
const turn=()=>kind==='chess'?(chess.turn()==='w'?1:2):go.turn; // 1 = đi trước
const colorName=s=>(kind==='chess')===(s===1)?'Trắng':'Đen';
const put=(i,obj)=>{obj.position.copy(cell(i));pieces.add(obj);meshes[i]=obj};
function status(extra=''){$('status').textContent=extra||(over?$('status').textContent:`Lượt ${colorName(turn())}${mode==='ai'&&turn()!==mySide?' (AI đang nghĩ…)':''}`+(kind==='go'?` · Bắt được: Đen ${go.caps[1]}, Trắng ${go.caps[2]}`:''))}
function newGame(){
  gameId++;over=false;busy=false;sel=null;pieces.clear();marks.clear();meshes={};
  chess=new Chess();go=Go.newGo();buildBoard();
  if(kind==='chess')chess.board().flat().forEach((p,i)=>p&&put(i,chessPiece(p.type,p.color==='w')));
  setView(true,mode==='online'&&mySide===2&&kind==='chess'?-1:1);
  $('pass').hidden=kind!=='go';status();
}

// ---------- nước đi ----------
const slide=(m,to)=>{const from=m.position.clone(),lift=opt.fx?1.2:.4;return tween(.35,k=>{m.position.lerpVectors(from,to,k);m.position.y+=Math.sin(k*Math.PI)*lift})};
async function chessMove(mv){
  let r;try{r=chess.move(mv)}catch{return false}
  const id=gameId;busy=true;marks.clear();sel=null;
  const a=idx(r.from),b=idx(r.to),m=meshes[a];delete meshes[a];
  const vi=r.isEnPassant()?idx(r.to[0]+r.from[1]):b,victim=meshes[vi];delete meshes[vi];
  await slide(m,cell(b));if(id!==gameId)return true;
  click();meshes[b]=m;if(victim)shatter(victim);
  if(r.isKingsideCastle()||r.isQueensideCastle()){const row=a-a%8,rf=row+(r.isKingsideCastle()?7:0),rt=b+(r.isKingsideCastle()?-1:1);const rk=meshes[rf];delete meshes[rf];meshes[rt]=rk;slide(rk,cell(rt))}
  if(r.promotion){pieces.remove(m);put(b,chessPiece(r.promotion,r.color==='w'))}
  // chỉ nước ảnh hưởng đến cục diện mới bật aura
  const big=chess.isCheckmate()?'CHIẾU HẾT':r.promotion?'PHONG CẤP':chess.isCheck()?'CHIẾU!':'nbrq'.includes(r.captured||'-')?'ĂN QUÂN LỚN':'';
  if(big)aura(cell(b),chess.isCheck()?0xff2a2a:r.color==='w'?0xffc233:0x9b3bff,big);
  busy=false;
  if(chess.isGameOver()){over=true;chess.isCheckmate()?chessEnd(3-turn()):status('Hòa cờ')}else status();
  return true;
}
async function chessEnd(win){
  status(`${colorName(win)} thắng!`);const id=gameId,loser=win===1?'b':'w';
  await tween(1.6,()=>{});if(id!==gameId)return;
  const k=idx(chess.findPiece({type:'k',color:loser})[0]),m=meshes[k];
  if(opt.fx){aura(cell(k),0xff2a2a);music();const s=m.position.clone();await tween(1.5,u=>{m.position.set(s.x*(1-u),s.y+u*3.5,s.z*(1-u));m.rotation.set(u*9,u*6,u*4);m.scale.setScalar(1+u*1.5)})}
  if(id!==gameId)return;shatter(m);banner(`${colorName(win).toUpperCase()} THẮNG`);
}
async function goMove(p){
  const r=Go.play(go,p);if(!r)return false;
  const id=gameId,me=go.turn;go=r.state;busy=true;
  if(p>=0){const s=stone(me);put(p,s);const y=cell(p).y;await tween(.25,k=>s.position.y=y+(1-k)*(opt.fx?2:.3));if(id!==gameId)return true;click()}
  else banner(`${colorName(me)} bỏ lượt`);
  if(r.captured.length){
    if(opt.fx)setView(false); // ăn quân: bàn cờ chuyển sang 3D
    for(const c of r.captured){shatter(meshes[c]);delete meshes[c]}
    if(r.captured.length>3)aura(cell(p),me===1?0x9b3bff:0x35c8ff,`ĂN ${r.captured.length} QUÂN`);
  }
  busy=false;
  if(go.passes>=2){over=true;goEnd()}else status();
  return true;
}
async function goEnd(){
  const s=Go.score(go.b),win=s.black>s.white?1:2,id=gameId;
  status(`${colorName(win)} thắng · Đen ${s.black} - Trắng ${s.white} (đã cộng komi 7)`);
  if(opt.fx){setView(false);music()}banner(`${colorName(win).toUpperCase()} THẮNG`);
  for(const[i,c]of go.b.entries())if(c&&c!==win&&meshes[i]){await tween(.1,()=>{});if(id!==gameId)return;shatter(meshes[i]);delete meshes[i]}
}
const apply=mv=>kind==='chess'?chessMove(mv):goMove(mv);

// ---------- người chơi ----------
const ray=new THREE.Raycaster(),plane=new THREE.Plane(V(0,1,0),0);
renderer.domElement.addEventListener('pointerdown',async e=>{
  if(busy||over||(mode!=='local'&&turn()!==mySide)||(mode==='online'&&!room?.ready))return;
  const r=renderer.domElement.getBoundingClientRect();
  ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:-(e.clientY-r.top)/r.height*2+1},camera);
  // bấm vào thân quân cờ cũng tính là chọn ô đó
  const hit=kind==='chess'&&ray.intersectObjects(pieces.children,true)[0];
  let p=V(0,0,0),i=-1;
  if(hit){let o=hit.object;while(o.parent!==pieces)o=o.parent;i=+Object.keys(meshes).find(k=>meshes[k]===o)}
  if(i<0||(sel!==null&&!marks.userData.to.includes(i)&&chess.get(sq(i))?.color!==chess.turn())){if(!ray.ray.intersectPlane(plane,p))return;
    const n=kind==='chess'?8:9,s=kind==='chess'?1:.85,x=Math.round(p.x/s+(n-1)/2),z=Math.round(p.z/s+(n-1)/2);if(x<0||z<0||x>=n||z>=n)return;i=z*n+x}
  if(kind==='go'){if(await goMove(i))sent(i);return}
  if(sel!==null&&marks.userData.to.includes(i)){const mv={from:sq(sel),to:sq(i),promotion:'q'};if(await chessMove(mv))sent(mv);return}
  marks.clear();sel=null;
  const moves=chess.moves({square:sq(i),verbose:true});if(!moves.length)return;
  sel=i;marks.userData.to=moves.map(m=>idx(m.to));
  for(const t of[i,...marks.userData.to]){const c=cell(t);box(.94,.02,.94,t===i?0xd9b82e:0x6fbf45,c.x,.005,c.z,marks)}
});
function sent(mv){if(mode==='online')room.send(mv);if(mode==='ai'&&!over)aiTurn()}

// ---------- AI ----------
let sf,goWorker;
function stockfish(){
  if(!sf){sf=new Worker('stockfish.js');sf.postMessage('uci');sf.postMessage('setoption name UCI_LimitStrength value true')}
  return sf;
}
async function aiTurn(){
  const id=gameId;status();
  if(kind==='chess'){const w=stockfish();
    w.onmessage=e=>{const m=/^bestmove (\w\w)(\w\w)(\w)?/.exec(e.data);if(m&&id===gameId)chessMove({from:m[1],to:m[2],promotion:m[3]})};
    w.onerror=()=>status('Không tải được AI cờ vua, hãy tải lại trang');
    w.postMessage(`setoption name UCI_Elo value ${$('elo').value}`);w.postMessage('position fen '+chess.fen());w.postMessage('go movetime 800');
  }else{goWorker?.terminate();goWorker=new Worker('go-worker.js');goWorker.onmessage=e=>{if(id===gameId)goMove(e.data)};goWorker.postMessage(go)}
}

// ---------- chat ----------
const EMOJI=['👍','😂','😎','🔥','😭','😡','🤔','👏','💀','🤝','🏳️','GG'];
function addChat(who,text){const d=document.createElement('div');d.textContent=`${who}: ${text}`;$('log').append(d);$('log').scrollTop=1e9;
  if(opt.fx&&['🔥','💀','😎'].includes(text)){aura(V(0,0,0),text==='🔥'?0xff6a00:text==='💀'?0x9b3bff:0x35c8ff,text)}}
const REPLY={'👍':'🤝','😂':'😎','😎':'🔥','🔥':'😎','😭':'👏','😡':'🤝','🤔':'🤔','👏':'👍','💀':'😂','🤝':'🤝','🏳️':'👏','GG':'GG'};
// bộ trả lời chạy ngay trên máy nên không bao giờ mất kết nối (không phải mô hình ngôn ngữ)
function botReply(t){if(REPLY[t])return REPLY[t];
  if(/chào|hello|hi\b/i.test(t))return'Chào bạn, vào trận thôi!';
  if(/luật|rule/i.test(t))return kind==='chess'?'Cờ vua: chiếu hết vua đối phương là thắng.':'Cờ vây: vây hết khí thì ăn quân; hai bên bỏ lượt thì tính đất.';
  if(/gợi ý|giúp/i.test(t))return kind==='chess'?'Phát triển mã, tượng, nhập thành sớm và giữ trung tâm.':'Chiếm góc trước, rồi đến cạnh; đừng để nhóm quân còn 1 khí.';
  if(/hay|giỏi|đỉnh/i.test(t))return'Cảm ơn, bạn cũng chơi hay đó 🔥';
  return'Mình tập trung đánh cờ đã 😎 (bạn hỏi "luật" hoặc "gợi ý" nhé)';}
function say(text){addChat('Bạn',text);if(mode==='online')room?.chat(text,age>=18);else if(mode==='ai')setTimeout(()=>addChat('AI',botReply(text)),600)}
for(const e of EMOJI){const b=document.createElement('button');b.textContent=e;b.onclick=()=>say(e);$('emojis').append(b)}
$('form').onsubmit=e=>{e.preventDefault();const t=$('msg').value.trim().slice(0,200);if(t&&age>=18){say(t);$('msg').value=''}};

// ---------- online (Firebase) ----------
async function online(){
  if(!firebaseConfig.databaseURL){alert('Chưa cấu hình Firebase. Xem README.md.');return false}
  const code=prompt('Nhập mã phòng (hai người dùng cùng một mã):')?.replace(/[^a-zA-Z0-9]/g,'').slice(0,20);if(!code)return false;
  try{
    const V2='https://www.gstatic.com/firebasejs/10.12.2/';
    const[{initializeApp,getApps},{getAuth,signInAnonymously},db]=await Promise.all(['app','auth','database'].map(n=>import(V2+`firebase-${n}.js`)));
    const app=getApps()[0]||initializeApp(firebaseConfig),uid=(await signInAnonymously(getAuth(app))).user.uid;
    const d=db.getDatabase(app),base=`rooms/${kind}-${code}`,at=p=>db.ref(d,base+p);
    const join=async s=>(await db.runTransaction(at('/p'+s),v=>v===null||v===uid?uid:undefined)).committed;
    mySide=await join(1)?1:await join(2)?2:0;if(!mySide){alert('Phòng đã đủ người');return false}
    db.onDisconnect(at('')).remove();newGame();
    const mine=new Set(),offs=[];
    room={ready:false,
      send:mv=>{const r=db.push(at('/moves'),{by:uid,mv});mine.add(r.key)},
      chat:(text,adult)=>db.push(at('/chat'),{by:uid,text,adult}),
      leave:()=>{offs.forEach(f=>f());db.remove(at(''));room=null}};
    let queue=Promise.resolve();
    offs.push(db.onValue(at('/p'+(3-mySide)),s=>{room.ready=s.exists();status(s.exists()?'':'Đang chờ người thứ hai…')}));
    offs.push(db.onChildAdded(at('/moves'),s=>{const v=s.val();if(v.by!==uid&&!mine.has(s.key))queue=queue.then(()=>apply(v.mv))}));
    offs.push(db.onChildAdded(at('/chat'),s=>{const v=s.val();if(v.by!==uid&&(EMOJI.includes(v.text)||age>=18))addChat('Đối thủ',String(v.text))}));
    return true;
  }catch(e){alert('Không kết nối được Firebase: '+e.message);return false}
}

// ---------- giao diện ----------
async function restart(){
  room?.leave();kind=$('game').value;mode=$('mode').value;mySide=1;$('log').textContent='';
  if(mode==='online'){if(!await online()){$('mode').value=mode='ai';newGame()}}else newGame();
}
$('game').onchange=$('mode').onchange=$('new').onclick=restart;
$('pass').onclick=async()=>{if(!busy&&!over&&(mode==='local'||turn()===mySide)&&(mode!=='online'||room?.ready)&&await goMove(-1))sent(-1)};
$('fx').onclick=()=>{opt.fx=!opt.fx;$('fx').textContent='Hiệu ứng: '+(opt.fx?'BẬT':'TẮT');if(kind==='go'&&!opt.fx)setView(true)};
$('ageForm').onsubmit=e=>{e.preventDefault();age=+$('age').value;if(!(age>=5&&age<=120))return;
  $('gate').remove();$('form').hidden=age<18;$('ageNote').textContent=age<18?'Dưới 18 tuổi: chỉ chat bằng emoji.':''};
$('view').append(renderer.domElement);
new ResizeObserver(()=>resize($('view'))).observe($('view'));
newGame();
