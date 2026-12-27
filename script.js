const KEY='solop-v1';
const RULES={
  cong:[['Phát biểu xây dựng bài',1],['Làm bài tốt',2],['Giúp đỡ bạn bè',2],['Tham gia phong trào',3],['Đạt giải, thành tích',5]],
  vp:[['Đi học muộn',-2],['Không làm bài tập',-3],['Nói chuyện trong giờ',-2],['Sai đồng phục',-2],['Dùng điện thoại trong giờ',-5],['Nghỉ học không phép',-5],['Đánh nhau',-10]]
};
const DAYS=[2,3,4,5,6,7];
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const today=()=>new Date().toLocaleDateString('sv');
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const DEV='4c87f7c01570dbbb419941b6eb0bbbc0cc1175d73f992b3a805a7cfe35eeb9b2';
const SEC=[['lop','Trực nhật lớp'],['chuyen','Trực nhật chuyên']];
const store=(s,k,v)=>{try{return v===undefined?s().getItem(k):s().setItem(k,v)}catch(e){return null}};
const local=()=>localStorage,session=()=>sessionStorage;

function norm(x){
  if(!Array.isArray(x.classes)||!Array.isArray(x.students))throw new Error('sai');
  x.att=x.att||{};x.duty=x.duty||{};
  x.classes.forEach(c=>c.id=+c.id);
  x.students.forEach(s=>{s.id=+s.id;s.cid=+s.cid;s.log=(s.log||[]).map(l=>({id:+l.id,r:String(l.r),p:+l.p||0,d:String(l.d)}))});
  x.notes=(x.notes||[]).map(n=>({id:+n.id,cid:+n.cid,t:String(n.t),d:String(n.d)}));
  x.teachers=(x.teachers||[]).map(t=>({id:+t.id,name:String(t.name),pw:String(t.pw||''),cids:(t.cids||[]).map(Number)}));
  x.tasks=x.tasks||{};
  Object.values(x.duty).forEach(d=>DAYS.forEach(n=>{if(Array.isArray(d[n])){d.lop=d.lop||{};d.lop[n]=d[n].map(s=>({s,t:0}));delete d[n]}}));
  return x;
}
function load(role){
  let mine=null;try{mine=JSON.parse(store(local,KEY))}catch(e){}
  const copy=x=>x&&norm(JSON.parse(JSON.stringify(x)));
  const a=copy(mine),b=copy(window.SHARED);
  const x=(role==='hs'?b||a:a||b)||norm({classes:[{id:1,name:'9B1'}],students:[]});
  // Lớp và mật khẩu: lấy bản được Develop sửa gần nhất
  if(a&&b){const n=(b.at||0)>(a.at||0)?b:a;x.classes=n.classes;x.teachers=n.teachers;x.at=n.at}
  return x;
}
let db,ses=null,tab='home',pick;
const gv=()=>ses&&ses.role!=='hs';
const save=()=>{if(gv())store(local,KEY,JSON.stringify(db))};
const cls=()=>db.classes.find(c=>c.id===ses.cid);
const list=()=>db.students.filter(s=>s.cid===ses.cid);
const get=id=>db.students.find(s=>s.id===+id);
const pts=s=>100+s.log.reduce((t,l)=>t+l.p,0);
const sec=k=>{const d=db.duty[ses.cid]||(db.duty[ses.cid]={});return d[k]||(d[k]={})};
const tasks=k=>{const t=db.tasks[ses.cid]||(db.tasks[ses.cid]={});return t[k]||(t[k]=[])};
const sign=p=>`<span class="${p>0?'plus':'minus'}">${p>0?'+':''}${p}</span>`;
const vn=d=>d.split('-').reverse().join('/');
const card=(title,small,body='')=>`<div class="card"><div class="name"><b>${esc(title)}</b><small>${esc(small)}</small></div>${body}</div>`;
let timer;
function toast(m){const t=$('toast');t.textContent=m;t.className='show';clearTimeout(timer);timer=setTimeout(()=>t.className='',2200)}

function setTheme(t){document.documentElement.dataset.theme=t;store(local,'solop-theme',t)}
setTheme(store(local,'solop-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
const themeBtn='<button data-theme-btn>🌓 Đổi sáng / tối</button>';

function loginView(role='hs',cid){
  const x=load(role),dev=role==='dev';
  $('app').hidden=true;$('login').hidden=false;
  $('login').innerHTML=`<div class="box"><h1>Sổ lớp học</h1>
  <button data-role="dev" class="${dev?'on':''}">🛠️ Develop</button>
  ${dev?'':`<label>Chọn lớp<select id="lcls">${x.classes.map(c=>`<option value="${c.id}" ${c.id===+cid?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>`}
  <div class="roles"><button data-role="gv" class="${role==='gv'?'on':''}">👩‍🏫 Giáo viên</button><button data-role="hs" class="${role==='hs'?'on':''}">🎒 Học sinh</button></div>
  <label>Mật khẩu<input id="lpass" type="password"></label>
  <button class="main" id="enter" data-r="${role}">Vào</button>${themeBtn}</div>`;
}
async function enter(role){
  const pw=$('lpass').value;
  if(role==='dev')return await sha(pw)===DEV?start({role}):toast('Sai mật khẩu');
  const x=load(role),cid=+$('lcls').value,c=x.classes.find(c=>c.id===cid);
  if(!c)return toast('Chưa có lớp nào');
  if(role==='hs'){
    if(!c.hs)return toast('Lớp chưa được cấp mật khẩu');
    return await sha(cid+':'+pw)===c.hs?start({role,cid}):toast('Sai mật khẩu');
  }
  const mine=x.teachers.filter(t=>t.cids.includes(cid));
  for(const t of mine)if(await sha(t.id+':'+pw)===t.pw)return start({role,cid,name:t.name});
  toast(mine.length?'Sai mật khẩu':'Lớp chưa có giáo viên');
}
function start(v){ses=v;store(session,'solop-ses2',JSON.stringify(v));open_()}
function open_(){
  db=load(ses.role);
  if(ses.role==='dev'&&!ses.cid)return devView();
  if(!cls())return loginView();
  tab='home';$('login').hidden=true;$('app').hidden=false;render();
}
const tools=()=>`<h3>Dữ liệu</h3><p>Tải data.js, chép đè tệp cũ rồi đẩy lên GitHub để mọi người thấy thay đổi.</p><div class="row"><button class="main" id="pub">Tải data.js</button><button id="exp">Tải bản sao lưu</button></div><label>Khôi phục từ tệp <input type="file" id="imp" accept=".json"></label>`;
function devView(){
  $('app').hidden=true;$('login').hidden=false;
  $('login').innerHTML=`<div class="box wide"><h1>Develop</h1><h3>Lớp học</h3>${db.classes.map(c=>`<div class="row" data-box="${c.id}"><input class="n" value="${esc(c.name)}" aria-label="Tên lớp"><input class="p" placeholder="${c.hs?'Mật khẩu học sinh mới':'Đặt mật khẩu học sinh'}"><button class="main" data-savec="${c.id}">Lưu</button><button data-go="${c.id}">Vào lớp</button><button class="minus" data-delc="${c.id}">Xóa</button></div>`).join('')}
  <div class="row"><input id="newCls" placeholder="Tên lớp mới"><button id="addCls">Tạo lớp</button></div>
  <h3>Giáo viên</h3>${db.teachers.map(t=>`<div class="card" data-box="${t.id}"><input class="n" value="${esc(t.name)}" aria-label="Tên giáo viên"><input class="p" placeholder="${t.pw?'Mật khẩu mới':'Đặt mật khẩu'}"><div class="row">${db.classes.map(c=>`<label><input type="checkbox" value="${c.id}" ${t.cids.includes(c.id)?'checked':''}> ${esc(c.name)}</label>`).join('')}</div><button class="main" data-savet="${t.id}">Lưu</button><button class="minus" data-delt="${t.id}">Xóa</button></div>`).join('')}
  <div class="row"><input id="newT" placeholder="Tên giáo viên mới"><button id="addT">Thêm giáo viên</button></div>${tools()}<button id="out">Thoát</button></div>`;
}
async function devEdit(b,id,d,box){
  if(id==='addCls'){const n=$('newCls').value.trim();if(!n)return;db.classes.push({id:Date.now(),name:n})}
  else if(id==='addT'){const n=$('newT').value.trim();if(!n)return;db.teachers.push({id:Date.now(),name:n,pw:'',cids:[]})}
  else if(d.delc){if(!sure(b))return;const c=+d.delc;db.classes=db.classes.filter(x=>x.id!==c);db.students=db.students.filter(x=>x.cid!==c);db.notes=db.notes.filter(x=>x.cid!==c);delete db.duty[c];delete db.tasks[c]}
  else if(d.delt){if(!sure(b))return;db.teachers=db.teachers.filter(x=>x.id!==+d.delt)}
  else{
    const o=(d.savec?db.classes:db.teachers).find(x=>x.id===+(d.savec||d.savet)),n=box.querySelector('.n').value.trim(),p=box.querySelector('.p').value;
    if(!n)return;
    if(p&&p.length<8)return toast('Mật khẩu cần ít nhất 8 ký tự');
    o.name=n;
    if(d.savet)o.cids=[...box.querySelectorAll(':checked')].map(i=>+i.value);
    if(p)o[d.savec?'hs':'pw']=await sha(o.id+':'+p);
  }
  db.at=Date.now();save();devView();toast('Đã lưu');
}

function view(){
  const L=list(),att=db.att[today()]||{},now=new Date().getDay()+1;
  const duties=(k,d)=>(sec(k)[d]||[]).map(a=>({s:get(a.s),t:tasks(k).find(t=>t.id===a.t)})).filter(a=>a.s);
  const lines=(k,d)=>duties(k,d).map(a=>`<p><b>${esc(a.s.name)}</b>: ${esc(a.t?a.t.n:'chưa có nhiệm vụ')}</p>`).join('')||'<p>Chưa phân công</p>';
  if(tab==='home'){
    const logs=L.flatMap(s=>s.log),tile=(v,t)=>`<div class="tile"><b>${v}</b>${t}</div>`;
    return `<h2>Lớp ${esc(cls().name)}</h2><p>Giáo viên: ${esc(db.teachers.filter(t=>t.cids.includes(ses.cid)).map(t=>t.name).join(', ')||'chưa cập nhật')}</p>
    ${!gv()&&!window.SHARED?'<p class="minus">Giáo viên chưa công bố dữ liệu cho học sinh.</p>':''}
    <div class="grid">${tile(L.length,'Học sinh')+tile(L.filter(s=>att[s.id]).length,'Có mặt hôm nay')+tile(logs.filter(l=>l.p>0).length,'Lượt cộng điểm')+tile(logs.filter(l=>l.p<0).length,'Lượt vi phạm')}</div>
    ${SEC.map(([k,t])=>`<h3>${t} hôm nay</h3>${lines(k,now)}`).join('')}
    <h3>Xếp hạng thi đua</h3>${[...L].sort((a,b)=>pts(b)-pts(a)).slice(0,5).map((s,i)=>card(`${i+1}. ${s.name}`,pts(s)+' điểm')).join('')||'<p>Chưa có học sinh.</p>'}`;
  }
  if(tab==='hs')return `<h2>Học sinh (${L.length})</h2>${gv()?'<div class="row"><input id="name" placeholder="Họ và tên học sinh"><button class="main" id="add">Thêm</button></div>':''}<div class="row"><input id="find" type="search" placeholder="Tìm học sinh"></div>${L.map(s=>card(s.name,[s.to&&'Tổ '+s.to,s.cv,pts(s)+' điểm thi đua'].filter(Boolean).join(', '),gv()?`<button class="plus" data-open="cong" data-id="${s.id}">Cộng điểm</button><button class="minus" data-open="vp" data-id="${s.id}">Vi phạm</button><button data-edit="${s.id}">Sửa</button><button data-del="${s.id}">Xóa</button>`:'')).join('')}`;
  if(tab==='tn')return `<h2>Lịch trực nhật</h2>${SEC.map(([k,t])=>`<h2>${t}</h2>${gv()?`<div class="row">${tasks(k).map(x=>`<button data-deltask="${x.id}" data-sec="${k}">${esc(x.n)} ✕</button>`).join('')}</div><div class="row"><input id="task-${k}" placeholder="Nhiệm vụ mới, ví dụ: Lau bảng"><button data-addtask="${k}">Tạo nhiệm vụ</button></div>`:''}<div class="grid">${DAYS.map(d=>`<div class="tile ${d===now?'today':''}"><h3>Thứ ${d}</h3>${lines(k,d)}${gv()?`<button data-day="${d}" data-sec="${k}">Chọn người</button>`:''}</div>`).join('')}</div>`).join('')}`;
  if(tab==='td'){
    const h=L.flatMap(s=>s.log.map(l=>({s,l}))).sort((a,b)=>b.l.id-a.l.id);
    return `<h2>Thi đua và vi phạm</h2>${h.map(({s,l})=>card(s.name,`${l.r}, ngày ${vn(l.d)}`,sign(l.p)+(gv()?`<button data-undo="${l.id}" data-id="${s.id}">Xóa</button>`:''))).join('')||'<p>Chưa có ghi nhận.</p>'}`;
  }
  if(tab==='dd')return `<h2>Điểm danh ${vn(today())}</h2>${L.map(s=>card(s.name,'',gv()?`<button class="${att[s.id]?'on':''}" data-att="${s.id}">${att[s.id]?'Có mặt':'Vắng'}</button>`:`<b>${att[s.id]?'Có mặt':'Chưa có mặt'}</b>`)).join('')||'<p>Chưa có học sinh.</p>'}`;
  if(tab==='gc')return `<h2>Ghi chú của lớp</h2>${gv()?'<textarea id="note" placeholder="Viết tự do: thông báo, dặn dò, việc cần làm..."></textarea><div class="row"><button class="main" id="addNote">Lưu ghi chú</button></div>':''}${db.notes.filter(n=>n.cid===ses.cid).reverse().map(n=>`<div class="card"><small>${vn(n.d)}</small><div class="text">${esc(n.t)}</div>${gv()?`<button data-editnote="${n.id}">Sửa</button><button data-delnote="${n.id}">Xóa</button>`:''}</div>`).join('')||'<p>Chưa có ghi chú.</p>'}`;
  return `<h2>Cài đặt</h2>${tools()}`;
}
function render(){
  const tabs=[['home','🏠','Trang chủ'],['hs','👥','Học sinh'],['tn','🧹','Trực nhật'],['td','⭐','Thi đua'],['dd','✅','Điểm danh'],['gc','📝','Ghi chú']];
  if(gv())tabs.push(['cd','⚙️','Cài đặt']);
  $('side').innerHTML=`<h1>${esc(cls().name)}</h1><div>${ses.role==='dev'?'Develop':ses.role==='gv'?'Giáo viên: '+esc(ses.name):'Học sinh'}</div><nav>${tabs.map(([k,i,t])=>`<button data-tab="${k}" class="${k===tab?'on':''}"><span>${i}</span>${t}</button>`).join('')}</nav>${themeBtn}${ses.role==='dev'?'<button id="back">Về Develop</button>':''}<button id="out">Đổi lớp / Thoát</button>`;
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
  if(d.role)return loginView(d.role,$('lcls')?.value);
  if(id==='enter')return enter(d.r);
  if(id==='close')return $('dlg').close();
  if(id==='out'){ses=null;store(session,'solop-ses2','null');return loginView()}
  if(d.tab){tab=d.tab;scrollTo(0,0);return render()}
  if(!gv())return;
  if(id==='back'){delete ses.cid;return start(ses)}
  if(d.go){ses.cid=+d.go;return start(ses)}
  if(id==='addCls'||id==='addT'||d.savec||d.savet||d.delc||d.delt)return devEdit(b,id,d,b.closest('[data-box]'));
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
  else if(d.addtask){const n=val('task-'+d.addtask);if(!n)return;tasks(d.addtask).push({id:Date.now(),n})}
  else if(d.deltask){if(!sure(b))return;db.tasks[ses.cid][d.sec]=tasks(d.sec).filter(t=>t.id!==+d.deltask)}
  else if(d.day){
    const T=tasks(d.sec);if(!T.length)return toast('Hãy tạo nhiệm vụ trước');
    pick={k:d.sec,day:d.day};const now=sec(d.sec)[d.day]||[];
    return dialog(`<h3>Thứ ${d.day}: tích người và chọn nhiệm vụ</h3>${list().map(s=>{const a=now.find(a=>a.s===s.id);return `<div class="tag pick"><label><input type="checkbox" value="${s.id}" ${a?'checked':''}> ${esc(s.name)}</label><select>${T.map(t=>`<option value="${t.id}" ${a&&a.t===t.id?'selected':''}>${esc(t.n)}</option>`).join('')}</select></div>`}).join('')||'<p>Lớp chưa có học sinh.</p>'}<div class="row"><button class="main" id="saveDay">Lưu</button></div>`);
  }
  else if(id==='saveDay'){sec(pick.k)[pick.day]=[...$('dlg').querySelectorAll('.pick')].filter(r=>r.querySelector('input').checked).map(r=>({s:+r.querySelector('input').value,t:+r.querySelector('select').value}));return done('Đã lưu')}
  else if(d.att){const t=db.att[today()]||(db.att[today()]={});t[d.att]=!t[d.att]}
  else if(id==='addNote'){if(!val('note'))return;db.notes.push({id:Date.now(),cid:ses.cid,t:val('note'),d:today()})}
  else if(d.editnote){pick=db.notes.find(n=>n.id===+d.editnote);return dialog(`<textarea id="etext">${esc(pick.t)}</textarea><div class="row"><button class="main" id="saveNote">Lưu</button></div>`)}
  else if(id==='saveNote'){if(!val('etext'))return;pick.t=val('etext');return done('Đã lưu')}
  else if(d.delnote){if(!sure(b))return;db.notes=db.notes.filter(n=>n.id!==+d.delnote)}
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
  if(t.id==='imp'){
    try{db=norm(JSON.parse(await t.files[0].text()));if(ses.role==='dev')db.at=Date.now();save();open_();toast('Đã khôi phục')}
    catch(err){toast('Tệp không đúng định dạng')}
  }
});
document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const m={lpass:'enter',name:'add',newCls:'addCls',newT:'addT',why:'custom',num:'custom'}[e.target.id];if(m){e.preventDefault();$(m).click()}});
try{ses=JSON.parse(store(session,'solop-ses2'))}catch(e){}
ses?open_():loginView();
