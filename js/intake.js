/** เพิ่มของแบบหลายชิ้น — quick-add (พิมพ์ / 📷OCR / 🎤เสียง) → หลายแถวกางแก้ได้ → "เข้าคลังทั้งหมด" ทีเดียว */
import { ING, canon, STAPLES } from "./data.js";
import { DB, save, uid, today, iso } from "./state.js";
import { estimateISO, getLearned, setLearned, expMeta, STORE_LABEL } from "./expiry.js";
import { CATS, groupOf } from "./inventory.js";
import { hasKey, visionJSON, chatJSON } from "./ai.js";
import { toast, aiBusy, aiDone } from "./toast.js";
import { go } from "./app.js";

export function defaultStore(name){const e=ING[name];if(!e)return "fridge";if(e.cat==="dry")return "pantry";return "fridge";}

// normalize: หาชื่อมาตรฐานในสตริง (เช่น "สันนอกหมูสไลด์" → "หมู") เพื่อเดาหมวด/อายุ; "" = ไม่รู้จัก
const KNOWN=[...STAPLES,...Object.keys(ING)].sort((a,b)=>b.length-a.length);
function resolveBase(n){ if(STAPLES.has(n)||ING[n])return n; const hit=KNOWN.find(k=>n.includes(k)); return hit||""; }

let draft = [];
const UNITS=["กก.","ขีด","กรัม","กำ","หัว","ลูก","ต้น","มัด","ถุง"];
function mkRow(name){
  const n=canon(name);const base=resolveBase(n);const e=ING[base]||ING[n]||{type:"weight"};
  const category=base?groupOf(base):groupOf(n);const storage=defaultStore(base||n);const untracked=!!e.untracked;
  const expISO=untracked?"":estimateISO(base||n,storage,category);
  return {name:n,base,category,storage,measureType:e.type,count:1,unit:"กก.",level:"full",untracked,expISO,expTouched:false};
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
  if(k==="name"){const n=canon(v);r.name=n;const base=resolveBase(n);r.base=base;const e=ING[base]||ING[n]||{type:"weight"};r.measureType=e.type;r.storage=defaultStore(base||n);r.category=base?groupOf(base):groupOf(n);r.untracked=!!e.untracked;}
  if(!r.expTouched)r.expISO=r.untracked?"":estimateISO(r.base||r.name,r.storage,r.category);
  renderAdd();
}
export function rowExp(i,v){draft[i].expISO=v;draft[i].expTouched=true;renderAdd();}
// AI ประเมินอายุของที่ไม่รู้จัก → เก็บลงตารางที่เรียนรู้
export async function aiEstimateShelf(names){
  const uniq=[...new Set(names)].filter(Boolean);
  if(!uniq.length||!hasKey())return;
  try{
    const out=await chatJSON(
      "คุณคือผู้เชี่ยวชาญความปลอดภัยอาหาร ประเมินอายุการเก็บอาหารสด ตอบ JSON เท่านั้น",
      `ของเหล่านี้: ${uniq.join(", ")}. คืน JSON array [{"name":ชื่อเดิม,"cat":หนึ่งใน[meat,seafood,veg,fruit,dairy,sauce,dry],"fridge":วันเก็บในตู้เย็น,"freezer":วันเก็บช่องแช่แข็งหรือ null,"pantry":วันเก็บนอกตู้หรือ null}] ตัวเลขเป็นจำนวนวันโดยประมาณ`,
      "recipe");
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
      const qty=r.measureType==="count"
        ? `<input type="number" min="1" value="${r.count}" onchange="rowSet(${i},'count',this.value)">`
        : `<div style="display:flex;gap:6px"><input type="number" min="1" value="${r.count}" style="width:64px" onchange="rowSet(${i},'count',this.value)"><select onchange="rowSet(${i},'unit',this.value)">${UNITS.map(u=>`<option ${r.unit===u?"selected":""}>${u}</option>`).join("")}</select></div>`;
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
    DB.inventory.push({id:uid(),name:r.name,category:r.category,storage:r.storage,addedISO:iso(today()),expiryISO:exp,expirySource:src,
      measureType:r.measureType,amount:r.measureType==="count"?{count:Number(r.count)||1}:{level:"full",bought:`${Number(r.count)||1} ${r.unit||""}`.trim()}});
  });
  draft=[];save();toast(`เพิ่ม ${n} อย่างเข้าคลัง ✓`);go("inv");
}

// ---------- 📷 สแกนฉลาก → เพิ่มแถว ----------
export function startOcr(){
  if(!hasKey()){alert("ใส่ Gemini key (ปุ่ม ⚙️) เพื่อสแกนฉลาก หรือพิมพ์ชื่อเพิ่มได้เลย");return;}
  document.getElementById("label-input").click();
}
export async function ocrCapture(e){
  const f=e.target.files&&e.target.files[0]; e.target.value="";
  if(!f)return;
  const dataUrl=await new Promise(r=>{const rd=new FileReader();rd.onload=ev=>r(ev.target.result);rd.readAsDataURL(f);});
  aiBusy("✨ กำลังอ่านฉลาก...");
  try{
    const out=await visionJSON(
      "คุณคือผู้ช่วยอ่านฉลากอาหาร ตอบเป็น JSON เท่านั้น",
      'อ่านสติ๊กเกอร์/ฉลากนี้ คืน {"name":ชื่อสินค้าไทยสั้นๆ,"exp":วันหมดอายุ YYYY-MM-DD}. ถ้าปีเป็น พ.ศ. ลบ 543. ถ้าไม่เจอ exp ให้ "".',
      dataUrl);
    if(out.name){const r=mkRow(out.name);if(out.exp&&/^\d{4}-\d{2}-\d{2}$/.test(out.exp)){r.expISO=out.exp;r.expTouched=true;}draft.push(r);renderAdd();}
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
        try{const out=await chatJSON("ดึงรายชื่อของที่จะเพิ่มเข้าตู้เย็นจากคำพูด ตอบ JSON array ของชื่อเท่านั้น",`คำพูด: "${text}". คืน ["ชื่อ1","ชื่อ2",...]`,"voice");
          names=Array.isArray(out)?out:(out.items||[]);}catch(err){names=text.split(/\s+|,|และ/);}
      } else names=text.split(/\s+|,|และ/);
      names.map(n=>canon(String(n).trim())).filter(Boolean).forEach(n=>draft.push(mkRow(n)));
      renderAdd();
    } finally { aiDone(); }
  };
  rec.onerror=()=>aiDone();
  rec.onend=()=>aiDone();
  rec.start();
}
