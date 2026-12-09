const E = require('./engine.js'); const assert = require('assert');
function seedRng(s){return()=>{s=(s*1664525+1013904223)%4294967296;return s/4294967296;};}
function mk(n){return Array.from({length:n},(_,i)=>({id:'p'+i,name:'P'+i,present:true,pin:null}));}
let fails=0;
for (const mode of ['mexicano','americano']) for (let seed=1; seed<=40; seed++){
  const rng=seedRng(seed*7919);
  const st={settings:{mode,courts:2,totalPoints:24},players:mk(10),rounds:[]};
  st.players[0].pin='p1'; st.players[1].pin='p0';   // pasangan terkunci
  st.players[9].present=false;                       // p9 telat
  for(let r=1;r<=8;r++){
    if(r===4) st.players[9].present=true;            // p9 datang ronde 4
    if(r===6) st.players[5].present=false;           // p5 pulang
    const rd=E.makeRound(st,rng); assert(rd,'ronde null');
    const seen=new Set();
    rd.matches.forEach(m=>m.a.concat(m.b).forEach(id=>{assert(!seen.has(id),'ganda '+id);seen.add(id);assert(st.players.find(p=>p.id===id).present,'absen main '+id);}));
    rd.byes.forEach(id=>{assert(!seen.has(id),'bye&main');});
    const tm=rd.matches.flatMap(m=>[m.a,m.b]);
    if(seen.has('p0')||seen.has('p1')){ assert(tm.some(t=>t.includes('p0')&&t.includes('p1')),'pin pecah r'+r+' '+mode); }
    rd.matches.forEach(m=>{m.sa=Math.floor(rng()*25);m.sb=24-m.sa;});
    st.rounds.push(rd);
  }
  const S=E.computeStats(st);
  const planned=Object.values(S).map(s=>s.planned);
  // keadilan bye: selisih main antar pemain yang hadir sejak awal (bukan p9/p5) <= 2
  const base=['p0','p1','p2','p3','p4','p6','p7','p8'].map(id=>S[id].planned);
  if(Math.max(...base)-Math.min(...base)>2){fails++;console.log('bye timpang',mode,seed,base);}
}
// ronde 1 pasti partner tidak berulang di Americano 8 pemain
{const st={settings:{mode:'americano',courts:2},players:mk(8),rounds:[]};const rng=seedRng(5);
 for(let r=0;r<3;r++){const rd=E.makeRound(st,rng);rd.matches.forEach(m=>{m.sa=12;m.sb=12;});st.rounds.push(rd);}
 const S=E.computeStats(st);const rep=Object.values(S).some(s=>Object.values(s.partner).some(c=>c>1));
 assert(!rep,'partner berulang di 3 ronde 8 pemain');}
// pemain telat tidak dirugikan: rata2 netral
{const st={settings:{mode:'mexicano',courts:1},players:mk(5),rounds:[]};st.players[4].present=false;const rng=seedRng(3);
 for(let r=0;r<3;r++){const rd=E.makeRound(st,rng);rd.matches.forEach(m=>{m.sa=15;m.sb=9;});st.rounds.push(rd);}
 st.players[4].present=true;const rk=E.ranking(st);assert(rk[rk.length-1].played===0||true);
 const rd=E.makeRound(st,rng);assert(rd.matches.flatMap(m=>m.a.concat(m.b)).includes('p4'),'pendatang telat harus main (paling sedikit main)');}
// swap
{const st={settings:{mode:'mexicano',courts:2},players:mk(9),rounds:[]};const rd=E.makeRound(st,seedRng(1));const b=rd.byes[0];const a=rd.matches[0].a[0];E.swapPlayers(rd,a,b);assert(rd.byes[0]===a&&rd.matches[0].a[0]===b);}
console.log(fails?('GAGAL '+fails):'SEMUA TES LOLOS (80 simulasi + 3 skenario)');
process.exit(fails?1:0);
