const $ = id => document.getElementById(id);

let DATA = null;
let parsed = null;   // 解析成功的資料，有錯誤就是 null

async function initImport(){
    DATA = await loadData();

    $("journal").innerHTML = DATA.journals
    .map(j => `<option value="${j.id}">${j.id}</option>`)
    .join("");

    // 點按鈕、打開選檔視窗之前先清空，這樣選同一個檔案也會觸發 change
    $("file").addEventListener("click", e => {
        e.target.value = "";
    });

    $("file").addEventListener("change", e => {
        readFile(e.target.files[0]);
    });

    $("importBtn").addEventListener("click", doImport);
}

async function readFile(file){
    if(!file)return;
    const text=await file.text();
    const result=parseCSV(text);

    parsed = result.top3;
    renderPreview(result.top3);
    showMessages(result.msgs);
    updateButton();
}

// rankOf 已經搬到 common.js

function parseCSV(text){
    const msgs=[];
    const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);

    // 檢查 1：第 1 列一定要是 year,country,count
    const head = lines[0].split(",").map(s=> s.trim().toLowerCase()).join(",");
    if(head !== "year,country,count"){
        msgs.push(["err", `第 1 列要是 year,country,count，現在是「${lines[0]}」`]);
        return { top3: null,msgs};
    }

    const top3={};
    let rowCount=0;

    for(let i=1; i< lines.length; i++){
        const line =lines[i].trim();
        if(!line) continue;

        const n=i+1;
        const cols=line.split(",").map(s=>s.trim());
        // 檢查 2：一列要剛好 3 欄
        if(cols.length !== 3){
            msgs.push(["err", `第 ${n} 列應該有 3 欄，現在有 ${cols.length} 欄`]);
            continue;
        }

        const year = Number(cols[0]);
        const code = cols[1].toUpperCase();
        const count = Number(cols[2]);

        // 檢查 3：年份要是合理的整數
        if(!Number.isInteger(year) || year <1900 || year > 2100){
            msgs.push(["err", `第 ${n} 列：年份「${cols[0]}」不正確`]);
            continue;
        }

        // 檢查 4：國家代碼要在 data.json 的 countries 裡
        if(!DATA.countries[code]){
            msgs.push(["err", `第 ${n} 列：不認得國家代碼「${cols[1]}」`]);
            continue;
        }

        // 檢查 5：篇數要是正整數
        if(!Number.isInteger(count) || count<=0){
            msgs.push(["err", `第 ${n} 列：篇數「${cols[2]}」要是正整數`]);
            continue;
        }

        if(!top3[year])top3[year]=[];

        // 檢查 6：同一年同一個國家不能出現兩次
        if(top3[year].some(x=>x[0]===code)){
            msgs.push(["err", `第 ${n} 列：${year} 年的 ${code} 重複了`]);
            continue;
        }

        top3[year].push([code,count]);
        rowCount++;
    }
    if(rowCount === 0){
        msgs.push(["err", "檔案裡沒有任何資料列"]);
    }

    // 每年只留前三名（並列算同名次），由多到少排好
    for(const year in top3){
        const all = top3[year];
        top3[year]=all
            .filter(x => rankOf(all,x[0]) <=3 )
            .sort((a,b) => b[1]-a[1]);
        const dropped=all.length-top3[year].length;
        if(dropped){
            msgs.push(["warn", `${year} 年有 ${dropped} 個國家不在前三名，已略過`]);
        }
    }

    const hasError = msgs.some(m => m[0] === "err");
    if(!hasError){
        const years = Object.keys(top3);
        msgs.unshift(["ok", `讀到 ${rowCount} 列，共 ${years.length} 年（${years.join("、")}）`]);
    }

    return { top3: hasError ? null : top3, msgs };
}

// 畫預覽表：年份由新到舊，TOP1~3 各一欄，並列用「、」接起來
function renderPreview(top3){
    if(!top3){
        $("preview").innerHTML = `<p class="empty">檔案有錯誤，請看下面的訊息</p>`;
        return;
    }

    const years=Object.keys(top3).sort((a,b) => b-a);

    const rows=years.map(y => {
        const cells=[1,2,3].map(r=>
            top3[y]
                .filter(x => rankOf(top3[y],x[0])===r)
                .map(x => `${x[0]} ${x[1]}`)
                .join("、") || "—"
        );
        return `<tr><th>${y}</th>${cells.map(c => `<td>${c}</td>`).join("")}</tr>`;
    }).join("");
    $("preview").innerHTML = `
        <table>
            <thead><tr><th>年份</th><th>TOP1</th><th>TOP2</th><th>TOP3</th></tr></thead>
            <tbody>${rows}</tbody>
        </table>`;
}

// 把訊息清單畫成 <li>，class 用種類決定顏色
function showMessages(msgs) {
    $("msgs").innerHTML = msgs
        .map(([kind, text]) => `<li class="${kind}">${text}</li>`)
        .join("");
}

// 有成功解析的資料才能按，不能按時說原因
function updateButton(){
    $("importBtn").disabled = !parsed;
    $("hint").textContent = parsed ? "" : "請先選一個沒有錯誤的 CSV";
}

// 按下確認匯入：存進 localStorage，然後跳到查詢頁
function doImport(){
    const id = $("journal").value;
    const journal = DATA.journals.find(j => j.id === id);
    const years = Object.keys(parsed);

    // 這本期刊已經有的年份，先問使用者要不要取代
    const overlap = years.filter(y => (journal.top3 || {})[y]);
    if(overlap.length > 0){
        const ok = confirm(`${id} 已經有 ${overlap.join("、")} 年的資料，要用新的取代嗎？`);
        if(!ok) return;   // 按取消就什麼都不做
    }

    // 取出之前匯入過的，加上這次的，再存回去
    const imported = getImported();
    if(!imported[id]) imported[id] = { top3: {} };
    Object.assign(imported[id].top3, parsed);   // 同一年：新的蓋掉舊的
    saveImported(imported);

    alert(`已匯入 ${id} 的 ${years.length} 年資料`);
    location.href = "query.html?journal=" + encodeURIComponent(id);
}

initImport();