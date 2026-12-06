function fillSelect(select, placeholder, items) {
  // items 是 [value, 顯示文字] 的陣列
  select.innerHTML =
    `<option value="">${placeholder}</option>` +
    items.map(([v, text]) => `<option value="${v}">${text}</option>`).join("");
}

async function initQuery() {
  const data = await loadData();

  // 1. 從網址讀是哪本期刊，沒有就用第一本 (TALG)
  const id = new URLSearchParams(location.search).get("journal");
  const journal = data.journals.find(j => j.id === id) || data.journals[0];

  document.getElementById("title").textContent = journal.id + "查詢";
  document.getElementById("fullName").textContent = journal.fullName;
  document.getElementById("sJournal").textContent = journal.id;
  document.getElementById("journalInput").value = journal.id;
  document.title = journal.id + " 查詢 - 期刊統計";

  // 2. 用 data.json 產生年份與國家選項
  const [first, last] = data.yearRange;
  const years = [];
  for (let y = first; y <= last; y++) years.push([y, y]);
  const countries = Object.entries(data.countries);   // [["US","美國"], ...]

  const $ = id => document.getElementById(id);
  fillSelect($("start"), "年份", years);
  fillSelect($("end"), "年份", years);
  fillSelect($("a"), "國家", countries);
  fillSelect($("b"), "國家", countries);

  // 3. 任何選單改變，就更新右邊摘要並檢查能不能送出
  function update() {
    const start = $("start").value, end = $("end").value;
    const a = $("a").value, b = $("b").value;

    $("sStart").textContent = start || "年份";
    $("sEnd").textContent = end || "年份";
    $("sA").textContent = data.countries[a] || "國家";
    $("sB").textContent = data.countries[b] || "國家";

    let msg = "";
    if (!start || !end || !a || !b) msg = "請選好年份和兩個國家";
    else if (+start > +end) msg = "起始年要早於或等於結束年";
    else if (a === b) msg = "請選兩個不同的國家";

    $("submitBtn").disabled = msg !== "";
    $("hint").textContent = msg;
  }

  ["start", "end", "a", "b"].forEach(id => $(id).addEventListener("change", update));
  update();
}

initQuery();