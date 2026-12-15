const $ = id => document.getElementById(id);

async function initHome() {
  const data = await loadData();

  // 上方的統計數字
  const [start, end] = data.yearRange;
  $("journalCount").textContent = data.journals.length;
  $("yearCount").textContent = end - start + 1;
  $("listCount").textContent = data.journals.length + "本";

  // 期刊卡片：改成按鈕，點下去在下方展開詳細資料
  const box = $("journals");
  box.innerHTML = data.journals.map(j => `
    <button type="button" class="jcard" data-id="${j.id}">
      <strong>${j.id}</strong>
      <small>${j.fullName || j.fullname || ""}</small>
    </button>
  `).join("");

  box.addEventListener("click", e => {
    const card = e.target.closest(".jcard");
    if (!card) return;
    box.querySelectorAll(".jcard").forEach(c => c.classList.toggle("on", c === card));
    showDetail(data, data.journals.find(j => j.id === card.dataset.id));
    $("detail").scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

function showDetail(data, j) {
  const [first, last] = data.yearRange;
  const years = [];
  for (let y = first; y <= last; y++) years.push(y);
  const cname = c => data.countries[c] || c;

  // ---------- 卡片 1、2：總篇數、高峰年份 ----------
  const yt = years.map(y => ({ year: y, n: totalOf(j, y) })).filter(x => x.n !== null);
  const total = yt.reduce((s, x) => s + x.n, 0);
  const avg = yt.length ? (total / yt.length).toFixed(1) : "0";
  const byN = [...yt].sort((a, b) => b.n - a.n);
  const peak = byN[0], second = byN[1];

  const card1 = `
    <div class="dc c1">
      <small>歷年總論文數</small>
      <div class="big">${total}<span>篇 (${yt.length}年)</span></div>
      <p>年均發表 <b>${avg} 篇</b></p>
    </div>`;

  const card2 = `
    <div class="dc c2">
      <small>發表高峰年份</small>
      <div class="big">${peak ? peak.year : "—"}${peak ? `<em>${peak.n} 篇</em>` : ""}</div>
      <p>${second ? `其次為 ${second.year} 年 (<b>${second.n} 篇</b>)` : "沒有資料"}</p>
    </div>`;

  // ---------- 卡片 3、4：台灣、中國 ----------
  function countryCard(code, cls) {
    let sum = 0, max = 0;
    const list = years.map(y => {
      const r = lookupCount(j, y, code);
      const n = r && r !== "nodata" ? r.count : 0;
      sum += n;
      if (n > max) max = n;
      return { y, n, r };
    });
    const peaks = list.filter(x => x.n === max && max > 0);

    let sub;
    if (sum === 0) {
      sub = "這段期間沒有記錄";
    } else if (peaks.length > 1) {
      sub = `集中於 ${peaks.map(x => x.y).join("、")} (各 <b>${max} 篇</b>)`;
    } else {
      const rk = peaks[0].r && peaks[0].r.rank ? `，居當年度 Top ${peaks[0].r.rank}` : "";
      sub = `${peaks[0].y} 年達高峰 (<b>${max} 篇</b>${rk})`;
    }
    return `
      <div class="dc ${cls}">
        <small>${cname(code)} (${code}) 總計</small>
        <div class="big">${sum}<span>篇</span></div>
        <p>${sub}</p>
      </div>`;
  }

  // ---------- 熱力圖：國家 × 年份 ----------
  const codes = new Set(["TW", "CN"]);   // 台灣、中國一律列出
  years.forEach(y => ((j.top3 || {})[y] || []).forEach(it => codes.add(it[0])));

  const rows = [...codes].map(code => {
    const cells = years.map(y => {
      const r = lookupCount(j, y, code);
      return r && r !== "nodata" ? r.count : 0;
    });
    return { code, cells, sum: cells.reduce((s, n) => s + n, 0) };
  }).sort((a, b) => b.sum - a.sum);

  const max = Math.max(1, ...rows.flatMap(r => r.cells));

  const head = `<tr><th class="rl">國家 \\ 年份</th>${years.map(y =>
    `<th class="yh">${String(y).slice(2)}'<small>${y}</small></th>`).join("")}</tr>`;

  const body = rows.map(r => `
    <tr>
      <th class="rl">${cname(r.code)} (${r.code})</th>
      ${r.cells.map((n, i) => {
        if (n === 0) return `<td class="e">·</td>`;
        const lv = Math.max(1, Math.ceil((n / max) * 4));   // 1~4 四個深淺
        return `<td class="f lv${lv}" title="${cname(r.code)} ${years[i]}：${n} 篇">${n}</td>`;
      }).join("")}
    </tr>`).join("");

  // ---------- 組合 ----------
  $("detail").innerHTML = `
    <div class="dhead">
      <div>
        <small>${j.fullName || j.fullname || ""}</small>
        <h2>${j.id}</h2>
      </div>
      <a class="btn" href="query.html?journal=${j.id}">查詢這本期刊 →</a>
    </div>

    <div class="dcards">
      ${card1}${card2}${countryCard("TW", "c3")}${countryCard("CN", "c4")}
    </div>

    <div class="hmbox">
      <h3>國家 × 年份 論文篇數
        <span class="legend">少
          <i class="lv1"></i><i class="lv2"></i><i class="lv3"></i><i class="lv4"></i>
        多</span>
      </h3>
      <div class="hmscroll">
        <table class="hm"><thead>${head}</thead><tbody>${body}</tbody></table>
      </div>
    </div>

    <p class="cnote">資料：除了台灣、中國有完整篇數外，其他國家每年只記錄前三名，空白格代表沒進榜或沒有記錄。</p>
  `;
  $("detail").hidden = false;
}

initHome();