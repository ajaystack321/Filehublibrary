/* FileHub Phase 1: frontend prototype. Data is stored locally in this browser. */
(() => {
  "use strict";
  const DB_NAME = "filehub-phase1";
  const STORE = "documents";
  const MAX_REFERENCE_BYTES = 100 * 1024 * 1024;
  const ALLOWED = [".pdf", ".ppt", ".pptx", ".png", ".jpg", ".jpeg", ".webp"];
  let db;
  let queuedFiles = [];
  let pendingDeleteId = null;
  let previewUrl = null;

  const $ = (id) => document.getElementById(id);
  const bytes = (n) => {
    if (!n) return "0 B";
    const units = ["B", "KB", "MB", "GB"];
    const i = Math.min(Math.floor(Math.log(n) / Math.log(1024)), 3);
    return `${(n / Math.pow(1024, i)).toFixed(i ? 1 : 0)} ${units[i]}`;
  };
  const extOf = (name) => (name.slice(name.lastIndexOf(".")).toLowerCase());
  const kindOf = (name) => {
    const ext = extOf(name);
    if (ext === ".pdf") return "pdf";
    if ([".ppt", ".pptx"].includes(ext)) return "ppt";
    if ([".png", ".jpg", ".jpeg", ".webp"].includes(ext)) return "image";
    return "other";
  };
  const iconFor = (kind) => ({pdf:["bi-file-earmark-pdf","pdf"],ppt:["bi-file-earmark-slides","ppt"],image:["bi-file-earmark-image","img"]}[kind] || ["bi-file-earmark","pdf"]);
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const dateLabel = (v) => new Date(v).toLocaleDateString(undefined,{day:"2-digit",month:"short",year:"numeric"});
  const toast = (message) => { $("toastMessage").textContent = message; bootstrap.Toast.getOrCreateInstance($("appToast"),{delay:2800}).show(); };

  function openDatabase() {
    return new Promise((resolve,reject) => {
      const request = indexedDB.open(DB_NAME,1);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(STORE)) database.createObjectStore(STORE,{keyPath:"id"});
      };
      request.onsuccess = () => { db=request.result; resolve(db); };
      request.onerror = () => reject(request.error);
    });
  }
  function transaction(mode="readonly") { return db.transaction(STORE,mode).objectStore(STORE); }
  const getAll = () => new Promise((resolve,reject) => {
    const req=transaction().getAll(); req.onsuccess=()=>resolve(req.result.sort((a,b)=>b.createdAt-a.createdAt)); req.onerror=()=>reject(req.error);
  });
  const saveOne = (item) => new Promise((resolve,reject) => {
    const req=transaction("readwrite").put(item); req.onsuccess=()=>resolve(); req.onerror=()=>reject(req.error);
  });
  const deleteOne = (id) => new Promise((resolve,reject) => {
    const req=transaction("readwrite").delete(id); req.onsuccess=()=>resolve(); req.onerror=()=>reject(req.error);
  });

  function navigate(page) {
    document.querySelectorAll(".page-view").forEach(el=>el.classList.toggle("active",el.id===`page-${page}`));
    document.querySelectorAll(".side-nav [data-page]").forEach(el=>el.classList.toggle("active",el.dataset.page===page));
    const label={dashboard:"Dashboard",files:"My Files",upload:"Upload Files"}[page] || "Dashboard";
    $("breadcrumbCurrent").textContent=label;
    $("sidebar").classList.remove("show");
    if(page==="dashboard"||page==="files") render();
    window.scrollTo({top:0,behavior:"smooth"});
  }
  document.addEventListener("click",e=>{
    const nav=e.target.closest("[data-page]");
    if(nav){e.preventDefault();navigate(nav.dataset.page);}
  });
  $("menuToggle").addEventListener("click",()=>$("sidebar").classList.toggle("show"));

  async function render() {
    const docs=await getAll();
    const total=docs.reduce((s,d)=>s+d.size,0);
    const pdf=docs.filter(d=>kindOf(d.name)==="pdf").length;
    const ppt=docs.filter(d=>kindOf(d.name)==="ppt").length;
    const images=docs.filter(d=>kindOf(d.name)==="image").length;
    $("statTotal").textContent=docs.length;
    $("statPdf").textContent=pdf;
    $("statPpt").textContent=ppt;
    $("statImages").textContent=images;
    $("storageUsed").textContent=bytes(total);
    $("sideStorage").textContent=bytes(total);
    const percent=Math.min(total/MAX_REFERENCE_BYTES*100,100);
    $("mainStorageBar").style.width=`${percent}%`;
    $("sideStorageBar").style.width=`${percent}%`;
    $("storagePercent").textContent=`${percent.toFixed(1)}%`;
    $("navFileCount").textContent=docs.length;
    renderRecent(docs.slice(0,5));
    renderTable(docs);
  }
  function renderRecent(docs) {
    const target=$("recentFiles");
    if(!docs.length){target.innerHTML='<div class="empty-state py-4"><span><i class="bi bi-inbox"></i></span><h3>No documents yet</h3><p>Upload your first document to get started.</p><button class="btn btn-primary btn-sm" data-page="upload">Upload files</button></div>';return;}
    target.innerHTML=docs.map(d=>{
      const [icon,cls]=iconFor(kindOf(d.name));
      return `<div class="recent-item"><span class="recent-file-icon file-type-icon ${cls}"><i class="bi ${icon}"></i></span><div class="min-w-0"><div class="recent-file-name">${escapeHtml(d.name)}</div><div class="recent-file-meta">${extOf(d.name).slice(1).toUpperCase()} · ${dateLabel(d.createdAt)}</div></div><span class="recent-file-size">${bytes(d.size)}</span></div>`;
    }).join("");
  }
  function renderTable(allDocs) {
    const q=$("fileSearch").value.trim().toLowerCase();
    const filter=$("fileFilter").value;
    const docs=allDocs.filter(d=>(!q||d.name.toLowerCase().includes(q))&&(filter==="all"||kindOf(d.name)===filter));
    $("fileResultCount").textContent=`${docs.length} ${docs.length===1?"document":"documents"} found`;
    $("filesEmpty").classList.toggle("d-none",docs.length!==0);
    $("fileTableBody").innerHTML=docs.map(d=>{
      const kind=kindOf(d.name),[icon,cls]=iconFor(kind);
      return `<tr><td><div class="file-name-cell"><span class="file-type-icon ${cls}"><i class="bi ${icon}"></i></span><span><strong title="${escapeHtml(d.name)}">${escapeHtml(d.name)}</strong><small>${extOf(d.name).slice(1).toUpperCase()} document</small></span></div></td><td>${kind==="ppt"?"PowerPoint":kind==="image"?"Image":"PDF"}</td><td>${bytes(d.size)}</td><td>${dateLabel(d.createdAt)}</td><td><div class="file-actions"><button class="file-action" title="Preview" data-action="preview" data-id="${d.id}"><i class="bi bi-eye"></i></button><button class="file-action" title="Download" data-action="download" data-id="${d.id}"><i class="bi bi-download"></i></button><button class="file-action" title="Delete" data-action="delete" data-id="${d.id}"><i class="bi bi-trash3"></i></button></div></td></tr>`;
    }).join("");
  }
  $("fileSearch").addEventListener("input",()=>getAll().then(renderTable));
  $("fileFilter").addEventListener("change",()=>getAll().then(renderTable));

  function validateFile(file) {
    const ext=extOf(file.name);
    if(!ALLOWED.includes(ext)) return `${file.name}: unsupported file type`;
    if(file.size===0) return `${file.name}: file is empty`;
    return null;
  }
  function addFiles(fileList) {
    const files=Array.from(fileList);
    const errors=[];
    files.forEach(file=>{
      const error=validateFile(file);
      if(error){errors.push(error);return;}
      if(queuedFiles.some(f=>f.name===file.name&&f.size===file.size)){errors.push(`${file.name}: already selected`);return;}
      queuedFiles.push(file);
    });
    renderQueue();
    if(errors.length) toast(errors[0]+(errors.length>1?` (+${errors.length-1} more)`:""));
  }
  $("fileInput").addEventListener("change",e=>{addFiles(e.target.files);e.target.value="";});
  const drop=$("dropZone");
  ["dragenter","dragover"].forEach(evt=>drop.addEventListener(evt,e=>{e.preventDefault();drop.classList.add("dragover");}));
  ["dragleave","drop"].forEach(evt=>drop.addEventListener(evt,e=>{e.preventDefault();drop.classList.remove("dragover");}));
  drop.addEventListener("drop",e=>addFiles(e.dataTransfer.files));
  function renderQueue() {
    $("uploadQueue").classList.toggle("d-none",!queuedFiles.length);
    $("uploadButton").disabled=!queuedFiles.length;
    $("queueItems").innerHTML=queuedFiles.map((f,i)=>{const [icon,cls]=iconFor(kindOf(f.name));return `<div class="queue-item"><span class="file-type-icon ${cls}"><i class="bi ${icon}"></i></span><span><strong>${escapeHtml(f.name)}</strong><small>${bytes(f.size)}</small></span><button class="remove-queue" data-remove="${i}" aria-label="Remove file"><i class="bi bi-x-lg"></i></button></div>`;}).join("");
  }
  $("queueItems").addEventListener("click",e=>{const b=e.target.closest("[data-remove]");if(b){queuedFiles.splice(Number(b.dataset.remove),1);renderQueue();}});
  $("clearQueue").addEventListener("click",()=>{queuedFiles=[];renderQueue();});
  $("uploadButton").addEventListener("click",async()=>{
    if(!queuedFiles.length)return;
    $("uploadButton").disabled=true;
    let count=0;
    try{
      for(const file of queuedFiles){
        const item={id:crypto.randomUUID(),name:file.name,size:file.size,type:file.type,createdAt:Date.now(),blob:file};
        await saveOne(item);count++;
      }
      queuedFiles=[];renderQueue();await render();navigate("files");toast(`${count} file${count===1?"":"s"} uploaded to this browser.`);
    }catch(err){console.error(err);toast("Could not save files. Browser storage may be full.");}
    finally{$("uploadButton").disabled=!queuedFiles.length;}
  });

  $("fileTableBody").addEventListener("click",async e=>{
    const btn=e.target.closest("[data-action]");if(!btn)return;
    const id=btn.dataset.id,action=btn.dataset.action,docs=await getAll(),doc=docs.find(d=>d.id===id);if(!doc)return;
    if(action==="preview")showPreview(doc);
    if(action==="download")downloadDoc(doc);
    if(action==="delete")askDelete(doc);
  });
  function downloadDoc(doc) {
    const url=URL.createObjectURL(doc.blob),a=document.createElement("a");a.href=url;a.download=doc.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
  }
  async function showPreview(doc) {
    if(previewUrl)URL.revokeObjectURL(previewUrl);
    previewUrl=URL.createObjectURL(doc.blob);
    $("previewTitle").textContent=doc.name;$("previewMeta").textContent=`${bytes(doc.size)} · ${dateLabel(doc.createdAt)}`;
    $("previewDownload").href=previewUrl;$("previewDownload").download=doc.name;
    const body=$("previewBody"),kind=kindOf(doc.name);
    body.innerHTML='<div class="text-center text-secondary py-5"><div class="spinner-border spinner-border-sm me-2"></div>Preparing preview…</div>';
    bootstrap.Modal.getOrCreateInstance($("previewModal")).show();
    try{
      if(kind==="image"){body.innerHTML=`<img class="preview-image" src="${previewUrl}" alt="${escapeHtml(doc.name)}">`;}
      else if(kind==="pdf"){body.innerHTML=`<iframe class="pdf-preview" title="PDF preview" src="${previewUrl}"></iframe>`;}
      else if(extOf(doc.name)===".pptx"){await previewPptx(doc,body);}
      else{body.innerHTML='<div class="alert alert-warning mb-0">Preview for legacy .ppt files is not available in this browser. Download the file to open it in a presentation app.</div>';}
    }catch(err){console.error(err);body.innerHTML='<div class="alert alert-warning">This file could not be previewed. You can still download it.</div>';}
  }
  async function previewPptx(doc,body) {
    if(typeof JSZip==="undefined")throw new Error("PPTX reader unavailable");
    const zip=await JSZip.loadAsync(doc.blob);
    const names=Object.keys(zip.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>Number(a.match(/slide(\d+)/)[1])-Number(b.match(/slide(\d+)/)[1]));
    if(!names.length){body.innerHTML='<div class="alert alert-info">No slide text was found in this presentation.</div>';return;}
    const slides=[];
    for(let i=0;i<Math.min(names.length,30);i++){
      const xml=await zip.files[names[i]].async("string"),parsed=new DOMParser().parseFromString(xml,"application/xml");
      const texts=Array.from(parsed.getElementsByTagName("a:t")).map(n=>n.textContent).filter(Boolean);
      slides.push(`<section class="ppt-slide"><h6>SLIDE ${i+1}</h6><p>${texts.length?texts.map(escapeHtml).join(" "):"No text content on this slide."}</p></section>`);
    }
    body.innerHTML=`<div class="text-center text-secondary small mb-3">${names.length} slides · showing text from up to 30 slides</div>${slides.join("")}`;
  }
  function askDelete(doc) {
    pendingDeleteId=doc.id;$("deleteFileName").textContent=doc.name;
    bootstrap.Modal.getOrCreateInstance($("deleteModal")).show();
  }
  $("confirmDelete").addEventListener("click",async()=>{
    if(!pendingDeleteId)return;
    await deleteOne(pendingDeleteId);pendingDeleteId=null;
    bootstrap.Modal.getInstance($("deleteModal")).hide();await render();toast("Document deleted.");
  });
  $("previewModal").addEventListener("hidden.bs.modal",()=>{if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}});
  openDatabase().then(render).catch(err=>{console.error(err);toast("Browser storage is unavailable. Try another browser.");});
})();