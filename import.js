const $ = id => document.getElementById(id);

let DATA = null;

async function initImport(){
    DATA = await loadData();

    $("journal").innerHTML = DATA.journals
    .map(j => `<option value="${j.id}">${j.id}</option>`)
    .join("");
    
    $("file").addEventListener("change",e=>{
        readFile(e.target.files[0]);
    });
}

async function readFile(file){
    if(!file)return;
    const text=await file.text();
    $("output").textContent=text;
}
initImport();