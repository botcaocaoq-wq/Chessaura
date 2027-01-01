export const TIERS=[[0,'🥉','Đồng'],[900,'🥈','Bạc'],[1100,'🥇','Vàng'],[1300,'💠','Bạch Kim'],[1500,'💎','Kim Cương'],[1700,'👑','Cao Thủ'],[1900,'🐉','Huyền Thoại']];
export const START=800;
export const tierIndex=r=>TIERS.findLastIndex(t=>r>=t[0]);
// khung hạng tự vẽ: [màu sáng, màu đậm]
const COLORS=[['#f3b27a','#8a4a22'],['#f4f8fc','#8d99a6'],['#ffe873','#c98a00'],['#d8fbff','#4fa7b8'],['#e3b8ff','#7a3fd0'],['#ff9a9a','#b3122f'],['#8dffd0','#0b8f7a']];
export function frameSVG(i){
  const[a,b]=COLORS[i],g=`g${i}`,f=`url(#${g})`,both=d=>`<g fill="${f}" stroke="${b}" stroke-width="1.5">${d}<g transform="matrix(-1 0 0 1 120 0)">${d}</g></g>`;
  let s=`<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`;
  if(i>=2)s+=both('<path d="M27 40Q4 58 13 82Q20 98 44 104Q26 90 24 74Q16 66 27 40Z"/>');
  if(i>=3)s+=both('<path d="M22 44Q6 42 3 30Q16 34 28 36Z"/><path d="M18 62Q5 64 1 54Q12 55 20 53Z"/>');
  if(i>=5)s+=both('<path d="M30 30Q16 22 18 8Q26 20 40 23Z"/>');
  s+=`<circle cx="60" cy="64" r="39" fill="none" stroke="${b}" stroke-width="10"/><circle cx="60" cy="64" r="39" fill="none" stroke="${f}" stroke-width="7"/>`;
  s+=`<g fill="${f}" stroke="${b}" stroke-width="1.5"><path d="M46 98h28l-5 12H51Z"/><circle cx="60" cy="102" r="7"/>${i>=3?'<path d="M48 108L60 119L72 108Z"/>':''}`;
  if(i>=1)s+=`<path d="M42 27L38 ${i>=4?5:9}L51 17L60 2L69 17L82 ${i>=4?5:9}L78 27Q60 20 42 27Z"/>`;
  s+='</g>';
  if(i>=4)s+=`<path d="M60 14l6 7-6 8-6-8Z" fill="#fff" stroke="${b}"/>`;
  s+='<path d="M27 38l2.5 7.5L37 48l-7.5 2.5L27 58l-2.5-7.5L17 48l7.5-2.5Z" fill="#fff"/>';
  return`<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
}
export const tier=r=>{const t=[...TIERS].reverse().find(t=>r>=t[0]);return`${t[1]} ${t[2]}`};
export const elo=(mine,theirs,result)=>Math.max(100,Math.round(mine+32*(result-1/(1+10**((theirs-mine)/400))))); // result: 1 thắng, .5 hòa, 0 thua
export const badges=p=>{const w=(p.chess?.wins||0)+(p.go?.wins||0),g=(p.chess?.games||0)+(p.go?.games||0);
  return[[g>=1,'🎮 Trận đầu'],[w>=1,'⚔️ Thắng đầu tay'],[w>=10,'🔥 10 trận thắng'],[w>=50,'🌟 50 trận thắng'],[g>=100,'🏆 Lão làng'],[p.chess?.wins&&p.go?.wins,'☯️ Song toàn']].filter(b=>b[0]).map(b=>b[1])};
