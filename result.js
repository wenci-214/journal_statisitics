async function initResult() {
  const data = await loadData();
  const $ = id => document.getElementById(id);

  // 1. 讀網址參數
  const p = new URLSearchParams(location.search);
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
    const top3 = top3All[year];
    if (!top3) return null;
    const i = top3.findIndex(item => item[0] === code);
    return i < 0 ? null : { rank: i + 1, count: top3[i][1] };
  }

  // 3. 統計: 上榜幾次、TOP1/2/3 各幾次
  function summarize(code) {
    const times = [0, 0, 0];
    let onList = 0;
    years.forEach(y => {
      const r = lookup(y, code);
      if (r) { times[r.rank - 1]++; onList++; }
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
    return `<div><div class="fill ${side}" style="--w:${width}%">${r.count}-TOP${r.rank}</div></div>`;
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
      top3.forEach(([code, count], i) => {
        if (!stats[code]) stats[code] = { code, onList: 0, t1: 0, papers: 0 };
        stats[code].onList++;
        stats[code].papers += count;
        if (i === 0) stats[code].t1++;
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
}

initResult();