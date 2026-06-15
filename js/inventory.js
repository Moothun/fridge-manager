import { STAPLES, ING } from "./data.js";
import { DB, save, today, iso, parseISO, addDays } from "./state.js";
import {
  urgency, daysLeft, URG_RANK, badgeFor, STORE_ICON, STORE_LABEL, amountLabel, fmtBE, expMeta,
} from "./expiry.js";
import { toast } from "./toast.js";

export function availableNames(){const s=new Set(STAPLES);DB.inventory.forEach(i=>s.add(i.name));return s;}
export function nearExpiryNames(){const s=new Set();DB.inventory.forEach(i=>{const d=daysLeft(i);if(d!=null&&d<=3)s.add(i.name);});return s;}
export function lotsOf(name){return DB.inventory.filter(i=>i.name===name).sort((a,b)=>{const da=daysLeft(a),db_=daysLeft(b);return (da==null?1e9:da)-(db_==null?1e9:db_);});}

// หมวดสำหรับแท็บ
export function groupOf(name){
  if(name==="เต้าหู้")return "veg";
  const e=ING[name];if(!e)return "veg";
  if(e.cat==="seafood")return "seafood";
  if(e.cat==="meat")return "meat";
  if(e.cat==="fruit")return "fruit";
  if(e.cat==="dairy")return "dairy";
  if(e.cat==="sauce")return "sauce";
  if(e.cat==="dry")return "dry";
  return "veg";
}
const TABS=[["all","ทั้งหมด"],["meat","เนื้อสัตว์"],["seafood","ทะเล"],["veg","ผัก"],["fruit","ผลไม้"],["dairy","ผลิตภัณฑ์นม"],["sauce","ซอสและเครื่องปรุง"],["dry","ข้าวและของแห้ง"]];
// หมวดสำหรับ dropdown ตอนเพิ่มของ (ไม่รวม "ทั้งหมด")
export const CATS=TABS.filter(t=>t[0]!=="all");
// หมวดของล็อต: ใช้ category ที่ผู้ใช้เลือกตอนเพิ่ม ถ้าไม่มีค่อย fallback เดาจากชื่อ
export function itemGroup(it){return it.category||groupOf(it.name);}
// ไอคอนตามหมวด (ใช้ในหัวฟอร์มแก้ไข)
const CAT_ICON={meat:"ti-meat",seafood:"ti-fish",veg:"ti-leaf",fruit:"ti-apple",dairy:"ti-milk",sauce:"ti-bottle",dry:"ti-bowl"};
// นับวันที่ผ่านมาตั้งแต่ซื้อ (fmtBE/expMeta ใช้ร่วมจาก expiry.js)
function dayAgo(isoStr){const d=Math.round((today()-parseISO(isoStr))/86400000);if(d<=0)return "วันนี้";if(d===1)return "เมื่อวาน";return `${d} วันก่อน`;}
let invTab="all";let invSearch="";
export function setTab(t){invTab=t;renderInventory();}
export function setSearch(v){
  invSearch=v;renderInventory(true);
  const el=document.getElementById("inv-search");if(el){el.focus();const x=el.value;el.value="";el.value=x;}
}

function lotRow(it){
  const srcLabel=it.expiryISO==null?"ไม่ติดตามอายุ":it.expirySource==="user"?"กำหนดเอง":it.expirySource==="label"?"จากฉลาก":"ประเมิน";
  return `<div class="lot"><span class="store" title="${STORE_LABEL[it.storage]}">${STORE_ICON[it.storage]}</span>
    <div class="info" onclick="openLotEdit('${it.id}')" style="cursor:pointer"><div class="t">${it.name} <span class="mini">${amountLabel(it)}</span> <span class="mini" style="color:var(--brand-dk)">แก้</span></div>
    <div class="s">${STORE_LABEL[it.storage]} · ${srcLabel}</div></div>
    ${badgeFor(it)}<div class="lotact"><button class="eat" onclick="removeLot('${it.id}','eaten')" title="กินแล้ว/ใช้แล้ว" aria-label="กินแล้ว"><i class="ti ti-check"></i></button><button onclick="removeLot('${it.id}','thrown')" title="ทิ้ง" aria-label="ทิ้ง"><i class="ti ti-trash"></i></button></div></div>`;
}
export function renderInventory(skipAnim){
  const all=[...DB.inventory].sort((a,b)=>URG_RANK[urgency(a)]-URG_RANK[urgency(b)]||(daysLeft(a)??1e9)-(daysLeft(b)??1e9));
  const tabBar=`<div class="invtabs">${TABS.map(([k,l])=>{const c=k==="all"?all.length:all.filter(i=>itemGroup(i)===k).length;return `<span class="invtab ${invTab===k?"on":""}" onclick="setTab('${k}')">${l}${c?` (${c})`:""}</span>`;}).join("")}</div>`;
  const searchBox=`<div class="searchwrap"><i class="ti ti-search"></i><input id="inv-search" class="searchin" type="text" placeholder="ค้นหาของในคลัง" value="${invSearch}" oninput="setSearch(this.value)" autocomplete="off"></div>`;
  const q=invSearch.trim();
  let items=invTab==="all"?all:all.filter(i=>itemGroup(i)===invTab);
  if(q)items=items.filter(i=>i.name.includes(q));
  let html=tabBar+searchBox;
  if(all.length===0)html+=`<div class="empty">ตู้เย็นว่าง — กดปุ่ม ＋ เพิ่ม ด้านล่างเพื่อเริ่ม</div>`;
  else if(items.length===0)html+=`<div class="empty">${q?`ไม่พบ "${q}" ในคลัง`:"ไม่มีของในหมวดนี้"}</div>`;
  else if(invTab==="all"){
    // จัดกลุ่มตามหมวด (ของในหมวดเรียงตามความด่วนอยู่แล้วจาก all)
    CATS.forEach(([k,l])=>{
      const inCat=items.filter(i=>itemGroup(i)===k);
      if(!inCat.length)return;
      html+=`<div class="catgrp"><div class="catgrp-h"><i class="ti ${CAT_ICON[k]||"ti-tools-kitchen-2"}"></i> <span>${l}</span> <span class="mini">${inCat.length} ชิ้น</span></div>`;
      inCat.forEach(it=>{html+=lotRow(it);});
      html+=`</div>`;
    });
  } else {
    items.forEach(it=>{html+=lotRow(it);});
  }
  document.getElementById("inv-host").innerHTML=html;
  // alert
  const exp=DB.inventory.filter(i=>{const d=daysLeft(i);return d!=null&&d<0;}).length;
  const soon=DB.inventory.filter(i=>{const d=daysLeft(i);return d!=null&&d>=0&&d<=3;}).length;
  let a="";
  if(exp>0)a+=`<div class="alert danger"><i class="ti ti-alert-triangle"></i> <b>${exp} ชิ้นหมดอายุแล้ว</b> ควรทิ้งหรือเช็คก่อนใช้</div>`;
  if(soon>0)a+=`<div class="alert warn"><i class="ti ti-clock"></i> <span><b>${soon} ชิ้นใกล้หมดอายุ</b> (ภายใน 3 วัน)</span><button onclick="go('rec')">หาเมนูใช้ของพวกนี้</button></div>`;
  document.getElementById("alert-host").innerHTML=a;
  // nav badge — แยกส้ม(ใกล้หมด)+แดง(หมดอายุ)
  const nbWrap=document.getElementById("nav-badge");
  const nbSoon=document.getElementById("nb-soon"),nbExp=document.getElementById("nb-exp");
  if(nbWrap&&nbSoon&&nbExp){
    if(soon>0){nbSoon.style.display="";nbSoon.textContent=soon;}else nbSoon.style.display="none";
    if(exp>0){nbExp.style.display="";nbExp.textContent=exp;}else nbExp.style.display="none";
    nbWrap.style.display=(soon+exp>0)?"flex":"none";
  }
}
export function logEvent(name,action){DB.log.push({name,action,dateISO:iso(today())});}
let lastRemoved=null;
export function removeLot(id,action){
  const it=DB.inventory.find(i=>i.id===id);if(!it)return;
  logEvent(it.name,action);
  lastRemoved={item:{...it},logEntry:DB.log[DB.log.length-1]};
  DB.inventory=DB.inventory.filter(i=>i.id!==id);
  save();renderInventory();
  toast(action==="eaten"?("กินแล้ว: "+it.name):("ทิ้ง: "+it.name),{label:"เลิกทำ",fn:undoRemove});
}
export function undoRemove(){
  if(!lastRemoved)return;
  DB.inventory.push(lastRemoved.item);
  DB.log=DB.log.filter(e=>e!==lastRemoved.logEntry);
  lastRemoved=null;save();renderInventory();toast("เลิกทำแล้ว ✓");
}

// ---------- แตะแก้ของในคลัง (sheet) ----------
function closeLotSheet(){const b=document.getElementById("sheet-bg");if(b)b.classList.remove("open");}
export function openLotEdit(id){
  const it=DB.inventory.find(x=>x.id===id);if(!it)return;
  const e=ING[it.name]||{};
  const cat=itemGroup(it);
  const icon=CAT_ICON[cat]||"ti-tools-kitchen-2";
  const cats=CATS.map(([k,l])=>`<option value="${k}" ${cat===k?"selected":""}>${l}</option>`).join("");
  const stores=["fridge","freezer","pantry"].map(s=>`<option value="${s}" ${it.storage===s?"selected":""}>${STORE_LABEL[s]}</option>`).join("");
  const qtyCtrl=it.measureType==="count"
    ? `<input id="edit-count" type="number" min="0" value="${it.amount.count??1}">`
    : `<select id="edit-level">${[["full","เต็ม"],["half","ครึ่ง"],["low","เหลือน้อย"]].map(([v,l])=>`<option value="${v}" ${it.amount.level===v?"selected":""}>${l}</option>`).join("")}</select>`;
  const bought=(it.amount&&it.amount.bought)?it.amount.bought:"—";
  const boughtDate=it.addedISO?`${fmtBE(it.addedISO)} <span class="le-sub">· ${dayAgo(it.addedISO)}</span>`:"—";
  const em=expMeta(it.expiryISO||"");
  const expCtrl=e.untracked
    ? `<div class="le-ro">ไม่ติดตามอายุ</div>`
    : `<div class="le-exp${em.cls?" "+em.cls:""}" id="exp-box">
         <span id="exp-disp">${em.text}</span>
         <i class="ti ti-calendar" aria-hidden="true"></i>
         <input id="edit-exp" type="date" value="${it.expiryISO||""}" onchange="lotExpChange(this.value)" onclick="this.showPicker&&this.showPicker()">
       </div>`;
  document.getElementById("sheet").innerHTML=`
    <div class="le-head">
      <div class="le-title"><i class="ti ${icon}"></i> <span>${it.name}</span> ${badgeFor(it)}</div>
      <button class="le-x" onclick="closeLotSheetBtn()" aria-label="ปิด"><i class="ti ti-x"></i></button>
    </div>
    <div class="le-row">
      <div class="le-col"><label class="le-lab">หมวดหมู่</label><select id="edit-cat">${cats}</select></div>
      <div class="le-col"><label class="le-lab">ที่เก็บ</label><select id="edit-storage">${stores}</select></div>
    </div>
    <div class="le-row">
      <div class="le-col"><label class="le-lab">ซื้อมา</label><div class="le-ro">${bought}</div></div>
      <div class="le-col"><label class="le-lab">ปริมาณคงเหลือ</label>${qtyCtrl}</div>
    </div>
    <div class="le-row">
      <div class="le-col"><label class="le-lab">ซื้อเมื่อ</label><div class="le-ro">${boughtDate}</div></div>
      <div class="le-col"><label class="le-lab">วันหมดอายุ</label>${expCtrl}</div>
    </div>
    <button class="btn btn-primary btn-block" style="margin-top:12px" onclick="saveLotEdit('${id}')">บันทึก</button>
    <div style="display:flex;gap:8px;margin-top:8px">
      <button class="btn btn-ghost" style="flex:1" onclick="lotAction('${id}','eaten')"><i class="ti ti-check"></i> กินแล้ว</button>
      <button class="btn btn-ghost" style="flex:1" onclick="lotAction('${id}','thrown')"><i class="ti ti-trash"></i> ทิ้ง</button>
    </div>`;
  document.getElementById("sheet-bg").classList.add("open");
}
export function saveLotEdit(id){
  const it=DB.inventory.find(x=>x.id===id);if(!it)return;
  const ct=document.getElementById("edit-cat");if(ct)it.category=ct.value;
  const st=document.getElementById("edit-storage");if(st)it.storage=st.value;
  const ex=document.getElementById("edit-exp");if(ex)it.expiryISO=ex.value||null;
  if(it.measureType==="count"){const c=document.getElementById("edit-count");if(c){const n=Number(c.value);if(n<=0){DB.inventory=DB.inventory.filter(i=>i.id!==id);}else it.amount={count:n};}}
  else{const lv=document.getElementById("edit-level");if(lv){it.amount=it.amount||{};it.amount.level=lv.value;}}
  save();closeLotSheet();toast("บันทึกแล้ว ✓");renderInventory();
}
export function lotExpChange(v){
  const box=document.getElementById("exp-box"),disp=document.getElementById("exp-disp");
  if(!disp)return;
  const m=expMeta(v||"");
  disp.innerHTML=m.text;
  if(box)box.className="le-exp"+(m.cls?" "+m.cls:"");
}
export function lotAction(id,action){removeLot(id,action);closeLotSheet();}
export function closeLotSheetBtn(){closeLotSheet();}
export function monthlyStats(){const t=today();const ym=t.getFullYear()+"-"+t.getMonth();let eaten=0,thrown=0;DB.log.forEach(e=>{const d=parseISO(e.dateISO);if(d&&d.getFullYear()+"-"+d.getMonth()===ym){if(e.action==="eaten")eaten++;else thrown++;}});return{eaten,thrown};}
export function statsCard(){
  const s=monthlyStats();const tot=s.eaten+s.thrown;const rate=tot?Math.round(s.eaten/tot*100):0;
  return `<div class="statrow">
    <div class="hero-rate">
      <div><span class="cnum" data-to="${rate}">0</span><span class="pct">%</span></div>
      <div class="hero-lbl">อัตราใช้ทันเดือนนี้</div>
    </div>
    <div class="hero-side">
      <div class="hero-stat"><span class="cnum ok" data-to="${s.eaten}">0</span><div class="hero-lbl">ใช้ทัน (ชิ้น)</div></div>
      <div class="hero-stat"><span class="cnum" data-to="${s.thrown}">0</span><div class="hero-lbl">ทิ้ง (ชิ้น)</div></div>
    </div>
  </div>`;}
// count-up animation
export function animateCounts(){
  document.querySelectorAll(".cnum").forEach(el=>{
    const to=Number(el.dataset.to||0),dur=550,t0=performance.now();
    (function step(t){const p=Math.min(1,(t-t0)/dur);el.textContent=Math.round(to*(1-Math.pow(1-p,3)));if(p<1)requestAnimationFrame(step);})(t0);
  });
}
// กราฟใช้ของรายวัน (battery style) — รวม log ตามวัน
function dailyUsage(n){
  const rows=[];
  for(let i=n-1;i>=0;i--){
    const dt=addDays(today(),-i);const key=iso(dt);let eat=0,thr=0;
    DB.log.forEach(e=>{if(e.dateISO===key){if(e.action==="eaten")eat++;else thr++;}});
    rows.push({dt,eat,thr});
  }
  return rows;
}
let chartRange=14;
function renderChart(){const h=document.getElementById("chart-host");if(h)h.innerHTML=usageChart();}
export function setChartRange(n){chartRange=n;renderChart();}
function usageChart(){
  const N=chartRange,H=110,WD=["อา","จ","อ","พ","พฤ","ศ","ส"];
  const rows=dailyUsage(N);
  const max=Math.max(3,...rows.map(r=>r.eat+r.thr));
  let totEat=0,totThr=0;rows.forEach(r=>{totEat+=r.eat;totThr+=r.thr;});
  const avg=(totEat/N).toFixed(1);
  const gap=N>20?2:N>10?4:7;
  const bars=rows.map(r=>{
    const tot=r.eat+r.thr;let seg="";
    if(r.thr>0)seg+=`<div style="background:var(--danger);border-radius:3px 3px 0 0;height:${(r.thr/max*H).toFixed(0)}px"></div>`;
    if(r.eat>0)seg+=`<div style="background:var(--brand);border-radius:${r.thr>0?"0":"3px 3px"} 0 0 0;height:${(r.eat/max*H).toFixed(0)}px"></div>`;
    if(tot===0)seg+=`<div style="background:var(--line);border-radius:3px;height:3px"></div>`;
    return `<div class="uc-col">${seg}</div>`;
  }).join("");
  const labs=rows.map((r,i)=>{const t=N<=14?WD[r.dt.getDay()]:(i%5===0?r.dt.getDate():"");return `<div class="uc-lab">${t}</div>`;}).join("");
  const tab=(n,l)=>`<span class="uc-tab${chartRange===n?" on":""}" onclick="setChartRange(${n})">${l}</span>`;
  const periodLbl=N===7?"7 วัน":N===14?"14 วัน":"30 วัน";
  return `<div class="panel">
    <div class="uc-head"><h2 style="margin:0"><i class="ti ti-chart-bar"></i> การใช้ของรายวัน</h2></div>
    <div class="uc-tabs">${tab(7,"1 สัปดาห์")}${tab(14,"2 สัปดาห์")}${tab(30,"1 เดือน")}</div>
    <div class="uc-bars" style="height:${H}px;gap:${gap}px">${bars}</div>
    <div class="uc-labs" style="gap:${gap}px">${labs}</div>
    <div class="uc-legend"><span><i class="dot" style="background:var(--brand)"></i> ใช้ทัน</span><span><i class="dot" style="background:var(--danger)"></i> ทิ้ง</span></div>
    <div class="uc-stats">
      <div class="uc-stat"><div class="sub">ใช้ทันเฉลี่ย/วัน</div><div class="big" style="color:var(--brand-dk)">${avg}</div></div>
      <div class="uc-stat"><div class="sub">ทิ้งรวม ${periodLbl}</div><div class="big" style="color:var(--danger)">${totThr}</div></div>
    </div>
  </div>`;
}
// หน้าแท็บสถิติ — รวมหัวข้อ+การ์ดอัตราใช้ทันเป็นใบเดียว
export function renderStats(){
  const host=document.getElementById("stats-host");
  host.innerHTML=`<div class="panel">
      <h2 style="margin:0 0 12px"><i class="ti ti-chart-bar"></i> สถิติเดือนนี้</h2>
      ${statsCard()}
    </div>`
    +`<div id="chart-host"></div>`
    +`<div class="panel"><div class="sub">อัตราใช้ทัน = สัดส่วนของที่ "ใช้ทัน" ก่อนหมดอายุ เทียบกับที่ทิ้งทั้งหมดในเดือนนี้ — ยิ่งสูงยิ่งกันของเสียได้ดี</div></div>`;
  renderChart();
  animateCounts();
}
