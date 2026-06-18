import { ING } from "./data.js";
import { renderAll, go } from "./app.js";

export const LSKEY="fridgeManagerV1";
export let DB=load();
export function load(){try{const d=JSON.parse(localStorage.getItem(LSKEY));if(d&&d.inventory){if(!d.log)d.log=[];if(!d.shopping)d.shopping=[];return d;}}catch(e){}return seed();}
export function save(){localStorage.setItem(LSKEY,JSON.stringify(DB));}
export function uid(){return Math.random().toString(36).slice(2,9);}

export function todayBase(){ // real today at midnight
  const n=new Date();return new Date(n.getFullYear(),n.getMonth(),n.getDate());
}
export function today(){const t=todayBase();t.setDate(t.getDate()+(DB.simOffset||0));return t;}
export function iso(d){const p=n=>String(n).padStart(2,"0");return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;}
export function addDays(d,n){const x=new Date(d);x.setDate(x.getDate()+n);return x;}
export function parseISO(s){return s?new Date(s+"T00:00:00"):null;}

// log ตัวอย่างย้อนหลัง 30 วัน — ให้หน้าสถิติ/กราฟมีข้อมูลโชว์
function mockLog(base){
  const names=["ผักบุ้ง","ไก่","นม","ต้นหอม","หมูสับ","มะเขือเทศ","ไข่","แครอท","เต้าหู้","แตงกวา"];
  const log=[];
  for(let i=29;i>=0;i--){
    const dt=iso(addDays(base,-i));
    const eaten=1+((i*3)%4);            // 1-4 ชิ้น/วัน
    const thrown=(i%6===0)?1:(i%11===0?1:0);
    for(let k=0;k<eaten;k++){const n=names[(i+k)%names.length];log.push({name:n,action:"eaten",dateISO:dt});}
    for(let k=0;k<thrown;k++){const n=names[(i*2+k)%names.length];log.push({name:n,action:"thrown",dateISO:dt});}
  }
  return log;
}
export function seed(){
  const base=todayBase();
  const mk=(name,store,offset,amount,src)=>{
    const e=ING[name];const exp = e.untracked?null:iso(addDays(base,offset));
    return {id:uid(),name,storage:store,addedISO:iso(base),expiryISO:exp,expirySource:src||"estimated",measureType:e.type,amount};
  };
  const shop=[
    {id:uid(),name:"ไข่",qty:1,source:"auto",inCart:false,addedISO:iso(base)},
    {id:uid(),name:"นม",qty:1,source:"recipe",inCart:false,addedISO:iso(base)},
    {id:uid(),name:"หอมใหญ่",qty:2,source:"manual",inCart:true,addedISO:iso(base)},
    {id:uid(),name:"กระเทียม",qty:1,source:"auto",inCart:false,addedISO:iso(base)},
  ];
  return {simOffset:0, log:mockLog(base), shopping:shop, filters:{vegetarian:false,allergens:[],equipment:["กระทะ","หม้อ","เตาอบ"]},
    inventory:[
      mk("ผักบุ้ง","fridge",1,{level:"full"}),
      mk("ไก่","fridge",1,{level:"full"}),
      mk("นม","fridge",2,{count:1}),
      mk("ต้นหอม","fridge",2,{level:"full"}),
      mk("หมูสับ","fridge",0,{level:"half"}),
      mk("มะเขือเทศ","fridge",4,{level:"full"}),
      mk("เต้าหู้","fridge",3,{count:2}),
      mk("ไข่","fridge",20,{count:8}),
      mk("กระเทียม","fridge",25,{level:"full"}),
      mk("แครอท","fridge",18,{level:"full"}),
      mk("ข้าว","pantry",300,{count:1}),
      mk("เส้นสปาเก็ตตี้","pantry",300,{count:1}),
      mk("น้ำมันหอย","fridge",0,{count:1}),
      mk("ซอสมะเขือเทศ","fridge",0,{count:1}),
    ]};
}
export function resetSeed(){if(confirm("โหลดคลังตัวอย่างใหม่ (ลบของเดิม)?")){DB=seed();save();renderAll();go('inv');}}
// เดโมโหมด: รีเซ็ตสู่สถานการณ์ตัวอย่าง (มีของใกล้หมดอายุพร้อมโชว์) แบบ one-tap
export function startDemo(){DB=seed();save();renderAll();go('inv');}
// คลังว่างเปล่า — เริ่มกรอกเอง
export function emptyState(){
  return {simOffset:0, log:[], shopping:[], filters:{vegetarian:false,allergens:[],equipment:["กระทะ","หม้อ","เตาอบ"]}, inventory:[]};
}
export function clearAll(){if(confirm("ล้างคลังทั้งหมด เริ่มกรอกเองใหม่?")){DB=emptyState();save();renderAll();go('inv');}}
// สำรอง/นำเข้าข้อมูล (กันหายเพราะ localStorage อยู่เครื่องเดียว)
export function exportJSON(){return JSON.stringify(DB,null,2);}
export function importJSON(text){
  try{
    const d=JSON.parse(text);if(!d||!Array.isArray(d.inventory))return false;
    if(!Array.isArray(d.log))d.log=[];if(!Array.isArray(d.shopping))d.shopping=[];
    if(!d.filters)d.filters={vegetarian:false,allergens:[],equipment:["กระทะ","หม้อ","เตาอบ"]};
    if(d.simOffset==null)d.simOffset=0;
    DB=d;save();renderAll();go('inv');return true;
  }catch(e){return false;}
}

export function renderToday(){const t=today();document.getElementById("today-label").textContent=t.toLocaleDateString("th-TH",{day:"numeric",month:"short"})+(DB.simOffset?` (+${DB.simOffset})`:"");}
export function simToday(){DB.simOffset=(DB.simOffset||0)+1;save();renderAll();}
export function resetToday(){DB.simOffset=0;save();renderAll();}
