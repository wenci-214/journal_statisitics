// 讀資料：用 data.js 裡的 RAW_DATA，再把匯入的資料合併進去
async function loadData() {
  // 【修正】原本是 fetch("data.json")，雙擊打開（file://）時瀏覽器會擋掉，資料讀不到
  // 改成直接用 data.js 的 RAW_DATA，Live Server 和雙擊打開都能用
  const data = RAW_DATA;
  mergeImported(data, getImported());
  return data;
}

// 把匯入的資料合併進 data
function mergeImported(data, imported) {
  for (const id in imported) {
    const journal = data.journals.find(j => j.id === id);
    if (!journal) continue;   // data.json 裡沒有這本期刊就跳過

    if (!journal.top3) journal.top3 = {};
    // 同一年兩邊都有 → 用匯入的蓋掉原本的
    Object.assign(journal.top3, imported[id].top3);

    // 有新的年份（例如 2026）就把年份範圍撐大
    for (const year in imported[id].top3) {
      data.yearRange[0] = Math.min(data.yearRange[0], Number(year));
      data.yearRange[1] = Math.max(data.yearRange[1], Number(year));
    }
  }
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

// 把二維陣列下載成 CSV 檔（匯入頁的範本、結果頁的匯出都用這個）
// rows 例：[["year","country","count"], [2026,"US",30], ...]
function downloadCSV(filename, rows) {
  // 欄位裡有逗號、雙引號或換行時，要用雙引號包起來，裡面的雙引號寫兩次
  const esc = v => {
    const s = String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const csv = rows.map(r => r.map(esc).join(",")).join("\n");

  // \uFEFF 開頭讓 Excel 知道是 UTF-8，中文才不會變亂碼
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });

  // 做一個暫時的下載連結，點一下就下載
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// 算某國在這一年的名次，沒上榜回傳 0
// 規則：把「不重複的篇數」由大到小排，篇數一樣就是同名次，下一個接著排
// 例：[["US",25],["CA",10],["IL",8],["DE",10]] → US 1、CA 2、DE 2、IL 3
function rankOf(list, code) {
  const item = list.find(x => x[0] === code);
  if (!item) return 0;
  const counts = [...new Set(list.map(x => x[1]))].sort((a, b) => b - a);
  return counts.indexOf(item[1]) + 1;
}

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
    // 名次用 rankOf：並列同名次，下一個接著排（1、2、2、3）
    return { count: item[1], rank: rankOf(top, code) };
  }
  if (extra !== undefined) return { count: extra, rank: null };
  return null;
}

// 某期刊某年的總篇數（沒有資料回傳 null）
function totalOf(journal, year) {
  const v = journal.totals ? journal.totals[year - FIRST_YEAR] : undefined;
  return typeof v === "number" ? v : null;
}