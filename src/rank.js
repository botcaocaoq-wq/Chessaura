export const TIERS=[[0,'🥉','Đồng'],[900,'🥈','Bạc'],[1100,'🥇','Vàng'],[1300,'💠','Bạch Kim'],[1500,'💎','Kim Cương'],[1700,'👑','Cao Thủ'],[1900,'🐉','Huyền Thoại']];
export const START=800;
export const tier=r=>{const t=[...TIERS].reverse().find(t=>r>=t[0]);return`${t[1]} ${t[2]}`};
export const elo=(mine,theirs,result)=>Math.max(100,Math.round(mine+32*(result-1/(1+10**((theirs-mine)/400))))); // result: 1 thắng, .5 hòa, 0 thua
export const badges=p=>{const w=(p.chess?.wins||0)+(p.go?.wins||0),g=(p.chess?.games||0)+(p.go?.games||0);
  return[[g>=1,'🎮 Trận đầu'],[w>=1,'⚔️ Thắng đầu tay'],[w>=10,'🔥 10 trận thắng'],[w>=50,'🌟 50 trận thắng'],[g>=100,'🏆 Lão làng'],[p.chess?.wins&&p.go?.wins,'☯️ Song toàn']].filter(b=>b[0]).map(b=>b[1])};
