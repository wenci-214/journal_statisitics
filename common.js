async function loadData() {
  const res = await fetch("data.json");
  return await res.json();
}
// ===== 匯入資料用：存在瀏覽器的 localStorage =====
const IMPORT_KEY = "importedJournals";   // 存的時候用的名字

// 取出之前匯入的資料；沒有或壞掉就回傳空物件
// 格式：{ "TALG": { top3: { "2026": [["US", 30], ...] } } }
function getImported() {
  try {
    return JSON.parse(localStorage.getItem(IMPORT_KEY)) || {};
  } catch {
    return {};
  }
}

// 把資料存回去
function saveImported(imported) {
  localStorage.setItem(IMPORT_KEY, JSON.stringify(imported));
}