import{opt,sound,setSound,setFx,saveTrack,TRACKS}from'./fx.js';
import{prefs,savePrefs,BOARDS,SCENES,logoSVG}from'./theme.js';
import{startGame,stopGame,act,isOver}from'./match.js';
import{tier,elo,badges,START,TIERS,tierIndex,frameSVG}from'./rank.js';
import{firebaseConfig}from'./firebase-config.js';
const $=id=>document.getElementById(id);
const EMOJI=['👍','😂','😎','🔥','😭','😡','🤔','👏','💀','🤝','🏳️','GG'];
let online=false,config=firebaseConfig,pending=null;
// tìm địa chỉ Realtime Database: dùng link đã dán, nếu không thì thử các link mặc định theo vùng
async function findDatabase(){
  if(/^https:\/\//.test(config.databaseURL))return config.databaseURL;
  const id=config.projectId+'-default-rtdb';
  for(const url of[`https://${id}.asia-southeast1.firebasedatabase.app`,`https://${id}.firebaseio.com`,`https://${id}.europe-west1.firebasedatabase.app`])
    try{const r=await fetch(url+'/.json?shallow=true',{signal:AbortSignal.timeout(6000)});if(r.status!==404)return url}catch{}
  return null;
}
const offline=()=>{try{return sessionStorage.getItem('aura-offline')==='1'}catch{return false}};
let me=null,fb=null,room=null,offs=[],lobbyOffs=[],players={};

function show(id){for(const s of['auth','lobby','game'])$(s).hidden=s!==id}
const el=(tag,text,props={})=>Object.assign(document.createElement(tag),{textContent:text,...props});
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}},write=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const accounts=()=>read('aura-accounts')||{};
const saveLocal=()=>{const all=accounts();all[me.name.toLowerCase()]=me;write('aura-accounts',all);write('aura-session',me.name.toLowerCase())};
async function hash(name,pw){const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(name.toLowerCase()+':'+pw));return[...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,'0')).join('')}
const rating=(p,k)=>p?.[k]?.rating??START;

// ---------- đăng nhập / đăng ký ----------
let pickAvatar='';
const okImage=s=>typeof s==='string'&&s.length<60000&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
function letter(name){const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d');g.fillStyle='#5a4030';g.fillRect(0,0,96,96);g.fillStyle='#fff';g.font='bold 48px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText((name||'?')[0].toUpperCase(),48,50);return c.toDataURL()}
// avatar có khung hạng bao quanh
function framed(p,r,size=56){
  const box=el('div','',{className:'frame',title:tier(r)});box.style.width=box.style.height=size+'px';
  const hide=p.other&&$('hidePics').checked;
  const img=el('img','',{alt:'',src:!hide&&okImage(p.avatar)?p.avatar:letter(p.name)});
  const ring=el('div','');ring.innerHTML=frameSVG(tierIndex(r));box.append(img,ring);return box;
}
// thu nhỏ ảnh trong máy thành 128x128 trước khi lưu
async function readAvatar(file){
  const bmp=await createImageBitmap(file),side=Math.min(bmp.width,bmp.height),c=document.createElement('canvas');c.width=c.height=128;
  c.getContext('2d').drawImage(bmp,(bmp.width-side)/2,(bmp.height-side)/2,side,side,0,0,128,128);return c.toDataURL('image/jpeg',.82);
}
function avatarInput(input,preview,onPick){input.onchange=async()=>{const f=input.files[0];if(!f)return;try{const url=await readAvatar(f);preview.src=url;preview.hidden=false;onPick(url)}catch{alert('Không đọc được ảnh này, hãy chọn ảnh JPG hoặc PNG')}}}
const publishRank=()=>fb&&me?.uid&&fb.D.set(fb.D.ref(fb.db,'ranks/'+me.uid),{name:me.name,avatar:me.avatar||'',chess:rating(me,'chess'),go:rating(me,'go')}).catch(console.error);
let ranks={};
function renderRanks(){
  const box=$('board'),k=$('rankKind').value;box.textContent='';
  const list=online?Object.entries(ranks).sort((a,b)=>b[1][k]-a[1][k]).slice(0,20):[];
  if(!online)box.append(el('p','Bảng xếp hạng cần nối Firebase.'));
  list.forEach(([uid,p],i)=>{const row=el('div','',{className:'row'});row.append(el('b',`#${i+1}`),framed({...p,other:uid!==me.uid},p[k],52),el('span',`${p.name} · ${tier(p[k])} (${p[k]})`));box.append(row)});
}
const hidePics=()=>{try{const v=localStorage.getItem('aura-hide');if(v!==null)return v==='1'}catch{}return me.age<18};
const ERR={'auth/email-already-in-use':'Tên này đã có người dùng','auth/invalid-credential':'Sai tên hoặc mật khẩu','auth/weak-password':'Mật khẩu cần ít nhất 6 ký tự','auth/too-many-requests':'Thử lại sau ít phút','auth/operation-not-allowed':'Chủ web chưa bật đăng nhập Email/Password trong Firebase'};
function setRegister(reg){$('auth').dataset.reg=reg?1:'';$('regOnly').hidden=!reg;$('age').required=reg;$('authBtn').textContent=reg?'Tạo tài khoản':'Đăng nhập';$('switch').textContent=reg?'Đã có tài khoản? Đăng nhập':'Chưa có tài khoản? Đăng ký'}
$('switch').onclick=()=>setRegister(!$('auth').dataset.reg);
$('authForm').onsubmit=async e=>{
  e.preventDefault();$('authMsg').textContent='';
  const name=$('name').value.trim(),pw=$('pw').value,reg=!!$('auth').dataset.reg,age=+$('age').value;
  if(!/^[A-Za-z0-9_]{3,16}$/.test(name))return $('authMsg').textContent='Tên 3-16 ký tự: chữ không dấu, số, dấu _';
  if(!online){
    try{const old=accounts()[name.toLowerCase()];
      if(reg){if(old?.hash)return $('authMsg').textContent=ERR['auth/email-already-in-use'];me={name,age,avatar:pickAvatar||old?.avatar||'',hash:await hash(name,pw)}}
      else{if(!old||old.hash!==await hash(name,pw))return $('authMsg').textContent=ERR['auth/invalid-credential'];me=old}
      saveLocal();return lobby()}
    catch{return $('authMsg').textContent='Trình duyệt không cho lưu tài khoản (đang ở chế độ ẩn danh?)'}
  }
  const email=`${name.toLowerCase()}@chessaura.example.com`,{A,auth,D,db}=fb;
  try{
    if(reg){const{user}=await A.createUserWithEmailAndPassword(auth,email,pw);
      pending={name,age,avatar:pickAvatar};}
    else{await A.signInWithEmailAndPassword(auth,email,pw);pending={name,age:0,avatar:''}}
    await enter(auth.currentUser.uid);
  }catch(x){$('authMsg').textContent=/permission.denied/i.test(x.message)?'Chưa dán Rules trong Realtime Database (xem README)':ERR[x.code]||x.message}
};
async function enter(uid){
  const{D,db}=fb,get=async p=>(await D.get(D.ref(db,p))).val();
  let pub=await get(`users/${uid}/public`),priv=await get(`users/${uid}/private`);
  if(!priv){const age=pending?.age||+prompt('Nhập tuổi để hoàn tất tài khoản:');if(!(age>=5&&age<=120))return;priv={age};await D.set(D.ref(db,`users/${uid}/private`),priv)}
  if(!pub){if(!pending)return;pub={name:pending.name,avatar:pending.avatar};await D.set(D.ref(db,`users/${uid}/public`),pub)}
  me={uid,...pub,age:priv.age};lobby();
}

// ---------- sảnh chờ ----------
function profile(){
  $('me').textContent='';
  $('me').append(framed(me,Math.max(rating(me,'chess'),rating(me,'go')),104),el('b',me.name),
    el('div',online?`Cờ vua: ${tier(rating(me,'chess'))} (${rating(me,'chess')}) · Cờ vây: ${tier(rating(me,'go'))} (${rating(me,'go')})`:'Tài khoản lưu trên máy này (chưa nối server)'),
    el('div',badges(me).join('  ')));
}
const choice=()=>({kind:$('kind').value,size:+$('size').value,time:+$('time').value});
const label=c=>(c.kind==='chess'?'Cờ vua':`Cờ vây ${c.size}×${c.size}`)+(c.time?` · ${c.time/60} phút`:' · không giờ');
$('kind').onchange=()=>{$('size').hidden=$('kind').value!=='go'};
function lobby(){
  show('lobby');$('hidePics').checked=hidePics();profile();renderPlayers();renderRanks();
  if(!online){$('players').textContent='Cần cấu hình Firebase (xem README) để thấy người chơi online.';return}
  const{D,db}=fb;lobbyOffs.forEach(f=>f());lobbyOffs=[];
  const mine=D.ref(db,'status/'+me.uid);
  lobbyOffs.push(D.onValue(D.ref(db,'.info/connected'),s=>{if(s.val())D.onDisconnect(mine).remove().then(()=>publish('lobby'))}));
  publishRank();
  lobbyOffs.push(D.onValue(D.ref(db,'ranks'),s=>{ranks=s.val()||{};renderRanks()}));
  lobbyOffs.push(D.onValue(D.ref(db,'status'),s=>{players=s.val()||{};renderPlayers()}));
  lobbyOffs.push(D.onValue(D.ref(db,'invites/'+me.uid),s=>renderInvites(s.val()||{})));
}
const publish=state=>fb&&me?.uid&&fb.D.set(fb.D.ref(fb.db,'status/'+me.uid),{name:me.name,avatar:me.avatar||'',chess:rating(me,'chess'),go:rating(me,'go'),state});
function renderPlayers(){
  const box=$('players');box.textContent='';
  const list=Object.entries(players).filter(([u])=>u!==me.uid);
  if(!list.length)box.append(el('p','Chưa có ai khác đang online.'));
  for(const[uid,p]of list){
    const row=el('div','',{className:'row'}),b=el('button',p.state==='lobby'?'Mời đấu':'Đang chơi',{disabled:p.state!=='lobby'});
    b.onclick=()=>invite(uid,b);
    row.append(framed({...p,other:true},Math.max(p.chess,p.go),52),el('span',`🟢 ${p.name} · ♟ ${tier(p.chess)} · ⚫ ${tier(p.go)}`),b);box.append(row);
  }
}
let waiting=null;
function cancelInvite(){if(!waiting)return;waiting.off();fb.D.remove(waiting.ref);waiting=null;renderPlayers()}
async function invite(uid,button){
  cancelInvite();const{D,db}=fb,ref=D.ref(db,`invites/${uid}/${me.uid}`),c=choice();
  await D.onDisconnect(ref).remove();await D.set(ref,{name:me.name,...c});
  button.textContent='Đã mời…';button.disabled=true;
  const off=D.onValue(ref,s=>{const v=s.val();
    if(v?.gid){off();waiting=null;D.remove(ref);joinGame(v.gid)}
    else if(!v&&waiting){off();waiting=null;renderPlayers()}});
  waiting={ref,off};
}
function renderInvites(all){
  const box=$('invites');box.textContent='';
  for(const[from,v]of Object.entries(all)){
    if(v.gid||!v.name)continue;
    const ref=fb.D.ref(fb.db,`invites/${me.uid}/${from}`),row=el('div','',{className:'row'}),yes=el('button','Đấu'),no=el('button','Từ chối');
    yes.onclick=()=>accept(from,v,ref);no.onclick=()=>fb.D.remove(ref);
    row.append(el('span',`📨 ${v.name} mời chơi ${label(v)}`),yes,no);box.append(row);
  }
}
async function accept(from,v,ref){
  cancelInvite();const{D,db}=fb,g=D.push(D.ref(db,'games')),first=Math.random()<.5;
  const theirs=players[from]?.[v.kind]??START;
  await D.set(g,{p1:first?from:me.uid,p2:first?me.uid:from,kind:v.kind,size:v.size,time:v.time??600,r1:first?theirs:rating(me,v.kind),r2:first?rating(me,v.kind):theirs,n1:first?v.name:me.name,n2:first?me.name:v.name});
  await D.update(ref,{gid:g.key});joinGame(g.key);
}

// ---------- trận online ----------
async function joinGame(gid){
  const{D,db}=fb,at=p=>D.ref(db,`games/${gid}${p}`),info=(await D.get(at(''))).val();
  const side=info.p1===me.uid?1:2,foe=side===1?info.p2:info.p1,kind=info.kind;
  openGame(`${label(info)} · Đối thủ: ${info['n'+(3-side)]} (${tier(info['r'+(3-side)])})`);
  publish('playing');
  versus({...players[foe],name:info['n'+(3-side)],other:true},info['r'+(3-side)],kind);
  const here=at('/here/'+me.uid);D.onDisconnect(here).remove();D.set(here,true);
  room={chat:text=>D.push(at('/chat'),{by:me.uid,text,adult:me.age>=18})};
  let foeHere=false;
  startGame({kind,size:info.size,time:info.time,mode:'online',side,started:()=>foeHere,
    send:a=>D.push(at('/acts'),{by:me.uid,a}),
    onEnd:async result=>{
      const ref=D.ref(db,`users/${me.uid}/public/${kind}`);
      const t=await D.runTransaction(ref,v=>{v=v||{rating:START,games:0,wins:0};if(v.last===gid)return v;
        return{rating:elo(v.rating,info['r'+(3-side)],result),games:v.games+1,wins:v.wins+(result===1),last:gid}});
      const before=rating(me,kind);me[kind]=t.snapshot.val();publishRank();const d=me[kind].rating-before;
      $('title').textContent=`Hạng: ${tier(me[kind].rating)} · ${me[kind].rating} (${d>=0?'+':''}${d})`;
    }});
  offs.push(D.onChildAdded(at('/acts'),s=>{const v=s.val();act(v.a,v.by===me.uid?side:3-side)}));
  offs.push(D.onChildAdded(at('/chat'),s=>{const v=s.val();if(v.by!==me.uid&&(EMOJI.includes(v.text)||(me.age>=18&&v.adult)))addChat(info['n'+(3-side)],String(v.text))}));
  // đối thủ mất kết nối quá 60 giây thì mình thắng
  let seen=false,timer;
  offs.push(D.onValue(at('/here/'+foe),s=>{clearTimeout(timer);if(s.exists())seen=foeHere=true;else if(seen&&!isOver()){$('title').textContent='Đối thủ mất kết nối, chờ 60 giây…';timer=setTimeout(()=>act({t:'timeout'},3-side),60000)}}),()=>clearTimeout(timer),()=>D.remove(here));
  room.resign=()=>D.push(at('/acts'),{by:me.uid,a:{t:'resign'}});
}
function openGame(title){show('game');$('title').textContent=title;$('log').textContent='';$('form').hidden=me.age<18;$('ageNote').textContent=me.age<18?'Dưới 18 tuổi: chỉ chat bằng emoji.':'';$('versus').textContent=''}
function versus(foe,r,kind){$('versus').textContent='';$('versus').append(framed(me,rating(me,kind),48),el('b','VS'),framed(foe,r,48))}
$('vsAI').onclick=()=>{cancelInvite();const c=choice(),level=+$('level').value;openGame(`${label(c)} · Đấu với AI`);publish('playing');startGame({...c,mode:'ai',level})};
$('vsLocal').onclick=()=>{cancelInvite();const c=choice();openGame(`${label(c)} · 2 người 1 máy`);publish('playing');startGame({...c,mode:'local'})};
$('back').onclick=async()=>{
  if(room&&!isOver()){if(!confirm('Thoát bây giờ sẽ bị tính thua. Thoát?'))return;await room.resign();await new Promise(r=>setTimeout(r,800))}
  stopGame();offs.forEach(f=>f());offs=[];room=null;$('promo').hidden=true;lobby();
};

// ---------- chat ----------
function addChat(who,text){$('log').append(el('div',`${who}: ${text}`));$('log').scrollTop=1e9;while($('log').children.length>100)$('log').firstChild.remove()}
const REPLY={'👍':'🤝','😂':'😎','😎':'🔥','🔥':'😎','😭':'👏','😡':'🤝','🤔':'🤔','👏':'👍','💀':'😂','🤝':'🤝','🏳️':'👏','GG':'GG'};
let saidAt=0;
function say(text){if(Date.now()-saidAt<1500)return;saidAt=Date.now();addChat(me.name,text);if(room)room.chat(text);else setTimeout(()=>addChat('AI',REPLY[text]||'Tập trung đánh cờ nào 😎'),600)}
for(const e of EMOJI){const b=el('button',e,{type:'button'});b.onclick=()=>say(e);$('emojis').append(b)}
$('form').onsubmit=e=>{e.preventDefault();const t=$('msg').value.trim().slice(0,200);if(t&&me.age>=18){say(t);$('msg').value=''}};

// ---------- cài đặt ----------
let newAvatar;
$('openSettings').onclick=()=>{newAvatar=me.avatar;$('setPreview').src=okImage(me.avatar)?me.avatar:letter(me.name);$('setFile').value='';$('setPw').value='';$('setMsg').textContent='';$('setAcc').hidden=!online;$('settings').showModal()};
const fxLabel=()=>{$('fx').textContent='Hiệu ứng: '+(opt.fx?'BẬT':'TẮT');document.body.classList.toggle('plain',!opt.fx)};
$('fx').onclick=()=>{setFx(!opt.fx);fxLabel()};fxLabel();
// ---------- kho: aura, nhạc, bàn, nền, mũ ----------
let tab='track';
function renderShop(){
  for(const b of $('tabs').children)b.className=b.dataset.tab===tab?'on':'';
  const box=$('items');box.textContent='';
  const items={track:Object.entries(TRACKS).map(([k,t])=>[k,t.name,t.color,t.tag]),
    board:Object.entries(BOARDS).map(([k,[n,,d]])=>[k,n,'#'+d.toString(16).padStart(6,'0'),'BÀN']),scene:Object.entries(SCENES).map(([k,n])=>[k,n,{eclipse:'#ff2d55',rings:'#4be870',grid:'#35c8ff',black:'#555'}[k],'NỀN'])}[tab];
  for(const[k,name,color,tag]of items){const b=el('button','',{type:'button',className:'item'+(prefs[tab]===k?' on':'')});b.style.setProperty('--c',color);
    b.append(el('span','',{className:tab==='track'?'vinyl':'orb'}),el('b',name),el('small',tag));b.onclick=()=>{savePrefs({[tab]:k});renderShop()};box.append(b)}
  $('ownMusic').hidden=tab!=='track';
}
for(const b of $('tabs').children)b.onclick=()=>{tab=b.dataset.tab;renderShop()};
$('openShop').onclick=()=>{renderShop();$('shop').showModal()};
$('closeShop').onclick=()=>$('shop').close();
for(const id of['logoAuth','logoLobby'])$(id).innerHTML=logoSVG().replaceAll('id="lc"',`id="${id}c"`).replaceAll('url(#lc)',`url(#${id}c)`);
$('save').onclick=async()=>{
  try{
    me.avatar=newAvatar;
    if(online){await fb.D.update(fb.D.ref(fb.db,`users/${me.uid}/public`),{avatar:newAvatar||''});publish('lobby');publishRank();if($('setPw').value)await fb.A.updatePassword(fb.auth.currentUser,$('setPw').value)}
    else saveLocal();
    profile();$('settings').close();
  }catch(x){$('setMsg').textContent=x.code==='auth/requires-recent-login'?'Đăng xuất rồi đăng nhập lại để đổi mật khẩu':ERR[x.code]||x.message}
};
avatarInput($('setFile'),$('setPreview'),a=>newAvatar=a);
$('rankKind').onchange=renderRanks;
$('hidePics').onchange=()=>{try{localStorage.setItem('aura-hide',$('hidePics').checked?'1':'0')}catch{}profile();renderPlayers();renderRanks()};
const soundLabel=()=>{for(const b of[$('snd'),$('snd2')])b.textContent=sound.on?'🔊 Nhạc: BẬT':'🔇 Nhạc: TẮT';$('vol').value=sound.volume*100};
$('snd').onclick=$('snd2').onclick=()=>{setSound({on:!sound.on});soundLabel()};
$('vol').oninput=()=>setSound({volume:$('vol').value/100});
$('bgFile').onchange=()=>saveTrack('bg',$('bgFile').files[0]);
$('auraFile').onchange=()=>saveTrack('aura',$('auraFile').files[0]);
$('defaultMusic').onclick=()=>{saveTrack('bg',null);saveTrack('aura',null);$('bgFile').value=$('auraFile').value=''};
soundLabel();
$('close').onclick=()=>$('settings').close();
$('logout').onclick=async()=>{cancelInvite();lobbyOffs.forEach(f=>f());lobbyOffs=[];if(online){await fb.D.remove(fb.D.ref(fb.db,'status/'+me.uid));await fb.A.signOut(fb.auth)}else localStorage.removeItem('aura-session');location.reload()};
TIERS.forEach(t=>{const d=el('div','',{className:'tier'});d.append(framed({name:t[2]},t[0],72),el('small',`${t[2]} · từ ${t[0]}`));$('tiers').append(d)});

// ---------- khởi động ----------
avatarInput($('regFile'),$('regPreview'),a=>pickAvatar=a);
const url=config.apiKey&&!offline()?await findDatabase():null;
online=!!url;config={...config,databaseURL:url};
if(online){
  setRegister(false);show('auth');
  try{
    const V='https://www.gstatic.com/firebasejs/10.12.2/';
    const[{initializeApp},A,D]=await Promise.all(['app','auth','database'].map(n=>import(V+`firebase-${n}.js`)));
    const app=initializeApp(config),auth=A.getAuth(app);fb={A,auth,D,db:D.getDatabase(app)};
    await auth.authStateReady();if(auth.currentUser)await enter(auth.currentUser.uid);
  }catch(x){$('authMsg').textContent='Không kết nối được máy chủ: '+x.message}
  $('goOffline').hidden=false;
}else{
  // chuyển hồ sơ bản cũ (chưa có mật khẩu) sang danh sách tài khoản
  const legacy=read('aura-me');if(legacy?.name){me=legacy;saveLocal();localStorage.removeItem('aura-me')}
  const all=accounts();me=all[read('aura-session')];
  setRegister(!Object.keys(all).length);
  me?lobby():show('auth');
}
$('goOffline').onclick=()=>{sessionStorage.setItem('aura-offline','1');location.reload()};
if(config.apiKey&&!online&&!offline())$('authMsg').textContent=$('serverNote').textContent='Chưa thấy Realtime Database: hãy tạo database và dán link vào firebase-config.js';
