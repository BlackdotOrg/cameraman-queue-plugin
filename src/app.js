/* ---------- page ---------- */
/* The Freelance Cameraman Queue, as it was in the claude.ai artifact, drawn into a shadow root.
 * Data comes from the stores (createStore) instead of the artifact's database:
 *   main channel:    shoots, people                       (everyone in the channel reads; editors write)
 *   private channel: crew, tpl, idc, wht and their *part  (bank, ID card, receipt files; may be the same channel)
 * Files (receipt form, ID card photos, WHT files) are kept as base64 split over several records,
 * so they live in the channel under the channel's access rules, like everything else. */

const MAIN_COLS = ["shoots", "people", "archive"]; // archive: past shoots packed one record per year, so a full import is ~60 sends, not ~470
const SECRET_COLS = ["crew", "tpl", "tplpart", "idc", "idcpart", "wht", "whtpart"];
const PART_CHARS = 180000; // base64 characters per record, well under the relay's 256 KB per record

function loadFonts() {
  const faces = [];
  if (typeof FontFace === "undefined" || !document.fonts) return () => {};
  for (const [family, weight, unicodeRange, data] of FONTS) {
    try {
      const f = new FontFace(family, Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer, { weight, unicodeRange });
      document.fonts.add(f); faces.push(f); f.load().catch(e => console.warn("CAMQ font", family, weight, String(e)));
    } catch (e) { console.warn("CAMQ font", family, weight, String(e)); }
  }
  return () => faces.forEach(f => document.fonts.delete(f));
}

/** bech32 npub -> hex, so the editor list can be written either way. */
function toHex(key) {
  const s = String(key || "").trim().toLowerCase();
  if (/^[0-9a-f]{64}$/.test(s)) return s;
  const m = s.match(/^npub1([qpzry9x8gf2tvdw0s3jn54khce6mua7l]+)$/); if (!m) return "";
  const CH = "qpzry9x8gf2tvdw0s3jn54khce6mua7l", data = [...m[1]].map(c => CH.indexOf(c)).slice(0, -6);
  let acc = 0, bits = 0; const out = [];
  for (const v of data) { acc = acc << 5 | v; bits += 5; while (bits >= 8) { bits -= 8; out.push(acc >> bits & 255); } }
  return out.length === 32 ? out.map(b => b.toString(16).padStart(2, "0")).join("") : "";
}

const ROOT_HTML = `<svg width="0" height="0" style="position:absolute"><defs><path id="star" d="M12 1.5l2.7 6.6 7.1.6-5.4 4.6 1.7 7-6.1-3.8-6.1 3.8 1.7-7L2.2 8.7l7.1-.6z"/><path id="spark" d="M12 0C13 8 16 11 24 12 16 13 13 16 12 24 11 16 8 13 0 12 8 11 11 8 12 0z"/><path id="lockp" d="M7 10V7a5 5 0 0110 0v3h1a2 2 0 012 2v8a2 2 0 01-2 2H6a2 2 0 01-2-2v-8a2 2 0 012-2h1zm2 0h6V7a3 3 0 00-6 0v3z"/></defs></svg>
<header class="band top">
 <svg class="sky" id="sky" aria-hidden="true"></svg>
 <div class="wrap">
  <div><h1>Freelance Cameraman Queue</h1>
  <p class="sub">Perspective · ยินดี — เลือกทีมงานแต่ละเทป ปกติคิวละ 4 pax</p></div>
  <div class="sync" id="sync"><i></i><span>กำลังเชื่อมต่อ…</span></div>
 </div>
 <div class="wrap"><div class="tabs" id="tabs" role="tablist"></div></div>
</header>
<section class="band" id="lockView" hidden><div class="wrap lock"><svg viewBox="0 0 24 24"><use href="#lockp"/></svg><h2 id="lockT">ตารางนี้เป็นข้อมูลส่วนตัว</h2><p id="lockP">เห็นได้เฉพาะสมาชิกของช่องที่เก็บตาราง ถ้าควรเห็น ขอให้ Tun เพิ่มคุณเข้าช่อง</p></div></section>
<div id="qView">
<section class="band ctl" style="padding-bottom:6px"><div class="wrap">
 <button class="chip" data-f="all" aria-pressed="true">ทั้งหมด</button>
 <button class="chip" data-f="per" aria-pressed="false">Perspective</button>
 <button class="chip" data-f="yin" aria-pressed="false">ยินดี</button>
 <button class="chip" data-f="etc" aria-pressed="false">อื่น ๆ</button>
 <input id="q" type="search" placeholder="ค้นหาแขกรับเชิญ จังหวัด ชื่อทีมงาน…" aria-label="ค้นหา">
 <button class="add" id="addBtn">+ เพิ่มคิว</button>
</div></section>
<main class="band" style="padding-top:10px"><div class="wrap" id="list"></div></main>
<section class="band" style="padding-top:0"><div class="wrap card"><h2><svg><use href="#star"/></svg><span id="stT">สถิติ</span></h2>
 <div class="statsg"><div class="figs" id="figs"></div><div class="ppl" id="ppl"></div></div></div></section>
</div>
<section class="band" id="fView" hidden><div class="wrap card"><h2><svg><use href="#spark"/></svg>ข้อมูล Freelance · ติดต่อและโอนเงิน</h2>
 <div class="dtop" id="roleChips"></div>
 <div class="scroll" style="border:0;border-radius:0"><table class="dir"><thead><tr><th>ชื่อเล่น</th><th>ชื่อ-นามสกุล (ไทย)</th><th>ชื่อ-นามสกุล (อังกฤษ)</th><th>หน้าที่</th><th>เบอร์โทร</th><th>ธนาคาร</th><th>เลขบัญชี</th><th>บัตรประชาชน</th><th></th></tr></thead><tbody id="dir"></tbody></table></div>
 <p class="note" id="dirNote">ตากล้องและผู้ช่วยที่เพิ่มที่นี่จะขึ้นใน drop-down ของตารางคิวทันที</p>
 <div class="io" id="io" hidden><button class="mini" id="expBtn">ส่งออกข้อมูล (สำรอง)</button><label class="mini up"><span id="impL">นำเข้าข้อมูล</span><input type="file" id="impF" accept=".json,application/json" multiple hidden></label><span class="em" style="font-size:12.5px">นำเข้าไฟล์ .json ที่ส่งออกจากตารางเดิมหรือจากที่นี่ · รายการที่มีอยู่แล้วจะถูกแทนด้วยค่าในไฟล์</span></div></div></section>
<footer class="band foot"><div class="wrap">ข้อมูลเก่ายกมาจากไฟล์ ตารางงานตากล้อง.xlsx (ม.ค. 2566 – ธ.ค. 2569) · ปกติ Perspective ใช้ตากล้อง 3 + ผู้ช่วย 1 และ ยินดี ใช้ตากล้อง 2 + ผู้ช่วย 2 แต่เลือกเพิ่มได้ทุกช่อง (ช่องเส้นประ = ช่องเสริม) · ปุ่มท้ายเทป: คลิก 1 ครั้ง = Confirmed, 2 ครั้ง = Canceled, 3 ครั้ง = กลับไปเลือกใหม่ · คิวที่ Confirmed หรือ Canceled จะแก้ทีมงานและรายละเอียดไม่ได้ (ช่อง Remark ยังเขียนได้เสมอ)</div></footer>

<div class="dlg" id="dlg" role="dialog" aria-modal="true" aria-labelledby="dlgT"><form class="box" id="frm">
 <h2 id="dlgT">เพิ่มคิว</h2>
 <div class="row2"><label>วันที่<input type="date" id="fD" required></label><label>ถึงวันที่ (ถ้าหลายวัน)<input type="date" id="fE"></label></div>
 <label>รายการ<select id="fP"><option value="per">Perspective (ปกติกล้อง 3 + ผช. 1)</option><option value="yin">ยินดี (ปกติกล้อง 2 + ผช. 2)</option><option value="etc">อื่น ๆ</option></select></label>
 <label>ตอน (แขกรับเชิญ / สถานที่ / รายละเอียด)<input id="fT" required placeholder="คุณ… จ.…"></label>
 <label>Job Code<input id="fJ" placeholder="เช่น PER-2569-117" autocomplete="off"></label>
 <div class="acts"><button type="button" class="btn del" id="delBtn">ลบคิว</button><span style="display:flex;gap:10px"><button type="button" class="btn" id="cancelBtn">ปิด</button><button class="btn pri">บันทึก</button></span></div>
</form></div>
<div class="toast" id="toast"><span id="toastT"></span><button id="undoBtn">เลิกทำ</button></div>
<div class="dlg" id="rdlg" role="dialog" aria-modal="true" aria-labelledby="rT"><div class="box rbox">
 <h2 id="rT">ใบแทนใบเสร็จรับเงิน</h2>
 <div class="rfile"><span id="rFile"></span><label class="mini up"><span id="rUpL">เพิ่มฟอร์ม</span><input type="file" id="rUp" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden></label></div>
 <div class="rwarn" id="rWarn" hidden></div>
 <label class="chk"><input type="checkbox" id="rMine" checked> แสดงเฉพาะเทปที่คนนี้อยู่ในทีม</label>
 <div class="rlist" id="rList"></div>
 <h3 class="rh">เอกสารรับรองหัก ณ ที่จ่าย</h3>
 <div class="wht" id="rWht"></div>
 <p class="note" style="margin:0">Print จะได้ไฟล์ PDF ที่เติมชื่อ เลขบัตร ที่อยู่ รายการ ภาษี Job Code และรูปบัตรให้แล้ว เปิดไฟล์แล้วสั่งพิมพ์ได้ทันที · ปุ่ม Word ได้ไฟล์ .docx ไว้แก้ต่อ</p>
 <div class="acts"><span></span><button type="button" class="btn" id="rClose">ปิด</button></div>
</div></div>
<div class="dlg" id="pdlg" role="dialog" aria-modal="true" aria-labelledby="pT"><form class="box pbox" id="pfrm">
 <h2 id="pT">ข้อมูลฟรีแลนซ์</h2>
 <div class="row3"><label>ชื่อเล่น<input id="dN" required></label><label>หน้าที่<select id="dR"></select></label><label>เบอร์โทร<input id="dP" inputmode="tel" placeholder="08x-xxx-xxxx"></label></div>
 <div class="row3"><label>คำนำหน้า<select id="dTi"><option value="">—</option><option>นาย</option><option>นาง</option><option>นางสาว</option></select></label><label class="sp2">ชื่อ-นามสกุล (ไทย)<input id="dTh" placeholder="ชื่อ นามสกุล"></label></div>
 <label>ชื่อ-นามสกุล (อังกฤษ)<input id="dEn" placeholder="Name Surname"></label>
 <div class="row2"><label>ธนาคาร<input id="dB"></label><label>เลขบัญชี<input id="dA" inputmode="numeric"></label></div>
 <label>เลขที่บัตรประจำตัวประชาชน<input id="dId" inputmode="numeric" placeholder="1 2345 67890 12 3"></label>
 <label>ที่อยู่<textarea id="dAd" rows="2" placeholder="บ้านเลขที่ ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด รหัสไปรษณีย์"></textarea></label>
 <div class="idrow"><div class="idprev" id="dImgP"></div><label class="mini up"><span id="dImgL">เพิ่มรูปบัตรประชาชน</span><input type="file" id="dImg" accept="image/*" hidden></label></div>
 <div class="acts"><span></span><span style="display:flex;gap:10px"><button type="button" class="btn" id="pCancel">ยกเลิก</button><button class="btn pri" id="dSave">บันทึก</button></span></div>
</form></div>`;

function mountQueue(host, relay) {
const dropFonts = loadFonts();
const SR = host.shadowRoot || host.attachShadow({ mode: "open" });
SR.innerHTML = "<style>" + CSS + '</style><div class="app">' + ROOT_HTML + "</div>";
const app = SR.querySelector(".app");
const $ = id => SR.getElementById(id);
// Typing in the page must not set off Buzz's single-key shortcuts.
app.addEventListener("keydown", e => { if (!e.metaKey && !e.ctrlKey && (e.target.matches("input,textarea,select") || SR.querySelector(".dlg.on"))) e.stopPropagation(); });
const pref = { get(k) { try { return localStorage.getItem("camq." + k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem("camq." + k, v); } catch (e) { /* not kept */ } } };

const ROLES={cam:"ตากล้อง",ast:"ผู้ช่วย",mu:"ช่างแต่งหน้า",van:"รถตู้"},RORD=["cam","ast","mu","van"];
const DEFP=[["บาส","cam"],["ฟัน","cam"],["แบงค์","cam"],["ป่าน","cam"],["โบ๊ท","cam"],["นัท","cam"],["แบงค์นอก","cam","แบงค์ (นอก)"],["ก็อต","ast"],["บิ๊ก","ast"],["เบส","ast"],["บอส","ast"],["ซุป","ast"]];
const DEFCAM=DEFP.filter(p=>p[1]=="cam").map(p=>p[0]);
const DK={"บาส":"bas","ฟัน":"fun","แบงค์":"bank","ป่าน":"parn","โบ๊ท":"boat","นัท":"nat","แบงค์นอก":"bankx","ก็อต":"got","บิ๊ก":"big","เบส":"best","บอส":"boss","ซุป":"soup"},KD=Object.fromEntries(Object.entries(DK).map(([a,b])=>[b,a]));const dk=id=>DK[id]||id,fk=k=>KD[k]||k;
const NEED={per:[3,1],yin:[2,2],etc:[3,1]};
const CUT="2026-12-10";
const MON=["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
const MS=["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."],WD=["อา.","จ.","อ.","พ.","พฤ.","ศ.","ส."];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const now=new Date(),TODAY=`${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
{let s=7,h="";const r=()=>(s=s*16807%2147483647)/2147483647;for(let i=0;i<28;i++){const x=(r()*100).toFixed(1),y=(r()*100).toFixed(1),z=(6+r()*14).toFixed(0),c=["#41FFA7","#ffffff","#73f5db","#d5afe0","#FF7E00"][i%5];h+=`<svg x="${x}%" y="${y}%" width="${z}" height="${z}" viewBox="0 0 24 24" overflow="visible"><use href="${i%3?"#spark":"#star"}" fill="${c}" opacity=".85"/></svg>`}$("sky").innerHTML=h}

/* ---------- data: two stores (or one, when the private channel is the main channel) ---------- */
const editors=EDITORS.map(toHex).filter(Boolean);
const split=!!PRIVATE_CHANNEL_ID&&PRIVATE_CHANNEL_ID!==CHANNEL_ID;
let dead=false,pendingDraw=false;
const changed=()=>{if(dead||pendingDraw)return;pendingDraw=true;queueMicrotask(()=>{pendingDraw=false;if(!dead)sync()})};
const main=createStore(relay,changed,{channelId:CHANNEL_ID,collections:split?MAIN_COLS:MAIN_COLS.concat(SECRET_COLS),editors});
const sec=split?createStore(relay,changed,{channelId:PRIVATE_CHANNEL_ID,collections:SECRET_COLS,editors}):main;
const storeOf=col=>MAIN_COLS.includes(col)?main:sec;
const byId=(st,col,key)=>{const o={};for(const d of st.docs(col)){const {id,...data}=d;o[key?key(id):id]=data}return o};

/* people: public roster (names, roles) + private contact details */
let pOver={},crew={},P={};
const mergeP=()=>{P={};DEFP.forEach(([id,role,name],i)=>P[id]={id,name:name||id,role,ord:i});
 for(const id in pOver){const o=pOver[id];P[id]={...(P[id]||{ord:1e3}),...o,id,name:o.name||(P[id]&&P[id].name)||id,role:ROLES[o.role]?o.role:((P[id]&&P[id].role)||"cam")}}};
const lb=v=>(P[v]&&P[v].name)||v;
const pool=role=>Object.values(P).filter(p=>p.role==role&&!p.del).sort((a,b)=>a.ord-b.ord);
const toSlots=c=>{const cam=[],ast=[];(c||[]).forEach(n=>(DEFCAM.includes(n)?cam:ast).push(n));return{cam,ast}};
const norm=(id,o)=>{const sl=o.cam||o.ast?{cam:[...(o.cam||[])],ast:[...(o.ast||[])]}:toSlots(o.c);const x=!!o.x;
 return{id,d:o.d||"",e:o.e||"",p:NEED[o.p]?o.p:"etc",t:o.t||"",j:o.j||"",cam:sl.cam,ast:sl.ast,r:o.r??o.n??"",x,ok:!x&&(o.ok??((o.d||"")<CUT))}};
let archived={},over={},rows=[],ready=false,year=null,view=pref.get("view")=="f"?"f":"q",filt="all",rfilt="all",q="",editId=null,undo=null,dirEdit=null,own=false,ownS=false,seeS=false,blobs={tpl:{},idc:{},wht:{}},bcache={},rPid=null;
const merge=()=>{const all={};for(const id in over){const o=over[id];if(!o.del)all[id]=norm(id,o)}
 rows=Object.values(all).filter(r=>/^\d{4}-\d\d-\d\d$/.test(r.d)).sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:(a.id<b.id?1:-1))};
const be=r=>+r.d.slice(0,4)+543;
const years=()=>{const s=new Set(rows.map(be));s.add(+TODAY.slice(0,4)+543);return[...s].sort((a,b)=>b-a)};
const people=r=>[...r.cam,...r.ast].filter(Boolean);
const locked=r=>r.ok||r.x;
const fmtD=r=>{const [y,m,d]=r.d.split("-").map(Number),w=WD[new Date(y,m-1,d).getDay()];
 if(r.e){const ed=+r.e.slice(8,10),em=+r.e.slice(5,7);return `${d}${em!=m?" "+MS[m-1]:""}–${ed} ${MS[em-1]}<small>หลายวัน</small>`}
 return `${d} ${MS[m-1]}<small>${w}</small>`};
function status(t,c){const s=$("sync");s.className="sync "+(c||"");s.lastElementChild.textContent=t}
const busy=()=>{const a=SR.activeElement;return a&&a.matches&&a.matches("input[data-rm],input[data-jc],select[data-k]")};
let importing=false;
/** Reads both stores into the page's own variables, then redraws. */
function sync(){const ms=main.state,ss=sec.state;
 archived={};for(const a of main.docs("archive"))if(a.rows&&typeof a.rows=="object")Object.assign(archived,a.rows);
 over={...archived,...byId(main,"shoots")};pOver=byId(main,"people",fk);crew=byId(sec,"crew",fk);
 for(const c of ["tpl","idc","wht"])blobs[c]=byId(sec,c);
 ready=ms.loaded;own=ms.canWrite&&ms.editor&&ready;seeS=ss.loaded;ownS=ss.canWrite&&ss.editor&&seeS;
 app.classList.toggle("ro",!own);
 mergeP();merge();
 const shut=!ms.loaded&&(ms.phase=="nochannel"||ms.phase=="restricted");
 $("lockView").hidden=!shut;
 if(!importing){
  if(ms.phase=="live")status(own?"ข้อมูลล่าสุด · แชร์ร่วมกัน":"ข้อมูลล่าสุด · ดูได้อย่างเดียว","ok");
  else if(shut)status("ไม่มีสิทธิ์เข้าถึง","bad");
  else if(ms.phase=="offline")status("ออฟไลน์ · กำลังรอเชื่อมต่อ","bad");
  else if(ms.phase=="error")status("โหลดข้อมูลไม่ได้ · กำลังลองใหม่","bad");
  else status(ms.loaded?"กำลังซิงก์…":"กำลังเชื่อมต่อ…","")}
 $("dirNote").textContent=!seeS?(split?"ข้อมูลติดต่อ บัญชี บัตรประชาชน และใบเสร็จ เห็นเฉพาะผู้ดูแลตาราง":"กำลังโหลดข้อมูลติดต่อ…"):own?"ตากล้องและผู้ช่วยที่เพิ่มที่นี่จะขึ้นใน drop-down ของตารางคิวทันที":"ดูได้อย่างเดียว";
 $("io").hidden=!(own&&ownS);
 if($("rdlg").classList.contains("on"))renderRcpt();
 if(!busy()&&!dirEdit)render()}

function renderTabs(){const ys=years(),cy=+TODAY.slice(0,4)+543;if(!ys.includes(year))year=ys.includes(cy)?cy:ys[0];
 $("tabs").innerHTML=ys.map(y=>`<button class="tab" role="tab" data-y="${y}" aria-selected="${view=="q"&&y==year}">${y}</button>`).join("")
  +`<button class="tab fl" role="tab" data-v="f" aria-selected="${view=="f"}"><svg viewBox="0 0 24 24"><use href="#star"/></svg>ข้อมูล Freelance</button>`}
function renderStats(yr){const live=yr.filter(r=>!r.x),full=live.filter(r=>people(r).length>=4).length;
 $("stT").textContent="สถิติปี "+year;
 $("figs").innerHTML=[[live.length,"คิวทั้งหมด"],[live.filter(r=>r.p=="per").length,"Perspective"],[live.filter(r=>r.p=="yin").length,"ยินดี"],[live.length?Math.round(full/live.length*100)+"%":"–","ครบ 4 pax"]]
  .map(([n,l])=>`<div class="fig1"><div class="num">${n}</div><span>${l}</span></div>`).join("");
 const cnt=id=>live.filter(r=>people(r).includes(id)).length,chips=(l,a)=>l.map(p=>{const v=cnt(p.id);return `<span class="pc${a?" a":""}${v?"":" z"}">${esc(p.name)}<em>${v}</em></span>`}).join("");
 $("ppl").innerHTML=`<b>ตากล้อง</b>${chips(pool("cam"))}<span class="br"></span><b>ผู้ช่วยตากล้อง</b>${chips(pool("ast"),1)}`}
const PRN='<svg viewBox="0 0 24 24"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/></svg>';
function renderDir(){const act=own&&ownS;
 $("roleChips").innerHTML=[["all","ทั้งหมด"],...RORD.map(r=>[r,ROLES[r]])].map(([r,l])=>`<button class="chip" data-rf="${r}" aria-pressed="${rfilt==r}">${l}</button>`).join("")+(act?`<button class="add" data-dadd>+ เพิ่มฟรีแลนซ์</button>`:"");
 const list=Object.values(P).filter(p=>!p.del&&(rfilt=="all"||p.role==rfilt)).sort((a,b)=>RORD.indexOf(a.role)-RORD.indexOf(b.role)||a.ord-b.ord);
 const v=x=>x?esc(x):'<span class="em">–</span>';
 const h=list.map(p=>{const c=crew[p.id]||{},img=blobs.idc[dk(p.id)];
  return `<tr><td class="nm">${esc(p.name)}</td><td>${c.th?esc((c.ti||"")+c.th):v("")}</td><td>${v(c.en)}</td><td><span class="role ${p.role}">${ROLES[p.role]}</span></td><td>${v(c.phone)}</td><td>${v(c.bank)}</td><td>${v(c.acct)}${c.acct?` <button class="mini" data-copy="${esc(c.acct)}">คัดลอก</button>`:""}</td><td class="idc">${v(c.idno)}${c.addr?`<span class="ok1" title="${esc(c.addr)}">ที่อยู่</span>`:""}${img?'<span class="ok1">รูปบัตร</span>':""}</td><td class="acts2">${act?`<button class="mini pr" data-rcpt="${esc(p.id)}" title="ใบเสร็จและหนังสือรับรองหัก ณ ที่จ่าย" aria-label="ใบเสร็จ ${esc(p.name)}">${PRN}ใบเสร็จ</button> <button class="mini" data-dedit="${esc(p.id)}">แก้ไข</button> <button class="mini del" data-ddel="${esc(p.id)}">ลบ</button>`:""}</td></tr>`}).join("");
 $("dir").innerHTML=h||`<tr><td colspan="9" class="em">ยังไม่มีรายชื่อในหมวดนี้</td></tr>`}
const STAR='<svg viewBox="0 0 24 24"><use href="#star"/></svg>';
function render(){renderTabs();const shut=!$("lockView").hidden;
 $("qView").hidden=shut||view!="q";$("fView").hidden=shut||view!="f";if(shut)return;if(view=="f"){renderDir();return}
 const yr=rows.filter(r=>be(r)==year);renderStats(yr);
 const ql=q.trim().toLowerCase();
 const vis=yr.filter(r=>(filt=="all"||r.p==filt)&&(!ql||(r.t+" "+(r.j||"")+" "+r.r+" "+people(r).map(lb).join(" ")).toLowerCase().includes(ql)));
 const nextId=([...rows].reverse().find(r=>r.d>=TODAY&&!r.x)||{}).id;
 const head=`<thead><tr><th>วันที่</th><th style="text-align:left">รายการ / ตอน</th><th>Job Code</th><th class="c">ตากล้อง 1</th><th class="c">ตากล้อง 2</th><th class="c">ตากล้อง 3</th><th class="a">ผู้ช่วย 1</th><th class="a">ผู้ช่วย 2</th><th>4 pax</th><th>Confirm</th><th>Remark</th></tr></thead>`;
 const sel=(r,kind,i)=>{const v=r[kind][i]||"",need=NEED[r.p][kind=="cam"?0:1],cls=`s${kind=="ast"?" a":""}`;
  if(locked(r)||!own)return `<td class="${cls}">${v?`<span class="who">${esc(lb(v))}</span>`:'<span class="off">–</span>'}</td>`;
  const pl=pool(kind).map(p=>p.id),taken=people(r),opts=[...pl,...(v&&!pl.includes(v)?[v]:[])];
  return `<td class="${cls}"><select data-id="${esc(r.id)}" data-k="${kind}" data-i="${i}" class="${v?"set":""}${i>=need?" xtra":""}" aria-label="${kind=="cam"?"ตากล้อง":"ผู้ช่วย"} ${i+1}${i>=need?" (ช่องเสริม)":""}"><option value="">—</option>${opts.map(n=>`<option value="${esc(n)}" ${n==v?"selected":""} ${n!=v&&taken.includes(n)?"disabled":""}>${esc(lb(n))}</option>`).join("")}</select></td>`};
 const tr=r=>{const c=people(r).length,st=r.x?"x":r.ok?"ok":"",tot=Math.max(4,c);
  return `<tr class="${r.p}${r.x?" x":""}${r.id==nextId?" next":""}"><td class="date">${fmtD(r)}</td>
  <td class="det"><button data-ed="${esc(r.id)}" title="${locked(r)?"กดปุ่มท้ายเทปจนกลับเป็น Confirm ก่อนจึงแก้ไขได้":"แก้ไขรายละเอียด"}"><span class="t"><span class="pg ${r.p}">${r.p=="per"?"PER":r.p=="yin"?"ยินดี":"อื่น ๆ"}</span>${esc(r.t)}</span>${r.x?'<span class="tag c">ยกเลิก</span>':""}${r.id==nextId?'<span class="tag">คิวถัดไป</span>':""}</button></td>
  <td class="jc">${own?`<input data-jc="${esc(r.id)}" value="${esc(r.j||"")}" placeholder="+" class="${r.j?"on":""}" aria-label="Job Code">`:r.j?`<span class="jcb">${esc(r.j)}</span>`:""}</td>
  ${[0,1,2].map(i=>sel(r,"cam",i)).join("")}${[0,1].map(i=>sel(r,"ast",i)).join("")}
  <td class="pax"><span class="stars" title="${c} คน${c>4?" (เกิน "+(c-4)+")":""}" aria-label="${c} คน">${Array.from({length:tot},(_,i)=>STAR.replace("<svg",`<svg class="${i<c?"on":""}${i>=4?" ex":""}"`)).join("")}</span></td>
  <td class="ok"><button class="okb ${st}" data-ok="${esc(r.id)}" ${own?"":"disabled"} title="คลิกเพื่อเปลี่ยน: Confirm → Confirmed → Canceled → Confirm">${STAR}${st=="ok"?"Confirmed":st=="x"?"Canceled":"Confirm"}</button></td>
  <td class="rm"><input data-rm="${esc(r.id)}" value="${esc(r.r)}" placeholder="-" aria-label="Remark" ${own?"":"readonly"}></td></tr>`};
 const byM={};vis.forEach(r=>(byM[+r.d.slice(5,7)]??=[]).push(r));
 const ms=Object.keys(byM).map(Number).sort((a,b)=>b-a);
 $("list").innerHTML=ms.length?ms.map(m=>{const l=byM[m],live=l.filter(r=>!r.x);
  return `<section class="month"><h2><span class="mn">${MON[m-1]} ${year}</span><small>${live.length} คิว · ครบ 4 pax ${live.filter(r=>people(r).length>=4).length} · Confirmed ${l.filter(r=>r.ok).length}${l.some(r=>r.x)?" · Canceled "+l.filter(r=>r.x).length:""}</small></h2><div class="scroll"><table class="bk">${head}<tbody>${l.map(tr).join("")}</tbody></table></div></section>`}).join("")
  :`<div class="empty">${ready?`ไม่มีคิวที่ตรงกับตัวกรองในปี ${year}`:"กำลังโหลดข้อมูล…"}</div>`}
let toastT=0;
function toast(t,u){undo=u||null;$("toastT").textContent=t;$("undoBtn").style.display=u?"":"none";const el=$("toast");el.classList.add("on");clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove("on"),5000)}
const errText=e=>e&&e.code=="denied"?"คุณมีสิทธิ์ดูอย่างเดียว แก้ไขข้อมูลไม่ได้":e&&e.code=="offline"?"ยังไม่ได้เชื่อมต่อ ลองอีกครั้ง":e&&e.code=="too_large"?"ข้อมูลใหญ่เกินไป":"บันทึกไม่สำเร็จ ลองอีกครั้ง"+(e&&e.message?" ("+String(e.message).slice(0,120)+")":"");
/** Saves one shoot: the whole record, or a delete when `del` is set. */
async function save(r,prev,msg,keep){const {id,...data}=r;
 if(data.del)delete over[id];else over[id]=data;merge();if(!keep)render();
 if(msg)toast(msg,prev?()=>save(prev,null,"เลิกทำแล้ว"):null);
 status("กำลังบันทึก…");
 try{if(data.del&&archived[id])await main.change("shoots",id,()=>({del:true}));else if(data.del)await main.remove("shoots",id);else await main.change("shoots",id,h=>h&&JSON.stringify(h)===JSON.stringify(data)?h:data);status("บันทึกแล้ว · ข้อมูลร่วมกัน","ok")}
 catch(e){console.error("CAMQ save",e);status("บันทึกไม่สำเร็จ","bad");toast(errText(e));sync()}}
const find=id=>rows.find(r=>r.id==id);
const copy=r=>({id:r.id,d:r.d,e:r.e||"",p:r.p,t:r.t,j:r.j||"",cam:[...r.cam],ast:[...r.ast],r:r.r||"",x:!!r.x,ok:!!r.ok});
const guard=()=>{if(!own){toast("ดูได้อย่างเดียว · แก้ไขได้เฉพาะผู้ดูแลตาราง");return false}if(!ready){toast("รอโหลดข้อมูลล่าสุดสักครู่…");return false}return true};
SR.addEventListener("change",e=>{const s=e.target.closest("select[data-k]");if(!s)return;if(!guard()){render();return}
 const r=find(s.dataset.id);if(!r||locked(r)){render();return}const prev=copy(r),nr=copy(r),k=s.dataset.k,i=+s.dataset.i;
 const arr=nr[k];while(arr.length<i)arr.push("");arr[i]=s.value;nr[k]=arr.map(x=>x||"");while(nr[k].length&&!nr[k][nr[k].length-1])nr[k].pop();
 const c=people(nr).length;s.blur();save(nr,prev,`${s.value?lb(s.value)+" ไปเทปนี้":"ลบชื่อออกแล้ว"} (${c} คน${c>4?" · เกิน "+(c-4):""})`)});
SR.addEventListener("focusout",e=>{const i=e.target.closest("input[data-rm]");if(!i)return;const r=find(i.dataset.rm);if(!r||(r.r||"")==i.value.trim())return;if(!guard())return;
 const nr=copy(r);nr.r=i.value.trim();save(nr,copy(r),"บันทึก Remark แล้ว",true)});
SR.addEventListener("focusout",e=>{const i=e.target.closest("input[data-jc]");if(!i)return;const r=find(i.dataset.jc),v=i.value.trim();if(!r||(r.j||"")==v)return;if(!guard()){i.value=r.j||"";return}
 const nr=copy(r);nr.j=v;i.classList.toggle("on",!!v);save(nr,copy(r),v?"บันทึก Job Code แล้ว":"ลบ Job Code แล้ว",true)});
SR.addEventListener("keydown",e=>{if(e.key=="Enter"&&e.target.matches("input[data-rm],input[data-jc]"))e.target.blur();if(e.key=="Escape"){closeDlg();$("rdlg").classList.remove("on");if($("pdlg").classList.contains("on"))closePerson()}});
async function putPerson(id,p,c){pOver[id]=p;if(c)crew[id]=c;mergeP();render();
 try{await main.change("people",dk(id),()=>p);if(c)await sec.change("crew",dk(id),()=>c);return true}
 catch(e){console.error("CAMQ person",e);toast(errText(e));sync();return false}}
SR.addEventListener("click",e=>{
 const ok=e.target.closest("[data-ok]");if(ok){if(!guard())return;const r=find(ok.dataset.ok);if(!r)return;const nr=copy(r);
  if(!r.ok&&!r.x){nr.ok=true;nr.x=false}else if(r.ok){nr.ok=false;nr.x=true}else{nr.ok=false;nr.x=false}
  save(nr,copy(r),nr.ok?"Confirmed แล้ว · ล็อกทีมงานคิวนี้":nr.x?"Canceled · ยกเลิกเทปนี้แล้ว":"กลับไปเลือกใหม่ได้แล้ว");return}
 const ed=e.target.closest("[data-ed]");if(ed){const r=find(ed.dataset.ed);if(r&&locked(r)){toast("คิวนี้ล็อกอยู่ · กดปุ่มท้ายเทปจนกลับเป็น Confirm ก่อนจึงแก้ไขได้");return}openDlg(ed.dataset.ed);return}
 const tb=e.target.closest(".tab");if(tb){if(tb.dataset.v=="f")view="f";else{view="q";year=+tb.dataset.y}pref.set("view",view);render();host.scrollTop=0;return}
 const ch=e.target.closest(".chip[data-f]");if(ch){filt=ch.dataset.f;SR.querySelectorAll(".chip[data-f]").forEach(b=>b.setAttribute("aria-pressed",b==ch));render();return}
 const rf=e.target.closest("[data-rf]");if(rf){rfilt=rf.dataset.rf;renderDir();return}
 const cp=e.target.closest("[data-copy]");if(cp){navigator.clipboard?.writeText(cp.dataset.copy).then(()=>toast("คัดลอกเลขบัญชีแล้ว"),()=>toast("คัดลอกไม่ได้ · กดค้างที่เลขเพื่อคัดลอก"));return}
 if(e.target.closest("[data-dadd]")){openPerson("new");return}
 const de=e.target.closest("[data-dedit]");if(de){$("rdlg").classList.remove("on");openPerson(de.dataset.dedit);return}
 const rc=e.target.closest("[data-rcpt]");if(rc){openRcpt(rc.dataset.rcpt);return}
 const dd=e.target.closest("[data-ddel]");if(dd){const id=dd.dataset.ddel,p=P[id];if(!p)return;
  if(dd.dataset.sure!=="1"){dd.dataset.sure="1";dd.textContent="ยืนยันลบ?";setTimeout(()=>{if(dd.isConnected){dd.dataset.sure="";dd.textContent="ลบ"}},3000);return}
  const prev={name:p.name,role:p.role,ord:p.ord};putPerson(id,{...prev,del:true}).then(ok=>{if(ok)toast("ลบ "+p.name+" ออกจากรายชื่อแล้ว",()=>putPerson(id,prev))});return}
});
$("q").addEventListener("input",e=>{q=e.target.value;render()});
$("undoBtn").addEventListener("click",()=>{const u=undo;undo=null;$("toast").classList.remove("on");if(u)u()});
function openDlg(id){if(!guard())return;editId=id;const r=id?find(id):null;
 $("dlgT").textContent=r?"แก้ไขคิว":"เพิ่มคิว";$("delBtn").style.display=r?"":"none";$("delBtn").textContent="ลบคิว";delete $("delBtn").dataset.sure;
 $("fD").value=r?r.d:TODAY;$("fE").value=r?r.e||"":"";$("fP").value=r?r.p:"per";$("fT").value=r?r.t:"";$("fJ").value=r?r.j||"":"";
 $("dlg").classList.add("on");$("fT").focus()}
function closeDlg(){$("dlg").classList.remove("on")}
$("cancelBtn").onclick=closeDlg;$("addBtn").onclick=()=>openDlg(null);
$("dlg").addEventListener("click",e=>{if(e.target==$("dlg"))closeDlg()});
$("frm").addEventListener("submit",e=>{e.preventDefault();const old=editId?find(editId):null;
 const r={...(old?copy(old):{cam:[],ast:[],r:"",ok:false,x:false}),id:editId||"n"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),d:$("fD").value,e:$("fE").value>$("fD").value?$("fE").value:"",p:$("fP").value,t:$("fT").value.trim(),j:$("fJ").value.trim()};
 if(!r.d||!r.t)return;closeDlg();year=be(r);save(r,old?copy(old):null,old?"แก้ไขคิวแล้ว":"เพิ่มคิวแล้ว")});
$("delBtn").addEventListener("click",()=>{const b=$("delBtn");if(!b.dataset.sure){b.dataset.sure=1;b.textContent="กดอีกครั้งเพื่อลบ";return}
 const r=find(editId);closeDlg();if(r)save({...copy(r),del:true},copy(r),"ลบคิวแล้ว")});

/* ---------- files kept in the channel: base64 split over records ---------- */
const RTXT={cam:"ตากล้อง",ast:"ผู้ช่วยตากล้อง",mu:"ช่างแต่งหน้า",van:"รถตู้"};
const WHTQ=[["1","1 คิว"],["15","1.5 คิว"]];
const b2Text=(p,r)=>`ค่าจ้าง${RTXT[p.role]||ROLES[p.role]||""} ${r.p=="per"?"รายการ Perspective ตอน ":r.p=="yin"?"รายการยินดี ตอน ":""}${r.t}`.replace(/\s+/g," ").trim();
const b3Text=p=>p.role=="van"?"หักภาษี 1%":"หักภาษี 3%";
const kb=n=>n>1048576?(n/1048576).toFixed(1)+" MB":Math.max(1,Math.round(n/1024))+" KB";
const toB64=buf=>{const u=buf instanceof Uint8Array?buf:new Uint8Array(buf);let s="";for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
const fmtId=s=>{const d=String(s||"").replace(/\D/g,"");return d.length==13?`${d[0]} ${d.slice(1,5)} ${d.slice(5,10)} ${d.slice(10,12)} ${d[12]}`:String(s||"").trim()};
const master=()=>blobs.tpl.master?"master":blobs.tpl[dk(rPid)]?dk(rPid):null;
async function putBlob(coll,key,u8,meta,prog){const b64=toB64(u8),ver=Date.now().toString(36),n=Math.max(1,Math.ceil(b64.length/PART_CHARS));
 for(let i=0;i<n;i++){prog&&prog(i+1,n);const d=b64.slice(i*PART_CHARS,(i+1)*PART_CHARS);await sec.change(coll+"part",`${key}-${ver}-${i}`,()=>({d}))}
 const old=blobs[coll][key];await sec.change(coll,key,()=>({...meta,parts:n,ver,at:new Date().toISOString()}));bcache[coll+key+ver]=b64;
 blobs[coll][key]={...meta,parts:n,ver};
 if(old&&old.ver&&old.ver!=ver)for(let i=0;i<old.parts;i++)sec.remove(coll+"part",`${key}-${old.ver}-${i}`).catch(()=>{})}
async function getBlob(coll,key){const t=blobs[coll][key];if(!t)throw new Error("ยังไม่มีไฟล์");const ck=coll+key+t.ver;if(bcache[ck])return bcache[ck];
 const parts=byId(sec,coll+"part");let s="";for(let i=0;i<t.parts;i++){const p=parts[`${key}-${t.ver}-${i}`];if(!p||typeof p.d!="string")throw new Error("ไฟล์ยังโหลดไม่ครบ ลองอีกครั้ง");s+=p.d}
 return bcache[ck]=s}
async function shrinkImg(file){let bmp;try{bmp=await createImageBitmap(file)}catch(e){throw new Error("เปิดรูปนี้ไม่ได้ ใช้ไฟล์ JPG หรือ PNG")}
 const s=Math.min(1,1400/Math.max(bmp.width,bmp.height)),c=document.createElement("canvas");c.width=Math.round(bmp.width*s);c.height=Math.round(bmp.height*s);
 const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(bmp,0,0,c.width,c.height);
 const b=await new Promise(r=>c.toBlob(r,"image/jpeg",.88));return{u8:new Uint8Array(await b.arrayBuffer()),w:c.width,h:c.height}}
/* minimal .docx (zip) reader/writer using the browser's own deflate */
const CRCT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=u=>{let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRCT[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
const pipeZ=async(u,s)=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer());
function unzipDir(u){const v=new DataView(u.buffer,u.byteOffset,u.byteLength);let e=u.length-22;while(e>=0&&v.getUint32(e,true)!=0x06054b50)e--;if(e<0)throw new Error("ไฟล์นี้ไม่ใช่เอกสาร Word");
 const cnt=v.getUint16(e+10,true);let p=v.getUint32(e+16,true);const out=[];
 for(let i=0;i<cnt;i++){if(v.getUint32(p,true)!=0x02014b50)throw new Error("ไฟล์ Word เสีย");const nl=v.getUint16(p+28,true),el=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),lo=v.getUint32(p+42,true);
  const name=new TextDecoder().decode(u.subarray(p+46,p+46+nl)),ds=lo+30+v.getUint16(lo+26,true)+v.getUint16(lo+28,true);
  out.push({name,flag:v.getUint16(p+8,true)&~8,meth:v.getUint16(p+10,true),time:v.getUint16(p+12,true),date:v.getUint16(p+14,true),crc:v.getUint32(p+16,true),usz:v.getUint32(p+24,true),attr:v.getUint32(p+38,true),nameB:u.subarray(p+46,p+46+nl),data:u.subarray(ds,ds+v.getUint32(p+20,true))});p+=46+nl+el+cl}return out}
async function zipRead(en){return en.meth==0?en.data:pipeZ(en.data,new DecompressionStream("deflate-raw"))}
async function zipSet(en,raw){en.crc=crc32(raw);en.usz=raw.length;en.data=await pipeZ(raw,new CompressionStream("deflate-raw"));en.meth=8}
function zipBuild(list){const parts=[],cen=[];let off=0;
 for(const e of list){const h=new Uint8Array(30),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,e.flag,true);v.setUint16(8,e.meth,true);v.setUint16(10,e.time,true);v.setUint16(12,e.date,true);v.setUint32(14,e.crc,true);v.setUint32(18,e.data.length,true);v.setUint32(22,e.usz,true);v.setUint16(26,e.nameB.length,true);
  const c=new Uint8Array(46),w=new DataView(c.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,e.flag,true);w.setUint16(10,e.meth,true);w.setUint16(12,e.time,true);w.setUint16(14,e.date,true);w.setUint32(16,e.crc,true);w.setUint32(20,e.data.length,true);w.setUint32(24,e.usz,true);w.setUint16(28,e.nameB.length,true);w.setUint32(38,e.attr,true);w.setUint32(42,off,true);
  parts.push(h,e.nameB,e.data);cen.push(c,e.nameB);off+=30+e.nameB.length+e.data.length}
 const cs=cen.reduce((a,b)=>a+b.length,0),z=new Uint8Array(22),v=new DataView(z.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,list.length,true);v.setUint16(10,list.length,true);v.setUint32(12,cs,true);v.setUint32(16,off,true);
 return new Blob([...parts,...cen,z],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"})}
const fromB64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};
const NS={w:"http://schemas.openxmlformats.org/wordprocessingml/2006/main",wp:"http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing",a:"http://schemas.openxmlformats.org/drawingml/2006/main",pic:"http://schemas.openxmlformats.org/drawingml/2006/picture",r:"http://schemas.openxmlformats.org/officeDocument/2006/relationships"};
function zipAdd(list,name,u8){const en={name,flag:0,meth:0,time:0,date:0x5A21,crc:crc32(u8),usz:u8.length,attr:0,nameB:new TextEncoder().encode(name),data:u8};const i=list.findIndex(e=>e.name==name);if(i>=0)list[i]=en;else list.push(en)}
async function fillReceipt(b64,f){const list=unzipDir(fromB64(b64)),en=list.find(e=>e.name=="word/document.xml");if(!en)throw new Error("ไฟล์นี้ไม่ใช่เอกสาร Word");
 const W=NS.w,doc=new DOMParser().parseFromString(new TextDecoder().decode(await zipRead(en)),"application/xml");
 if(doc.getElementsByTagName("parsererror").length)throw new Error("อ่านไฟล์ Word ไม่ได้");
 const all=t=>[...doc.getElementsByTagNameNS(W,t)],txt=n=>[...n.getElementsByTagNameNS(W,"t")].map(t=>t.textContent).join("");
 const runRp=n=>n&&[...n.getElementsByTagNameNS(W,"rPr")].find(x=>x.parentNode.localName=="r"),markRp=n=>n&&[...n.getElementsByTagNameNS(W,"rPr")].find(x=>x.parentNode.localName=="pPr");
 const setP=(p,text,rp)=>{[...p.childNodes].forEach(c=>{if(c.localName!="pPr")p.removeChild(c)});const r=doc.createElementNS(W,"w:r");if(rp)r.appendChild(rp.cloneNode(true));
  const t=doc.createElementNS(W,"w:t");t.setAttributeNS("http://www.w3.org/XML/1998/namespace","xml:space","preserve");t.textContent=text;r.appendChild(t);p.appendChild(r)};
 const setCell=(tc,text,rp)=>{const ps=[...tc.getElementsByTagNameNS(W,"p")];let p=ps[0];if(!p){p=doc.createElementNS(W,"w:p");tc.appendChild(p)}ps.slice(1).forEach(x=>x.parentNode.removeChild(x));setP(p,text,rp)};
 const paras=all("p"),findP=re=>paras.find(p=>re.test(txt(p)));
 /* name + ID on one line, address */
 const pn=findP(/ชื่อผู้รับเงิน/);
 if(pn){const rp=runRp(pn),sameId=/เลขที่บัตร/.test(txt(pn));
  setP(pn,`ชื่อผู้รับเงิน ${f.name}`+(sameId?`      เลขที่บัตรประจำตัวประชาชน ${f.id}`:""),rp);
  if(!sameId){const pi=findP(/เลขที่บัตรประจำตัวประชาชน/);if(pi)setP(pi,`เลขที่บัตรประจำตัวประชาชน ${f.id}`,runRp(pi))}}
 const pa=paras.find(p=>/^\s*ที่อยู่/.test(txt(p)));if(pa)setP(pa,`ที่อยู่ ${f.addr}`,runRp(pa));
 /* table: column under "รายการ" — row 2 = item, row 3 = tax */
 const grid=tr=>{let g=0;return[...tr.childNodes].filter(c=>c.localName=="tc").map(tc=>{const s=tc.getElementsByTagNameNS(W,"gridSpan")[0],n=s?+s.getAttributeNS(W,"val")||+s.getAttribute("w:val")||1:1,o={tc,g,n};g+=n;return o})};
 let done=false;
 for(const tbl of all("tbl")){const trs=[...tbl.childNodes].filter(c=>c.localName=="tr");if(trs.length<3)continue;
  const hd=grid(trs[0]).find(c=>txt(c.tc).trim()=="รายการ");if(!hd)continue;
  const at=tr=>grid(tr).find(c=>hd.g>=c.g&&hd.g<c.g+c.n),c2=at(trs[1]),c3=at(trs[2]);if(!c2||!c3)continue;
  const base=runRp(c3.tc)||runRp(c2.tc)||markRp(c2.tc);setCell(c2.tc,f.b2,base);setCell(c3.tc,f.b3,base);done=true;break}
 if(!done){const one=all("tc").find(c=>txt(c).trim()=="1.");let t=one&&one.nextElementSibling;while(t&&t.localName!="tc")t=t.nextElementSibling;
  if(!t)throw new Error("ไม่เจอช่อง รายการ ในตารางของฟอร์ม");setCell(t,f.b2,runRp(one)||markRp(t))}
 /* Job Code */
 if(f.job){const pj=findP(/Job\s*Code/i);if(pj){const s=txt(pj),m=s.match(/Job\s*Code\s*:?/i),e=m.index+m[0].length,rest=s.slice(e).replace(/^[\s.…_]*/,"");setP(pj,s.slice(0,e)+" "+f.job+(rest?" "+rest:""),runRp(pj))}}
 /* ID card picture, ~4 lines below the payer line, 5.4 cm high */
 if(f.img){const pp=findP(/ผู้จ่ายเงิน/);if(pp){const rid="rIdIdCard1",cy=1944000,cx=Math.round(cy*f.img.w/f.img.h);
   const frag=new DOMParser().parseFromString(`<w:p xmlns:w="${NS.w}" xmlns:wp="${NS.wp}" xmlns:a="${NS.a}" xmlns:pic="${NS.pic}" xmlns:r="${NS.r}"><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="9101" name="ID card"/><a:graphic><a:graphicData uri="${NS.pic}"><pic:pic><pic:nvPicPr><pic:cNvPr id="9101" name="idcard.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`,"application/xml");
   let anchor=pp;while(anchor.parentNode&&anchor.parentNode.localName!="body")anchor=anchor.parentNode;
   /* drop empty paragraphs right after, so the page does not spill over */
   let nx=anchor.nextElementSibling;while(nx&&nx.localName=="p"&&!txt(nx).trim()&&!nx.getElementsByTagNameNS(W,"sectPr").length&&!nx.getElementsByTagNameNS(W,"drawing").length){const k=nx.nextElementSibling;nx.parentNode.removeChild(nx);nx=k}
   const ref=anchor.nextSibling,ins=n=>anchor.parentNode.insertBefore(n,ref);
   for(let i=0;i<4;i++)ins(doc.createElementNS(W,"w:p"));ins(doc.importNode(frag.documentElement,true));
   const re=list.find(e=>e.name=="word/_rels/document.xml.rels"),rd=new DOMParser().parseFromString(new TextDecoder().decode(await zipRead(re)),"application/xml"),RN="http://schemas.openxmlformats.org/package/2006/relationships";
   [...rd.getElementsByTagNameNS(RN,"Relationship")].filter(x=>x.getAttribute("Id")==rid).forEach(x=>x.remove());
   const rel=rd.createElementNS(RN,"Relationship");rel.setAttribute("Id",rid);rel.setAttribute("Type",NS.r+"/image");rel.setAttribute("Target","media/idcard_print.jpg");rd.documentElement.appendChild(rel);
   await zipSet(re,new TextEncoder().encode(new XMLSerializer().serializeToString(rd)));
   const ct=list.find(e=>e.name=="[Content_Types].xml"),cd=new DOMParser().parseFromString(new TextDecoder().decode(await zipRead(ct)),"application/xml"),CN="http://schemas.openxmlformats.org/package/2006/content-types";
   if(![...cd.getElementsByTagNameNS(CN,"Default")].some(x=>x.getAttribute("Extension").toLowerCase()=="jpg")){const d=cd.createElementNS(CN,"Default");d.setAttribute("Extension","jpg");d.setAttribute("ContentType","image/jpeg");cd.documentElement.insertBefore(d,cd.documentElement.firstChild);await zipSet(ct,new TextEncoder().encode(new XMLSerializer().serializeToString(cd)))}
   zipAdd(list,"word/media/idcard_print.jpg",f.img.u8)}}
 /* PDF only: the tick boxes are Word objects the renderer skips, so draw them as ☐ */
 if(f.boxes)for(const p of paras)for(const r of [...p.getElementsByTagNameNS(W,"r")]){const s=txt(r).trim();if(/^(เงินสด|เช็ค)/.test(s)){const b=r.cloneNode(true);[...b.childNodes].forEach(c=>{if(c.localName!="rPr")b.removeChild(c)});const t=doc.createElementNS(W,"w:t");t.setAttributeNS("http://www.w3.org/XML/1998/namespace","xml:space","preserve");t.textContent="☐ ";b.appendChild(t);r.parentNode.insertBefore(b,r)}}
 await zipSet(en,new TextEncoder().encode(new XMLSerializer().serializeToString(doc)));
 return zipBuild(list)}
/* Word -> PDF: render the filled form, photograph each page, wrap the pictures in a PDF.
 * The three libraries ship inside this file (Buzz pages can't load scripts from the web). */
async function docxToPdf(blob){const L=loadVendor();const host=document.createElement("div");
 host.style.cssText="position:fixed;left:-20000px;top:0;background:#fff;color:#000";document.body.appendChild(host);
 try{await L.docx.renderAsync(blob,host,host,{className:"docx",inWrapper:false,breakPages:true,ignoreLastRenderedPageBreak:true,experimental:true,useBase64URL:true});
  if(document.fonts)await document.fonts.ready;
  await Promise.all([...host.querySelectorAll("img")].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r})));
  const out=[];for(const pg of host.querySelectorAll("section.docx")){const c=await L.html2canvas(pg,{scale:2.5,backgroundColor:"#ffffff",logging:false,useCORS:true});
   out.push({w:pg.offsetWidth,h:pg.offsetHeight,pw:c.width,ph:c.height,jpg:new Uint8Array(await (await new Promise(r=>c.toBlob(r,"image/jpeg",.92))).arrayBuffer())})}
  if(!out.length)throw new Error("แปลงฟอร์มเป็น PDF ไม่ได้");return makePdf(out)}finally{host.remove()}}
function makePdf(pages){const enc=new TextEncoder(),parts=[],offs=[];let len=0;const push=x=>{const u=typeof x=="string"?enc.encode(x):x;parts.push(u);len+=u.length};
 push("%PDF-1.4\n");offs[1]=len;push("1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n");
 offs[2]=len;push(`2 0 obj<</Type/Pages/Kids[${pages.map((_,k)=>`${3+3*k} 0 R`).join(" ")}]/Count ${pages.length}>>endobj\n`);
 pages.forEach((p,k)=>{const a=3+3*k,W=(p.w*.75).toFixed(2),H=(p.h*.75).toFixed(2),cs=`q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
  offs[a]=len;push(`${a} 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</Im0 ${a+2} 0 R>>>>/Contents ${a+1} 0 R>>endobj\n`);
  offs[a+1]=len;push(`${a+1} 0 obj<</Length ${cs.length}>>stream\n${cs}\nendstream\nendobj\n`);
  offs[a+2]=len;push(`${a+2} 0 obj<</Type/XObject/Subtype/Image/Width ${p.pw}/Height ${p.ph}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.jpg.length}>>stream\n`);push(p.jpg);push("\nendstream\nendobj\n")});
 const n=3+3*pages.length,xo=len;let x=`xref\n0 ${n}\n0000000000 65535 f \n`;for(let i=1;i<n;i++)x+=String(offs[i]).padStart(10,"0")+" 00000 n \n";
 push(x+`trailer<</Size ${n}/Root 1 0 R>>\nstartxref\n${xo}\n%%EOF\n`);return new Blob(parts,{type:"application/pdf"})}
const dShort=r=>{const [y,m,d]=r.d.split("-").map(Number);return `${d} ${MS[m-1]} ${String(y+543).slice(2)}`};
function renderRcpt(){const p=P[rPid];if(!p)return;const c=crew[rPid]||{},mk=master(),t=mk&&blobs.tpl[mk],key=dk(rPid);
 $("rT").textContent="ใบแทนใบเสร็จรับเงิน · "+p.name;
 $("rFile").innerHTML=blobs.tpl.master?`ฟอร์มต้นแบบ (ใช้กับทุกคน): <b>${esc(blobs.tpl.master.name)}</b>`:`<span class="em">ยังไม่มีฟอร์มต้นแบบ · กด เพิ่มฟอร์ม แล้วเลือกไฟล์ Word (.docx) ที่ใช้กับฟรีแลนซ์ทุกคน</span>`;
 $("rUpL").textContent=blobs.tpl.master?"เปลี่ยนฟอร์ม":"เพิ่มฟอร์ม";
 const miss=[[!c.th,"ชื่อ-นามสกุล"],[!c.ti,"คำนำหน้า"],[!c.idno,"เลขบัตรประชาชน"],[!c.addr,"ที่อยู่"],[!blobs.idc[key],"รูปบัตรประชาชน"]].filter(x=>x[0]).map(x=>x[1]);
 $("rWarn").innerHTML=miss.length?`ข้อมูลของ ${esc(p.name)} ยังไม่ครบ: ${miss.join(" · ")} <button class="mini" data-dedit="${esc(rPid)}">กรอกข้อมูล</button>`:"";$("rWarn").hidden=!miss.length;
 const from=TODAY.slice(0,8)+"01",mine=$("rMine").checked;
 const list=rows.filter(r=>r.d>=from&&!r.x&&(!mine||people(r).includes(rPid))).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
 $("rList").innerHTML=list.length?list.map(r=>{const inn=people(r).includes(rPid);
  return `<div class="ritem ${r.p}"><span class="dt">${dShort(r)}</span><span><span class="pg ${r.p}">${r.p=="per"?"PER":r.p=="yin"?"ยินดี":"อื่น ๆ"}</span>${esc(r.t)}${r.j?`<span class="jcb">${esc(r.j)}</span>`:""}${inn?'<span class="in">อยู่ในทีม</span>':""}</span><span class="rbs"><button class="mini" data-rword="${esc(r.id)}" ${t?"":"disabled"} title="ไฟล์ Word ที่เติมข้อมูลแล้ว">Word</button><button class="rbtn" data-rprint="${esc(r.id)}" ${t?"":"disabled"} title="${t?"สร้างไฟล์ PDF พร้อมพิมพ์":"เพิ่มฟอร์มต้นแบบก่อน"}">${PRN}Print</button></span><span class="b2">${esc(b2Text(p,r))} · ${b3Text(p)}${r.j?" · Job Code: "+esc(r.j):""}</span></div>`}).join("")
  :`<div class="empty">${mine?"ยังไม่มีเทปตั้งแต่เดือนนี้ที่ "+esc(p.name)+" อยู่ในทีม · เอาติ๊กด้านบนออกเพื่อดูทุกเทป":"ยังไม่มีเทปตั้งแต่เดือนนี้"}</div>`;
 $("rWht").innerHTML=WHTQ.map(([q,l])=>{const f=blobs.wht[key+"-"+q];
  return `<div class="wrow"><b>${l}</b><span class="em">${f?esc(f.name)+" · "+kb(f.size||0):"ยังไม่มีไฟล์"}</span><label class="mini up">${f?"เปลี่ยนไฟล์":"เพิ่มไฟล์"}<input type="file" data-wup="${q}" accept=".pdf,.docx,.jpg,.jpeg,.png,application/pdf,image/*" hidden></label><button class="rbtn" data-wprint="${q}" ${f?"":"disabled"}>${PRN}Print</button></div>`}).join("")}
function openRcpt(id){if(!(own&&ownS)){toast("ใบเสร็จเปิดได้เฉพาะผู้ดูแลตาราง");return}rPid=id;
 $("rMine").checked=rows.some(r=>r.d>=TODAY.slice(0,8)+"01"&&!r.x&&people(r).includes(id));renderRcpt();$("rdlg").classList.add("on")}
async function uploadMaster(file){if(!file)return;if(!/\.docx$/i.test(file.name)){toast("ใช้ได้เฉพาะไฟล์ Word .docx");return}
 const u=new Uint8Array(await file.arrayBuffer());if(u[0]!=0x50||u[1]!=0x4b){toast("ไฟล์นี้ไม่ใช่ .docx");return}
 try{await putBlob("tpl","master",u,{name:file.name,size:file.size},(i,n)=>$("rUpL").textContent=`กำลังอัปโหลด ${i}/${n}…`);toast("บันทึกฟอร์มต้นแบบแล้ว · ใช้กับทุกคน")}
 catch(e){toast("อัปโหลดไม่สำเร็จ · "+((e&&e.message)||"ลองใหม่"))}renderRcpt()}
async function uploadWht(q,file){if(!file)return;const key=dk(rPid)+"-"+q;
 if(file.size>15*1048576){toast("ไฟล์ใหญ่เกิน 15 MB");return}
 try{await putBlob("wht",key,new Uint8Array(await file.arrayBuffer()),{name:file.name,size:file.size});toast("บันทึกไฟล์ "+file.name+" แล้ว")}
 catch(e){toast("อัปโหลดไม่สำเร็จ · "+((e&&e.message)||"ลองใหม่"))}renderRcpt()}
const safeName=s=>s.replace(/[\\/:*?"<>|]+/g," ").replace(/\s+/g," ").slice(0,120).trim();
/** Hands a file to the browser's own download. */
async function saveFile(filename,data){const blob=data instanceof Blob?data:new Blob([data]),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=filename;a.style.display="none";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
const failMsg=e=>"ไม่สำเร็จ · "+((e&&e.message)||"ลองใหม่");
async function buildReceipt(r,forPdf){const p=P[rPid],c=crew[rPid]||{},key=dk(rPid);let img=null;
 if(blobs.idc[key]){const m=blobs.idc[key];img={u8:fromB64(await getBlob("idc",key)),w:m.w||856,h:m.h||540}}
 return fillReceipt(await getBlob("tpl",master()),{name:`${c.ti||""}${c.th||""}`,id:fmtId(c.idno),addr:c.addr||"",b2:b2Text(p,r),b3:b3Text(p),job:r.j||"",img,boxes:forPdf})}
async function printRcpt(btn,rid,word){const p=P[rPid],r=rows.find(x=>x.id==rid);if(!p||!r)return;const old=btn.innerHTML;btn.disabled=true;btn.textContent=word?"…":"กำลังสร้าง PDF…";
 try{const fn=safeName(`ใบแทนใบเสร็จ ${p.name} ${dShort(r)} ${r.t}`);
  if(word)await saveFile(fn+".docx",await buildReceipt(r,false));
  else await saveFile(fn+".pdf",await docxToPdf(await buildReceipt(r,true)));
  toast(word?"บันทึกไฟล์ Word แล้ว":"บันทึก PDF แล้ว · เปิดไฟล์แล้วสั่งพิมพ์ได้เลย")}
 catch(e){console.error("CAMQ receipt",e);toast(failMsg(e))}btn.disabled=false;btn.innerHTML=old}
async function printWht(btn,q){const p=P[rPid],key=dk(rPid)+"-"+q,m=blobs.wht[key];if(!p||!m)return;const old=btn.innerHTML;btn.disabled=true;btn.textContent="…";
 try{const ext=(m.name.match(/\.[a-z0-9]+$/i)||[".pdf"])[0].toLowerCase(),l=WHTQ.find(x=>x[0]==q)[1];
  await saveFile(safeName(`หนังสือรับรองหัก ณ ที่จ่าย ${p.name} ${l}`)+ext,new Blob([fromB64(await getBlob("wht",key))]));toast("บันทึกไฟล์แล้ว · เปิดไฟล์แล้วสั่งพิมพ์ได้เลย")}
 catch(e){toast(failMsg(e))}btn.disabled=false;btn.innerHTML=old}
$("rClose").onclick=()=>$("rdlg").classList.remove("on");
$("rdlg").addEventListener("click",e=>{if(e.target==$("rdlg"))$("rdlg").classList.remove("on");
 let b=e.target.closest("[data-rprint]");if(b){printRcpt(b,b.dataset.rprint,false);return}
 b=e.target.closest("[data-rword]");if(b){printRcpt(b,b.dataset.rword,true);return}
 b=e.target.closest("[data-wprint]");if(b)printWht(b,b.dataset.wprint)});
$("rdlg").addEventListener("change",e=>{const w=e.target.closest("[data-wup]");if(w){const f=w.files[0];w.value="";uploadWht(w.dataset.wup,f)}});
$("rMine").addEventListener("change",renderRcpt);
$("rUp").addEventListener("change",e=>{const f=e.target.files[0];e.target.value="";uploadMaster(f)});
/* person dialog: contact, bank, ID card */
let pImg=null;
function openPerson(id){if(!(own&&ownS)){toast("ดูได้อย่างเดียว · แก้ไขได้เฉพาะผู้ดูแลตาราง");return}if(!guard())return;
 const isNew=id=="new",p=isNew?{id:"new",name:"",role:rfilt!="all"?rfilt:"cam"}:P[id],c=isNew?{}:crew[id]||{};if(!p)return;dirEdit=id;pImg=null;
 $("pT").textContent=isNew?"เพิ่มฟรีแลนซ์":"ข้อมูล "+p.name;$("dSave").dataset.id=id;
 $("dN").value=p.name||"";$("dR").innerHTML=RORD.map(r=>`<option value="${r}" ${r==p.role?"selected":""}>${ROLES[r]}</option>`).join("");
 $("dTi").value=c.ti||"";$("dTh").value=c.th||"";$("dEn").value=c.en||"";$("dP").value=c.phone||"";$("dB").value=c.bank||"";$("dA").value=c.acct||"";$("dId").value=c.idno||"";$("dAd").value=c.addr||"";
 const key=dk(id),m=!isNew&&blobs.idc[key];$("dImgP").innerHTML=m?'<span class="em">กำลังโหลดรูป…</span>':'<span class="em">ยังไม่มีรูปบัตร</span>';$("dImgL").textContent=m?"เปลี่ยนรูปบัตร":"เพิ่มรูปบัตรประชาชน";
 if(m)getBlob("idc",key).then(b=>{if(dirEdit==id)$("dImgP").innerHTML=`<img alt="รูปบัตรประชาชน" src="data:image/jpeg;base64,${b}">`}).catch(()=>{$("dImgP").innerHTML='<span class="em">โหลดรูปไม่ได้</span>'});
 $("pdlg").classList.add("on");$("dN").focus()}
function closePerson(){$("pdlg").classList.remove("on");dirEdit=null;pImg=null;renderDir()}
$("dImg").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;
 try{pImg=await shrinkImg(f);$("dImgP").innerHTML=`<img alt="รูปบัตรประชาชน" src="${URL.createObjectURL(new Blob([pImg.u8],{type:"image/jpeg"}))}">`;$("dImgL").textContent="เปลี่ยนรูปบัตร"}catch(err){toast(err.message)}});
$("pCancel").onclick=closePerson;$("pdlg").addEventListener("click",e=>{if(e.target==$("pdlg"))closePerson()});
$("pfrm").addEventListener("submit",async e=>{e.preventDefault();const id=$("dSave").dataset.id,name=$("dN").value.trim();if(!name){$("dN").focus();return}
 const role=$("dR").value,c={ti:$("dTi").value,th:$("dTh").value.trim(),en:$("dEn").value.trim(),phone:$("dP").value.trim(),bank:$("dB").value.trim(),acct:$("dA").value.trim(),idno:fmtId($("dId").value),addr:$("dAd").value.replace(/\s+/g," ").trim()};
 const isNew=id=="new",pid=isNew?"p"+Date.now().toString(36)+Math.random().toString(36).slice(2,5):id,ord=isNew?Date.now()/1e9+100:P[pid].ord,img=pImg;
 $("dSave").disabled=true;
 const ok=await putPerson(pid,{name,role,ord},c);
 if(ok&&img){try{$("dSave").textContent="กำลังบันทึกรูป…";await putBlob("idc",dk(pid),img.u8,{name:"idcard.jpg",size:img.u8.length,w:img.w,h:img.h})}catch(err){toast("บันทึกรูปบัตรไม่สำเร็จ · "+((err&&err.message)||"ลองใหม่"))}}
 $("dSave").disabled=false;$("dSave").textContent="บันทึก";
 if(ok){closePerson();toast((isNew?"เพิ่ม ":"บันทึกข้อมูล ")+name+" แล้ว");if($("rdlg").classList.contains("on"))renderRcpt()}});

/* ---------- import and backup ---------- */
const ALL_COLS=MAIN_COLS.concat(SECRET_COLS);
/** Accepts {col:{id:data}}, {col:[{id,data}|{id,...}]} or the same under "collections". */
function readExport(o){const src=o&&o.collections&&typeof o.collections=="object"?o.collections:o,out={};
 for(const col of ALL_COLS){const v=src&&src[col];if(!v)continue;const m=out[col]={};
  const put=(id,d)=>{if(id==null||!d||typeof d!="object")return;const {id:_x,...data}=d;m[String(id)]=data};
  if(Array.isArray(v))v.forEach(x=>x&&put(x.id??x.key,x.data&&typeof x.data=="object"&&!Array.isArray(x.data)?x.data:x));
  else for(const id in v)put(id,v[id]&&v[id].data&&typeof v[id].data=="object"&&Object.keys(v[id]).every(k=>["data","version","updatedAt","id"].includes(k))?v[id].data:v[id])}
 return out}
async function importFiles(files){if(!(own&&ownS)){toast("นำเข้าได้เฉพาะผู้ดูแลตาราง");return}
 const merged={};
 for(const f of files){let o;try{o=JSON.parse(await f.text())}catch(e){toast("อ่านไฟล์ "+f.name+" ไม่ได้ (ต้องเป็น .json)");return}
  const x=readExport(o);for(const col in x)Object.assign(merged[col]??={},x[col])}
 // parts before the records that point at them, so a file is never half there
 // past shoots go into one archive record per year (Buzz holds at most 256 unconfirmed sends per device)
 const sh=merged.shoots??={};for(const a of Object.values(merged.archive||{}))if(a&&a.rows)for(const id in a.rows)if(!(id in sh))sh[id]=a.rows[id];
 const ar=merged.archive={},live=new Set(main.docs("shoots").map(x=>x.id));
 for(const id of Object.keys(sh)){const d=sh[id];if(d.del||!/^\d{4}-/.test(d.d||"")||d.d>=CUT)continue;(ar["y"+d.d.slice(0,4)]??={rows:{}}).rows[id]=d;if(!live.has(id))delete sh[id]}
 const order=["tplpart","idcpart","whtpart","tpl","idc","wht","people","crew","archive","shoots"],jobs=[];
 for(const col of order)for(const id in merged[col]||{})jobs.push([col,id,merged[col][id]]);
 if(!jobs.length){toast("ไม่พบข้อมูลในไฟล์");return}
 importing=true;let done=0,fail=0,skip=0;
 for(const [col,id,data] of jobs){const st=storeOf(col);
  status(`กำลังนำเข้า ${++done}/${jobs.length}…`);
  try{if(col=="shoots"&&data.del)await st.remove(col,id);
   else{const r=await st.change(col,id,h=>h&&JSON.stringify(h)===JSON.stringify(data)?h:data);if(r&&r.data===undefined)skip++}}
  catch(e){fail++;console.error("CAMQ import",col,id,e)}}
 importing=false;sync();toast(fail?`นำเข้า ${jobs.length-fail} รายการ · ไม่สำเร็จ ${fail} รายการ ลองนำเข้าไฟล์เดิมอีกครั้งได้`:`นำเข้าครบ ${jobs.length} รายการแล้ว`)}
$("impF").addEventListener("change",e=>{const f=[...e.target.files];e.target.value="";if(f.length)importFiles(f)});
$("expBtn").addEventListener("click",()=>{const o={exportedAt:new Date().toISOString(),collections:{}};
 for(const col of ALL_COLS){const st=storeOf(col);if(st===sec&&!seeS)continue;o.collections[col]=byId(st,col)}
 saveFile(`cameraman-queue-backup-${TODAY}.json`,new Blob([JSON.stringify(o)],{type:"application/json"}));toast("บันทึกไฟล์สำรองแล้ว · เก็บไว้ในที่ปลอดภัย มีข้อมูลบัญชีและบัตรประชาชน")});

mergeP();merge();render();sync();
main.start();if(split)sec.start();
return()=>{dead=true;dropFonts();clearTimeout(toastT);main.dispose();if(split)sec.dispose();SR.innerHTML=""};
}

const ICON = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#8b41f2"/><path d="M12 4.5l2 4.9 5.3.4-4 3.4 1.3 5.2-4.6-2.8-4.6 2.8 1.3-5.2-4-3.4 5.3-.4z" fill="#41FFA7"/></svg>');

export function apply(ctx) {
  const React = ctx.react;
  function QueuePage() {
    const ref = React.useRef(null);
    React.useEffect(() => mountQueue(ref.current, ctx.relay), []);
    return React.createElement("div", { ref, style: { width: "100%", height: "100%", minWidth: 0, minHeight: 0, flex: "1 1 auto" } });
  }
  ctx.pages.register({ id: "queue", title: "Cameraman Queue", primary: true, layout: "workspace", icon: ICON, component: QueuePage });
}
