import{Chess}from'chess.js';
import{THREE,opt,scene,camera,renderer,setView,resize,tween,aura,shatter,banner,click,music,zoom,ripple,shadowTex,wait,snap,crackPieces,jitterGrid,jitterDisc}from'./fx.js';
import*as Go from'./go.js';
const $=id=>document.getElementById(id), V=(x,y,z)=>new THREE.Vector3(x,y,z);
const board=new THREE.Group(),pieces=new THREE.Group(),marks=new THREE.Group();scene.add(board,pieces,marks);
const mat=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.35,metalness:.2,...o});
const box=(w,h,d,c,x,y,z,p=board)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));m.position.set(x,y,z);p.add(m);return m};
let cfg={kind:'chess',size:9,mode:'local',side:1},chess,go,sel=null,busy=false,over=false,meshes={},gameId=0,flip=false,scoring=null,drawBy=0;
const step=()=>6.8/(cfg.size-1);
const cell=i=>cfg.kind==='chess'?V(i%8-3.5,0,(i/8|0)-3.5):V((i%cfg.size-(cfg.size-1)/2)*step(),0,((i/cfg.size|0)-(cfg.size-1)/2)*step());
// Quân cờ: tranh 2D bóng (docs/pieces) được đắp dày theo viền ảnh thành khối 3D
const art={};
await Promise.all([...'wb'].flatMap(c=>[...'kqbnrp'].map(async t=>{const im=new Image();im.src=`pieces/${c}${t}.png`;await im.decode();art[c+t]=shape(im)})));
function shape(im){
  const{width:w,height:h}=im,cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d');g.drawImage(im,0,0);
  const d=g.getImageData(0,0,w,h).data,k=1.55/634,left=[],right=[];
  for(let y=0;y<h;y+=3){let a=-1,b;for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>128){if(a<0)a=x;b=x}if(a>=0){const Y=(h-y)*k;left.push(new THREE.Vector2((a+2-w/2)*k,Y));right.push(new THREE.Vector2((b-2-w/2)*k,Y))}}
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  const solid=(x,y)=>{const px=Math.round(x/k+w/2),py=Math.round(h-y/k);return px>=0&&px<w&&py>=0&&py<h&&d[(py*w+px)*4+3]>128};
  return{tex,solid,w:w*k,h:h*k,geo:new THREE.ExtrudeGeometry(new THREE.Shape([...left,...right.reverse()]),{depth:.14,bevelEnabled:true,bevelSize:.012,bevelThickness:.025,bevelSegments:3})};
}
function chessPiece(t,white){
  const a=art[(white?'w':'b')+t],g=new THREE.Group(),stand=new THREE.Group();g.add(stand);
  const side=new THREE.Mesh(a.geo,mat(white?0x8d8884:0x2d2724,{roughness:.6,metalness:0}));side.position.z=-.07;stand.add(side);
  const face=new THREE.MeshBasicMaterial({map:a.tex,alphaTest:.5,toneMapped:false});
  for(const s of[1,-1]){const m=new THREE.Mesh(new THREE.PlaneGeometry(a.w,a.h),face);m.position.set(0,a.h/2,s*.1);if(s<0)m.rotation.y=Math.PI;stand.add(m)}
  // quân nằm úp phẳng trên ô; đen online thì xoay 180 độ
  stand.rotation.x=-Math.PI/2;stand.position.set(0,.12,a.h/2);
  g.rotation.y=flip?Math.PI:0;
  g.userData.dark=!white;
  // mảnh vỡ cắt từ chính hình quân cờ nên vẫn mang hình và màu của nó
  g.userData.shards=()=>{
    const tris=jitterGrid(a.w,a.h,5,7).filter(t=>{const c=[0,1].map(i=>(t[0][i]+t[1][i]+t[2][i])/3);return[c,...t.map(p=>[(p[0]+c[0])/2,(p[1]+c[1])/2])].filter(p=>a.solid(...p)).length>=2});
    const front=new THREE.MeshBasicMaterial({map:a.tex,alphaTest:.5,toneMapped:false,side:THREE.DoubleSide}),edge=mat(white?0x8d8884:0x2d2724,{roughness:.6,metalness:0,side:THREE.DoubleSide});
    // cạnh bên trong suốt theo ảnh để không lộ mảnh vuông
    edge.map=a.tex;edge.alphaTest=.5;
    return{frame:stand,list:crackPieces(tris,()=>.1,-.08,[front,edge],(x,y)=>[x/a.w+.5,y/a.h])};
  };
  return g;
}
const wood=new THREE.TextureLoader().load('wood.png');wood.colorSpace=THREE.SRGBColorSpace;wood.anisotropy=8;
const ink=new THREE.MeshBasicMaterial({color:0x1d1006});
const line=(w,d,x,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,.004,d),ink);m.position.set(x,.006,z);board.add(m)};
function buildBoard(){
  board.clear();
  if(cfg.kind==='chess'){box(8.8,.3,8.8,0x5b3a1e,0,-.2,0);for(let i=0;i<64;i++){const p=cell(i);box(1,.1,1,((i%8)+(i/8|0))%2?0x8a5a36:0xead2a8,p.x,-.05,p.z)}return}
  box(8,.4,8,0x173a55,0,-.21,0); // viền xanh đậm
  const top=new THREE.Mesh(new THREE.PlaneGeometry(7.7,7.7),new THREE.MeshBasicMaterial({map:wood,color:0xc9874a,toneMapped:false}));top.rotation.x=-Math.PI/2;top.position.y=.002;board.add(top);
  const n=cfg.size,h=(n-1)/2;
  for(let i=0;i<n;i++){const o=(i-h)*step();line(6.82,.014,0,o);line(.014,6.82,o,0)}
  const st=n===9?[2,6]:n===13?[3,9]:[3,9,15],pts=st.flatMap(r=>st.map(c=>r*n+c));if(n<19)pts.push(h*n+h);
  for(const i of pts){const p=cell(i);const d=new THREE.Mesh(new THREE.CircleGeometry(n===19?.05:.075,20),ink);d.rotation.x=-Math.PI/2;d.position.set(p.x,.012,p.z);board.add(d)}
}
const stone=c=>{const g=new THREE.Group(),r=step()*.47,m=new THREE.Mesh(new THREE.SphereGeometry(r,48,32),new THREE.MeshPhysicalMaterial({color:c===1?0x0c0c10:0xf2eee4,roughness:c===1?.22:.3,clearcoat:1,clearcoatRoughness:.15}));m.scale.y=.48;m.position.y=r*.48;
  const sh=new THREE.Mesh(new THREE.PlaneGeometry(r*2.7,r*2.7),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.set(r*.18,.008,r*.22);g.add(sh,m);g.userData.dark=c===1;
  g.userData.shards=()=>{const surf=m.material.clone();surf.side=THREE.DoubleSide;const frame=new THREE.Object3D();frame.rotation.x=-Math.PI/2;frame.position.y=r*.48;g.add(frame);frame.updateWorldMatrix(true,false);
    const dome=(x,y)=>r*.48*Math.sqrt(Math.max(.04,1-(x*x+y*y)/(r*r)));return{frame,list:crackPieces(jitterDisc(r),dome,-r*.3,[surf,surf],()=>[0,0])}};
  return g};

const sq=i=>'abcdefgh'[i%8]+(8-(i/8|0)), idx=s=>(8-s[1])*8+'abcdefgh'.indexOf(s[0]);
const turn=()=>cfg.kind==='chess'?(chess.turn()==='w'?1:2):go.turn; // 1 = đi trước
export const colorName=s=>(cfg.kind==='chess')===(s===1)?'Trắng':'Đen';
const put=(i,obj)=>{obj.position.copy(cell(i));pieces.add(obj);meshes[i]=obj};
function status(extra){
  if(over)return;
  $('status').textContent=extra||(scoring?'Đếm điểm: bấm vào đám quân CHẾT, rồi bấm Đồng ý':`Lượt ${colorName(turn())}${cfg.mode==='online'?(turn()===cfg.side?' (bạn)':''):cfg.mode==='ai'&&turn()!==cfg.side?' (AI đang nghĩ…)':''}`+(cfg.kind==='go'?` · Bắt: Đen ${go.caps[1]}, Trắng ${go.caps[2]}`:''));
}
function buttons(){
  const g=cfg.kind==='go';
  $('pass').hidden=!g||over||!!scoring;$('agree').hidden=$('resume').hidden=!scoring||over;
  $('resign').hidden=over;$('draw').hidden=over||cfg.mode==='ai'||!!scoring;
}
export function startGame(c){
  cfg={side:1,size:9,...c};gameId++;over=false;busy=false;sel=null;scoring=null;drawBy=0;pieces.clear();marks.clear();meshes={};
  flip=cfg.mode==='online'&&cfg.side===2&&cfg.kind==='chess';
  chess=new Chess();go=Go.newGo(cfg.size);buildBoard();
  if(cfg.kind==='chess')chess.board().flat().forEach((p,i)=>p&&put(i,chessPiece(p.type,p.color==='w')));
  setView(true,flip?-1:1);snap();buttons();$('status').textContent='';status();
}
export function stopGame(){gameId++;over=true;goWorker?.terminate()}
export const isOver=()=>over;
function finish(win,reason){ // win: 0 hòa, 1 hoặc 2
  over=true;scoring=null;marks.clear();buttons();
  $('status').textContent=(win?`${colorName(win)} thắng`:'Hòa')+` · ${reason}`;
  cfg.onEnd?.(win===0?.5:win===cfg.side?1:0);
}

// ---------- nước đi ----------
const smooth=k=>k<.5?4*k**3:1-(-2*k+2)**3/2;
const slide=async(m,to)=>{const from=m.position.clone(),far=from.distanceTo(to),lift=opt.fx?.5+far*.22:.25;
  await tween(opt.fx?.42+far*.03:.3,k=>{m.position.lerpVectors(from,to,smooth(k));m.position.y+=Math.sin(k*Math.PI)*lift;m.scale.setScalar(1+Math.sin(k*Math.PI)*(opt.fx?.22:0))});
  m.scale.setScalar(1);ripple(to,0xffe9b0,1.5,.45,.7)};
async function chessMove(mv){
  let r;try{r=chess.move(mv)}catch{return}
  const id=gameId;busy=true;marks.clear();sel=null;
  const a=idx(r.from),b=idx(r.to),m=meshes[a];delete meshes[a];
  const vi=r.isEnPassant()?idx(r.to[0]+r.from[1]):b,victim=meshes[vi];delete meshes[vi];
  if(victim){zoom(cell(b),1.9);if(opt.fx)await wait(.35)}
  await slide(m,cell(b));if(id!==gameId)return;
  click();meshes[b]=m;if(victim){shatter(victim);if(opt.fx)await wait(.45);if(id!==gameId)return}
  if(r.isKingsideCastle()||r.isQueensideCastle()){const row=a-a%8,rf=row+(r.isKingsideCastle()?7:0),rt=b+(r.isKingsideCastle()?-1:1);const rk=meshes[rf];delete meshes[rf];meshes[rt]=rk;slide(rk,cell(rt))}
  if(r.promotion){pieces.remove(m);put(b,chessPiece(r.promotion,r.color==='w'))}
  const big=chess.isCheckmate()?'CHIẾU HẾT':r.promotion?'PHONG CẤP':chess.isCheck()?'CHIẾU!':'nbrq'.includes(r.captured||'-')?'ĂN QUÂN LỚN':'';
  if(big)aura(cell(b),chess.isCheck()?0xff2a2a:r.color==='w'?0xffc233:0x9b3bff,big);
  busy=false;
  if(chess.isCheckmate()){const win=3-turn();finish(win,'chiếu hết');chessCutscene(win)}
  else if(chess.isGameOver())finish(0,chess.isStalemate()?'hết nước đi (pat)':chess.isInsufficientMaterial()?'không đủ quân chiếu hết':chess.isThreefoldRepetition()?'lặp thế cờ 3 lần':'luật 50 nước');
  else status();
}
async function chessCutscene(win){
  const id=gameId;await tween(1.6,()=>{});if(id!==gameId)return;
  const k=idx(chess.findPiece({type:'k',color:win===1?'b':'w'})[0]),m=meshes[k];
  if(opt.fx){setView(false,flip?-1:1);aura(cell(k),0xff2a2a);music();const s=m.position.clone();await tween(1.5,u=>{m.position.set(s.x*(1-u),s.y+u*3.5,s.z*(1-u));m.rotation.set(u*9,u*6,u*4);m.scale.setScalar(1+u*1.5)})}
  if(id!==gameId)return;shatter(m);banner(`${colorName(win).toUpperCase()} THẮNG`);
  await wait(2.5);if(id===gameId)setView(true,flip?-1:1);
}
async function goMove(p){
  const r=Go.play(go,p);if(!r)return;
  const id=gameId,me=go.turn;go=r.state;busy=true;
  if(p>=0){const s=stone(me);put(p,s);const y=cell(p).y;
    if(r.captured.length){zoom(cell(p),2.2,3.4+step());if(opt.fx)await wait(.4)}
    await tween(opt.fx?.32:.15,k=>{s.position.y=y+(1-k*k)*(opt.fx?1.8:.2)});if(id!==gameId)return;click();
    if(opt.fx){ripple(cell(p),me===1?0x6d3df0:0xffffff,step()*3.4,.55);tween(.28,k=>{const q=Math.sin(k*Math.PI)*(1-k);s.scale.set(1+q*.35,1-q*.6,1+q*.35)})}}
  else banner(`${colorName(me)} bỏ lượt`);
  if(r.captured.length){
    if(opt.fx)await wait(.2);
    for(const c of r.captured){shatter(meshes[c]);delete meshes[c];if(opt.fx)await wait(Math.min(.12,.6/r.captured.length))}
    if(id!==gameId)return;
    if(r.captured.length>3)aura(cell(p),me===1?0x9b3bff:0x35c8ff,`ĂN ${r.captured.length} QUÂN`);
    else banner(`ĂN ${r.captured.length}`);
    if(opt.fx)await wait(.5);
  }
  busy=false;
  if(go.passes>=2){scoring={dead:new Set(),ok:new Set()};if(cfg.mode==='ai'){$('status').textContent='Đang xét quân chết…';await tween(.1,()=>{});if(id!==gameId)return;scoring.dead=new Set(Go.deadGuess(go));showDead()}buttons()}
  status();
}
function showDead(){for(const[i,m]of Object.entries(meshes))m.scale.setScalar(scoring.dead.has(+i)?.5:1)}
async function goEnd(){
  const dead=[...scoring.dead],s=Go.score(go.b,dead),win=s.black>s.white?1:2,id=gameId;
  finish(win,`Đen ${s.black} - Trắng ${s.white} (komi 7.5)`);
  if(opt.fx){setView(false);music()}banner(`${colorName(win).toUpperCase()} THẮNG`);
  for(const[i,c]of go.b.entries())if(c&&(c!==win||dead.includes(i))&&meshes[i]){await tween(cfg.size>9?.03:.1,()=>{});if(id!==gameId)return;shatter(meshes[i]);delete meshes[i]}
  await wait(2.5);if(id===gameId)setView(true);
}

// ---------- mọi hành động (đi quân, đầu hàng, cầu hòa, đếm điểm) đi qua đây ----------
let queue=Promise.resolve();
export function act(a,by){const id=gameId;queue=queue.then(()=>id===gameId&&apply(a,by)).catch(console.error);return queue}
async function apply(a,by){
  if(over)return;
  if(a.t==='move'){if(by!==turn()||scoring)return;await(cfg.kind==='chess'?chessMove(a.mv):goMove(a.mv))}
  else if(a.t==='resign')finish(3-by,`${colorName(by)} đầu hàng`);
  else if(a.t==='timeout')finish(3-by,`${colorName(by)} rời trận`);
  else if(a.t==='draw'){if(drawBy===3-by)finish(0,'hai bên đồng ý hòa');else{drawBy=by;status(`${colorName(by)} xin hòa. Bên kia bấm "Cầu hòa" để đồng ý`)}return}
  else if(a.t==='dead'&&scoring&&go.b[a.i]){const{g}=Go.group(go.b,a.i),on=!scoring.dead.has(a.i);for(const p of g)on?scoring.dead.add(p):scoring.dead.delete(p);scoring.ok.clear();showDead();status()}
  else if(a.t==='ok'&&scoring){scoring.ok.add(by);if(scoring.ok.size===2||cfg.mode!=='online')goEnd();else status(`${colorName(by)} đã đồng ý, chờ bên kia`)}
  else if(a.t==='resume'&&scoring){scoring.dead.clear();showDead();scoring=null;go={...go,passes:0};buttons();status()}
  if(a.t==='move')drawBy=0;
  if(cfg.mode==='ai'&&!over&&!scoring&&turn()!==cfg.side&&(a.t==='move'||a.t==='resume'))aiTurn();
}

// ---------- người chơi ----------
const mine=()=>cfg.mode==='local'?turn():cfg.side;
const send=a=>cfg.mode==='online'?cfg.send(a):act(a,a.t==='move'?turn():mine());
const canPlay=()=>!busy&&!over&&(cfg.mode==='local'||scoring||turn()===cfg.side);
const ray=new THREE.Raycaster(),plane=new THREE.Plane(V(0,1,0),0);
renderer.domElement.addEventListener('pointerdown',async e=>{
  if(!canPlay()||!$('promo').hidden)return;
  const r=renderer.domElement.getBoundingClientRect();
  ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:-(e.clientY-r.top)/r.height*2+1},camera);
  const p=V(0,0,0);if(!ray.ray.intersectPlane(plane,p))return;
  const n=cfg.kind==='chess'?8:cfg.size,s=cfg.kind==='chess'?1:step(),x=Math.round(p.x/s+(n-1)/2),z=Math.round(p.z/s+(n-1)/2);if(x<0||z<0||x>=n||z>=n)return;
  const i=z*n+x;
  if(scoring)return send({t:'dead',i});
  if(cfg.kind==='go'){if(Go.play(go,i))send({t:'move',mv:i});return}
  if(sel!==null&&marks.userData.to.includes(i)){
    const mv={from:sq(sel),to:sq(i)};marks.clear();const from=sel;sel=null;
    if(chess.moves({square:sq(from),verbose:true}).some(m=>m.to===mv.to&&m.promotion))mv.promotion=await choosePromotion();
    return send({t:'move',mv});
  }
  marks.clear();sel=null;
  const moves=chess.moves({square:sq(i),verbose:true});if(!moves.length)return;
  sel=i;marks.userData.to=moves.map(m=>idx(m.to));
  for(const t of[i,...marks.userData.to]){const c=cell(t);box(.94,.02,.94,t===i?0xd9b82e:0x6fbf45,c.x,.005,c.z,marks)}
});
function choosePromotion(){$('promo').hidden=false;return new Promise(res=>{for(const b of $('promo').querySelectorAll('button'))b.onclick=()=>{$('promo').hidden=true;res(b.value)}})}
$('pass').onclick=()=>canPlay()&&!scoring&&send({t:'move',mv:-1});
$('agree').onclick=()=>!over&&send({t:'ok'});
$('resume').onclick=()=>!over&&send({t:'resume'});
$('draw').onclick=()=>!over&&send({t:'draw'});
$('resign').onclick=()=>!over&&confirm('Đầu hàng?')&&send({t:'resign'});

// ---------- AI ----------
let sf,goWorker;
function aiTurn(){
  const id=gameId;status();
  if(cfg.kind==='chess'){
    if(!sf){sf=new Worker('stockfish.js');sf.postMessage('uci');sf.postMessage('setoption name UCI_LimitStrength value true')}
    sf.onmessage=e=>{const m=/^bestmove (\w\w)(\w\w)(\w)?/.exec(e.data);if(m&&id===gameId)act({t:'move',mv:{from:m[1],to:m[2],promotion:m[3]}},turn())};
    sf.onerror=()=>status('Không tải được AI cờ vua, hãy tải lại trang');
    sf.postMessage(`setoption name UCI_Elo value ${cfg.level}`);sf.postMessage('position fen '+chess.fen());sf.postMessage('go movetime 800');
  }else{goWorker?.terminate();goWorker=new Worker('go-worker.js');goWorker.onmessage=e=>{if(id===gameId)act({t:'move',mv:e.data},turn())};goWorker.postMessage({state:go,ms:cfg.level>1600?8000:cfg.level>1400?5000:3000})}
}
$('view').append(renderer.domElement);
new ResizeObserver(()=>$('view').clientWidth&&resize($('view'))).observe($('view'));
