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

  // 選項資料
  const [first, last] = data.yearRange;
  const years = [];
  for (let y = first; y <= last; y++) years.push([y, y]);
  const countries = Object.entries(data.countries);   // [["TW","台灣"], ...]
  const journals = data.journals.map(j =>
    [j.id, j.id + " - " + (j.fullName || j.fullname || "")]);

  // ===== 兩國比較（期刊沒有預設，由使用者選；只有從首頁卡片點進來才會帶入） =====
  fillSelect($("journal"), "期刊", journals, params.get("journal"));
  fillSelect($("start"), "年份", years);
  fillSelect($("end"), "年份", years);
  fillSelect($("a"), "國家", countries);
  fillSelect($("b"), "國家", countries);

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

  // ===== 單一國家 =====
  fillSelect($("cCountry"), "國家", countries);
  fillSelect($("cStart"), "年份", years);
  fillSelect($("cEnd"), "年份", years);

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
  setMode(params.get("mode") === "country" ? "country" : "compare");
}

initQuery();