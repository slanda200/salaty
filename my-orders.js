// Historie objednávek uložená jen v tomto prohlížeči (bez přihlášení).
// Každý záznam obsahuje tajný token na rekapitulaci (order.html?t=…).
const MY_ORDERS_KEY = "my_orders";
const MY_ORDERS_MAX = 50;

function getMyOrders() {
  try {
    const list = JSON.parse(localStorage.getItem(MY_ORDERS_KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}

function saveMyOrders(list) {
  try { localStorage.setItem(MY_ORDERS_KEY, JSON.stringify(list.slice(0, MY_ORDERS_MAX))); } catch {}
}

// Přidá objednávku na začátek seznamu (nebo aktualizuje existující se stejným tokenem)
function rememberMyOrder(entry) {
  const list = getMyOrders().filter(o => o.token !== entry.token);
  list.unshift(entry);
  saveMyOrders(list);
}

function updateMyOrder(token, patch) {
  const list = getMyOrders();
  const o = list.find(x => x.token === token);
  if (!o) return;
  Object.assign(o, patch);
  saveMyOrders(list);
}

function myOrderLink(token) {
  return `order.html?t=${encodeURIComponent(token)}`;
}
