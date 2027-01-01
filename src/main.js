import{opt,aura,THREE}from'./fx.js';
import{startGame,stopGame,act,isOver}from'./match.js';
import{tier,elo,badges,START,TIERS}from'./rank.js';
import{firebaseConfig}from'./firebase-config.js';
const $=id=>document.getElementById(id);
const AVATARS=['😎','🐯','🐉','🦊','🐼','🦁','🐸','🐧','🤖','👻','🥷','🧙','🐱','🐶','🦄','🐲'];
const EMOJI=['👍','😂','😎','🔥','😭','😡','🤔','👏','💀','🤝','🏳️','GG'];
const online=!!firebaseConfig.databaseURL;
let me=null,fb=null,room=null,offs=[],lobbyOffs=[],players={};

function show(id){for(const s of['auth','lobby','game'])$(s).hidden=s!==id}
const el=(tag,text,props={})=>Object.assign(document.createElement(tag),{textContent:text,...props});
const store={get:()=>{try{return JSON.parse(localStorage.getItem('aura-me'))}catch{return null}},set:v=>{try{localStorage.setItem('aura-me',JSON.stringify(v))}catch{}}};
const rating=(p,k)=>p?.[k]?.rating??START;

// ---------- đăng nhập / đăng ký ----------
let pickAvatar=AVATARS[0];
function avatarGrid(box,current,onPick){box.textContent='';for(const a of AVATARS){const b=el('button',a,{type:'button',className:a===current?'on':''});b.onclick=()=>{onPick(a);avatarGrid(box,a,onPick)};box.append(b)}}
const ERR={'auth/email-already-in-use':'Tên này đã có người dùng','auth/invalid-credential':'Sai tên hoặc mật khẩu','auth/weak-password':'Mật khẩu cần ít nhất 6 ký tự','auth/too-many-requests':'Thử lại sau ít phút','auth/operation-not-allowed':'Chủ web chưa bật đăng nhập Email/Password trong Firebase'};
function setRegister(reg){$('auth').dataset.reg=reg?1:'';$('regOnly').hidden=!reg;$('age').required=reg;$('authBtn').textContent=reg?'Tạo tài khoản':'Đăng nhập';$('switch').textContent=reg?'Đã có tài khoản? Đăng nhập':'Chưa có tài khoản? Đăng ký'}
$('switch').onclick=()=>setRegister(!$('auth').dataset.reg);
$('authForm').onsubmit=async e=>{
  e.preventDefault();$('authMsg').textContent='';
  const name=$('name').value.trim(),pw=$('pw').value,reg=!!$('auth').dataset.reg,age=+$('age').value;
  if(!/^[A-Za-z0-9_]{3,16}$/.test(name))return $('authMsg').textContent='Tên 3-16 ký tự: chữ không dấu, số, dấu _';
  if(!online){me={name,age,avatar:pickAvatar};store.set(me);return lobby()}
  const email=`${name.toLowerCase()}@chessaura.example.com`,{A,auth,D,db}=fb;
  try{
    if(reg){const{user}=await A.createUserWithEmailAndPassword(auth,email,pw);
      await D.set(D.ref(db,`users/${user.uid}/private`),{age});
      await D.set(D.ref(db,`users/${user.uid}/public`),{name,avatar:pickAvatar});}
    else await A.signInWithEmailAndPassword(auth,email,pw);
    await enter(auth.currentUser.uid);
  }catch(x){$('authMsg').textContent=ERR[x.code]||x.message}
};
async function enter(uid){
  const{D,db}=fb,get=async p=>(await D.get(D.ref(db,p))).val();
  const pub=await get(`users/${uid}/public`),priv=await get(`users/${uid}/private`);
  if(!pub||!priv)return; // đang đăng ký dở
  me={uid,...pub,age:priv.age};lobby();
}

// ---------- sảnh chờ ----------
function profile(){
  $('me').textContent='';
  $('me').append(el('span',me.avatar,{className:'big'}),el('b',me.name),
    el('div',online?`Cờ vua: ${tier(rating(me,'chess'))} (${rating(me,'chess')}) · Cờ vây: ${tier(rating(me,'go'))} (${rating(me,'go')})`:'Chế độ ngoại tuyến (chưa cấu hình Firebase)'),
    el('div',badges(me).join('  ')));
}
const choice=()=>({kind:$('kind').value,size:+$('size').value});
const label=c=>c.kind==='chess'?'Cờ vua':`Cờ vây ${c.size}×${c.size}`;
$('kind').onchange=()=>{$('size').hidden=$('kind').value!=='go'};
function lobby(){
  show('lobby');profile();renderPlayers();
  if(!online){$('players').textContent='Cần cấu hình Firebase (xem README) để thấy người chơi online.';return}
  const{D,db}=fb;lobbyOffs.forEach(f=>f());lobbyOffs=[];
  const mine=D.ref(db,'status/'+me.uid);
  lobbyOffs.push(D.onValue(D.ref(db,'.info/connected'),s=>{if(s.val())D.onDisconnect(mine).remove().then(()=>publish('lobby'))}));
  lobbyOffs.push(D.onValue(D.ref(db,'status'),s=>{players=s.val()||{};renderPlayers()}));
  lobbyOffs.push(D.onValue(D.ref(db,'invites/'+me.uid),s=>renderInvites(s.val()||{})));
}
const publish=state=>fb&&me?.uid&&fb.D.set(fb.D.ref(fb.db,'status/'+me.uid),{name:me.name,avatar:me.avatar,chess:rating(me,'chess'),go:rating(me,'go'),state});
function renderPlayers(){
  const box=$('players');box.textContent='';
  const list=Object.entries(players).filter(([u])=>u!==me.uid);
  if(!list.length)box.append(el('p','Chưa có ai khác đang online.'));
  for(const[uid,p]of list){
    const row=el('div','',{className:'row'}),b=el('button',p.state==='lobby'?'Mời đấu':'Đang chơi',{disabled:p.state!=='lobby'});
    b.onclick=()=>invite(uid,b);
    row.append(el('span',`🟢 ${p.avatar} ${p.name} · ♟ ${tier(p.chess)} · ⚫ ${tier(p.go)}`),b);box.append(row);
  }
}
let waiting=null;
function cancelInvite(){if(!waiting)return;waiting.off();fb.D.remove(waiting.ref);waiting=null;renderPlayers()}
async function invite(uid,button){
  cancelInvite();const{D,db}=fb,ref=D.ref(db,`invites/${uid}/${me.uid}`),c=choice();
  await D.onDisconnect(ref).remove();await D.set(ref,{name:me.name,avatar:me.avatar,...c});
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
    row.append(el('span',`📨 ${v.avatar} ${v.name} mời chơi ${label(v)}`),yes,no);box.append(row);
  }
}
async function accept(from,v,ref){
  cancelInvite();const{D,db}=fb,g=D.push(D.ref(db,'games')),first=Math.random()<.5;
  const theirs=players[from]?.[v.kind]??START;
  await D.set(g,{p1:first?from:me.uid,p2:first?me.uid:from,kind:v.kind,size:v.size,r1:first?theirs:rating(me,v.kind),r2:first?rating(me,v.kind):theirs,n1:first?v.name:me.name,n2:first?me.name:v.name});
  await D.update(ref,{gid:g.key});joinGame(g.key);
}

// ---------- trận online ----------
async function joinGame(gid){
  const{D,db}=fb,at=p=>D.ref(db,`games/${gid}${p}`),info=(await D.get(at(''))).val();
  const side=info.p1===me.uid?1:2,foe=side===1?info.p2:info.p1,kind=info.kind;
  openGame(`${label(info)} · Đối thủ: ${info['n'+(3-side)]} (${tier(info['r'+(3-side)])})`);
  publish('playing');
  const here=at('/here/'+me.uid);D.onDisconnect(here).remove();D.set(here,true);
  room={chat:text=>D.push(at('/chat'),{by:me.uid,text,adult:me.age>=18})};
  startGame({kind,size:info.size,mode:'online',side,
    send:a=>D.push(at('/acts'),{by:me.uid,a}),
    onEnd:async result=>{
      const ref=D.ref(db,`users/${me.uid}/public/${kind}`);
      const t=await D.runTransaction(ref,v=>{v=v||{rating:START,games:0,wins:0};if(v.last===gid)return v;
        return{rating:elo(v.rating,info['r'+(3-side)],result),games:v.games+1,wins:v.wins+(result===1),last:gid}});
      const before=rating(me,kind);me[kind]=t.snapshot.val();const d=me[kind].rating-before;
      $('title').textContent=`Hạng: ${tier(me[kind].rating)} · ${me[kind].rating} (${d>=0?'+':''}${d})`;
    }});
  offs.push(D.onChildAdded(at('/acts'),s=>{const v=s.val();act(v.a,v.by===me.uid?side:3-side)}));
  offs.push(D.onChildAdded(at('/chat'),s=>{const v=s.val();if(v.by!==me.uid&&(EMOJI.includes(v.text)||(me.age>=18&&v.adult)))addChat(info['n'+(3-side)],String(v.text))}));
  // đối thủ mất kết nối quá 60 giây thì mình thắng
  let seen=false,timer;
  offs.push(D.onValue(at('/here/'+foe),s=>{clearTimeout(timer);if(s.exists())seen=true;else if(seen&&!isOver()){$('title').textContent='Đối thủ mất kết nối, chờ 60 giây…';timer=setTimeout(()=>act({t:'timeout'},3-side),60000)}}),()=>clearTimeout(timer),()=>D.remove(here));
  room.resign=()=>D.push(at('/acts'),{by:me.uid,a:{t:'resign'}});
}
function openGame(title){show('game');$('title').textContent=title;$('log').textContent='';$('form').hidden=me.age<18;$('ageNote').textContent=me.age<18?'Dưới 18 tuổi: chỉ chat bằng emoji.':''}
$('vsAI').onclick=()=>{cancelInvite();const c=choice(),level=+$('level').value;openGame(`${label(c)} · Đấu với AI`);publish('playing');startGame({...c,mode:'ai',level})};
$('vsLocal').onclick=()=>{cancelInvite();const c=choice();openGame(`${label(c)} · 2 người 1 máy`);publish('playing');startGame({...c,mode:'local'})};
$('back').onclick=async()=>{
  if(room&&!isOver()){if(!confirm('Thoát bây giờ sẽ bị tính thua. Thoát?'))return;await room.resign();await new Promise(r=>setTimeout(r,800))}
  stopGame();offs.forEach(f=>f());offs=[];room=null;$('promo').hidden=true;lobby();
};

// ---------- chat ----------
function addChat(who,text){$('log').append(el('div',`${who}: ${text}`));$('log').scrollTop=1e9;if(opt.fx&&['🔥','💀','😎'].includes(text))aura(new THREE.Vector3(),text==='🔥'?0xff6a00:text==='💀'?0x9b3bff:0x35c8ff,text)}
const REPLY={'👍':'🤝','😂':'😎','😎':'🔥','🔥':'😎','😭':'👏','😡':'🤝','🤔':'🤔','👏':'👍','💀':'😂','🤝':'🤝','🏳️':'👏','GG':'GG'};
function say(text){addChat(me.name,text);if(room)room.chat(text);else setTimeout(()=>addChat('AI',REPLY[text]||'Tập trung đánh cờ nào 😎'),600)}
for(const e of EMOJI){const b=el('button',e,{type:'button'});b.onclick=()=>say(e);$('emojis').append(b)}
$('form').onsubmit=e=>{e.preventDefault();const t=$('msg').value.trim().slice(0,200);if(t&&me.age>=18){say(t);$('msg').value=''}};

// ---------- cài đặt ----------
let newAvatar;
$('openSettings').onclick=()=>{newAvatar=me.avatar;avatarGrid($('setAvatars'),newAvatar,a=>newAvatar=a);$('setPw').value='';$('setMsg').textContent='';$('setAcc').hidden=!online;$('settings').showModal()};
$('fx').onclick=()=>{opt.fx=!opt.fx;$('fx').textContent='Hiệu ứng: '+(opt.fx?'BẬT':'TẮT')};
$('save').onclick=async()=>{
  try{
    me.avatar=newAvatar;
    if(online){await fb.D.update(fb.D.ref(fb.db,`users/${me.uid}/public`),{avatar:newAvatar});publish('lobby');if($('setPw').value)await fb.A.updatePassword(fb.auth.currentUser,$('setPw').value)}
    else store.set(me);
    profile();$('settings').close();
  }catch(x){$('setMsg').textContent=x.code==='auth/requires-recent-login'?'Đăng xuất rồi đăng nhập lại để đổi mật khẩu':ERR[x.code]||x.message}
};
$('close').onclick=()=>$('settings').close();
$('logout').onclick=async()=>{cancelInvite();lobbyOffs.forEach(f=>f());lobbyOffs=[];if(online){await fb.D.remove(fb.D.ref(fb.db,'status/'+me.uid));await fb.A.signOut(fb.auth)}else store.set(null);location.reload()};
$('tiers').textContent=TIERS.map(t=>`${t[1]} ${t[2]} từ ${t[0]}`).join(' · ');

// ---------- khởi động ----------
avatarGrid($('avatars'),pickAvatar,a=>pickAvatar=a);
if(online){
  setRegister(false);show('auth');
  try{
    const V='https://www.gstatic.com/firebasejs/10.12.2/';
    const[{initializeApp},A,D]=await Promise.all(['app','auth','database'].map(n=>import(V+`firebase-${n}.js`)));
    const app=initializeApp(firebaseConfig),auth=A.getAuth(app);fb={A,auth,D,db:D.getDatabase(app)};
    await auth.authStateReady();if(auth.currentUser)await enter(auth.currentUser.uid);
  }catch(x){$('authMsg').textContent='Không kết nối được máy chủ: '+x.message}
}else{
  setRegister(true);$('pwRow').hidden=true;$('pw').required=false;$('switch').hidden=true;$('authBtn').textContent='Vào chơi';
  me=store.get();me?lobby():show('auth');
}
