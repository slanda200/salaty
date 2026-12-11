// ═══════════════════════════════════════════════════════════
// Nový vzhled adminu pro mobil i PC (jako „nový vzhled" na Steamu — starý jde kdykoli vrátit).
//
// Jen VZHLED: všechna data i akce jdou přes stávající funkce v admin.html
// (renderOrdersTable, assignStatus, assignGroup, deleteSingleOrder, returnToCurrent,
// printOrders, toggleOrders, …). Tabulka se dál vykresluje, jen je v novém vzhledu schovaná
// a místo ní se ze stejných dat kreslí kartičky.
//
// Zapnuto, pokud si admin nevybral starý vzhled. Mobil/PC rozlišuje jen CSS (admin-mobile.css).
// Volba se pamatuje v prohlížeči (localStorage "admin_layout" = "new" | "classic").
// ═══════════════════════════════════════════════════════════
(function () {
  const LAYOUT_KEY = "admin_layout";
  const narrowMQ = window.matchMedia("(max-width: 760px)");
  const isWide = () => !narrowMQ.matches;

  function layoutChoice() { return localStorage.getItem(LAYOUT_KEY) === "classic" ? "classic" : "new"; }
  function isNew() { return document.body.classList.contains("adm-new"); }

  function applyLayout() {
    const useNew = layoutChoice() === "new";
    document.body.classList.toggle("adm-new", useNew);
    document.body.classList.toggle("adm-classic", !useNew);
    if (!useNew) closeSheet();
    if (useNew) { renderPills(); renderOrderCards(); syncNav(); }
  }

  window.setAdminLayout = function (choice) {
    localStorage.setItem(LAYOUT_KEY, choice);
    applyLayout();
    window.scrollTo(0, 0);
  };

  // ── Pomocné ─────────────────────────────────────────
  const ICON = {
    phone: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
    sms: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    orders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6M9 16h4"/></svg>',
    rounds: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>',
    products: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/></svg>',
    print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>',
    blocked: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
    refresh: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/></svg>',
  };

  function when(created) {
    const d = new Date(created);
    const t = d.toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit" });
    const day = new Date(d); day.setHours(0, 0, 0, 0);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const diff = Math.round((today - day) / 86400000);
    if (diff === 0) return `dnes ${t}`;
    if (diff === 1) return `včera ${t}`;
    return `${d.toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric", year: "numeric" })} ${t}`;
  }
  const telHref = phone => "tel:" + String(phone || "").replace(/[^\d+]/g, "");
  const smsHref = phone => "sms:" + String(phone || "").replace(/[^\d+]/g, "");
  const itemsOf = o => Array.isArray(o.items) ? o.items : [];

  // ── Kartičky objednávek (ze stejných dat a stejného hledání/řazení jako tabulka) ──
  // ── PC: objednávky v řádcích (jedna objednávka = jeden řádek), klik = detail ──
  // Sloupce řádku = stejné klíče jako „⚙ Sloupce" ve staré tabulce (COLUMNS / colVisibility v admin.html)
  // [klíč, popisek, šířka v mřížce, klíč pro řazení nebo null]
  const ROW_COLS = [
    ["num",       "#",         "44px",                     "idx"],
    ["cas",       "Čas",       "100px",                    "created_at"],
    ["jmeno",     "Jméno",     "minmax(130px, 1fr)",       "name"],
    ["telefon",   "Telefon",   "minmax(120px, 0.8fr)",     null],
    ["polozky",   "Položky",   "minmax(200px, 2.4fr)",     null],
    ["celkem",    "Celkem",    "86px",                     "total_price"],
    ["poznamka",  "Poznámka",  "minmax(120px, 1fr)",       null],
    ["kategorie", "Kategorie", "130px",                    "group"],
    ["status",    "Status",    "130px",                    null],
    ["ip",        "IP",        "150px",                    null],
    ["akce",      "Akce",      "64px",                     null],
  ];
  const colOn = key => typeof colVisibility === "undefined" || colVisibility[key] !== false;

  // Stejné řazení jako kliknutí na hlavičku staré tabulky (vzestupně → sestupně → vypnuto)
  window.mSort = function (col) {
    if (sortState.col !== col) sortState = { col, dir: "asc" };
    else {
      const next = sortState.dir === "asc" ? "desc" : sortState.dir === "desc" ? null : "asc";
      sortState = { col: next ? col : null, dir: next };
    }
    renderOrdersTable();
  };

  function rowCell(key, o) {
    const group = groupById(o.group_id);
    const status = statusById(o.status_id);
    const ip = orderIpMap[o.id] && orderIpMap[o.id].ip;
    const blocked = ip && blockedIpSet.has(ip);
    const items = itemsOf(o).map(it => `${esc(it.name)}${it.variant ? ` (${esc(it.variant)})` : ""} ×${esc(it.qty)}`).join(", ");
    const dt = new Date(o.created_at);
    const stop = 'onclick="event.stopPropagation()"';
    switch (key) {
      case "num": return `<span class="c-num">${o.order_number ?? "—"}</span>`;
      case "cas": return `<span class="c-time">${dt.toLocaleDateString("cs-CZ", { day: "2-digit", month: "2-digit" })} <small>${dt.toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit" })}</small></span>`;
      case "jmeno": return `<span class="c-name"><strong>${esc(o.first_name)} ${esc(o.last_name)}</strong>${colOn("telefon") ? "" : `<small>${esc(o.phone || "")}</small>`}</span>`;
      case "telefon": return `<span class="c-name"><span class="c-ellipsis">${esc(o.phone || "—")}</span>${o.email ? `<small>${esc(o.email)}</small>` : ""}</span>`;
      case "polozky": return `<span class="c-items" title="${items}">${o.note && !colOn("poznamka") ? `<span class="m-note-dot" title="${esc(o.note)}">📝</span>` : ""}${items || "—"}</span>`;
      case "celkem": return `<span class="c-total">${o.total_price} Kč</span>`;
      case "poznamka": return `<span class="c-ellipsis c-note" title="${esc(o.note)}">${o.note ? esc(o.note) : `<span class="m-dash">—</span>`}</span>`;
      case "kategorie": return `<span class="c-badge">${group ? `<span class="group-badge" style="background:${group.color}">${group.name}</span>` : `<span class="m-dash">—</span>`}</span>`;
      case "status": return `<span class="c-badge">${status ? `<span class="status-badge" style="background:${status.color}">${status.name}</span>` : `<span class="m-dash">—</span>`}</span>`;
      case "ip":
        if (!ip) return `<span class="m-dash">—</span>`;
        return `<span class="ip-cell" ${stop}><span class="ip-text" title="${esc(orderIpMap[o.id].user_agent)}">${esc(ip)}</span>${blocked
          ? `<span class="ip-blocked-badge">🚫</span>`
          : `<button class="btn-block" data-ip="${esc(ip)}" onclick="blockIp(this.dataset.ip)" title="Blokovat IP">🚫</button>`}</span>`;
      case "akce": return `<span class="c-acts" ${stop}><button class="btn-return" onclick="mEditOrder('${o.id}')" title="Upravit objednávku">✏️</button>${isViewingOldRound() ? `<button class="btn-return" onclick="returnToCurrent(['${o.id}'])" title="Vrátit do aktuálního kola">↩</button>` : ""}<button class="btn-trash" onclick="deleteSingleOrder('${o.id}')" title="Smazat">🗑</button></span>`;
    }
    return "";
  }

  function renderOrderRows(list) {
    const box = document.getElementById("m-cards");
    const cols = ROW_COLS.filter(([key]) => colOn(key));
    const template = ["22px", ...cols.map(c => c[2]), "12px"].join(" ");
    const allSel = list.length > 0 && list.every(o => selectedIds.has(o.id));
    const head = cols.map(([key, label, , sortCol]) => {
      if (!sortCol) return `<span>${label}</span>`;
      const arrow = sortState.col === sortCol ? (sortState.dir === "asc" ? " ↑" : " ↓") : "";
      return `<button type="button" class="m-sort${arrow ? " on" : ""}${key === "celkem" ? " c-total" : ""}" onclick="mSort('${sortCol}')">${label}${arrow}</button>`;
    }).join("");
    const rows = list.map(o => {
      const ip = orderIpMap[o.id] && orderIpMap[o.id].ip;
      const blocked = ip && blockedIpSet.has(ip);
      const sel = selectedIds.has(o.id);
      return `
        <div class="m-row${sel ? " selected" : ""}${blocked ? " blocked" : ""}" style="grid-template-columns:${template}" data-id="${o.id}" onclick="mOpenOrder(this.dataset.id)">
          <label class="c-cb" onclick="event.stopPropagation()"><input type="checkbox" aria-label="Vybrat objednávku" ${sel ? "checked" : ""} onchange="toggleSelect('${o.id}', this.checked); mRefresh()" /></label>
          ${cols.map(([key]) => rowCell(key, o)).join("")}
          <span class="c-chev">›</span>
        </div>`;
    }).join("");
    box.innerHTML = `
      <div class="m-rows">
        <div class="m-row m-row-head" style="grid-template-columns:${template}">
          <label class="c-cb" title="Vybrat vše"><input type="checkbox" aria-label="Vybrat vše" ${allSel ? "checked" : ""} onchange="mToggleSelectAll()" /></label>
          ${head}<span class="c-chev"></span>
        </div>
        ${rows || `<div class="m-empty">Žádné objednávky</div>`}
      </div>`;
  }

  function renderOrderCards() {
    const box = document.getElementById("m-cards");
    if (!box || !isNew()) return;
    box.classList.toggle("is-rows", isWide());
    if (isWide()) {
      const list = applySortToOrders(getFilteredOrders());
      document.getElementById("m-cards-head").innerHTML = `<span>${objCount(list.length)} · kliknutím na řádek otevřeš detail</span>`;
      renderOrderRows(list);
      return;
    }
    const list = applySortToOrders(getFilteredOrders());
    const head = document.getElementById("m-cards-head");
    const allSel = list.length && list.every(o => selectedIds.has(o.id));
    head.innerHTML = `<span>${objCount(list.length)}</span>
      ${list.length ? `<button type="button" onclick="mToggleSelectAll()">${allSel ? "Zrušit výběr" : "Vybrat vše"}</button>` : ""}`;

    if (!list.length) { box.innerHTML = `<div class="m-empty">Žádné objednávky</div>`; return; }
    box.innerHTML = list.map(o => {
      const group = groupById(o.group_id);
      const status = statusById(o.status_id);
      const ip = orderIpMap[o.id] && orderIpMap[o.id].ip;
      const blocked = ip && blockedIpSet.has(ip);
      const items = itemsOf(o).map(it => `${esc(it.name)}${it.variant ? ` (${esc(it.variant)})` : ""} ×${esc(it.qty)}`).join(", ");
      const sel = selectedIds.has(o.id);
      return `
        <div class="m-card${sel ? " selected" : ""}${blocked ? " blocked" : ""}" data-id="${o.id}" onclick="mOpenOrder(this.dataset.id, event)">
          <label class="m-card-cb" onclick="event.stopPropagation()">
            <input type="checkbox" aria-label="Vybrat objednávku" ${sel ? "checked" : ""} onchange="toggleSelect('${o.id}', this.checked); mRefresh()" />
          </label>
          <div class="m-card-body">
          <div class="m-card-top">
            <span class="m-card-name"><span class="m-card-num">#${o.order_number ?? "—"}</span>${esc(o.first_name)} ${esc(o.last_name)}</span>
            <span class="m-card-total">${o.total_price} Kč</span>
          </div>
          <div class="m-card-meta">
            <span>${when(o.created_at)}</span>
            ${group ? `<span class="group-badge" style="background:${group.color};font-size:.72rem;padding:2px 8px">${group.name}</span>` : ""}
            ${blocked ? `<span class="ip-blocked-badge">🚫 blokovaná IP</span>` : ""}
          </div>
          <div class="m-card-items">${items || "—"}</div>
          ${o.note ? `<div class="m-card-note">${esc(o.note.length > 90 ? o.note.slice(0, 90) + "…" : o.note)}</div>` : ""}
          <div class="m-card-bottom">
            ${status ? `<span class="m-badge" style="background:${status.color}">${status.name}</span>` : `<span class="m-badge none">bez statusu</span>`}
            ${o.phone ? `<a class="m-call" href="${esc(telHref(o.phone))}" aria-label="Zavolat" onclick="event.stopPropagation()">${ICON.phone}</a>` : ""}
          </div>
          </div>
        </div>`;
    }).join("");
  }

  window.mRefresh = function () { renderOrderCards(); };

  window.mToggleSelectAll = function () {
    const list = getFilteredOrders();
    const allSel = list.every(o => selectedIds.has(o.id));
    list.forEach(o => allSel ? selectedIds.delete(o.id) : selectedIds.add(o.id));
    updateActionBar();
    renderOrdersTable();
  };

  // ── Stavové štítky nad seznamem ──
  function renderPills() {
    const el = document.getElementById("m-pills");
    if (!el) return;
    const annOn = typeof announcement !== "undefined" && announcement.enabled && announcement.text.trim();
    el.innerHTML = `
      <button type="button" class="m-pill ${ordersEnabled ? "on" : "off"}" onclick="mOpenMore()"><span class="dot"></span>${ordersEnabled ? "Objednávky zapnuté" : "Objednávky vypnuté"}</button>
      ${annOn ? `<button type="button" class="m-pill ann" onclick="openAnnounceModal()">Oznámení zapnuté</button>` : ""}`;
  }

  // ── Spodní panel ──
  let sheetOrderId = null;
  let sheetMode = null;   // "order" | "more"

  function openSheet(html) {
    document.getElementById("m-sheet").innerHTML = `<div class="m-grip"></div>${html}`;
    const ov = document.getElementById("m-sheet-overlay");
    ov.classList.add("open");
    document.body.style.overflow = "hidden";
  }
  function closeSheet() {
    const ov = document.getElementById("m-sheet-overlay");
    if (!ov || !ov.classList.contains("open")) return;
    ov.classList.remove("open");
    document.body.style.overflow = "";
    sheetOrderId = null; sheetMode = null;
  }
  window.mCloseSheet = closeSheet;

  // Detail objednávky
  window.mOpenOrder = function (id) {
    sheetOrderId = id; sheetMode = "order";
    renderOrderSheet();
  };

  function renderOrderSheet() {
    const o = allOrders.find(x => x.id === sheetOrderId);
    if (!o) { closeSheet(); return; }
    const items = itemsOf(o);
    const subtotal = items.reduce((s, i) => s + (i.price || 0) * (i.qty || 0), 0);
    const group = groupById(o.group_id);
    const ip = orderIpMap[o.id] && orderIpMap[o.id].ip;
    const blocked = ip && blockedIpSet.has(ip);
    const statusBtns = [{ id: "", name: "Bez statusu", color: "#6b6f68" }, ...allStatuses].map(s => {
      const active = (o.status_id || "") === s.id;
      return `<button type="button" class="m-status-btn" style="${active ? `background:${s.color};border-color:${s.color};color:#fff` : ""}"
                onclick="mSetStatus('${o.id}', '${s.id}')">${s.id ? s.name : "Bez statusu"}</button>`;
    }).join("");

    const groupBtns = [{ id: "", name: "Bez kategorie", color: "#6b6f68" }, ...allGroups].map(g => {
      const active = (o.group_id || "") === g.id;
      return `<button type="button" class="m-status-btn" style="${active ? `background:${g.color};border-color:${g.color};color:#fff` : ""}"
                onclick="mSetGroup('${o.id}', '${g.id}')">${g.id ? g.name : "Bez kategorie"}</button>`;
    }).join("");

    openSheet(`
      <div class="m-sheet-head">
        <div>
          <div class="m-sheet-title">#${o.order_number ?? "—"} ${esc(o.first_name)} ${esc(o.last_name)}</div>
          <div class="m-sheet-sub">${when(o.created_at)}${group ? ` · ${group.name}` : ""}</div>
        </div>
        <button type="button" class="m-close" aria-label="Zavřít" onclick="mCloseSheet()">✕</button>
      </div>

      ${o.phone ? `
        <div class="m-row2 m-call-row">
          <a class="m-btn primary" href="${esc(telHref(o.phone))}">${ICON.phone} Zavolat</a>
          <a class="m-btn soft" href="${esc(smsHref(o.phone))}">${ICON.sms} Poslat SMS</a>
        </div>` : ""}
      <div class="m-contact">${esc(o.phone || "bez telefonu")}${o.email ? ` · ${esc(o.email)}` : ""}</div>

      <div class="m-box">
        ${items.map(i => `
          <div class="m-line">
            <div><strong>${esc(i.name)}</strong><small>${i.variant ? `${esc(i.variant)} · ` : ""}${esc(i.qty)} × ${esc(i.price)} Kč</small></div>
            <strong style="white-space:nowrap">${esc((i.price || 0) * (i.qty || 0))} Kč</strong>
          </div>`).join("")}
        <div class="m-line" style="color:var(--gray-600)"><span>Doprava</span><span>${o.total_price - subtotal} Kč</span></div>
        <div class="m-line total"><span>Celkem</span><span style="color:var(--green-dark)">${o.total_price} Kč</span></div>
      </div>

      ${o.note ? `<div class="m-card-note" style="font-size:.92rem;padding:10px 12px"><strong>Poznámka:</strong> ${esc(o.note)}</div>` : ""}

      <button type="button" class="m-btn soft wide" style="margin:0 0 4px" onclick="mEditOrder('${o.id}')">✏️ Upravit objednávku (přidat / ubrat položky)</button>

      <div class="m-label">Status</div>
      <div class="m-status-grid">${statusBtns}</div>

      <div class="m-label">Kategorie zákazníka</div>
      <div class="m-status-grid">${groupBtns}</div>

      ${isViewingOldRound() ? `<button type="button" class="m-btn soft wide" onclick="mReturn('${o.id}')">↩ Vrátit do aktuálního kola</button>` : ""}
      <button type="button" class="m-btn danger wide" onclick="mDelete('${o.id}')">🗑 Přesunout do koše</button>

      ${ip ? `<div class="m-ip">IP: <span class="ip-text">${esc(ip)}</span>
        ${blocked ? `<span class="ip-blocked-badge">🚫 blokovaná</span>`
                  : `<button type="button" class="btn-action" data-ip="${esc(ip)}" onclick="mBlockIp(this.dataset.ip)">🚫 Blokovat IP</button>`}</div>` : ""}
    `);
  }

  window.mSetStatus = async function (id, statusId) { await assignStatus(id, statusId); if (sheetMode === "order") renderOrderSheet(); };
  window.mSetGroup  = async function (id, groupId)  { await assignGroup(id, groupId);   if (sheetMode === "order") renderOrderSheet(); };
  window.mBlockIp   = async function (ip)           { await blockIp(ip);               if (sheetMode === "order") renderOrderSheet(); };
  window.mReturn    = async function (id) {
    await returnToCurrent([id]);
    if (!allOrders.some(o => o.id === id)) closeSheet();
  };
  window.mDelete    = async function (id) {
    await deleteSingleOrder(id);
    if (!allOrders.some(o => o.id === id)) closeSheet();
  };


  // ── Úprava objednávky (přidat / ubrat / změnit položky) ─────────────────
  // Ukládá se ve STEJNÉM formátu jako objednávka ze stránky: items = [{productId, name, variant, qty, price}],
  // total_price = zboží + počet kusů × DELIVERY_PER_ITEM (stejně jako počítá databáze u nové objednávky).
  // Tisk, statistiky, rekapitulace i „Moje objednávky" tak fungují beze změny.
  let edit = null;          // { orderId, lines: [...], origTotal, openPick: productId|null }
  let shopProducts = null;  // aktivní produkty z nabídky

  // Načítá se znovu při každém otevření úpravy — změny v Produktech jsou tak hned vidět (bez F5)
  async function loadShopProducts() {
    const { data, error } = await db.from("products").select("*").eq("active", true).order("name");
    if (error) { alert("Nepodařilo se načíst produkty: " + error.message); return null; }
    shopProducts = data || [];
    return shopProducts;
  }
  const productOf = id => (shopProducts || []).find(p => p.id === id) || null;
  const variantsOf = p => (p && Array.isArray(p.variants)) ? p.variants : [];

  window.mEditOrder = async function (id) {
    const o = allOrders.find(x => x.id === id);
    if (!o) return;
    if (!(await loadShopProducts())) return;
    edit = {
      orderId: id,
      origTotal: o.total_price || 0,
      openPick: null,
      lines: itemsOf(o).map(it => {
        const p = it.productId ? productOf(it.productId) : null;   // aktuální název produktu z nabídky
        return { ...it, name: p ? p.name : it.name, qty: Number(it.qty) || 0, price: Number(it.price) || 0 };
      }),
    };
    edit.origLines = edit.lines.map(l => ({ ...l }));   // pro přehled změn v e-mailu
    sheetMode = "edit";
    renderEditSheet();
  };

  function editTotals() {
    const qty = edit.lines.reduce((s, l) => s + l.qty, 0);
    const goods = edit.lines.reduce((s, l) => s + l.qty * l.price, 0);
    const delivery = qty * DELIVERY_PER_ITEM;
    return { qty, goods, delivery, total: goods + delivery };
  }

  function renderEditSheet() {
    const o = allOrders.find(x => x.id === edit.orderId);
    if (!o) { closeSheet(); return; }
    const t = editTotals();
    const diff = t.total - edit.origTotal;
    const lines = edit.lines.map((l, i) => {
      const p = l.productId ? productOf(l.productId) : null;
      const vars = variantsOf(p);
      // varianta, která už v nabídce není, zůstane vybraná jako „původní“ (ať select neukazuje jinou)
      const known = vars.some(v => v.label === (l.variant || ""));
      const variantCtl = vars.length > 1 || (vars.length && !known)
        ? `<select class="m-edit-variant" onchange="mEditVariant(${i}, this.value)">${known ? "" :
            `<option value="" selected disabled>${esc(l.variant || "—")} — ${esc(l.price)} Kč (původní)</option>`}${vars.map(v =>
            `<option value="${esc(v.label)}" ${v.label === l.variant ? "selected" : ""}>${esc(v.label)} — ${esc(v.price)} Kč</option>`).join("")}</select>`
        : (l.variant ? `<small>${esc(l.variant)}</small>` : "");
      return `
        <div class="m-edit-line">
          <div class="m-edit-name"><strong>${esc(l.name)}</strong>${variantCtl}<small>${esc(l.price)} Kč / ks</small></div>
          <div class="m-edit-qty">
            <button type="button" aria-label="Ubrat" onclick="mEditQty(${i}, -1)">−</button>
            <input type="number" min="1" value="${l.qty}" aria-label="Množství" onchange="mEditQtySet(${i}, this.value)" />
            <button type="button" aria-label="Přidat" onclick="mEditQty(${i}, 1)">+</button>
          </div>
          <strong class="m-edit-sum">${l.qty * l.price} Kč</strong>
          <button type="button" class="m-edit-rm" aria-label="Odebrat položku" title="Odebrat" onclick="mEditRemove(${i})">✕</button>
        </div>`;
    }).join("");

    openSheet(`
      <div class="m-sheet-head">
        <div>
          <div class="m-sheet-title">✏️ Upravit objednávku #${o.order_number ?? "—"}</div>
          <div class="m-sheet-sub">${esc(o.first_name)} ${esc(o.last_name)}</div>
        </div>
        <button type="button" class="m-close" aria-label="Zavřít" onclick="mEditCancel()">✕</button>
      </div>

      <div class="m-label">Položky</div>
      <div class="m-box">
        ${lines || `<div class="m-empty" style="padding:16px">Objednávka nemá žádné položky — přidej produkt níže.</div>`}
        <div class="m-line" style="color:var(--gray-600)"><span>Doprava (${t.qty} ks × ${DELIVERY_PER_ITEM} Kč)</span><span>${t.delivery} Kč</span></div>
        <div class="m-line total"><span>Celkem</span><span style="color:var(--green-dark)">${t.total} Kč
          ${diff ? `<small style="display:inline;color:${diff > 0 ? "#b0302a" : "var(--green-dark)"};font-weight:700"> (${diff > 0 ? "+" : ""}${diff} Kč)</small>` : ""}</span></div>
      </div>

      <div class="m-label">Přidat produkt</div>
      <input type="search" class="m-select m-edit-search" id="m-edit-search" placeholder="Hledat produkt…" autocomplete="off" oninput="mEditRenderPicker()" />
      <div class="m-edit-picker" id="m-edit-picker"></div>

      <div class="m-row2" style="margin-top:14px">
        <button type="button" class="m-btn" onclick="mEditCancel()">Zrušit</button>
        <button type="button" class="m-btn primary" id="m-edit-save" onclick="mEditSave()" ${edit.lines.length ? "" : "disabled"}>Uložit změny</button>
      </div>
    `);
    mEditRenderPicker();
  }

  // Seznam produktů jako na hlavní stránce (bez překreslení vyhledávacího pole, ať neztratí kurzor)
  window.mEditRenderPicker = function () {
    const box = document.getElementById("m-edit-picker");
    if (!box || !edit) return;
    const words = normSearch(document.getElementById("m-edit-search").value).split(/\s+/).filter(Boolean);
    const list = (shopProducts || []).filter(p => {
      const text = normSearch(`${p.name} ${p.category}`);
      return words.every(w => text.includes(w));
    });
    const byCat = {};
    list.forEach(p => (byCat[p.category] = byCat[p.category] || []).push(p));
    box.innerHTML = Object.keys(byCat).sort((a, b) => a.localeCompare(b)).map(cat => `
      <div class="m-edit-cat">${esc(cat)}</div>
      ${byCat[cat].map(p => {
        const vars = variantsOf(p);
        const open = edit.openPick === p.id;
        return `
          <div class="m-edit-prod${open ? " open" : ""}">
            <button type="button" class="m-edit-prod-btn" data-id="${p.id}" onclick="mEditPick(this.dataset.id)">
              <span>${esc(p.name)}</span><small>${vars.length ? `od ${Math.min(...vars.map(v => Number(v.price) || 0))} Kč` : ""}</small><span class="m-edit-plus">＋</span>
            </button>
            ${open ? `<div class="m-edit-vars">${vars.map((v, vi) =>
              `<button type="button" class="m-status-btn" data-id="${p.id}" onclick="mEditAdd(this.dataset.id, ${vi})">${esc(v.label)} — ${esc(v.price)} Kč</button>`).join("")}</div>` : ""}
          </div>`;
      }).join("")}`).join("") || `<div class="m-empty" style="padding:12px">Nic nenalezeno</div>`;
  };

  window.mEditPick = function (id) {
    const p = productOf(id);
    const vars = variantsOf(p);
    if (vars.length <= 1) { mEditAdd(id, 0); return; }   // jen jedna varianta → rovnou přidat
    edit.openPick = edit.openPick === id ? null : id;
    mEditRenderPicker();
  };

  window.mEditAdd = function (id, vi) {
    const p = productOf(id);
    if (!p) return;
    const v = variantsOf(p)[vi];
    const variant = v ? v.label : "";
    const price = v ? Number(v.price) || 0 : 0;
    const same = edit.lines.find(l => l.productId === id && (l.variant || "") === variant);
    if (same) same.qty += 1;
    else edit.lines.push({ productId: p.id, name: p.name, variant, qty: 1, price });
    edit.openPick = null;
    const search = document.getElementById("m-edit-search").value;
    renderEditSheet();
    const s = document.getElementById("m-edit-search");
    s.value = search; mEditRenderPicker();
  };

  window.mEditQty = function (i, d) {
    edit.lines[i].qty = Math.max(1, edit.lines[i].qty + d);
    renderEditKeepSearch();
  };
  window.mEditQtySet = function (i, val) {
    edit.lines[i].qty = Math.max(1, Math.min(9999, parseInt(val, 10) || 1));
    renderEditKeepSearch();
  };
  window.mEditRemove = function (i) {
    edit.lines.splice(i, 1);
    renderEditKeepSearch();
  };
  window.mEditVariant = function (i, label) {
    const l = edit.lines[i];
    const v = variantsOf(productOf(l.productId)).find(v => v.label === label);
    if (!v) return;
    const other = edit.lines.find((x, k) => k !== i && x.productId === l.productId && (x.variant || "") === label);
    if (other) { other.qty += l.qty; edit.lines.splice(i, 1); }   // stejná varianta už v objednávce je → sečíst
    else { l.variant = v.label; l.price = Number(v.price) || 0; }
    renderEditKeepSearch();
  };
  function renderEditKeepSearch() {
    const s = document.getElementById("m-edit-search");
    const q = s ? s.value : "";
    const scroll = document.getElementById("m-sheet").scrollTop;
    renderEditSheet();
    document.getElementById("m-edit-search").value = q;
    mEditRenderPicker();
    document.getElementById("m-sheet").scrollTop = scroll;
  }

  window.mEditCancel = function () {
    const id = edit && edit.orderId;
    edit = null;
    if (id && isNew()) mOpenOrder(id); else closeSheet();
  };

  window.mEditSave = async function () {
    if (!edit || !edit.lines.length) return;
    const o = allOrders.find(x => x.id === edit.orderId);
    if (!o) return;
    const btn = document.getElementById("m-edit-save");
    btn.disabled = true; btn.textContent = "Ukládám…";
    const items = edit.lines.map(l => {
      const it = { name: l.name, variant: l.variant || "", qty: l.qty, price: l.price };
      return l.productId ? { productId: l.productId, ...it } : it;
    });
    const total = editTotals().total;
    // Přehled změn pro e-mail: + přidáno / − odebráno (změna varianty = odebrání staré + přidání nové)
    const key = l => `${l.productId || l.name}|${l.variant || ""}`;
    const diffMap = new Map();
    edit.origLines.forEach(l => { const k = key(l); const d = diffMap.get(k) || { name: l.name, variant: l.variant || "", qty: 0 }; d.qty -= l.qty; diffMap.set(k, d); });
    edit.lines.forEach(l => { const k = key(l); const d = diffMap.get(k) || { name: l.name, variant: l.variant || "", qty: 0 }; d.qty += l.qty; diffMap.set(k, d); });
    const changes = [...diffMap.values()].filter(d => d.qty !== 0);
    const prevTotal = edit.origTotal;
    const { error } = await db.from("orders").update({ items, total_price: total }).eq("id", o.id);
    if (error) { alert("Chyba při ukládání: " + error.message); btn.disabled = false; btn.textContent = "Uložit změny"; return; }
    o.items = items;
    o.total_price = total;
    const id = o.id;
    edit = null;
    updateStats(allOrders);
    renderOrdersTable();

    if (o.email && confirm(`Objednávka je uložená.\n\nPoslat zákazníkovi aktualizovanou rekapitulaci na ${o.email}?`)) {
      const { data, error: mailErr } = await db.functions.invoke("order-email", { body: { orderId: id, resend: true, changes, prevTotal } });
      if (mailErr || !data || !data.sent) alert("E-mail se nepodařilo odeslat." + (data && data.error ? `\n${data.error}` : ""));
      else alert(`Aktualizovaná rekapitulace odešla na ${o.email}.`);
    }
    if (isNew()) mOpenOrder(id); else closeSheet();
  };

  // Menu „Více"
  window.mOpenMore = function () { sheetMode = "more"; renderMoreSheet(); };

  function badgeText(id) {
    const b = document.getElementById(id);
    return b && b.style.display !== "none" ? b.textContent : "";
  }

  // Skupiny menu: na mobilu v panelu „Více", na PC v bočním panelu
  function menuHTML(side) {
    const annOn = announcement.enabled && announcement.text.trim();
    const annText = annOn ? `Zapnuto · „${esc(announcement.text.length > 40 ? announcement.text.slice(0, 40) + "…" : announcement.text)}“` : "Vypnuto";
    const close = side ? "" : "mCloseSheet(); ";
    return `
      <div class="m-label">Obchod</div>
      <div class="m-group">
        <button type="button" class="m-item" onclick="mToggle('orders')">
          <span class="m-item-main"><span class="m-item-title">Přijímat objednávky</span>
            <span class="m-item-sub">${ordersEnabled ? "Zákazníci můžou objednávat" : "Objednávky jsou vypnuté"}</span></span>
          <span class="m-switch ${ordersEnabled ? "on" : ""}" aria-hidden="true"></span>
        </button>
        <button type="button" class="m-item" onclick="mToggle('phone')">
          <span class="m-item-main"><span class="m-item-title">Vyžadovat telefon</span>
            <span class="m-item-sub">${phoneRequired ? "Telefon je v košíku povinný" : "Telefon je nepovinný"}</span></span>
          <span class="m-switch ${phoneRequired ? "on" : ""}" aria-hidden="true"></span>
        </button>
        <button type="button" class="m-item" onclick="${close}openAnnounceModal()">
          <span class="m-item-main"><span class="m-item-title">📢 Oznámení</span>
            <span class="m-item-sub ${annOn ? "warn" : ""}">${annText}</span></span>
          <span class="m-chev">›</span>
        </button>
      </div>

      <div class="m-label">Správa</div>
      <div class="m-group">
        <button type="button" class="m-item" onclick="${close}openGroupsModal()">
          <span class="m-item-main"><span class="m-item-title">🏷 Kategorie zákazníků</span></span>
          <span class="m-item-meta">${allGroups.length}</span><span class="m-chev">›</span>
        </button>
        <button type="button" class="m-item" onclick="${close}openStatusesModal()">
          <span class="m-item-main"><span class="m-item-title">🔖 Statusy objednávek</span></span>
          <span class="m-item-meta">${allStatuses.length}</span><span class="m-chev">›</span>
        </button>
        ${side ? "" : `
        <button type="button" class="m-item" onclick="mGoTab('blocked')">
          <span class="m-item-main"><span class="m-item-title">🚫 Blokované IP</span></span>
          <span class="m-item-meta">${badgeText("blocked-badge")}</span><span class="m-chev">›</span>
        </button>
        <button type="button" class="m-item" onclick="mGoTab('trash')">
          <span class="m-item-main"><span class="m-item-title">🗑 Koš</span></span>
          <span class="m-item-meta">${badgeText("trash-badge")}</span><span class="m-chev">›</span>
        </button>`}
        <button type="button" class="m-item" onclick="${close}refreshCurrentTab()">
          <span class="m-item-main"><span class="m-item-title">↻ Obnovit data</span></span>
        </button>
      </div>

      <div class="m-group">
        <a class="m-item" href="index.html">
          <span class="m-item-main"><span class="m-item-title">← Hlavní stránka obchodu</span></span>
        </a>
        <button type="button" class="m-item" onclick="setAdminLayout('classic')">
          <span class="m-item-main"><span class="m-item-title">🖥 Přepnout na starý vzhled</span>
            <span class="m-item-sub">Původní admin. Zpět jde tlačítkem „✨ Nový vzhled“ nahoře.</span></span>
        </button>
        <button type="button" class="m-item" onclick="logout()">
          <span class="m-item-main"><span class="m-item-title">⎋ Odhlásit se</span></span>
        </button>
      </div>
      <div class="m-layout-note">Nový vzhled · všechny funkce jsou stejné jako ve starém</div>`;
  }

  function renderMoreSheet() {
    openSheet(`
      <div class="m-sheet-head">
        <div class="m-sheet-title">Více</div>
        <button type="button" class="m-close" aria-label="Zavřít" onclick="mCloseSheet()">✕</button>
      </div>
      ${menuHTML(false)}`);
  }

  // Boční panel na PC
  function renderSide() {
    const el = document.getElementById("m-side");
    if (!el || !isNew()) return;
    const count = id => { const t = badgeText(id); return t ? `<span class="m-count">${esc(t)}</span>` : ""; };
    const nav = [
      ["orders", ICON.orders, "Objednávky", ""],
      ["rounds", ICON.rounds, "Historie kol", ""],
      ["products", ICON.products, "Produkty", ""],
      ["blocked", ICON.blocked, "Blokované IP", count("blocked-badge")],
      ["trash", ICON.trash, "Koš", count("trash-badge")],
    ].filter(([tab]) => tab !== "rounds" || roundsEnabled)
     .map(([tab, icon, label, extra]) =>
       `<button type="button" class="${currentTab === tab ? "active" : ""}" onclick="mGoTab('${tab}')">${icon}<span>${label}</span>${extra}</button>`).join("");
    el.innerHTML = `
      <div class="m-side-nav">${nav}</div>
      <div class="m-side-actions">
        <button type="button" class="m-btn primary" onclick="mPrint()">${ICON.print.replace("<svg ", '<svg width="18" height="18" ')} Vytisknout</button>
        <button type="button" class="m-btn" onclick="refreshCurrentTab()">${ICON.refresh} Obnovit</button>
      </div>`;
  }

  window.mToggle = async function (what) {
    if (what === "orders") await toggleOrders();
    else await togglePhoneRequired();
    renderPills();
    renderSide();
    if (sheetMode === "more") renderMoreSheet();
  };

  // ── Spodní lišta ──
  window.mGoTab = function (tab) {
    closeSheet();
    const btn = document.querySelector(`.tab-btn[data-tab="${tab}"]`);
    if (btn) btn.click();
    window.scrollTo(0, 0);
  };
  window.mPrint = function () {
    if (currentTab !== "orders") mGoTab("orders");
    printOrders();
  };

  function syncNav() {
    document.querySelectorAll("#m-nav [data-nav]").forEach(b => b.classList.toggle("active", b.dataset.nav === currentTab));
    const more = document.querySelector('#m-nav [data-nav="more"]');
    if (more) more.classList.toggle("active", currentTab === "blocked" || currentTab === "trash");
    const roundsBtn = document.querySelector('#m-nav [data-nav="rounds"]');
    if (roundsBtn) roundsBtn.style.visibility = roundsEnabled ? "" : "hidden";
    renderSide();
  }

  // ── Vložení prvků do stránky ──
  function injectDom() {
    // Horní lišta: tlačítko Obnovit (nový vzhled) + přepínač na nový vzhled (starý vzhled na mobilu)
    const header = document.querySelector(".admin-header");
    const refresh = document.createElement("button");
    refresh.type = "button"; refresh.className = "m-header-btn m-only"; refresh.setAttribute("aria-label", "Obnovit");
    refresh.innerHTML = ICON.refresh; refresh.onclick = () => refreshCurrentTab();
    const news = document.createElement("button");
    news.type = "button"; news.className = "m-header-btn m-news-btn m-only";
    news.textContent = "🆕 Novinky"; news.onclick = () => openWhatsNewModal();
    const right = document.createElement("div");
    right.className = "m-header-right m-only";
    right.append(news, refresh);
    header.appendChild(right);

    const sw = document.createElement("button");
    sw.type = "button"; sw.id = "m-switch-new"; sw.className = "btn-outline";
    sw.textContent = "✨ Nový vzhled"; sw.onclick = () => setAdminLayout("new");
    document.querySelector(".admin-actions").prepend(sw);

    const old = document.createElement("button");
    old.type = "button"; old.className = "btn-outline m-old-btn m-only";
    old.textContent = "🖥 Starý vzhled"; old.title = "Přepnout na původní vzhled adminu";
    old.onclick = () => setAdminLayout("classic");
    const logoutBtn = [...document.querySelectorAll(".admin-actions .btn-outline")].find(b => (b.getAttribute("onclick") || "").startsWith("logout"));
    document.querySelector(".admin-actions").insertBefore(old, logoutBtn || null);

    // Štítky + kartičky v záložce Objednávky
    const main = document.querySelector("#tab-orders .admin-main");
    const pills = document.createElement("div");
    pills.id = "m-pills"; pills.className = "m-pills m-only";
    document.getElementById("tab-orders").insertBefore(pills, main);

    const cardsHead = document.createElement("div");
    cardsHead.id = "m-cards-head"; cardsHead.className = "m-cards-head m-only";
    const cards = document.createElement("div");
    cards.id = "m-cards"; cards.className = "m-cards m-only";
    const screen = document.getElementById("orders-screen");
    screen.parentNode.insertBefore(cardsHead, screen);
    screen.parentNode.insertBefore(cards, screen);

    // Spodní lišta
    const nav = document.createElement("nav");
    nav.id = "m-nav"; nav.className = "m-nav m-only"; nav.setAttribute("aria-label", "Hlavní menu");
    nav.innerHTML = `
      <button type="button" data-nav="orders" onclick="mGoTab('orders')">${ICON.orders}Objednávky</button>
      <button type="button" data-nav="rounds" onclick="mGoTab('rounds')">${ICON.rounds}Kola</button>
      <button type="button" data-nav="products" onclick="mGoTab('products')">${ICON.products}Produkty</button>
      <button type="button" onclick="mPrint()">${ICON.print}Tisk</button>
      <button type="button" data-nav="more" onclick="mOpenMore()">${ICON.more}Více</button>`;
    document.getElementById("admin-content").appendChild(nav);

    // Boční panel (PC)
    const side = document.createElement("aside");
    side.id = "m-side"; side.className = "m-side m-only"; side.setAttribute("aria-label", "Menu");
    document.getElementById("admin-content").appendChild(side);

    // Spodní panel
    const ov = document.createElement("div");
    ov.id = "m-sheet-overlay"; ov.className = "m-sheet-overlay";
    ov.innerHTML = `<div class="m-sheet" id="m-sheet" role="dialog" aria-modal="true"></div>`;
    ov.addEventListener("click", e => { if (e.target === ov) closeSheet(); });
    document.body.appendChild(ov);
    document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });

    // Přepnutí záložky (i odjinud, např. „Zobrazit" v Historii kol) → aktualizuj spodní lištu
    document.querySelectorAll(".tab-btn").forEach(b => b.addEventListener("click", () => setTimeout(syncNav, 0)));
  }

  // ── Napojení na stávající funkce: po jejich doběhnutí překresli i nový vzhled ──
  function after(name, fn) {
    const orig = window[name];
    if (typeof orig !== "function") return;
    window[name] = function (...args) {
      const r = orig.apply(this, args);
      if (r && typeof r.then === "function") return r.then(v => { fn(); return v; });
      fn();
      return r;
    };
  }

  function init() {
    injectDom();
    after("renderOrdersTable", () => { renderOrderCards(); if (sheetMode === "order") renderOrderSheet(); });
    after("renderRoundBar", syncNav);
    after("updateOrdersToggleBtn", renderPills);
    after("updateAnnounceBtn", renderPills);
    after("loadRounds", syncNav);
    after("onColToggle", renderOrderCards);
    after("enterAdmin", () => { document.body.classList.add("adm-in"); renderSide(); });
    after("updatePhoneToggleBtn", renderSide);
    after("updateOrdersToggleBtn", renderSide);
    after("updateAnnounceBtn", renderSide);
    after("updateBlockedBadge", renderSide);
    after("updateTrashBadge", renderSide);
    after("loadGroups", renderSide);
    after("loadStatuses", renderSide);
    if (narrowMQ.addEventListener) narrowMQ.addEventListener("change", applyLayout);
    else narrowMQ.addListener(applyLayout);
    applyLayout();
  }

  init();
})();
