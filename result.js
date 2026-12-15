// 【新增】匯出用：某期刊某年某國家 → [篇數, 名次文字]
function exportCell(journal, year, code) {
  const r = lookupCount(journal, year, code);
  if (r === "nodata") return ["", "無資料"];
  if (!r) return ["", "未進前三"];
  return [r.count, r.rank ? `TOP${r.rank}` : "未進前三"];
}

async function initResult() {
  const data = await loadData();
  const $ = id => document.getElementById(id);

  // 1. 讀網址參數
  const p = new URLSearchParams(location.search);
  if (p.get("mode") === "country") { renderCountry(data, p, $); return; }
  const journal = data.journals.find(j => j.id === p.get("journal"));
  const start = +p.get("start"), end = +p.get("end");
  const a = p.get("a"), b = p.get("b");

  // 參數不完整就送回查詢頁，避免畫出一個空畫面
  if (!journal || !start || !end || start > end || !data.countries[a] || !data.countries[b]) {
    location.replace("query.html");
    return;
  }

  const nameA = data.countries[a], nameB = data.countries[b];
  $("fullName").textContent = journal.fullName;
  $("backBtn").href = "query.html?journal=" + journal.id;
  $("nameA").textContent = nameA;
  $("nameB").textContent = nameB;
  $("headA").textContent = nameA;
  $("headB").textContent = nameB;

  const top3All = journal.top3 || {};   // 沒有 top3 就當成空的，不要當掉
  // 2. 年份由新到舊: 2025, 2024, ...
  const years = [];
  for (let y = end; y >= start; y--) years.push(y);

  // 查某國家某一年的名次與篇數，沒進前三回傳 null
  function lookup(year, code) {
    const r = lookupCount(journal, year, code);
    return r === "nodata" ? null : r;
  }

  // 3. 統計: 上榜幾次、TOP1/2/3 各幾次
  function summarize(code) {
    const times = [0, 0, 0];
    let onList = 0;
    years.forEach(y => {
      const r = lookup(y, code);
      if (r && r.rank) { if (r.rank <= 3) times[r.rank - 1]++; onList++; }
    });
    return { times, onList };
  }
  const sa = summarize(a), sb = summarize(b);
  $("tagA").textContent = `上榜 ${sa.onList}次 / ${years.length}年`;
  $("tagB").textContent = `上榜 ${sb.onList}次 / ${years.length}年`;

  // 4. TOP1~3 方框
  const pillColors = ["#ffdb70", "#d6c2f5", "#ffb5b5"];
  $("tops").innerHTML = [0, 1, 2].map(i => `
    <div class="top">
      <span class="pill" style="background:${pillColors[i]}">TOP${i + 1}</span>
      <div>${nameA}<b>${sa.times[i]}</b></div>
      <div class="second">${nameB}<b>${sb.times[i]}</b></div>
    </div>
  `).join("");

  // 5. 長條圖: 最長的長條 = 100% 寬，其他按比例縮
  let max = 1;
  years.forEach(y => [a, b].forEach(code => {
    const r = lookup(y, code);
    if (r && r.count > max) max = r.count;
  }));

  function cell(year, code, side) {
    if (!top3All[year]) return `<div><span class="none">無資料</span></div>`;
    const r = lookup(year, code);
    if (!r) return `<div><span class="none">${code} 未進前三</span></div>`;
    const width = (r.count / max) * 100;
    const label = r.rank ? `${r.count}-TOP${r.rank}` : `${r.count}`;   // 台灣沒進榜時只顯示篇數
    return `<div><div class="fill ${side}" style="--w:${width}%">${label}</div></div>`;
  }

  $("rows").innerHTML = years.map((y, i) => `
  <div class="yr" style="--i:${i}">
    <span class="year">${y}</span>
    ${cell(y, a, "a")}
    ${cell(y, b, "b")}
  </div>
  `).join("");

  // 6. 國家排行榜
  function buildRanking() {
    const stats = {};   // { US: {code, onList, t1, papers}, ... }

    years.forEach(y => {
      const top3 = top3All[y];
      if (!top3) return;                       // 沒資料的年份跳過
      top3.forEach(([code, count]) => {
        if (!stats[code]) stats[code] = { code, onList: 0, t1: 0, papers: 0 };
        stats[code].onList++;
        stats[code].papers += count;
        // 用名次判斷第一名，並列第一也會算到
        if (rankOf(top3, code) === 1) stats[code].t1++;
      });
    });

    return Object.values(stats).sort((x, y) =>
      y.onList - x.onList || y.t1 - x.t1 || y.papers - x.papers
    );
  }

  const yearsWithData = years.filter(y => top3All[y]).length;
  const ranking = buildRanking().slice(0, 5);     // 只顯示前 5 名

  $("rankSub").textContent = `${start}～${end}，共 ${yearsWithData} 年有資料`;

  if (ranking.length === 0) {
    $("rankList").innerHTML = `<li class="empty">這段期間沒有資料</li>`;
  } else {
    $("rankList").innerHTML = ranking.map((r, i) => {
      const width = (r.onList / yearsWithData) * 100;
      const mark = r.code === a ? " is-a" : r.code === b ? " is-b" : "";
      return `
        <li class="${mark}" style="--i:${i}">
          <span class="no">${i + 1}</span>
          <span class="cname">${data.countries[r.code] || r.code}</span>
          <div class="meter"><div class="meter-fill" style="--w:${width}%"></div></div>
          <span class="num">${r.onList}<small>次</small></span>
          <span class="sub">TOP1 ${r.t1} 次</span>
        </li>`;
    }).join("");
  }

  // 7. 【新增】下載結果 CSV：每年兩國的篇數和名次
  $("exportBtn").addEventListener("click", () => {
    const rows = [["年份", `${nameA}篇數`, `${nameA}名次`, `${nameB}篇數`, `${nameB}名次`]];
    years.forEach(y => rows.push([y, ...exportCell(journal, y, a), ...exportCell(journal, y, b)]));
    downloadCSV(`${journal.id}_${a}_vs_${b}_${start}-${end}.csv`, rows);
  });
}

function renderCountry(data, p, $) {
  const code = p.get("country");
  const start = +p.get("start"), end = +p.get("end");
  if (!data.countries[code] || !start || !end || start > end) {
    location.replace("query.html?mode=country");
    return;
  }

  // 隱藏兩國比較的版面，顯示國家版面
  document.querySelectorAll(".duel, section.chart, section.rank, main > .note")
    .forEach(el => el.style.display = "none");
  $("countryArea").hidden = false;
  $("fullName").textContent = "單一國家 × 六本期刊";
  $("backBtn").href = "query.html?mode=country";

  const name = data.countries[code];
  const journals = data.journals;
  const years = [];
  for (let y = end; y >= start; y--) years.push(y);   // 新到舊

  // 每本期刊的統計
  const stats = journals.map(j => {
    let papers = 0, onList = 0, top1 = 0, withData = 0;
    years.forEach(y => {
      const r = lookupCount(j, y, code);
      if (r === "nodata") return;
      withData++;
      if (r) {
        papers += r.count;
        if (r.rank) { onList++; if (r.rank === 1) top1++; }
      }
    });
    return { papers, onList, top1, withData };
  });

  // 最大篇數：決定格子顏色深淺
  let max = 1;
  journals.forEach(j => years.forEach(y => {
    const r = lookupCount(j, y, code);
    if (r && r !== "nodata" && r.count > max) max = r.count;
  }));

  // 上方三張摘要卡
  const totalPapers = stats.reduce((s, x) => s + x.papers, 0);
  const totalOnList = stats.reduce((s, x) => s + x.onList, 0);
  const bestIdx = stats.reduce((bi, x, i) => x.papers > stats[bi].papers ? i : bi, 0);
  $("cCards").innerHTML = `
    <div class="ci c1"><small>${name} 記錄到的總篇數</small><b>${totalPapers}</b></div>
    <div class="ci c2"><small>上榜次數（期刊 × 年）</small><b>${totalOnList}</b></div>
    <div class="ci c3"><small>篇數最多的期刊</small><b>${stats[bestIdx].papers > 0 ? journals[bestIdx].id : "—"}</b></div>
  `;

  // 表格
  const head = `<thead><tr><th class="ycol">年份</th>${
    journals.map(j => `<th title="${j.fullName || j.fullname || j.id}">${j.id}</th>`).join("")
  }</tr></thead>`;

  function cell(j, y) {
    const r = lookupCount(j, y, code);
    if (r === "nodata") return `<td><span class="none">無資料</span></td>`;
    if (!r) return `<td><span class="none">未進前三</span></td>`;
    const lv = r.count === 0 ? 0 : Math.max(1, Math.ceil((r.count / max) * 4));
    const badge = r.rank ? `<span class="rk r${Math.min(r.rank, 3)}">TOP${r.rank}</span>` : "";
    return `<td class="hit lv${lv}"><b>${r.count}</b>${badge}</td>`;
  }

  const body = years.map(y =>
    `<tr><th class="ycol">${y}</th>${journals.map(j => cell(j, y)).join("")}</tr>`
  ).join("");

  const foot = `<tfoot>
    <tr><th class="ycol">總篇數</th>${stats.map(s => `<td><b>${s.papers}</b></td>`).join("")}</tr>
    <tr><th class="ycol">上榜年數</th>${stats.map(s => `<td>${s.onList} / ${s.withData}</td>`).join("")}</tr>
    <tr><th class="ycol">TOP1 次數</th>${stats.map(s => `<td>${s.top1}</td>`).join("")}</tr>
  </tfoot>`;

  $("cTable").innerHTML = head + `<tbody>${body}</tbody>` + foot;
  $("cTableSub").textContent = `${name}，${start}～${end}`;

  // 【新增】下載結果 CSV：每年 × 每本期刊的篇數和名次
  $("exportBtn").addEventListener("click", () => {
    const rows = [["年份", ...journals.flatMap(j => [`${j.id}篇數`, `${j.id}名次`])]];
    years.forEach(y => rows.push([y, ...journals.flatMap(j => exportCell(j, y, code))]));
    downloadCSV(`${code}_${start}-${end}.csv`, rows);
  });
}

initResult();