import {
  STAPLES, ING, ALLERGEN_LABEL, RECIPES, recipeVegetarian, recipeAllergens, canon,
} from "./data.js";

// แปลงชื่อวัตถุดิบจาก AI (เช่น "หมูสับ 100 กรัม", "พริกไทยป่น") ให้เป็นชื่อมาตรฐานสำหรับจับคู่
const KNOWN_NAMES=[...STAPLES,...Object.keys(ING)].sort((a,b)=>b.length-a.length);
function baseName(s){
  const t=canon(String(s)
    .replace(/[0-9๐-๙]+([\/.][0-9๐-๙]+)?/g," ")
    .replace(/กรัม|กิโลกรัม|กิโล|กก\.?|ขีด|ก้อน|ลูก|หัว|ต้น|กลีบ|ใบ|ฟอง|อัน|แผ่น|ช้อนโต๊ะ|ช้อนชา|ถ้วย|กำ|มัด|ซอง|กล่อง|ขวด|กระป๋อง|มล\.?|ml|g\b/gi," ")
    .replace(/\s+/g," ").trim());
  if(STAPLES.has(t)||ING[t])return t;            // ตรงเป๊ะก่อน (กัน "น้ำมันหอย" เพี้ยนเป็น "น้ำมัน")
  const hit=KNOWN_NAMES.find(k=>t.includes(k));   // จับชื่อมาตรฐานที่อยู่ในสตริง (ยาวสุดก่อน)
  return hit||t;
}
import { DB, save, renderToday } from "./state.js";
import { availableNames, nearExpiryNames, lotsOf, logEvent } from "./inventory.js";
import { hasKey, chatJSON } from "./ai.js";
import { go } from "./app.js";

let genRecipes = []; // เมนูที่ AI สร้าง (M3) — เก็บไว้ให้ openDetail หาเจอ
export function genRecipeById(id){return genRecipes.find(x=>x.id===id);}

const ALL_ALG=["seafood","egg","dairy","gluten"];
const ALL_EQ=["กระทะ","หม้อ","เตาอบ"];
export function renderFilters(){
  const f=DB.filters;
  document.getElementById("f-diet").innerHTML=`<span class="chip ${f.vegetarian?"on":""}" onclick="toggleVeg()">มังสวิรัติ</span>`;
  document.getElementById("f-alg").innerHTML=ALL_ALG.map(a=>`<span class="chip alg ${f.allergens.includes(a)?"on":""}" onclick="toggleAlg('${a}')">${ALLERGEN_LABEL[a]}</span>`).join("");
  document.getElementById("f-eq").innerHTML=ALL_EQ.map(e=>`<span class="chip ${f.equipment.includes(e)?"on":""}" onclick="toggleEq('${e}')">${e}</span>`).join("");
}
export function toggleVeg(){DB.filters.vegetarian=!DB.filters.vegetarian;save();renderRecipes();}
export function toggleAlg(a){const A=DB.filters.allergens;const i=A.indexOf(a);i<0?A.push(a):A.splice(i,1);save();renderRecipes();}
export function toggleEq(e){const E=DB.filters.equipment;const i=E.indexOf(e);i<0?E.push(e):E.splice(i,1);save();renderRecipes();}

export function passFilters(r){
  const f=DB.filters;
  if(f.vegetarian&&!recipeVegetarian(r))return false;
  if(f.allergens.length&&recipeAllergens(r).some(a=>f.allergens.includes(a)))return false;
  if(r.equipment.length&&!r.equipment.every(e=>f.equipment.includes(e)))return false;
  return true;
}
export function analyze(){
  const have=availableNames();const near=nearExpiryNames();const chosen=new Set([...have].filter(n=>!STAPLES.has(n)));
  const ready=[],almost=[];
  RECIPES.filter(passFilters).forEach(r=>{
    const need=r.ingredients.filter(i=>!have.has(i));
    const match=r.ingredients.filter(i=>chosen.has(i)).length;
    const urg=r.ingredients.filter(i=>near.has(i)).length;
    const rec={...r,missing:need,total:r.ingredients.length,match,urg};
    if(need.length===0)ready.push(rec);
    else if(match>0)almost.push(rec);
  });
  ready.sort((a,b)=>b.urg-a.urg||a.total-b.total);
  almost.sort((a,b)=>b.urg-a.urg||a.missing.length-b.missing.length||b.match-a.match);
  return {ready,almost:almost.slice(0,10)};
}
// เติม missing/match/urg ให้ recipe (ใช้กับเมนู static และเมนู AI)
function decorate(r){
  const have=availableNames();const near=nearExpiryNames();
  const need=r.ingredients.filter(i=>!have.has(i));
  const match=r.ingredients.filter(i=>!STAPLES.has(i)&&have.has(i)).length;
  const urg=r.ingredients.filter(i=>near.has(i)).length;
  return {...r,missing:need,total:r.ingredients.length,match,urg};
}
export function renderRecipes(){
  renderFilters();renderToday();
  const {ready,almost}=analyze();
  const host=document.getElementById("rec-host");
  let html=`<button class="btn btn-ghost btn-block" style="margin-bottom:12px" onclick="generateRecipes()"><i class="ti ti-sparkles"></i> ให้ AI คิดเมนูจากของใกล้เสีย</button>`;
  if(genRecipes.length){
    const gd=genRecipes.map(decorate);
    html+=`<div class="group-h"><span class="dot" style="background:#8a5cf6"></span><h3>เมนูจาก AI</h3><span class="n">${gd.length} เมนู</span></div>`;
    html+=`<div class="cards">${gd.map(card).join("")}</div>`;
  }
  if(ready.length===0&&almost.length===0){
    html+=`<div class="empty">😅 ยังไม่มีเมนู (จากฐานข้อมูล) ที่ตรงเงื่อนไข<br>ลองล้างตัวกรอง เพิ่มของ หรือกดให้ AI คิดเมนู</div>`;
    host.innerHTML=html;return;
  }
  html+=`<div class="group-h"><span class="dot" style="background:var(--brand)"></span><h3>ทำได้เลย</h3><span class="n">${ready.length} เมนู</span></div>`;
  html+=ready.length?`<div class="cards">${ready.map(card).join("")}</div>`:`<div class="empty">ยังไม่มีเมนูที่ครบทุกอย่าง</div>`;
  html+=`<div class="group-h"><span class="dot" style="background:var(--warn)"></span><h3>ขาดอีกนิดเดียว</h3><span class="n">${almost.length} เมนู</span></div>`;
  html+=almost.length?`<div class="cards">${almost.map(card).join("")}</div>`:`<div class="empty">ไม่มีเมนูในกลุ่มนี้</div>`;
  host.innerHTML=html;
}
// M3: ให้ LLM สร้างเมนูจากของใกล้หมดอายุ + ฟิลเตอร์ (fallback: แจ้งให้ใส่ key, ฐาน static ยังอยู่)
export async function generateRecipes(){
  if(!hasKey()){alert("ใส่ AI API key ก่อน (ปุ่ม ⚙️ มุมขวาบน)");return;}
  const near=[...nearExpiryNames()];
  const have=[...availableNames()].filter(n=>!STAPLES.has(n));
  const f=DB.filters;const cons=[];
  if(f.vegetarian)cons.push("มังสวิรัติ (ไม่มีเนื้อ/อาหารทะเล)");
  if(f.allergens.length)cons.push("ห้ามมี: "+f.allergens.map(a=>ALLERGEN_LABEL[a]).join(","));
  cons.push("ใช้อุปกรณ์ได้แค่: "+f.equipment.join(","));
  const host=document.getElementById("rec-host");
  host.innerHTML=`<div class="ai-load"><div class="shim"></div><div class="shim"></div><div class="shim short"></div><div class="ai-load-txt"><i class="ti ti-sparkles"></i> กำลังให้ AI คิดเมนูจากของใกล้เสีย...</div></div>`;
  try{
    const out=await chatJSON(
      "คุณคือเชฟไทย คิดเมนูจากของในตู้เย็นโดยเน้นใช้ของที่ใกล้หมดอายุก่อน ตอบ JSON array เท่านั้น",
      `ของใกล้หมดอายุ(ใช้ก่อน): [${near.join(",")}]. ของอื่นในตู้: [${have.join(",")}]. มีเครื่องปรุงพื้นฐานครบ. เงื่อนไข: ${cons.join(" / ")}. คืน array 3-4 เมนู แต่ละอัน {"name":..,"emoji":..,"time":"x นาที","cuisine":..,"ingredients":[ชื่อวัตถุดิบล้วนๆ ไม่ใส่จำนวน/หน่วย],"steps":[ใส่จำนวนในขั้นตอนได้],"equipment":["กระทะ"|"หม้อ"|"เตาอบ"]}`);
    const arr=Array.isArray(out)?out:(out.recipes||[]);
    genRecipes=arr.map((r,i)=>({id:"gen-"+i,emoji:r.emoji||"🍽️",time:r.time||"",cuisine:r.cuisine||"AI",equipment:r.equipment||[],steps:r.steps||[],
      ingredients:[...new Set((r.ingredients||[]).map(baseName).filter(Boolean))],name:r.name||("เมนู "+(i+1))}));
  }catch(err){ alert("AI คิดเมนูไม่สำเร็จ: "+err.message); }
  renderRecipes();
}
export function card(r){
  const tag=r.missing.length===0?`<span class="tagline tag-ok">✓ ครบทุกอย่าง</span>`:`<span class="tagline tag-miss">ขาด: ${r.missing.join(", ")}</span>`;
  const urg=r.urg>0?`<span class="urg"><i class="ti ti-clock"></i> ใช้ของใกล้เสีย</span>`:"";
  const ai=(typeof r.id==="string"&&r.id.startsWith("gen-"))?`<span class="aibadge"><i class="ti ti-sparkles"></i> AI</span>`:"";
  const shopBtn=r.missing.length>0?`<button onclick="event.stopPropagation();addMissingToShopping('${r.id}')" style="margin-top:8px;width:100%;font-size:12px;border:1px solid var(--line);background:#fff;border-radius:8px;padding:6px;cursor:pointer;font-family:inherit"><i class="ti ti-shopping-cart"></i> ใส่ลิสต์ซื้อของ</button>`:"";
  return `<div class="card${ai?" aicard":""}" onclick="openDetail('${r.id}')">${ai}${urg}<div class="emoji">${r.emoji}</div>
    <h4>${r.name}</h4><div class="meta">${r.cuisine} · ${r.time} · ${r.equipment.join("/")||"ไม่ใช้ไฟ"}</div>${tag}${shopBtn}</div>`;
}

export function openDetail(id){
  const have=availableNames();const near=nearExpiryNames();
  const r=RECIPES.find(x=>x.id===id)||genRecipes.find(x=>x.id===id);
  const missing=r.ingredients.filter(i=>!have.has(i));
  const banner=missing.length===0?`<div class="alert" style="background:var(--brand-soft);color:var(--brand-dk)">✓ มีครบทุกอย่าง ทำได้เลย</div>`
    :`<div class="alert warn">ขาด ${missing.length} อย่าง: ${missing.join(", ")} — ซื้อเพิ่มแล้วทำได้</div>`;
  const ings=r.ingredients.map(i=>{
    const ok=have.has(i),staple=STAPLES.has(i);
    let note="";
    if(!ok)note='<span class="mini" style="margin-left:auto;color:var(--warn)">ต้องซื้อ</span>';
    else if(staple)note='<span class="mini" style="margin-left:auto">เครื่องปรุงพื้นฐาน</span>';
    else if(near.has(i))note='<span class="mini" style="margin-left:auto;color:var(--warn)"><i class="ti ti-clock"></i> ใกล้หมดอายุ</span>';
    return `<li><span class="mk ${ok?"mk-have":"mk-need"}">${ok?"✓":"+"}</span>${i}${note}</li>`;
  }).join("");
  const tags=[`<span class="pill">${recipeVegetarian(r)?'<i class="ti ti-leaf"></i> มังสวิรัติ':'<i class="ti ti-meat"></i> มีเนื้อ/ทะเล'}</span>`,
    ...recipeAllergens(r).map(a=>`<span class="pill" style="background:var(--danger-soft);color:var(--danger)">แพ้: ${ALLERGEN_LABEL[a]}</span>`),
    `<span class="pill">${r.equipment.join(" · ")||"ไม่ใช้ไฟ"}</span>`].join("");
  document.getElementById("detail-host").innerHTML=`
    <div style="font-size:42px">${r.emoji}</div><h2 style="font-size:21px">${r.name}</h2>
    <div class="sub">${r.cuisine} · ${r.time}</div><div class="tagrow">${tags}</div>
    ${banner}
    <div class="sec"><h3>วัตถุดิบ</h3><ul class="ings">${ings}</ul></div>
    <div class="sec"><h3>วิธีทำ</h3><ol class="steps">${r.steps.map(s=>`<li>${s}</li>`).join("")}</ol></div>
    <button class="btn btn-primary btn-block" onclick="openCook('${r.id}')"><i class="ti ti-tools-kitchen-2"></i> ทำเมนูนี้${missing.length?` (ขาด ${missing.length} อย่าง)`:" (ตัดของออกจากคลัง)"}</button>
    ${missing.length?`<button class="btn btn-ghost btn-block" style="margin-top:8px" onclick="addMissingToShopping('${r.id}')"><i class="ti ti-shopping-cart"></i> ใส่ของที่ขาดในลิสต์</button>`:""}
  `;
  go('detail');
}

let cookCtx=null;
export function openCook(id){
  const r=RECIPES.find(x=>x.id===id)||genRecipes.find(x=>x.id===id);
  // ingredients ที่อยู่ในคลัง (ไม่นับ staple) แต่ละชิ้น ใช้ล็อต FEFO
  const items=r.ingredients.filter(i=>!STAPLES.has(i)&&lotsOf(i).length>0).map(i=>{
    const lot=lotsOf(i)[0];
    if(lot.measureType==="count")return {name:i,lotId:lot.id,measureType:"count",used:0,max:lot.amount.count??1};
    return {name:i,lotId:lot.id,measureType:lot.measureType,action:"keep"};
  });
  cookCtx={id,items};
  let html=`<h3>ทำ "${r.name}" เสร็จแล้ว?</h3><div class="sub" style="margin-bottom:6px">เลือกว่าแต่ละอย่างเหลือเท่าไหร่ (ค่าเริ่มต้น = ไม่ได้ใช้)</div>`;
  items.forEach((it,idx)=>{
    html+=`<div class="crow"><div class="nm">${it.name}${it.measureType==="count"?` <span class="mini">(มี ${it.max})</span>`:""}</div>`;
    if(it.measureType==="count"){
      html+=`<div class="cook-cnt"><button onclick="cookCnt(${idx},-1)">−</button><span id="cook-used-${idx}">ไม่ได้ใช้</span><button onclick="cookCnt(${idx},1)">+</button><span class="mini" id="cook-left-${idx}" style="margin-left:8px">เหลือ ${it.max}</span></div>`;
    }else{
      html+=`<div class="seg">${[["keep","ไม่ได้ใช้"],["full","เหลือเยอะ"],["half","เหลือครึ่ง"],["low","เหลือน้อย"],["used","ใช้หมด"]]
        .map(([v,l])=>`<button id="seg-${idx}-${v}" class="${v==='keep'?'on':''}" onclick="cookSeg(${idx},'${v}')">${l}</button>`).join("")}</div>`;
    }
    html+=`</div>`;
  });
  if(items.length===0)html+=`<div class="sub">เมนูนี้ใช้แต่เครื่องปรุงพื้นฐาน ไม่มีของในคลังให้ตัด</div>`;
  html+=`<button class="btn btn-primary btn-block" style="margin-top:14px" onclick="confirmCook()">ยืนยัน</button>
    <button class="btn btn-ghost btn-block" style="margin-top:8px" onclick="closeSheet()">ยกเลิก</button>`;
  document.getElementById("sheet").innerHTML=html;
  document.getElementById("sheet-bg").classList.add("open");
}
export function cookSet(idx,v){cookCtx.items[idx].action=v;}
export function cookSeg(idx,v){cookCtx.items[idx].action=v;["keep","full","half","low","used"].forEach(o=>{const b=document.getElementById(`seg-${idx}-${o}`);if(b)b.classList.toggle("on",o===v);});}
export function cookCnt(idx,d){
  const it=cookCtx.items[idx];it.used=Math.max(0,Math.min(it.max,(it.used||0)+d));
  const u=document.getElementById(`cook-used-${idx}`),l=document.getElementById(`cook-left-${idx}`);
  if(u)u.textContent=it.used===0?"ไม่ได้ใช้":`ใช้ ${it.used}`;
  if(l)l.textContent=(it.max-it.used)<=0?"ใช้หมด (เอาออก)":`เหลือ ${it.max-it.used}`;
}
export function confirmCook(){
  cookCtx.items.forEach(it=>{
    const idx=DB.inventory.findIndex(x=>x.id===it.lotId);if(idx<0)return;
    if(it.measureType==="count"){
      const used=it.used||0;if(used<=0)return;
      const left=(DB.inventory[idx].amount.count??0)-used;
      if(left<=0){logEvent(it.name,"eaten");DB.inventory.splice(idx,1);}
      else DB.inventory[idx].amount.count=left;
    }else{
      const a=it.action;
      if(a==="used"){logEvent(it.name,"eaten");DB.inventory.splice(idx,1);}
      else if(a==="full")DB.inventory[idx].amount.level="full";
      else if(a==="half")DB.inventory[idx].amount.level="half";
      else if(a==="low")DB.inventory[idx].amount.level="low";
      // keep = ไม่ได้ใช้ = ไม่ทำอะไร
    }
  });
  save();closeSheet();go('inv');
}
export function closeSheet(){document.getElementById("sheet-bg").classList.remove("open");cookCtx=null;}
