// benchmark ใช้ prompt ตัวเดียวกับแอป — re-export จากแหล่งกลาง js/prompts.js
// (แก้ prompt ที่ js/prompts.js ที่เดียว benchmark จะวัด prompt ตัวจริง)
export { OCR_SYSTEM, OCR_USER, MODEL as OCR_MODEL } from "../../js/prompts.js";
