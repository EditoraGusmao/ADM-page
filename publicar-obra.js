
/* ============ CONFIGURAÇÃO ============
   Coloque aqui o endereço do seu servidor que recebe a obra (método POST, multipart/form-data).
   Enquanto estiver vazio, a página roda em modo demonstração: não envia nada e só mostra o resumo. */
const API_URL = "";          // ex.: "/api/obras"
const MAX_TAGS = 20;
const MAX_TAG_LEN = 30;
const SUGGESTED = ["ação","aventura","romance","comédia","drama","fantasia","ficção científica","terror","mistério","slice of life","esporte","histórico","shounen","shoujo","seinen","autoral","one-shot","colorido"];

/* ============ ESTADO ============ */
let uid = 0; const nextId = () => ++uid;
const state = {
  hasChapters:false, cover:null,
  pages:[],            // [{id,file,url}]
  chapters:[],         // [{id,title,pages:[]}]
  tags:[]
};
const $ = s => document.querySelector(s);
function h(tag, props = {}, ...kids){
  const el = document.createElement(tag);
  for (const [k,v] of Object.entries(props)){
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k,"");
    else if (v !== false && v != null) el.setAttribute(k,v);
  }
  for (const kid of kids.flat()) if (kid != null) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
}
const plural = (n,s,p) => `${n} ${n===1?s:p}`;
const getList = key => key === "pages" ? state.pages : state.chapters.find(c => c.id === key)?.pages;

/* ============ INFORMAÇÕES BÁSICAS ============ */
$("#title").addEventListener("input", e => $("#titleCount").textContent = `${e.target.value.length}/120`);
$("#synopsis").addEventListener("input", e => $("#synCount").textContent = `${e.target.value.length}/1000`);

/* capa */
$("#coverBtn").onclick = () => $("#coverInput").click();
$("#coverInput").onchange = e => {
  const f = e.target.files[0]; if (!f || !f.type.startsWith("image/")) return;
  if (state.cover) URL.revokeObjectURL(state.cover.url);
  state.cover = { file:f, url:URL.createObjectURL(f) };
  renderCover(); e.target.value = "";
};
$("#coverRemove").onclick = () => { if (state.cover) URL.revokeObjectURL(state.cover.url); state.cover = null; renderCover(); };
function renderCover(){
  const box = $("#coverPreview"); box.replaceChildren();
  if (state.cover) box.append(h("img",{src:state.cover.url,alt:"Capa"})); else box.textContent = "Sem capa";
  $("#coverRemove").hidden = !state.cover;
}

/* ============ PÁGINAS E CAPÍTULOS ============ */
$("#hasChapters").addEventListener("change", e => {
  state.hasChapters = e.target.checked;
  if (state.hasChapters){
    if (!state.chapters.length) state.chapters.push({ id:nextId(), title:"", pages:state.pages.splice(0) });
  } else {
    state.chapters.forEach(c => state.pages.push(...c.pages));
    state.chapters = [];
  }
  renderContent();
});

function addFiles(key, fileList){
  const list = getList(key); if (!list) return;
  const files = [...fileList].filter(f => f.type.startsWith("image/"))
    .sort((a,b) => a.name.localeCompare(b.name, undefined, {numeric:true, sensitivity:"base"}));
  if (!files.length) return;
  files.forEach(file => list.push({ id:nextId(), file, url:URL.createObjectURL(file) }));
  renderContent();
}
function removePage(key, i){
  const list = getList(key); URL.revokeObjectURL(list[i].url); list.splice(i,1); renderContent();
}
function movePage(key, i, d){
  const list = getList(key), j = i + d; if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]]; renderContent();
}

let drag = null;
function pagesBlock(key){
  const list = getList(key);
  const input = h("input",{type:"file",accept:"image/*",multiple:true,class:"sr",onchange:e => { addFiles(key,e.target.files); e.target.value=""; }});
  const zone = h("div",{class:"dropzone",
      ondragover:e => { if (!drag){ e.preventDefault(); zone.classList.add("over"); } },
      ondragleave:() => zone.classList.remove("over"),
      ondrop:e => { zone.classList.remove("over"); if (!drag){ e.preventDefault(); addFiles(key,e.dataTransfer.files); } }
    },
    h("div",{}, "Arraste as imagens das páginas aqui"),
    h("button",{type:"button",onclick:() => input.click()},"Escolher arquivos"),
    input
  );
  const grid = h("div",{class:"pages"});
  list.forEach((p,i) => {
    const card = h("div",{class:"page",draggable:true,
        ondragstart:e => { drag={key,i}; card.classList.add("dragging"); e.dataTransfer.effectAllowed="move"; e.dataTransfer.setData("text/plain",""); },
        ondragend:() => { drag=null; card.classList.remove("dragging"); },
        ondragover:e => { if (drag) e.preventDefault(); },
        ondrop:e => {
          if (!drag) return; e.preventDefault(); e.stopPropagation();
          const src = getList(drag.key), dst = getList(key);
          const [it] = src.splice(drag.i,1); dst.splice(i,0,it); drag=null; renderContent();
        }
      },
      h("img",{src:p.url,alt:`Página ${i+1}`,loading:"lazy"}),
      h("span",{class:"num"}, i+1),
      h("div",{class:"tools"},
        h("button",{type:"button",title:"Mover para antes","aria-label":"Mover para antes",onclick:() => movePage(key,i,-1)},"◀"),
        h("button",{type:"button",class:"danger",title:"Remover página","aria-label":"Remover página",onclick:() => removePage(key,i)},"✕"),
        h("button",{type:"button",title:"Mover para depois","aria-label":"Mover para depois",onclick:() => movePage(key,i,1)},"▶")
      )
    );
    grid.append(card);
  });
  const wrap = h("div",{}, zone);
  if (list.length) wrap.append(h("div",{style:"margin-top:10px;color:var(--muted);font-size:.85rem"}, `${plural(list.length,"página","páginas")} · arraste para reordenar`), grid);
  return wrap;
}

function renderContent(){
  const root = $("#content"); root.replaceChildren();
  if (!state.hasChapters){
    root.append(pagesBlock("pages"));
  } else {
    state.chapters.forEach((c,ci) => {
      root.append(h("div",{class:"chapter"},
        h("header",{},
          h("span",{class:"n"},`Cap. ${ci+1}`),
          h("input",{type:"text",value:c.title,maxlength:"120",placeholder:`Título do capítulo (ex.: Capítulo ${ci+1})`,"aria-label":`Título do capítulo ${ci+1}`,
            oninput:e => c.title = e.target.value}),
          h("button",{type:"button",class:"small",title:"Subir capítulo",disabled:ci===0,onclick:() => moveChapter(ci,-1)},"↑"),
          h("button",{type:"button",class:"small",title:"Descer capítulo",disabled:ci===state.chapters.length-1,onclick:() => moveChapter(ci,1)},"↓"),
          h("button",{type:"button",class:"small danger",onclick:() => removeChapter(ci)},"Remover")
        ),
        pagesBlock(c.id)
      ));
    });
    root.append(h("button",{type:"button",onclick:() => { state.chapters.push({id:nextId(),title:"",pages:[]}); renderContent();
      setTimeout(() => root.querySelector(".chapter:last-of-type input")?.focus(),0); }},"+ Adicionar capítulo"));
  }
  updateSummary();
}
function moveChapter(i,d){ const j=i+d; [state.chapters[i],state.chapters[j]]=[state.chapters[j],state.chapters[i]]; renderContent(); }
function removeChapter(i){
  const c = state.chapters[i];
  if (c.pages.length && !confirm(`Remover o capítulo ${i+1} e suas ${c.pages.length} páginas?`)) return;
  c.pages.forEach(p => URL.revokeObjectURL(p.url));
  state.chapters.splice(i,1);
  if (!state.chapters.length){ state.hasChapters=false; $("#hasChapters").checked=false; }
  renderContent();
}
function totalPages(){ return state.hasChapters ? state.chapters.reduce((n,c)=>n+c.pages.length,0) : state.pages.length; }
function updateSummary(){
  const t = totalPages();
  $("#summary").textContent = state.hasChapters
    ? `${plural(state.chapters.length,"capítulo","capítulos")} · ${plural(t,"página","páginas")} · ${plural(state.tags.length,"etiqueta","etiquetas")}`
    : `${plural(t,"página","páginas")} · ${plural(state.tags.length,"etiqueta","etiquetas")}`;
}

/* ============ ETIQUETAS ============ */
const normTag = s => s.replace(/^#+/,"").replace(/\s+/g," ").trim().toLowerCase();
function addTag(raw){
  const t = normTag(raw);
  if (!t || t.length > MAX_TAG_LEN || state.tags.includes(t) || state.tags.length >= MAX_TAGS) return false;
  state.tags.push(t); renderTags(); return true;
}
function removeTag(t){ state.tags = state.tags.filter(x => x !== t); renderTags(); }
function renderTags(){
  const chips = $("#tagChips"); chips.replaceChildren();
  state.tags.forEach(t => chips.append(h("span",{class:"chip"}, t, h("button",{type:"button","aria-label":`Remover ${t}`,onclick:() => removeTag(t)},"×"))));
  $("#tagCount").textContent = `${state.tags.length}/${MAX_TAGS}`;
  const sg = $("#suggest"); sg.replaceChildren(h("span",{style:"color:var(--muted);font-size:.8rem;align-self:center"},"Sugestões:"));
  SUGGESTED.filter(s => !state.tags.includes(s)).forEach(s => sg.append(h("button",{type:"button",onclick:() => addTag(s)},"+ "+s)));
  updateSummary();
}
const tagInput = $("#tagInput");
tagInput.addEventListener("keydown", e => {
  if (e.key === "Enter" || e.key === ",") { e.preventDefault(); if (addTag(tagInput.value)) tagInput.value = ""; }
  else if (e.key === "Backspace" && !tagInput.value && state.tags.length) removeTag(state.tags[state.tags.length-1]);
});
tagInput.addEventListener("blur", () => { if (tagInput.value && addTag(tagInput.value)) tagInput.value = ""; });
tagInput.addEventListener("input", () => { if (tagInput.value.includes(",")) { tagInput.value.split(",").forEach(addTag); tagInput.value = ""; } });
$("#tagsBox").addEventListener("click", () => tagInput.focus());

/* ============ VALIDAÇÃO E ENVIO ============ */
function validate(isDraft){
  const errs = [];
  if (!$("#title").value.trim()) errs.push("Informe o título da obra.");
  if (!isDraft){
    if (!totalPages()) errs.push("Adicione pelo menos uma página.");
    if (state.hasChapters){
      state.chapters.forEach((c,i) => { if (!c.pages.length) errs.push(`O capítulo ${i+1} está sem páginas.`); });
    }
    if (!state.tags.length) errs.push("Adicione pelo menos uma etiqueta para ajudar na busca.");
  }
  return errs;
}
function showErrors(errs){
  const box = $("#errors");
  if (!errs.length){ box.hidden = true; return; }
  box.replaceChildren(h("b",{},"Revise antes de continuar:"), h("ul",{}, errs.map(e => h("li",{},e))));
  box.hidden = false; box.scrollIntoView({behavior:"smooth",block:"start"});
}
function buildPayload(status){
  const fd = new FormData();
  const meta = {
    status,
    title: $("#title").value.trim(),
    author: $("#author").value.trim(),
    format: $("#format").value,
    synopsis: $("#synopsis").value.trim(),
    tags: state.tags,
    cover: state.cover ? "cover" : null,
    hasChapters: state.hasChapters
  };
  if (state.cover) fd.append("cover", state.cover.file, state.cover.file.name);
  let n = 0;
  const add = p => { const key = `page_${++n}`; fd.append(key, p.file, p.file.name); return key; };
  if (state.hasChapters){
    meta.chapters = state.chapters.map((c,i) => ({ number:i+1, title:c.title.trim() || `Capítulo ${i+1}`, pages:c.pages.map(add) }));
  } else {
    meta.pages = state.pages.map(add);
  }
  fd.append("meta", JSON.stringify(meta));
  return { fd, meta };
}
function dialog(title, ...body){ $("#dlgTitle").textContent = title; $("#dlgBody").replaceChildren(...body); $("#dlg").showModal(); }

async function submit(status){
  const errs = validate(status === "rascunho"); showErrors(errs); if (errs.length) return;
  const { fd, meta } = buildPayload(status);
  const btns = [$("#draftBtn"), $("#publishBtn")]; btns.forEach(b => b.disabled = true);
  try{
    if (!API_URL){
      dialog("Modo demonstração",
        h("p",{},"Nada foi enviado: o endereço do servidor (API_URL) ainda não foi configurado. Este é o conteúdo que seria enviado:"),
        h("pre",{}, JSON.stringify(meta,null,2)));
    } else {
      const res = await fetch(API_URL,{ method:"POST", body:fd });
      if (!res.ok) throw new Error(`O servidor respondeu com erro ${res.status}.`);
      dialog(status === "rascunho" ? "Rascunho salvo" : "Obra publicada!", h("p",{class:"ok"},"Tudo certo, a obra foi enviada com sucesso."));
    }
  } catch(err){
    dialog("Não foi possível enviar", h("p",{}, err.message || "Erro de conexão. Tente novamente."));
  } finally { btns.forEach(b => b.disabled = false); }
}
$("#draftBtn").onclick = () => submit("rascunho");
$("#publishBtn").onclick = () => submit("publicado");

window.addEventListener("beforeunload", e => { if (totalPages() || $("#title").value.trim()) { e.preventDefault(); e.returnValue = ""; } });

renderCover(); renderContent(); renderTags();