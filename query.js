// 【新增】記住上次的查詢，存在 localStorage
// 格式：{ mode: "compare" 或 "country",
//         compare: { journal, start, end, a, b },
//         country: { country, start, end } }
const LAST_KEY = "lastQuery";

function loadLast() {
  try {
    return JSON.parse(localStorage.getItem(LAST_KEY)) || {};
  } catch {
    return {};
  }
}

function saveLast(last) {
  localStorage.setItem(LAST_KEY, JSON.stringify(last));
}

function fillSelect(select, placeholder, items, selected) {
  // items 是 [value, 顯示文字] 的陣列
  select.innerHTML =
    `<option value="">${placeholder}</option>` +
    items.map(([v, text]) =>
      `<option value="${v}"${String(v) === selected ? " selected" : ""}>${text}</option>`
    ).join("");
}

async function initQuery() {
  const data = await loadData();
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);

  const last = loadLast();         // 【新增】上次的查詢
  const lc = last.compare || {};   // 上次的兩國比較
  const lk = last.country || {};   // 上次的單一國家

  // 選項資料
  const [first, last_] = data.yearRange;
  const years = [];
  for (let y = first; y <= last_; y++) years.push([y, y]);
  const countries = Object.entries(data.countries);   // [["TW","台灣"], ...]
  const journals = data.journals.map(j =>
    [j.id, j.id + " - " + (j.fullName || j.fullname || "")]);

  // ===== 兩國比較 =====
  // 【修改】最後一個參數：預設選上次的值；期刊如果網址有帶（從首頁點進來），以網址為主
  fillSelect($("journal"), "期刊", journals, params.get("journal") || lc.journal);
  fillSelect($("start"), "年份", years, lc.start);
  fillSelect($("end"), "年份", years, lc.end);
  fillSelect($("a"), "國家", countries, lc.a);
  fillSelect($("b"), "國家", countries, lc.b);

  function update() {
    const j = $("journal").value;
    const start = $("start").value, end = $("end").value;
    const a = $("a").value, b = $("b").value;

    $("sJournal").textContent = j || "期刊";
    $("sStart").textContent = start || "年份";
    $("sEnd").textContent = end || "年份";
    $("sA").textContent = data.countries[a] || "國家";
    $("sB").textContent = data.countries[b] || "國家";

    let msg = "";
    if (!j || !start || !end || !a || !b) msg = "請選好期刊、年份和兩個國家";
    else if (+start > +end) msg = "起始年要早於或等於結束年";
    else if (a === b) msg = "請選兩個不同的國家";

    $("submitBtn").disabled = msg !== "";
    $("hint").textContent = msg;
  }
  ["journal", "start", "end", "a", "b"].forEach(id => $(id).addEventListener("change", update));
  update();

  // 【新增】送出時記住這次選的
  $("queryForm").addEventListener("submit", () => {
    saveLast({
      ...loadLast(),
      mode: "compare",
      compare: {
        journal: $("journal").value,
        start: $("start").value,
        end: $("end").value,
        a: $("a").value,
        b: $("b").value
      }
    });
  });

  // ===== 單一國家 =====
  // 【修改】預設選上次的值
  fillSelect($("cCountry"), "國家", countries, lk.country);
  fillSelect($("cStart"), "年份", years, lk.start);
  fillSelect($("cEnd"), "年份", years, lk.end);

  function updateCountry() {
    const c = $("cCountry").value, s = $("cStart").value, e = $("cEnd").value;
    $("cSCountry").textContent = data.countries[c] || "國家";
    $("cSStart").textContent = s || "年份";
    $("cSEnd").textContent = e || "年份";

    let msg = "";
    if (!c || !s || !e) msg = "請選好國家和年份";
    else if (+s > +e) msg = "起始年要早於或等於結束年";
    $("cSubmit").disabled = msg !== "";
    $("cHint").textContent = msg;
  }
  ["cCountry", "cStart", "cEnd"].forEach(id => $(id).addEventListener("change", updateCountry));
  updateCountry();

  // 【新增】送出時記住這次選的
  $("countryForm").addEventListener("submit", () => {
    saveLast({
      ...loadLast(),
      mode: "country",
      country: {
        country: $("cCountry").value,
        start: $("cStart").value,
        end: $("cEnd").value
      }
    });
  });

  // ===== 切換「兩國比較 / 單一國家」 =====
  function setMode(mode) {
    const isCountry = mode === "country";
    $("queryForm").hidden = isCountry;
    $("countryForm").hidden = !isCountry;
    document.querySelectorAll(".tab").forEach(t =>
      t.classList.toggle("active", t.dataset.mode === mode));
    $("title").textContent = "查詢";
    $("fullName").textContent = isCountry ? "單一國家 × 六本期刊" : "兩國比較";
  }
  document.querySelectorAll(".tab").forEach(t =>
    t.addEventListener("click", () => setMode(t.dataset.mode)));

  // 【修改】一開始顯示哪個模式：網址優先，沒有就用上次的
  let mode = last.mode || "compare";
  if (params.get("journal")) mode = "compare";           // 從首頁期刊卡片點進來
  if (params.get("mode") === "country") mode = "country"; // 從單國結果頁按返回
  setMode(mode);
}

initQuery();