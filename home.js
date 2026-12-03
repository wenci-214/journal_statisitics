async function loadData() {
  const res = await fetch("data.json");
  return await res.json();
}

async function initHome() {
  const data = await loadData();

  // 上方的統計數字
  const [start, end] = data.yearRange;
  document.getElementById("journalCount").textContent = data.journals.length;
  document.getElementById("yearCount").textContent = end - start + 1;
  document.getElementById("listCount").textContent = data.journals.length + "本";

  // 產生期刊卡片，點下去帶著期刊名稱跳到查詢頁
  const box = document.getElementById("journals");
  box.innerHTML = data.journals.map(j => `
    <a class="jcard" href="query.html?journal=${j.id}">
      <strong>${j.id}</strong>
      <small>${j.fullName}</small>
    </a>
  `).join("");
}

initHome();
