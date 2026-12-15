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

const FIRST_YEAR = 2005;   // 對應 data.yearRange[0]

// 查某期刊某年某國家
// 回傳："nodata"（那年沒資料）/ null（查無此國）/ { count, rank }
// rank 是 null 代表沒進前三，但 extra 裡有篇數（台灣、中國）
function lookupCount(journal, year, code) {
  const top = (journal.top3 || {})[year];
  const arr = journal.extra && journal.extra[code];
  const extra = arr ? arr[year - FIRST_YEAR] : undefined;
  if (!top && extra === undefined) return "nodata";

  const item = top ? top.find(it => it[0] === code) : null;
  if (item) {
    // 名次 = 篇數比它多的國家數 + 1（並列同名次）
    return { count: item[1], rank: 1 + top.filter(it => it[1] > item[1]).length };
  }
  if (extra !== undefined) return { count: extra, rank: null };
  return null;
}

// 某期刊某年的總篇數（沒有資料回傳 null）
function totalOf(journal, year) {
  const v = journal.totals ? journal.totals[year - FIRST_YEAR] : undefined;
  return typeof v === "number" ? v : null;
}