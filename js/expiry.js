import { ING } from "./data.js";
import { today, addDays, iso, parseISO } from "./state.js";

export function shelfDays(name,storage){const e=ING[name];if(!e)return null;if(storage==="freezer"&&e.freezer)return e.freezer;if(storage==="pantry"&&e.pantry)return e.pantry;if(e.fridge)return e.fridge;return e.freezer||e.pantry||null;}
export function estimateExpiry(name,storage){const d=shelfDays(name,storage);if(d==null)return null;return iso(addDays(today(),d));}
// ----- ประเมินอายุแบบขยาย: หมวด default + ตารางที่เรียนรู้จาก AI -----
const SHELF_LKEY="fm_shelf";
export function getLearned(){try{return JSON.parse(localStorage.getItem(SHELF_LKEY))||{};}catch(e){return {};}}
export function setLearned(name,obj){const m=getLearned();m[name]=obj;localStorage.setItem(SHELF_LKEY,JSON.stringify(m));}
export function catDefaultDays(cat,storage){
  const F={meat:3,seafood:2,veg:7,fruit:7,dairy:7,sauce:60,dry:180};
  let d=F[cat]??7;
  if(storage==="freezer")return Math.max(d,90);
  if(storage==="pantry"&&(cat==="veg"||cat==="fruit"))return Math.max(d,14);
  return d;
}
export function estimateDays(name,storage,category){
  const e=ING[name];
  if(e){if(e.untracked)return null;return shelfDays(name,storage);}
  const L=getLearned()[name];
  if(L){const k=storage==="freezer"?"freezer":storage==="pantry"?"pantry":"fridge";return L[k]||L.fridge||catDefaultDays(category||L.cat,storage);}
  return catDefaultDays(category,storage);
}
export function estimateISO(name,storage,category){const d=estimateDays(name,storage,category);if(d==null)return "";return iso(addDays(today(),d));}
// ฟอร์แมตวันไทย DD/MM/พ.ศ. + นับวัน (ใช้ร่วมกันหลายหน้า)
export function fmtBE(isoStr){try{const d=parseISO(isoStr);const p=n=>String(n).padStart(2,"0");return `${p(d.getDate())}/${p(d.getMonth()+1)}/${d.getFullYear()+543}`;}catch(e){return isoStr;}}
export function expMeta(isoStr){if(!isoStr)return {text:"—",cls:""};const d=Math.round((parseISO(isoStr)-today())/86400000);const lab=d<0?`หมดอายุแล้ว ${-d} วัน`:d===0?"หมดอายุวันนี้":`อีก ${d} วัน`;const cls=d<0?"danger":d<=3?"warn":"";return {text:`${fmtBE(isoStr)} <span class="le-sub">· ${lab}</span>`,cls};}
export function daysLeft(item){if(!item.expiryISO)return null;return Math.round((parseISO(item.expiryISO)-today())/86400000);}
export function urgency(item){const d=daysLeft(item);if(d==null)return "untracked";if(d<0)return "exp";if(d<=1)return "urgent";if(d<=3)return "soon";return "ok";}
export const URG_RANK={exp:0,urgent:1,soon:2,ok:3,untracked:4};

export function badgeFor(item){
  const d=daysLeft(item);
  if(d==null)return `<span class="badge b-ok">ไม่ติดตามอายุ</span>`;
  if(d<0)return `<span class="badge b-exp">หมดอายุแล้ว ${-d} วัน</span>`;
  if(d===0)return `<span class="badge b-urgent">หมดอายุวันนี้</span>`;
  if(d<=1)return `<span class="badge b-urgent">เหลือ ${d} วัน</span>`;
  if(d<=3)return `<span class="badge b-soon">เหลือ ${d} วัน</span>`;
  return `<span class="badge b-ok">เหลือ ${d} วัน</span>`;
}
export const STORE_ICON={fridge:'<i class="ti ti-fridge"></i>',freezer:'<i class="ti ti-snowflake"></i>',pantry:'<i class="ti ti-building-warehouse"></i>'};
export const STORE_LABEL={fridge:"ตู้เย็น",freezer:"ช่องแช่แข็ง",pantry:"นอกตู้"};
// แสดงปริมาณที่ซื้อ — รองรับโครงสร้างใหม่ {qty,unit}, count+unit, และ string เดิม (backward compat)
export function boughtLabel(a){
  if(!a)return "";
  const b=a.bought;
  if(b&&typeof b==="object"&&b.qty!=null)return `${b.qty} ${b.unit||""}`.trim();
  if(typeof b==="string")return b;
  if(a.count!=null&&a.unit)return `${a.count} ${a.unit}`;
  return "";
}
export function amountLabel(item){
  const a=item.amount||{};
  if(item.measureType==="count")return a.unit?`${a.count??1} ${a.unit}`:("×"+(a.count??1));
  const b=boughtLabel(a);
  if(a.level==="full")return b||"เต็ม";
  if(a.level==="half")return "เหลือ~ครึ่ง"+(b?` (${b})`:"");
  if(a.level==="low")return "เหลือน้อย";
  return b||"";
}
