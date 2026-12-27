const KEY='solop-v1';
const RULES={
  cong:[['Phát biểu xây dựng bài',1],['Làm bài tốt',2],['Giúp đỡ bạn bè',2],['Tham gia phong trào',3],['Đạt giải, thành tích',5]],
  vp:[['Đi học muộn',-2],['Không làm bài tập',-3],['Nói chuyện trong giờ',-2],['Sai đồng phục',-2],['Dùng điện thoại trong giờ',-5],['Nghỉ học không phép',-5],['Đánh nhau',-10]]
};
const DAYS=[2,3,4,5,6,7];
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const today=()=>new Date().toLocaleDateString('sv');
const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h};
const store=(s,k,v)=>{try{return v===undefined?s().getItem(k):s().setItem(k,v)}catch(e){return null}};
const local=()=>localStorage,session=()=>sessionStorage;

function norm(x){
  if(!Array.isArray(x.classes)||!Array.isArray(x.students))throw new Error('sai');
  x.att=x.att||{};x.duty=x.duty||{};
  x.classes.forEach(c=>c.id=+c.id);
  x.students.forEach(s=>{s.id=+s.id;s.cid=+s.cid;s.log=(s.log||[]).map(l=>({id:+l.id,r:String(l.r),p:+l.p||0,d:String(l.d)}))});
  x.notes=(x.notes||[]).map(n=>({id:+n.id,cid:+n.cid,t:String(n.t),d:String(n.d)}));
  return x;
}
// Học sinh xem dữ liệu đã công bố (data.js); giáo viên sửa bản lưu trên máy mình
function load(role){
  let mine=null;try{mine=JSON.parse(store(local,KEY))}catch(e){}
  const x=role==='hs'?(window.SHARED||mine):(mine||window.SHARED);
  return norm(JSON.parse(JSON.stringify(x||{classes:[{id:1,name:'9B1'}],students:[]})));
}
let db,ses=null,tab='home',pick;
const gv=()=>ses&&ses.role==='gv';
const save=()=>{if(gv())store(local,KEY,JSON.stringify(db))};
const cls=()=>db.classes.find(c=>c.id===ses.cid);
const list=()=>db.students.filter(s=>s.cid===ses.cid);
const get=id=>db.students.find(s=>s.id===+id);
const pts=s=>100+s.log.reduce((t,l)=>t+l.p,0);
const duty=()=>db.duty[ses.cid]||(db.duty[ses.cid]={});
const sign=p=>`<span class="${p>0?'plus':'minus'}">${p>0?'+':''}${p}</span>`;
const vn=d=>d.split('-').reverse().join('/');
const card=(title,small,body='')=>`<div class="card"><div class="name"><b>${esc(title)}</b><small>${esc(small)}</small></div>${body}</div>`;
let timer;
function toast(m){const t=$('toast');t.textContent=m;t.className='show';clearTimeout(timer);timer=setTimeout(()=>t.className='',2200)}

function setTheme(t){document.documentElement.dataset.theme=t;store(local,'solop-theme',t)}
setTheme(store(local,'solop-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
const themeBtn='<button data-theme-btn>🌓 Đổi sáng / tối</button>';

function loginView(role='hs',cid,name=''){
  const x=load(role);
  $('app').hidden=true;$('login').hidden=false;
  $('login').innerHTML=`<div class="box"><h1>Sổ lớp học</h1>
  <label>Chọn lớp<select id="lcls">${x.classes.map(c=>`<option value="${c.id}" ${c.id===+cid?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
  <div class="roles"><button data-role="hs" class="${role==='hs'?'on':''}">🎒 Học sinh</button><button data-role="gv" class="${role==='gv'?'on':''}">👩‍🏫 Giáo viên</button></div>
  <label>Họ và tên<input id="lname" value="${esc(name)}"></label>
  ${role==='gv'?'<label>Mật khẩu<input id="lpass" type="password"></label>':''}
  <button class="main" id="enter" data-r="${role}">Vào lớp</button>${themeBtn}</div>`;
}
function enter(role){
  const name=$('lname').value.trim(),cid=+$('lcls').value;
  if(!cid)return toast('Chưa có lớp nào được tạo');
  if(!name)return toast('Hãy nhập họ và tên');
  if(role==='gv'&&hash($('lpass').value)!==2631151549)return toast('Sai mật khẩu');
  ses={role,cid,name};store(session,'solop-ses',JSON.stringify(ses));open_();
}
function open_(){db=load(ses.role);if(!cls())return loginView();tab='home';$('login').hidden=true;$('app').hidden=false;render()}

function view(){
  const L=list(),att=db.att[today()]||{},D=duty(),now=new Date().getDay()+1;
  const names=d=>(D[d]||[]).map(get).filter(Boolean);
  if(tab==='home'){
    const logs=L.flatMap(s=>s.log),tile=(v,t)=>`<div class="tile"><b>${v}</b>${t}</div>`;
    return `<h2>Lớp ${esc(cls().name)}</h2><p>Giáo viên chủ nhiệm: ${esc(cls().gv||'chưa cập nhật')}</p>
    ${!gv()&&!window.SHARED?'<p class="minus">Giáo viên chưa công bố dữ liệu cho học sinh.</p>':''}
    <div class="grid">${tile(L.length,'Học sinh')+tile(L.filter(s=>att[s.id]).length,'Có mặt hôm nay')+tile(logs.filter(l=>l.p>0).length,'Lượt cộng điểm')+tile(logs.filter(l=>l.p<0).length,'Lượt vi phạm')}</div>
    <h3>Trực nhật hôm nay</h3><p>${names(now).map(s=>esc(s.name)).join(', ')||'Chưa phân công'}</p>
    <h3>Xếp hạng thi đua</h3>${[...L].sort((a,b)=>pts(b)-pts(a)).slice(0,5).map((s,i)=>card(`${i+1}. ${s.name}`,pts(s)+' điểm')).join('')||'<p>Chưa có học sinh.</p>'}`;
  }
  if(tab==='hs')return `<h2>Học sinh (${L.length})</h2>${gv()?'<div class="row"><input id="name" placeholder="Họ và tên học sinh"><button class="main" id="add">Thêm</button></div>':''}<div class="row"><input id="find" type="search" placeholder="Tìm học sinh"></div>${L.map(s=>card(s.name,[s.to&&'Tổ '+s.to,s.cv,pts(s)+' điểm thi đua'].filter(Boolean).join(', '),gv()?`<button class="plus" data-open="cong" data-id="${s.id}">Cộng điểm</button><button class="minus" data-open="vp" data-id="${s.id}">Vi phạm</button><button data-edit="${s.id}">Sửa</button><button data-del="${s.id}">Xóa</button>`:'')).join('')}`;
  if(tab==='tn')return `<h2>Lịch trực nhật</h2><div class="grid">${DAYS.map(d=>`<div class="tile ${d===now?'today':''}"><h3>Thứ ${d}</h3>${names(d).map(s=>`<div class="tag">${esc(s.name)}${gv()?`<button data-off="${s.id}" data-day="${d}" aria-label="Bỏ">✕</button>`:''}</div>`).join('')||'<p>Chưa phân công</p>'}${gv()?`<select data-duty="${d}" aria-label="Thêm người trực"><option value="">+ Thêm người</option>${L.filter(s=>!(D[d]||[]).includes(s.id)).map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>`:''}</div>`).join('')}</div>`;
  if(tab==='td'){
    const h=L.flatMap(s=>s.log.map(l=>({s,l}))).sort((a,b)=>b.l.id-a.l.id);
    return `<h2>Thi đua và vi phạm</h2>${h.map(({s,l})=>card(s.name,`${l.r}, ngày ${vn(l.d)}`,sign(l.p)+(gv()?`<button data-undo="${l.id}" data-id="${s.id}">Xóa</button>`:''))).join('')||'<p>Chưa có ghi nhận.</p>'}`;
  }
  if(tab==='dd')return `<h2>Điểm danh ${vn(today())}</h2>${L.map(s=>card(s.name,'',gv()?`<button class="${att[s.id]?'on':''}" data-att="${s.id}">${att[s.id]?'Có mặt':'Vắng'}</button>`:`<b>${att[s.id]?'Có mặt':'Chưa có mặt'}</b>`)).join('')||'<p>Chưa có học sinh.</p>'}`;
  if(tab==='gc')return `<h2>Ghi chú của lớp</h2>${gv()?'<textarea id="note" placeholder="Viết tự do: thông báo, dặn dò, việc cần làm..."></textarea><div class="row"><button class="main" id="addNote">Lưu ghi chú</button></div>':''}${db.notes.filter(n=>n.cid===ses.cid).reverse().map(n=>`<div class="card"><small>${vn(n.d)}</small><div class="text">${esc(n.t)}</div>${gv()?`<button data-editnote="${n.id}">Sửa</button><button data-delnote="${n.id}">Xóa</button>`:''}</div>`).join('')||'<p>Chưa có ghi chú.</p>'}`;
  return `<h2>Cài đặt lớp</h2><label>Tên lớp</label><div class="row"><input id="cname" value="${esc(cls().name)}"></div><label>Giáo viên chủ nhiệm</label><div class="row"><input id="cgv" value="${esc(cls().gv)}"></div><div class="row"><button class="main" id="info">Lưu thông tin</button><button class="minus" id="delcls">Xóa lớp này</button></div>
  <h3>Tạo lớp mới</h3><div class="row"><input id="newCls" placeholder="Ví dụ: 9B2"><button id="addCls">Tạo lớp</button></div>
  <h3>Cho học sinh xem</h3><p>Tải tệp data.js, chép đè tệp cũ rồi đưa trang lên mạng lại.</p><div class="row"><button class="main" id="pub">Tải data.js</button></div>
  <h3>Sao lưu</h3><div class="row"><button id="exp">Tải bản sao lưu</button></div><label>Khôi phục từ tệp <input type="file" id="imp" accept=".json"></label>`;
}
function render(){
  const tabs=[['home','🏠','Trang chủ'],['hs','👥','Học sinh'],['tn','🧹','Trực nhật'],['td','⭐','Thi đua'],['dd','✅','Điểm danh'],['gc','📝','Ghi chú']];
  if(gv())tabs.push(['cd','⚙️','Cài đặt']);
  $('side').innerHTML=`<h1>${esc(cls().name)}</h1><div>${gv()?'Giáo viên':'Học sinh'}: ${esc(ses.name)}</div><nav>${tabs.map(([k,i,t])=>`<button data-tab="${k}" class="${k===tab?'on':''}"><span>${i}</span>${t}</button>`).join('')}</nav>${themeBtn}<button id="out">Đổi lớp / Thoát</button>`;
  $('main').innerHTML=view();
}
function dialog(html){$('dlg').innerHTML=html+'<div class="row"><button id="close">Đóng</button></div>';$('dlg').showModal()}
function done(msg){$('dlg').close();save();render();if(msg)toast(msg)}
function give(r,p){pick.s.log.push({id:Date.now(),r,p,d:today()});done(`${pick.s.name}: ${p>0?'+':''}${p} điểm`)}
function sure(b){if(b.dataset.ok)return true;b.dataset.ok=1;b.textContent='Bấm lần nữa để xóa';return false}
function download(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text]));a.download=name;a.click()}

document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset,id=b.id,val=i=>$(i).value.trim();
  if('themeBtn' in d)return setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');
  if(d.role)return loginView(d.role,$('lcls').value,$('lname').value);
  if(id==='enter')return enter(d.r);
  if(id==='close')return $('dlg').close();
  if(id==='out'){ses=null;store(session,'solop-ses','null');return loginView()}
  if(d.tab){tab=d.tab;scrollTo(0,0);return render()}
  if(!gv())return;
  if(d.open){pick={s:get(d.id),type:d.open};return dialog(`<h3>${d.open==='cong'?'Cộng điểm':'Ghi vi phạm'}: ${esc(pick.s.name)}</h3><div class="row">${RULES[d.open].map(([r,p],i)=>`<button data-rule="${i}">${r} ${sign(p)}</button>`).join('')}</div><div class="row"><input id="why" placeholder="Lý do khác"><input id="num" type="number" min="1" max="100" value="1" aria-label="Số điểm"><button id="custom">Lưu</button></div>`)}
  if(d.rule)return give(...RULES[pick.type][d.rule]);
  if(id==='custom'){const p=Math.min(100,Math.abs(+val('num')));return val('why')&&p?give(val('why'),pick.type==='cong'?p:-p):toast('Nhập lý do và số điểm')}
  if(d.edit){const s=get(d.edit);pick={s};return dialog(`<h3>Sửa thông tin</h3><div class="row"><input id="en" value="${esc(s.name)}" placeholder="Họ và tên"><input id="eto" value="${esc(s.to)}" placeholder="Tổ"><input id="ecv" value="${esc(s.cv)}" placeholder="Chức vụ"><button class="main" id="saveSt">Lưu</button></div>`)}
  if(id==='saveSt'){if(!val('en'))return;Object.assign(pick.s,{name:val('en'),to:val('eto'),cv:val('ecv')});return done('Đã lưu')}
  if(id==='pub')return download('data.js','window.SHARED='+JSON.stringify(db)+';');
  if(id==='exp')return download(`solop-${today()}.json`,JSON.stringify(db));
  if(id==='add'){if(!val('name'))return;db.students.push({id:Date.now(),cid:ses.cid,name:val('name'),log:[]})}
  else if(d.del){if(!sure(b))return;db.students=db.students.filter(s=>s.id!==+d.del)}
  else if(d.undo){if(!sure(b))return;const s=get(d.id);s.log=s.log.filter(l=>l.id!==+d.undo)}
  else if(d.off)duty()[d.day]=duty()[d.day].filter(i=>i!==+d.off);
  else if(d.att){const t=db.att[today()]||(db.att[today()]={});t[d.att]=!t[d.att]}
  else if(id==='addNote'){if(!val('note'))return;db.notes.push({id:Date.now(),cid:ses.cid,t:val('note'),d:today()})}
  else if(d.editnote){pick=db.notes.find(n=>n.id===+d.editnote);return dialog(`<textarea id="etext">${esc(pick.t)}</textarea><div class="row"><button class="main" id="saveNote">Lưu</button></div>`)}
  else if(id==='saveNote'){if(!val('etext'))return;pick.t=val('etext');return done('Đã lưu')}
  else if(d.delnote){if(!sure(b))return;db.notes=db.notes.filter(n=>n.id!==+d.delnote)}
  else if(id==='info'){if(!val('cname'))return;Object.assign(cls(),{name:val('cname'),gv:val('cgv')});toast('Đã lưu')}
  else if(id==='addCls'){if(!val('newCls'))return;ses.cid=Date.now();db.classes.push({id:ses.cid,name:val('newCls')});store(session,'solop-ses',JSON.stringify(ses))}
  else if(id==='delcls'){if(!sure(b))return;db.students=db.students.filter(s=>s.cid!==ses.cid);db.notes=db.notes.filter(n=>n.cid!==ses.cid);delete db.duty[ses.cid];db.classes=db.classes.filter(c=>c.id!==ses.cid);if(!db.classes.length)db.classes.push({id:Date.now(),name:'9B1'});save();return loginView('gv')}
  else return;
  save();render();
});
document.addEventListener('input',e=>{
  if(e.target.id!=='find')return;
  const q=e.target.value.toLowerCase();
  document.querySelectorAll('.card').forEach(c=>c.hidden=!c.querySelector('.name b').textContent.toLowerCase().includes(q));
});
document.addEventListener('change',async e=>{
  const t=e.target;if(!gv())return;
  if(t.dataset.duty&&t.value){const d=t.dataset.duty;(duty()[d]||(duty()[d]=[])).push(+t.value);save();render()}
  if(t.id==='imp'){
    try{db=norm(JSON.parse(await t.files[0].text()));save();if(!cls())return loginView('gv');render();toast('Đã khôi phục')}
    catch(err){toast('Tệp không đúng định dạng')}
  }
});
document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const m={lname:'enter',lpass:'enter',name:'add',newCls:'addCls',why:'custom',num:'custom'}[e.target.id];if(m){e.preventDefault();$(m).click()}});
try{ses=JSON.parse(store(session,'solop-ses'))}catch(e){}
ses?open_():loginView();
