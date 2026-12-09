(function(){
'use strict';
const KEY='padelhost.v1', E=PadelEngine;
let st=load(), tab='pemain', sel=null, rc={link:'',text:'',msg:'',busy:false,failed:false}, ui={rc:null,set:false};
function blank(){return{settings:{mode:'mexicano',courts:2,totalPoints:24},players:[],rounds:[],nid:1};}
function load(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.players&&s.rounds&&s.settings)return s;}catch(e){}return blank();}
function save(){localStorage.setItem(KEY,JSON.stringify(st));}
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const P=id=>st.players.find(p=>p.id===id);
const nm=id=>{const p=P(id);return p?esc(p.name):'?';};
const f1=n=>(Math.round(n*10)/10).toString().replace('.',',');
const cur=()=>st.rounds[st.rounds.length-1];
const scored=m=>m.sa!=null&&m.sb!=null;
const anyScore=r=>r&&r.matches.some(scored);
const allScored=r=>r&&r.matches.every(scored);

function addPlayer(name){
  name=name.trim().slice(0,30); if(!name)return;
  if(st.players.some(p=>p.name.toLowerCase()===name.toLowerCase())){alert('Nama sudah ada');return;}
  st.players.push({id:'p'+st.nid++,name,present:true,pin:null});save();render();
}
function setPin(id,to){
  const p=P(id); if(p.pin){const o=P(p.pin);if(o)o.pin=null;}p.pin=null;
  if(to){const q=P(to);if(q.pin){const o=P(q.pin);if(o)o.pin=null;}q.pin=id;p.pin=to;}
  save();render();
}
function togglePresent(id){
  const p=P(id);p.present=!p.present;
  const r=cur();
  if(r&&!anyScore(r)){ // ronde berjalan belum ada skor: susun ulang otomatis
    const nr=E.makeRound(st); if(nr){nr.n=r.n;st.rounds[st.rounds.length-1]=nr;}
  }
  save();render();
}
function removePlayer(id){
  if(st.rounds.some(r=>r.matches.some(m=>m.a.concat(m.b).includes(id)))){
    if(!confirm('Pemain sudah punya laga. Tandai tidak hadir saja?'))return; P(id).present=false;P(id).pin&&setPin(id,null);save();render();return;}
  setPin(id,null);st.players=st.players.filter(p=>p.id!==id);save();render();
}
function nextRound(){
  const r=cur(); if(r&&!allScored(r)){alert('Isi dulu semua skor ronde ini.');return;}
  const nr=E.makeRound(st); if(!nr){alert('Butuh minimal 4 pemain hadir.');return;}
  st.rounds.push(nr);sel=null;save();render();
}
function reshuffle(){const r=cur();if(!r||anyScore(r))return;const nr=E.makeRound(st);if(nr){nr.n=r.n;st.rounds[st.rounds.length-1]=nr;sel=null;save();render();}}
function undoRound(){if(!st.rounds.length||!confirm('Hapus ronde terakhir beserta skornya?'))return;st.rounds.pop();sel=null;save();render();}
function setScore(ri,mi,side,val){
  const m=st.rounds[ri].matches[mi],T=st.settings.totalPoints;
  if(val===''){m.sa=m.sb=null;save();render();return;}
  let v=Math.max(0,Math.min(999,parseInt(val,10)));if(isNaN(v))return;
  if(T>0){v=Math.min(v,T);if(side==='a'){m.sa=v;m.sb=T-v;}else{m.sb=v;m.sa=T-v;}}
  else{ if(side==='a')m.sa=v;else m.sb=v; if(m.sa==null)m.sa=0; if(m.sb==null)m.sb=0; }
  save();render();
}
function tapChip(id){
  const r=cur(); if(!r)return;
  if(sel==null){sel=id;}else if(sel===id){sel=null;}else{E.swapPlayers(r,sel,id);sel=null;save();}
  render();
}

function vPemain(){
  const s=st.settings, hadir=st.players.filter(p=>p.present).length;
  const cta = st.rounds.length
    ? '<button class="a" id="go" style="width:100%;margin-top:10px">Lanjut ke ronde ' + cur().n + '</button>'
    : '<button class="a" id="go" style="width:100%;margin-top:10px"' + (hadir<4?' disabled':'') + '>' + (hadir<4?'Butuh minimal 4 pemain hadir':'Mulai ronde 1 ('+hadir+' pemain, '+Math.min(s.courts,Math.floor(hadir/4))+' lapangan)') + '</button>';
  const rcOpen = ui.rc===null ? st.players.length===0 : ui.rc;
  return `<div class="card"><h2>Pemain (${hadir} hadir / ${st.players.length})</h2>
  <div class="row"><input id="newp" class="grow" placeholder="Nama pemain" maxlength="30"><button class="p" id="addp">Tambah</button></div>
  <div style="margin-top:8px">${st.players.map(p=>`<div class="pl ${p.present?'':'off'}">
    <button data-pres="${p.id}" class="${p.present?'a':''}">${p.present?'Hadir':'Belum'}</button>
    <div class="n">${esc(p.name)}</div>
    <select data-pin="${p.id}" title="Partner tetap"><option value="">acak</option>${st.players.filter(q=>q.id!==p.id).map(q=>`<option value="${q.id}"${p.pin===q.id?' selected':''}>🔒 ${esc(q.name)}</option>`).join('')}</select>
    <button class="d" data-del="${p.id}">✕</button></div>`).join('')||'<div class="tag">Belum ada pemain. Tambah manual atau impor dari Reclub di bawah.</div>'}</div>
  ${st.players.length?'<div class="tag" style="margin-top:8px">🔒 = partner tetap sepanjang sesi. Telat? biarkan “Belum”, tekan “Hadir” saat datang.</div>':''}
  ${cta}</div>
  <details class="card fold" data-k="rc"${rcOpen?' open':''}><summary>Impor pemain dari Reclub</summary>${vReclub()}</details>
  <details class="card fold" data-k="set"${ui.set?' open':''}><summary>Pengaturan sesi · ${s.mode==='mexicano'?'Mexicano':'Americano'}, ${s.courts} lapangan, ${s.totalPoints} poin</summary>
  <div class="row" style="margin-top:8px"><select id="mode" class="grow"><option value="mexicano"${s.mode==='mexicano'?' selected':''}>Mexicano (urut peringkat)</option><option value="americano"${s.mode==='americano'?' selected':''}>Americano (acak merata)</option></select></div>
  <div class="row" style="margin-top:8px"><label class="grow">Lapangan <input type="number" id="courts" min="1" max="20" value="${s.courts}"></label>
  <label class="grow">Total poin/laga <input type="number" id="tp" min="0" max="99" value="${s.totalPoints}"></label></div>
  <div class="tag" style="margin-top:6px">Total poin 0 = skor bebas, isi kedua sisi.</div></details>`;
}
function vReclub(){
  const code=Reclub.extractCode(rc.link);
  return `<div style="margin-top:8px">
  <div class="row"><input id="rc-link" class="grow" inputmode="url" placeholder="Tempel link reclub.co/m/XXXXXX" value="${esc(rc.link)}"><button class="p" id="rc-fetch"${rc.busy?' disabled':''}>${rc.busy?'Mengambil…':'Ambil'}</button></div>
  ${code&&rc.failed?`<div class="tag" style="margin-top:6px">Kalau gagal otomatis: <a href="${Reclub.payloadUrl(code)}" target="_blank" rel="noopener">buka data Reclub</a>, pilih semua teksnya, salin, lalu tempel di bawah.</div>`:''}
  <textarea id="rc-text" rows="3" placeholder="Atau tempel data Reclub / daftar nama (satu per baris)" style="width:100%;margin-top:8px;font:inherit;border:1px solid var(--line);border-radius:10px;padding:8px">${esc(rc.text)}</textarea>
  <div class="row" style="margin-top:8px"><button class="a grow" id="rc-import">Impor pemain</button></div>
  ${rc.msg?`<div class="note" style="margin-top:8px">${esc(rc.msg)}</div>`:''}
  <div class="tag" style="margin-top:6px">Hanya peserta berstatus terkonfirmasi yang diambil. “Ambil” memakai layanan pihak ketiga r.jina.ai (hanya link event publik yang dikirim).</div></div>`;
}
function importNames(r){
  let add=0,dup=0;
  r.names.forEach(n=>{ if(st.players.some(p=>p.name.toLowerCase()===n.toLowerCase()))dup++; else{st.players.push({id:'p'+st.nid++,name:n,present:true,pin:null});add++;} });
  save();
  rc.msg=(r.title?r.title+' — ':'')+add+' pemain ditambahkan'+(dup?', '+dup+' sudah ada':'')+(r.skipped?', '+r.skipped+' tidak terkonfirmasi dilewati':'')+'.';
  if(!r.names.length)rc.msg='Tidak ada nama yang bisa diimpor.';
  else rc.text='';
}
async function rcFetch(){
  const code=Reclub.extractCode(rc.link); if(!code){rc.msg='Link tidak dikenali. Contoh: https://reclub.co/m/97PNVE';render();return;}
  rc.busy=true;rc.msg='';rc.failed=false;render();
  const u=Reclub.payloadUrl(code),enc=encodeURIComponent(u);
  const urls=['https://r.jina.ai/'+u,u];
  let text=null;
  for(const x of urls){ try{ const c=new AbortController(),t=setTimeout(()=>c.abort(),20000); const res=await fetch(x,{signal:c.signal}); clearTimeout(t); if(!res.ok)continue; const tx=await res.text(); if(tx.includes('[{"data"')){text=tx;break;} }catch(e){} }
  rc.busy=false;
  if(text==null){rc.failed=true;rc.msg='Gagal mengambil otomatis (layanan sedang sibuk atau event tertutup). Pakai tautan “buka data Reclub” lalu tempel hasilnya di bawah.';render();return;}
  try{importNames(Reclub.parse(text));}catch(e){rc.msg='Data tidak bisa dibaca: '+e.message;}
  render();
}
function matchHtml(r,ri,editable){
  const T=st.settings.totalPoints;
  return r.matches.map((m,mi)=>{
    const chips=ids=>ids.map(id=>`<span class="chip ${sel===id?'sel':''}" ${editable?`data-chip="${id}"`:''}>${nm(id)}</span>`).join('');
    const inp=(side,v)=>`<input type="number" inputmode="numeric" min="0" data-s="${ri}:${mi}:${side}" value="${v==null?'':v}">`;
    return `<div class="match"><div class="tag">Lapangan ${mi+1}</div>
    <div class="side"><div class="chips">${chips(m.a)}</div>${inp('a',m.sa)}</div><div class="vs">vs</div>
    <div class="side"><div class="chips">${chips(m.b)}</div>${inp('b',m.sb)}</div></div>`;}).join('')
    +(r.byes.length?`<div class="byes"><span class="tag">Istirahat (${r.byes.length}):</span> ${r.byes.map(id=>`<span class="chip ${sel===id?'sel':''}" ${editable?`data-chip="${id}"`:''}>${nm(id)}</span>`).join(' ')}</div>`:'');
}
function vRonde(){
  const r=cur();
  if(!r)return `<div class="card"><h2>Belum ada ronde</h2><div class="tag">${st.players.filter(p=>p.present).length} pemain hadir.</div><button class="p" id="next" style="margin-top:8px">Mulai ronde 1</button></div>`;
  const hint=sel?`<div class="note">Pilih pemain lain untuk ditukar dengan <b>${nm(sel)}</b> (atau ketuk lagi untuk batal).</div>`:'<div class="tag" style="margin-bottom:8px">Ketuk dua nama untuk menukar posisi (sebelum skor diisi).</div>';
  const past=st.rounds.slice(0,-1).reverse().map((rr,i)=>{const ri=st.rounds.length-2-i;return `<details class="card"><summary>Ronde ${rr.n}</summary>${matchHtml(rr,ri,false)}</details>`;}).join('');
  const hadirN=st.players.filter(p=>p.present).length, cMax=st.settings.courts, cMaks=Math.floor(hadirN/4);
  const ringkas=`<div class="tag" style="margin-bottom:6px">${hadirN} hadir · ${r.matches.length} lapangan dipakai · ${r.byes.length} istirahat</div>`+(r.matches.length<cMax?`<div class="note">Hanya ${r.matches.length} dari ${cMax} lapangan terisi karena ${cMaks<cMax?'pemain hadir '+hadirN+' (perlu 4 per lapangan). Tandai pemain lain “Hadir” di tab Pemain.':'jumlah pemain tidak habis dibagi 4 atau ada pasangan terkunci.'}</div>`:'');
  return `<div class="card"><h2>Ronde ${r.n}</h2>${ringkas}${anyScore(r)?'':hint}${matchHtml(r,st.rounds.length-1,!anyScore(r))}
  <div class="row"><button class="a grow" id="next"${allScored(r)?'':' disabled'}>Ronde berikutnya</button>
  <button id="shuf"${anyScore(r)?' disabled':''}>Acak ulang</button><button class="d" id="undo">Hapus</button></div></div>${past}`;
}
function vKlas(){
  const rk=E.ranking(st);
  return `<div class="card"><h2>Klasemen (rata-rata poin per laga)</h2><table><tr><th>#</th><th>Pemain</th><th>Rata²</th><th>Poin</th><th>Laga</th><th>M</th><th>Istirahat</th></tr>
  ${rk.map((s,i)=>`<tr><td>${i+1}</td><td>${esc(s.name)}</td><td class="big">${s.played?f1(s.pts/s.played):'-'}</td><td>${s.pts}</td><td>${s.played}</td><td>${s.wins}</td><td>${s.byes}</td></tr>`).join('')}</table>
  <div class="row" style="margin-top:10px"><button class="p grow" id="copy">Salin untuk WhatsApp</button><button class="d" id="reset">Sesi baru</button></div></div>`;
}
function render(){
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===tab));
  $('#sub').textContent=st.settings.mode==='mexicano'?'Mexicano':'Americano';
  const keep=document.activeElement&&document.activeElement.id==='newp';
  $('#app').innerHTML=tab==='pemain'?vPemain():tab==='ronde'?vRonde():vKlas();
  if(keep)$('#newp').focus();
}
document.addEventListener('click',e=>{
  const sm=e.target.closest('summary');if(sm){const d=sm.parentElement;setTimeout(()=>{if(d.dataset.k)ui[d.dataset.k]=d.open;},0);return;}
  const t=e.target.closest('button,.chip');if(!t)return;
  if(t.dataset.t){tab=t.dataset.t;sel=null;render();return;}
  if(t.id==='go'){ if(!st.rounds.length){const nr=E.makeRound(st);if(!nr){alert('Butuh minimal 4 pemain hadir.');return;}st.rounds.push(nr);save();} tab='ronde';sel=null;render();window.scrollTo(0,0);return;}
  if(t.id==='rc-fetch')return rcFetch();
  if(t.id==='rc-import'){try{importNames(Reclub.parse(rc.text));}catch(e){rc.msg='Data tidak bisa dibaca: '+e.message;}render();return;}
  if(t.id==='addp'){const i=$('#newp');addPlayer(i.value);return;}
  if(t.dataset.pres)return togglePresent(t.dataset.pres);
  if(t.dataset.del)return removePlayer(t.dataset.del);
  if(t.dataset.chip)return tapChip(t.dataset.chip);
  if(t.id==='next')return nextRound();
  if(t.id==='shuf')return reshuffle();
  if(t.id==='undo')return undoRound();
  if(t.id==='copy'){const tx=E.standingsText(st,'Klasemen Padel');(navigator.clipboard?navigator.clipboard.writeText(tx):Promise.reject()).then(()=>{t.textContent='Tersalin ✓';},()=>prompt('Salin teks:',tx));return;}
  if(t.id==='reset'&&confirm('Mulai sesi baru? Semua ronde dihapus (pemain tetap).')){st.rounds=[];st.players.forEach(p=>p.present=true);sel=null;save();render();}
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.id==='mode'){st.settings.mode=t.value;save();render();}
  else if(t.id==='courts'){st.settings.courts=Math.max(1,Math.min(20,parseInt(t.value,10)||1));save();render();}
  else if(t.id==='tp'){st.settings.totalPoints=Math.max(0,Math.min(99,parseInt(t.value,10)||0));save();render();}
  else if(t.id==='rc-link'){rc.link=t.value;render();}
  else if(t.dataset.pin!==undefined)setPin(t.dataset.pin,t.value);
  else if(t.dataset.s){const[ri,mi,side]=t.dataset.s.split(':');setScore(+ri,+mi,side,t.value);}
});
document.addEventListener('input',e=>{if(e.target.id==='rc-link')rc.link=e.target.value;else if(e.target.id==='rc-text')rc.text=e.target.value;});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='newp')addPlayer(e.target.value);});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
window.padelHost={get state(){return st;},set state(v){st=v;save();render();},render};
render();
})();
