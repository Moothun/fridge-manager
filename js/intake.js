/** เพิ่มของแบบหลายชิ้น — quick-add (พิมพ์ / 📷OCR / 🎤เสียง) → หลายแถวกางแก้ได้ → "เข้าคลังทั้งหมด" ทีเดียว */
import { ING, canon, STAPLES } from "./data.js";
import { DB, save, uid, today, iso } from "./state.js";
import { estimateISO, getLearned, setLearned, expMeta, STORE_LABEL } from "./expiry.js";
import { CATS, groupOf } from "./inventory.js";
import { hasKey, visionJSON, visionJSONMulti, chatJSON } from "./ai.js";
import { OCR_SYSTEM, OCR_USER, OCR_BATCH_USER, VOICE_ADD_SYSTEM, voiceAddUser, SHELF_SYSTEM, shelfUser } from "./prompts.js";
import { WEIGHT_UNITS, COUNT_UNITS, toGrams } from "./units.js";
import { toast, aiBusy, aiDone } from "./toast.js";
import { go } from "./app.js";

export function defaultStore(name){const e=ING[name];if(!e)return "fridge";if(e.cat==="dry")return "pantry";return "fridge";}

// normalize: หาชื่อมาตรฐานในสตริง (เช่น "สันนอกหมูสไลด์" → "หมู") เพื่อเดาหมวด/อายุ; "" = ไม่รู้จัก
const KNOWN=[...STAPLES,...Object.keys(ING)].sort((a,b)=>b.length-a.length);
function resolveBase(n){ if(STAPLES.has(n)||ING[n])return n; const hit=KNOWN.find(k=>n.includes(k)); return hit||""; }

// ทำความสะอาดข้อความเสียง → รายชื่อของ: ตัดคำสั่ง/ตัวเลข/หน่วย แล้วแยกหลายชื่อ
export function cleanVoiceNames(text){
  const t=String(text)
    .replace(/เพิ่ม|ซื้อมา|ใส่ตู้|ใส่ลิสต์|หน่อย|ด้วย|อีก/g," ")                 // คำสั่ง/คำเสริม
    .replace(/[0-9๐-๙]+([\/.][0-9๐-๙]+)?/g," ")                                  // ตัวเลข
    .replace(/กิโลกรัม|กิโล|กรัม|กก\.?|ขีด|ฟอง|ชิ้น|ลูก|หัว|ต้น|มัด|กำ|ถุง|กล่อง|ขวด|กระป๋อง|ซอง|แพ็ก|อัน|ใบ|แผ่น/g," "); // หน่วย
  return t.split(/\s+|,|และ|กับ/).map(s=>canon(s.trim())).filter(Boolean);
}

let draft = [];
const unitFor=(e)=>e.type==="count"?(e.unit||"ชิ้น"):"กก.";
function mkRow(name){
  const n=canon(name);const base=resolveBase(n);const e=ING[base]||ING[n]||{type:"weight"};
  const category=base?groupOf(base):groupOf(n);const storage=defaultStore(base||n);const untracked=!!e.untracked;
  const expISO=untracked?"":estimateISO(base||n,storage,category);
  return {name:n,base,category,storage,measureType:e.type,count:1,unit:unitFor(e),level:"full",untracked,expISO,expTouched:false};
}
export function startAdd(prefill){
  draft=[];
  if(prefill&&prefill.name){const r=mkRow(prefill.name);if(prefill.qty)r.count=Number(prefill.qty)||1;draft.push(r);}
  go("add");
}
export function addName(){
  const el=document.getElementById("add-name");if(!el)return;
  const v=el.value.trim();if(!v)return;
  draft.push(mkRow(v));el.value="";
  renderAdd();
  const n=document.getElementById("add-name");if(n)n.focus();
}
export function rowRemove(i){draft.splice(i,1);renderAdd();}
export function rowSet(i,k,v){
  draft[i][k]=v;const r=draft[i];
  if(k==="name"){const n=canon(v);r.name=n;const base=resolveBase(n);r.base=base;const e=ING[base]||ING[n]||{type:"weight"};r.measureType=e.type;r.storage=defaultStore(base||n);r.category=base?groupOf(base):groupOf(n);r.untracked=!!e.untracked;r.unit=unitFor(e);}
  if(!r.expTouched)r.expISO=r.untracked?"":estimateISO(r.base||r.name,r.storage,r.category);
  renderAdd();
}
export function rowExp(i,v){draft[i].expISO=v;draft[i].expTouched=true;renderAdd();}
// AI ประเมินอายุของที่ไม่รู้จัก → เก็บลงตารางที่เรียนรู้
export async function aiEstimateShelf(names){
  const uniq=[...new Set(names)].filter(Boolean);
  if(!uniq.length||!hasKey())return;
  try{
    const out=await chatJSON(SHELF_SYSTEM, shelfUser(uniq), "recipe");
    const arr=Array.isArray(out)?out:(out.items||[]);
    arr.forEach(o=>{if(o&&o.name)setLearned(canon(String(o.name)),{cat:o.cat,fridge:o.fridge,freezer:o.freezer,pantry:o.pantry});});
  }catch(e){}
}

export function renderAdd(){
  const host=document.getElementById("form-host");
  const dlist=`<datalist id="ing-list">${Object.keys(ING).map(n=>`<option value="${n}">`).join("")}</datalist>`;
  let html=dlist+`<div class="panel">
    <h2><i class="ti ti-plus"></i> เพิ่มของเข้าคลัง</h2>
    <div class="addrow"><input id="add-name" type="text" list="ing-list" placeholder="พิมพ์ชื่อของแล้ว Enter (เพิ่มได้เรื่อยๆ)" autocomplete="off" onkeydown="if(event.key==='Enter')addName()"><button onclick="addName()">เพิ่ม</button></div>
    <div style="display:flex;gap:8px;margin-top:8px">
      <button class="btn btn-ghost" style="flex:1;padding:9px;font-size:13px" onclick="startOcr()"><i class="ti ti-camera"></i> สแกนฉลาก</button>
      <button class="btn btn-ghost" style="flex:1;padding:9px;font-size:13px" onclick="formVoice()"><i class="ti ti-microphone"></i> พูดเพิ่ม</button>
    </div>
  </div>`;

  if(draft.length===0){
    html+=`<div class="empty">ยังไม่มีของ — พิมพ์ชื่อด้านบน, สแกนฉลาก หรือพูดเพิ่ม</div>`;
  }else{
    draft.forEach((r,i)=>{
      const e=ING[r.base]||ING[r.name]||{};
      const cats=CATS.map(([k,l])=>`<option value="${k}" ${r.category===k?"selected":""}>${l}</option>`).join("");
      const stores=["fridge","freezer","pantry"].map(s=>`<option value="${s}" ${r.storage===s?"selected":""}>${STORE_LABEL[s]}</option>`).join("");
      const unitList=r.measureType==="count"?COUNT_UNITS:WEIGHT_UNITS;
      const qty=`<div style="display:flex;gap:6px"><input type="number" min="1" value="${r.count}" style="width:64px" onchange="rowSet(${i},'count',this.value)"><select onchange="rowSet(${i},'unit',this.value)">${unitList.map(u=>`<option ${r.unit===u?"selected":""}>${u}</option>`).join("")}</select></div>`;
      let exp;
      if(r.untracked)exp=`<div class="le-ro">ไม่ติดตามอายุ</div>`;
      else{
        const m=expMeta(r.expISO);
        exp=`<div class="le-exp${m.cls?" "+m.cls:""}"><span>${m.text}</span><i class="ti ti-calendar" aria-hidden="true"></i><input type="date" value="${r.expISO||""}" onchange="rowExp(${i},this.value)" onclick="this.showPicker&&this.showPicker()"></div>`;
        if(!r.base&&!r.expTouched)exp+=`<div class="mini" style="color:var(--brand-dk);margin-top:4px"><i class="ti ti-sparkles"></i> AI จะปรับให้แม่นตอนเข้าคลัง</div>`;
      }
      const unknown=(!r.base)?`<div class="mini" style="color:var(--warn);margin-top:4px"><i class="ti ti-alert-triangle"></i> ของใหม่ที่ระบบไม่รู้จัก — เดาหมวด/อายุให้ ตรวจอีกที</div>`
        :(r.base!==r.name?`<div class="mini" style="color:var(--brand-dk);margin-top:4px">≈ จัดเป็น "${r.base}" (เดาหมวด/อายุให้)</div>`:"");
      html+=`<div class="drow"><div class="top">
        <input type="text" list="ing-list" value="${r.name}" onchange="rowSet(${i},'name',this.value)"><button class="rm" onclick="rowRemove(${i})">✕</button></div>${unknown}
        <div class="grid2" style="margin-top:8px">
          <div><label class="fl">หมวด</label><select onchange="rowSet(${i},'category',this.value)">${cats}</select></div>
          <div><label class="fl">ที่เก็บ</label><select onchange="rowSet(${i},'storage',this.value)">${stores}</select></div>
        </div>
        <div class="grid2" style="margin-top:6px">
          <div><label class="fl">ปริมาณ</label>${qty}</div>
          <div><label class="fl">วันหมดอายุ</label>${exp}</div>
        </div></div>`;
    });
  }
  html+=`<button class="btn btn-primary btn-block" style="margin-top:14px" ${draft.length?"":"disabled"} onclick="commitAll()">เข้าคลังทั้งหมด (${draft.length})</button>`;
  host.innerHTML=html;
}

export async function commitAll(){
  if(!draft.length)return;
  // AI ประเมินอายุของที่ไม่รู้จัก (เฉพาะแถวที่ผู้ใช้ยังไม่แตะวันเอง)
  const need=draft.filter(r=>!r.base&&!r.expTouched&&!r.untracked).map(r=>r.name);
  if(need.length&&hasKey()){
    aiBusy("✨ กำลังประเมินอายุ...");
    try{await aiEstimateShelf(need);}catch(e){}finally{aiDone();}
    const learned=getLearned();
    draft.forEach(r=>{if(!r.base&&!r.expTouched){const L=learned[r.name];if(L){if(L.cat)r.category=L.cat;r.expISO=estimateISO(r.name,r.storage,r.category);}}});
  }
  const n=draft.length;
  draft.forEach(r=>{
    const exp=r.untracked?null:(r.expISO||null);
    const src=r.untracked?null:(r.expTouched?"user":"estimated");
    const qty=Number(r.count)||1;
    let amount;
    if(r.measureType==="count"){amount={count:qty,unit:r.unit};}
    else{amount={level:"full",bought:{qty,unit:r.unit}};const g=toGrams(qty,r.unit);if(g!=null)amount.gramsBought=g;}
    DB.inventory.push({id:uid(),name:r.name,category:r.category,storage:r.storage,addedISO:iso(today()),expiryISO:exp,expirySource:src,
      measureType:r.measureType,amount});
  });
  draft=[];save();toast(`เพิ่ม ${n} อย่างเข้าคลัง ✓`);go("inv");
}

// ---------- 📷 สแกนฉลาก → เพิ่มแถว ----------
export function startOcr(){
  if(!hasKey()){alert("ใส่ Gemini key (ปุ่ม ⚙️) เพื่อสแกนฉลาก หรือพิมพ์ชื่อเพิ่มได้เลย");return;}
  document.getElementById("label-input").click();
}
const readImg=(f)=>new Promise(r=>{const rd=new FileReader();rd.onload=ev=>r(ev.target.result);rd.readAsDataURL(f);});
const addOcrItem=(o)=>{if(!o||!o.name)return false;const r=mkRow(o.name);if(o.exp&&/^\d{4}-\d{2}-\d{2}$/.test(o.exp)){r.expISO=o.exp;r.expTouched=true;}draft.push(r);return true;};
export async function ocrCapture(e){
  const files=[...(e.target.files||[])]; e.target.value="";
  if(!files.length)return;
  const urls=await Promise.all(files.map(readImg));
  aiBusy(files.length>1?`✨ กำลังอ่านฉลาก ${files.length} รูป...`:"✨ กำลังอ่านฉลาก...");
  try{
    let added=0;
    if(urls.length===1){ if(addOcrItem(await visionJSON(OCR_SYSTEM,OCR_USER,urls[0])))added++; }
    else{
      const out=await visionJSONMulti(OCR_SYSTEM,OCR_BATCH_USER,urls);
      const arr=Array.isArray(out)?out:(out.items||[]);
      arr.forEach(o=>{if(addOcrItem(o))added++;});
    }
    if(added){renderAdd();if(files.length>1)toast(`อ่านได้ ${added} จาก ${files.length} รูป`);}
    else alert("อ่านชื่อจากฉลากไม่ได้ — พิมพ์เพิ่มเอง");
  }catch(err){ alert("สแกนฉลากไม่สำเร็จ ("+err.message+")"); }
  finally{ aiDone(); }
}

// ---------- 🎤 พูดเพิ่ม (ได้หลายชื่อ) ----------
export function formVoice(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){alert("เบราว์เซอร์นี้ไม่รองรับเสียง (ลอง Chrome)");return;}
  const rec=new SR();rec.lang="th-TH";rec.interimResults=false;
  aiBusy("🎤 กำลังฟัง...");
  rec.onresult=async e=>{
    const text=e.results[0][0].transcript;
    aiBusy("✨ กำลังแปลคำสั่ง...");
    let names=[];
    try{
      if(hasKey()){
        try{const out=await chatJSON(VOICE_ADD_SYSTEM,voiceAddUser(text),"voice");
          names=Array.isArray(out)?out:(out.items||[]);}catch(err){names=[text];}
      } else names=[text];
      // ทำความสะอาด: ตัดคำสั่ง/ตัวเลข/หน่วยออก แล้วแยกหลายชื่อ (กัน "เพิ่มหมูสับ 1 กิโลกรัม" → 3 การ์ด)
      const cleaned=[...new Set(names.flatMap(cleanVoiceNames))];
      cleaned.forEach(n=>draft.push(mkRow(n)));
      renderAdd();
    } finally { aiDone(); }
  };
  rec.onerror=()=>aiDone();
  rec.onend=()=>aiDone();
  rec.start();
}
