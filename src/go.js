// Luật cờ vây kiểu Trung Quốc: tính điểm vùng, komi 7.5, cấm tự sát, cấm lặp thế cờ (superko), thống nhất quân chết
export let N=9,A=81,NB;
export const KOMI=7.5; // dùng nội bộ cho AI
export function setSize(n){N=n;A=n*n;NB=[...Array(A)].map((_,i)=>{const r=i/n|0,c=i%n,a=[];if(r)a.push(i-n);if(r<n-1)a.push(i+n);if(c)a.push(i-1);if(c<n-1)a.push(i+1);return a})}
setSize(9);
export function group(b,s){const col=b[s],g=[s],seen=new Set([s]),lib=new Set();for(let k=0;k<g.length;k++)for(const n of NB[g[k]]){if(!b[n])lib.add(n);else if(b[n]===col&&!seen.has(n)){seen.add(n);g.push(n)}}return{g,lib}}
export const newGo=(n=9)=>{setSize(n);return{n,b:Array(A).fill(0),turn:1,passes:0,history:['0'.repeat(A)],caps:[0,0,0]}};
// move = -1 là bỏ lượt. Trả về {state, captured} hoặc null nếu sai luật
export function play(s,m){
  if(s.passes>=2)return null;
  if(m===-1)return{state:{...s,turn:3-s.turn,passes:s.passes+1},captured:[]};
  if(s.b[m])return null;
  const b=s.b.slice(),captured=[];b[m]=s.turn;
  for(const n of NB[m])if(b[n]===3-s.turn){const{g,lib}=group(b,n);if(!lib.size)for(const p of g){b[p]=0;captured.push(p)}}
  if(!group(b,m).lib.size)return null;
  const key=b.join('');if(s.history.includes(key))return null;
  const caps=s.caps.slice();caps[s.turn]+=captured.length;
  return{state:{...s,b,turn:3-s.turn,passes:0,history:[...s.history,key],caps},captured};
}
export function score(board,dead=[]){const b=board.slice();for(const i of dead)b[i]=0;const sc=[0,0,KOMI],seen=new Set();for(let i=0;i<A;i++){if(b[i]){sc[b[i]]++;continue}if(seen.has(i))continue;const q=[i],own=new Set();seen.add(i);for(let k=0;k<q.length;k++)for(const n of NB[q[k]]){if(b[n])own.add(b[n]);else if(!seen.has(n)){seen.add(n);q.push(n)}}if(own.size===1)sc[[...own][0]]+=q.length}return{black:sc[1],white:sc[2]}}
// tính điểm kiểu Nhật: đất (giao điểm trống bị vây) + tù binh + quân chết + komi 6.5
export function japanese(state,dead=[]){
  setSize(state.n);const b=state.b.slice(),cap=[0,state.caps[1],state.caps[2]];
  for(const i of dead){cap[3-b[i]]++;b[i]=0}
  const land=[0,0,0],seen=new Set();
  for(let i=0;i<A;i++){if(b[i]||seen.has(i))continue;const q=[i],own=new Set();seen.add(i);for(let k=0;k<q.length;k++)for(const n of NB[q[k]]){if(b[n])own.add(b[n]);else if(!seen.has(n)){seen.add(n);q.push(n)}}if(own.size===1)land[[...own][0]]+=q.length}
  return{bt:land[1],bc:cap[1],wt:land[2],wc:cap[2],black:land[1]+cap[1],white:land[2]+cap[2]+6.5};
}
// đoán quân chết bằng cách đánh thử nhiều ván (dùng khi đấu AI)
export function deadGuess(state,times=160){
  setSize(state.n);const own=new Array(A).fill(0);
  for(let t=0;t<times;t++){const b=state.b.slice();rollout(b,t%2+1,-1,-1,new Uint8Array(A));
    for(let i=0;i<A;i++){let c=b[i];if(!c){const s=new Set(NB[i].map(n=>b[n]));if(s.size===1)c=[...s][0]}own[i]+=c===1?1:c===2?-1:0}}
  return state.b.flatMap((c,i)=>c&&own[i]/times*(c===1?1:-1)<-.4?[i]:[]);
}

// ---- AI: MCTS + RAVE ----
function isEye(b,p,c){if(!NB[p].every(n=>b[n]===c))return false;const r=p/N|0,f=p%N;let bad=0,edge=0;for(const[dr,dc]of[[1,1],[1,-1],[-1,1],[-1,-1]]){const y=r+dr,x=f+dc;if(y<0||y>N-1||x<0||x>N-1)edge=1;else if(b[y*N+x]===3-c)bad++}return bad+edge<2}
function fastPlay(b,m,c,ko){ // sửa trực tiếp b; trả về điểm ko mới, hoặc -2 nếu sai luật
  if(b[m]||m===ko)return-2;b[m]=c;let cap=[];
  for(const n of NB[m])if(b[n]===3-c){const{g,lib}=group(b,n);if(!lib.size){for(const p of g)b[p]=0;cap=cap.concat(g)}}
  const me=group(b,m);if(!me.lib.size){b[m]=0;return-2}
  return cap.length===1&&me.g.length===1&&me.lib.size===1?cap[0]:-1;
}
function tactical(b,last,c){ // bắt quân hoặc cứu nhóm đang bị đánh hơi quanh nước vừa đi
  if(last<0)return-1;
  for(const p of[last,...NB[last]])if(b[p]){const{lib}=group(b,p);if(lib.size===1){const l=[...lib][0];if(b[p]!==c)return l;const t=b.slice();if(fastPlay(t,l,c,-1)!==-2&&group(t,l).lib.size>1)return l}}
  return-1;
}
function rollout(b,c,ko,last,amaf){
  let passes=0;
  for(let n=0;n<A*2&&passes<2;n++){
    let m=-1,k=-2;const t=tactical(b,last,c);
    if(t>=0&&Math.random()<.9){k=fastPlay(b,t,c,ko);if(k!==-2)m=t}
    if(m<0){const e=[];for(let i=0;i<A;i++)if(!b[i])e.push(i);
      while(e.length){const j=Math.random()*e.length|0,p=e[j];e[j]=e[e.length-1];e.pop();if(isEye(b,p,c))continue;
        const save=b.slice();k=fastPlay(b,p,c,ko);if(k===-2)continue;
        if(group(b,p).lib.size===1&&k<0&&Math.random()<.9){for(let i=0;i<A;i++)b[i]=save[i];continue}
        m=p;break}}
    if(m<0){passes++;ko=-1}else{passes=0;ko=k;if(amaf[m]===0)amaf[m]=c}
    last=m;c=3-c;
  }
  const s=score(b);return s.black>s.white?1:2;
}
// điểm ưu tiên cho một nước dựa trên hình thế (kiến thức cờ cơ bản)
function prior(b,i,c,last,opening){
  const r=i/N|0,f=i%N,line=Math.min(r,f,N-1-r,N-1-f);
  let v=line===0?.25:line===1?.4:line===2?.6:line===3?.58:.5,capture=0,save=0,threat=0,touch=0;
  for(const n of NB[i])if(b[n]){touch=1;const{g,lib}=group(b,n);
    if(b[n]!==c){if(lib.size===1)capture+=g.length;else if(lib.size===2)threat+=g.length}
    else if(lib.size===1)save+=g.length}
  const t=b.slice();if(fastPlay(t,i,c,-1)===-2)return 0;
  const me=group(t,i),self=me.lib.size===1&&!capture;
  if(capture)v=.85+Math.min(.1,capture*.02);
  else if(save&&me.lib.size>1)v=.82;
  else if(threat&&me.lib.size>1)v=Math.max(v,.66);
  if(self)v=me.g.length>1||save?.08:.2;
  let near=touch;if(!near)for(let y=Math.max(0,r-2);y<=Math.min(N-1,r+2)&&!near;y++)for(let x=Math.max(0,f-2);x<=Math.min(N-1,f+2);x++)if(b[y*N+x]&&Math.abs(y-r)+Math.abs(x-f)<=3){near=1;break}
  if(!near)v=opening&&(line===2||line===3)?.65:v*.6;
  if(last>=0&&Math.abs((last/N|0)-r)+Math.abs(last%N-f)<=2)v=Math.min(.95,v+.08);
  return v;
}
const node=()=>({n:0,w:0,rn:0,rw:0,kids:null});
export function bestMove(state,ms=3000){
  setSize(state.n);
  const legal=[];for(let i=0;i<A;i++)if(!isEye(state.b,i,state.turn)&&play({...state,passes:0},i))legal.push(i);
  if(!legal.length)return-1;
  if(state.passes===1){const s=score(state.b);if((state.turn===1)===(s.black>s.white))return-1}
  const root=node(),end=Date.now()+ms;
  while(Date.now()<end){
    const b=state.b.slice(),amaf=new Uint8Array(A),path=[root],moves=[];let c=state.turn,ko=-1,last=-1,cur=root;
    while(true){
      if(!cur.kids){if(cur!==root&&cur.n<4)break;cur.kids=new Map();const list=cur===root?legal:[...Array(A).keys()].filter(i=>!b[i]&&!isEye(b,i,c));
        const opening=b.reduce((s,x)=>s+(x?1:0),0)<N*2;
        for(const i of list){const k=node();k.rn=30;k.rw=30*prior(b,i,c,last,opening);cur.kids.set(i,k)}}
      let best=null,bm=-1,bv=-1e9;
      for(const[m,k]of cur.kids){const beta=k.rn/(k.rn+k.n+k.rn*k.n/1000+1e-9),v=(1-beta)*(k.n?k.w/k.n:.5)+beta*(k.rw/k.rn)+.15*Math.sqrt(Math.log(cur.n+1)/(k.n+1));if(v>bv){bv=v;best=k;bm=m}}
      if(!best)break;
      const nk=fastPlay(b,bm,c,ko);if(nk===-2){cur.kids.delete(bm);continue}
      ko=nk;last=bm;moves.push([bm,c]);path.push(best);cur=best;c=3-c;
    }
    const win=rollout(b,c,ko,last,amaf);
    for(let d=0;d<path.length;d++){const p=path[d];p.n++;const mover=d?moves[d-1][1]:3-state.turn;if(win===mover)p.w++;
      if(p.kids){const tp=d?3-moves[d-1][1]:state.turn;for(let j=d;j<moves.length;j++)if(moves[j][1]===tp){const k=p.kids.get(moves[j][0]);if(k){k.rn++;if(win===tp)k.rw++}}
        for(let i=0;i<A;i++)if(amaf[i]===tp){const k=p.kids.get(i);if(k){k.rn++;if(win===tp)k.rw++}}}}
  }
  let bm=-1,bn=-1,bk;for(const[m,k]of root.kids)if(k.n>bn){bn=k.n;bm=m;bk=k}
  return bk&&bk.w/bk.n<.03&&state.passes?-1:bm;
}
