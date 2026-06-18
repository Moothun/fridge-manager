// localStorage stub สำหรับ Node — import ไฟล์นี้ "ก่อน" โมดูลแอป
// เพื่อให้ฟังก์ชันที่เรียก save()/localStorage ทดสอบได้
if (typeof globalThis.localStorage === "undefined") {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}
