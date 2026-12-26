/**
 * Uygulamanın verisi: telefondaki SQLite dosyası ve ekranların okuduğu anlık görüntü.
 *
 * Her işlem önce veritabanına yazılır, sonra görüntü yenilenir. Bir marketin rafı küçük
 * olduğundan (yaklaşık 90 parti) görüntü birkaç milisaniyede baştan kurulur.
 */
import { evaluate, type Advice } from "../ai/pricing.ts";
import { deviceToday, weekday, type Day } from "../lib/date.ts";
import { storeBarcode } from "../lib/barcode.ts";
import { discounted, glueUnits } from "../lib/format.ts";
import { DEMO_PRODUCTS, Market, demoHistory, type Batch, type Move, type MoveKind, type Order, type Product, type Sales } from "./market.ts";
import { dateState } from "./rules.ts";

export { fullName, type Batch, type Category, type Order, type Product } from "./market.ts";
export type ProductInput = Omit<Product, "id">;

/** expo-sqlite'ın kullandığımız kısmı; testlerde Node'un SQLite'ı takılır. */
export interface Sql {
  execSync(source: string): void;
  getAllSync<T>(source: string, params: (string | number | null)[]): T[];
  runSync(source: string, params: (string | number | null)[]): { lastInsertRowId: number };
  withTransactionSync(task: () => void): void;
}

/** daysLeft, sellDays, late ve expired: rules.ts */
export type Lot = Batch & ReturnType<typeof dateState> & {
  product: Product;
  /** Son sayımdan (ya da rafa girişten) beri geçen gün. Örnek markette 0: satışları kasa her gün işler. */
  unseen: number;
  /** İndirimsiz günlük ortalama satış. */
  rate: number;
  /** Raftan önce satılacak, daha eski tarihli stok. */
  ahead: number;
  /** Etiketteki fiyat. */
  price: number;
  advice: Advice;
  /** Bugün karar bekleyen indirim önerisi var. */
  pending: boolean;
};
/** Bir ürünün raftaki durumu. qty: satılabilen adet; late: bunun ayrı reyonda duranı. */
export type Stock = { product: Product; lots: Lot[]; qty: number; late: number; rate: number; risk: number };
export type State = {
  version: number;
  mode: "demo" | "own";
  today: Day;
  /** FreshTrack'in kullanılmaya başlandığı gün. */
  started: Day;
  stock: Stock[];
  /** Raftaki partiler, tarihi en yakın olan önce. */
  lots: Lot[];
  pending: Lot[];
  /** Yarın gelecek, onaylanmış sipariş. */
  order: Order | null;
  /** Kendi rafında: günü gelmiş ama henüz rafa girilmemiş sipariş. */
  incoming: Order;
};

/** Tablolar değişince artırılır; eski kayıtları migrate() taşır. */
const VERSION = 3;
const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT, barcode TEXT NOT NULL UNIQUE, brand TEXT NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL, price REAL NOT NULL,
  cost REAL NOT NULL, weight REAL NOT NULL, shelfLife INTEGER NOT NULL, dateType TEXT NOT NULL, baseRate REAL NOT NULL, photo TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT, productId INTEGER NOT NULL REFERENCES products, received INTEGER NOT NULL, expiry INTEGER NOT NULL,
  initial INTEGER NOT NULL, qty INTEGER NOT NULL CHECK (qty >= 0), discount INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS batches_open ON batches (expiry) WHERE qty > 0;
CREATE TABLE IF NOT EXISTS moves (
  id INTEGER PRIMARY KEY, batchId INTEGER NOT NULL REFERENCES batches, productId INTEGER NOT NULL, day INTEGER NOT NULL, kind TEXT NOT NULL,
  qty INTEGER NOT NULL, discount INTEGER NOT NULL DEFAULT 0, amount REAL NOT NULL DEFAULT 0, since INTEGER);
CREATE INDEX IF NOT EXISTS moves_day ON moves (day);
CREATE INDEX IF NOT EXISTS moves_product ON moves (productId, day);
CREATE TABLE IF NOT EXISTS decisions (
  id INTEGER PRIMARY KEY, batchId INTEGER NOT NULL REFERENCES batches, day INTEGER NOT NULL, previous INTEGER NOT NULL, suggested INTEGER NOT NULL,
  chosen INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS decisions_day ON decisions (day);
CREATE TABLE IF NOT EXISTS orders (day INTEGER NOT NULL, productId INTEGER NOT NULL, qty INTEGER NOT NULL, PRIMARY KEY (day, productId));
PRAGMA user_version = ${VERSION};`;
const TABLES = ["orders", "decisions", "moves", "batches", "products", "stores", "meta"];

const COLUMNS = {
  products: ["id", "barcode", "brand", "name", "category", "price", "cost", "weight", "shelfLife", "dateType", "baseRate", "photo"],
  batches: ["id", "productId", "received", "expiry", "initial", "qty", "discount"],
  moves: ["batchId", "productId", "day", "kind", "qty", "discount", "amount", "since"],
} as const;

let db: Sql;
let state: State;
let clock: () => Day = deviceToday;
const listeners = new Set<() => void>();
export const getState = () => state;
export const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const query = <T>(sql: string, params: (string | number)[] = []) => db.getAllSync<T>(sql, params);

const first = <T>(sql: string, params: (string | number)[] = []) => query<T>(sql, params)[0];
const getMeta = (key: string) => first<{ value: string }>("SELECT value FROM meta WHERE key = ?", [key])?.value;
const setMeta = (key: string, value: string | number) => db.runSync("INSERT OR REPLACE INTO meta VALUES (?, ?)", [key, String(value)]);

/** Raf sıfırlansa da duran ayarlar. */
const SETTINGS = { morning: "notify", evening: "evening", orderDays: "orderDays", pickup: "pickup" } as const;
/** Bildirim saatleri (0 ise kapalı) ve siparişin kaç gün yeteceği. */
export const getSetting = (key: "morning" | "evening" | "orderDays") => Number(getMeta(SETTINGS[key]) ?? 0);
/** Bağışın nereden, saat kaça kadar alınacağı. */
export const getPickup = () => getMeta(SETTINGS.pickup) ?? "";
export const saveSetting = (key: keyof typeof SETTINGS, value: string | number) => setMeta(SETTINGS[key], value);

/** Çok satırı tek komutla yazar; satır satır eklemekten kat kat hızlıdır. */
function insertMany<T extends keyof typeof COLUMNS>(table: T, rows: readonly object[]) {
  if (!rows.length) return;
  const cols = COLUMNS[table], json = JSON.stringify(rows.map((r) => cols.map((c) => (r as Record<string, unknown>)[c])));
  db.runSync(`INSERT INTO ${table} (${cols.join(", ")}) SELECT ${cols.map((_, i) => `json_extract(value, '$[${i}]')`).join(", ")} FROM json_each(?)`, [json]);
}

export function openStore(sql: Sql, today: () => Day = deviceToday) {
  db = sql;
  clock = today;
  migrate(first<{ user_version: number }>("PRAGMA user_version").user_version);
  db.execSync(SCHEMA);
  if (!getMeta("today")) reset("demo");
  else syncToday();
}

function migrate(found: number) {
  if (found === VERSION) return;
  // 1. sürümün örnek verisi taşınmaz.
  if (found !== 2) return db.execSync(TABLES.map((t) => `DROP TABLE IF EXISTS ${t};`).join(" "));
  db.withTransactionSync(() => {
    db.execSync("ALTER TABLE moves ADD COLUMN since INTEGER");
    // Kendi rafında bütün kayıtları kullanıcı girdi; satışlar bir önceki sayımdan beri olandır.
    if (getMeta("mode") === "own")
      db.execSync(`UPDATE moves SET since = CASE kind WHEN 'sale' THEN COALESCE(
        (SELECT MAX(p.day) FROM moves p WHERE p.batchId = moves.batchId AND p.id < moves.id AND p.kind IN ('sale', 'count')),
        (SELECT received FROM batches WHERE id = moves.batchId)) ELSE day END`);
    db.execSync("PRAGMA user_version = 3");
  });
}

/** Her şeyi siler. demo: örnek market. own: yalnızca ürün listesi, boş raf. */
export function reset(mode: State["mode"]) {
  const today = clock();
  db.withTransactionSync(() => {
    const keep = Object.values(SETTINGS).map((k) => `'${k}'`).join(", ");
    db.execSync(`DELETE FROM orders; DELETE FROM decisions; DELETE FROM moves; DELETE FROM batches; DELETE FROM products; DELETE FROM meta WHERE key NOT IN (${keep});`);
    insertMany("products", DEMO_PRODUCTS);
    if (mode === "demo") {
      const { batches, moves } = demoHistory(today);
      insertMany("batches", batches);
      insertMany("moves", moves);
    }
    setMeta("mode", mode);
    setMeta("today", today);
    setMeta("started", mode === "demo" ? today - 14 : today);
  });
  refresh();
}

/**
 * Uygulama ileri bir tarihte açılınca bugüne gelir. Örnek markette aradaki günler önerilere
 * uyularak yaşatılır; yoksa raftaki her şeyin tarihi geçmiş olurdu.
 */
export function syncToday() {
  const now = clock(), today = Number(getMeta("today"));
  if (now > today) {
    if (getMeta("mode") !== "demo") setMeta("today", now);
    else if (now - today > 60) return reset("demo");
    else
      db.withTransactionSync(() => {
        const market = loadMarket(), rate = dailyRates(today);
        for (let day = today; day < now; day++) {
          market.passDay(day, "ai", rate);
          market.deliver(day + 1, orderFor(day + 1));
        }
        saveMarket(market);
        db.runSync("DELETE FROM orders WHERE day <= ?", [now]);
        setMeta("today", now);
      });
  }
  refresh();
}

// --- okuma ---

/** Raf ömrü tahmin olabilir; paketteki tarih daha uzunsa ondan öğrenilir. Yanlış tarih düzeltilince kendiliğinden eski hâline döner. */
const allProducts = () =>
  query<Product & { span: number | null }>("SELECT p.*, s.span FROM products p LEFT JOIN (SELECT productId, MAX(expiry - received) AS span FROM batches GROUP BY productId) s ON s.productId = p.id ORDER BY p.id")
    .map(({ span, ...p }) => ({ ...p, shelfLife: Math.max(p.shelfLife, span ?? 0), name: glueUnits(p.name) }));

/**
 * İndirimsiz günlük satış: son 28 günün ortalaması. Geçmiş azsa ürünün ilk tahminine yaslanır.
 *
 * Sayımla girilen satış, bir önceki sayımdan (since) beri geçen günlere bölünür. Üst üste binen
 * günler bir kez sayılır. Ayrı reyonun satışı katılmaz.
 */
function dailyRates(today: Day) {
  const rows = query<{ productId: number; total: number; days: number }>(
    `WITH daily AS (
       SELECT m.productId, m.day, MIN(COALESCE(m.since, m.day)) AS since, SUM(m.qty) AS qty, MAX(m.discount) AS discount
       FROM moves m JOIN batches b ON b.id = m.batchId
       WHERE m.kind = 'sale' AND m.day >= ? AND COALESCE(m.since, m.day) < ? AND COALESCE(m.since, m.day) <= b.expiry
       GROUP BY m.productId, m.day),
     spans AS (SELECT *, LAG(day, 1, 0) OVER (PARTITION BY productId ORDER BY day) AS previous FROM daily)
     SELECT productId, SUM(qty) AS total, SUM(MAX(1, day - MAX(since, previous))) AS days FROM spans WHERE discount = 0 GROUP BY productId`,
    [today - 28, today],
  );
  const seen = new Map(rows.map((r) => [r.productId, r]));
  return (p: Product) => {
    const { total = 0, days = 0 } = seen.get(p.id) ?? {};
    return (total + GUESS_DAYS * p.baseRate) / (days + GUESS_DAYS);
  };
}

/** Ürünün ilk satış tahmini, bu kadar günlük gerçek satış kadar sayılır. Tahmin iki kat şaşsa da on günde düzelir. */
const GUESS_DAYS = 2;

const adviceCache = new Map<string, Advice>();
function adviceFor(p: Product, b: Batch, rate: number, daysLeft: number, dow: number, ahead: number, late: boolean) {
  const key = [p.price, p.cost, p.shelfLife, rate, b.qty, daysLeft, dow, ahead, b.discount, late].join("|");
  let advice = adviceCache.get(key);
  if (!advice) {
    if (adviceCache.size > 1000) adviceCache.clear();
    adviceCache.set(key, (advice = evaluate({ ...p, baseRate: rate, qty: b.qty, daysLeft, weekday: dow, ahead, current: b.discount, late })));
  }
  return advice;
}

/** Kendi rafında partilerin son sayıldığı gün. */
const lastCounts = () =>
  new Map(query<{ batchId: number; day: Day }>("SELECT batchId, MAX(day) AS day FROM moves WHERE since IS NOT NULL AND kind IN ('sale', 'count') GROUP BY batchId").map((r) => [r.batchId, r.day]));

let rateOf: ReturnType<typeof dailyRates>;
function readShelf(products: Product[], today: Day, demo: boolean) {
  const counts = demo ? null : lastCounts(), queue = new Map<number, number>();
  const byId = new Map<number, Stock>(products.map((p) => [p.id, { product: p, lots: [], qty: 0, late: 0, rate: rateOf(p), risk: 0 }]));
  const decided = new Set(query<{ batchId: number }>("SELECT batchId FROM decisions WHERE day = ?", [today]).map((d) => d.batchId));
  const lots: Lot[] = [];
  for (const b of query<Batch>("SELECT * FROM batches WHERE qty > 0 ORDER BY expiry, id")) {
    const p = byId.get(b.productId)!, { product } = p, dates = dateState(product, b.expiry, today), { late, expired } = dates;
    // Ayrı reyondaki mal rafın sırasına girmez.
    const ahead = late ? 0 : queue.get(b.productId) ?? 0, advice = adviceFor(product, b, p.rate, dates.sellDays, weekday(today), ahead, late);
    const lot: Lot = {
      ...b, ...dates, product, rate: p.rate, ahead, advice,
      unseen: counts ? today - Math.max(b.received, counts.get(b.id) ?? 0) : 0,
      price: discounted(product.price, b.discount), pending: advice.suggested > b.discount && !decided.has(b.id),
    };
    lots.push(lot);
    p.lots.push(lot);
    if (!expired) p.qty += b.qty;
    if (late) p.late += b.qty;
    else if (!expired) queue.set(b.productId, ahead + b.qty);
    p.risk = Math.max(p.risk, expired ? 1 : dates.daysLeft <= 7 ? advice.risk : 0);
  }
  return { stock: [...byId.values()], lots };
}

/** O gün gelecek sipariş; onaylanmadıysa null. */
function orderFor(day: Day): Order | null {
  const rows = query<{ productId: number; qty: number }>("SELECT productId, qty FROM orders WHERE day = ?", [day]);
  return rows.length ? new Map(rows.map((r) => [r.productId, r.qty])) : null;
}

/** sales: satış kayıtları değişmiş olabilir. Hız hesabı en uzun süren sorgudur, gerekmedikçe yinelenmez. */
function refresh(sales = true) {
  const today = Number(getMeta("today")), mode = getMeta("mode") as State["mode"];
  if (sales) rateOf = dailyRates(today);
  const { stock, lots } = readShelf(allProducts(), today, mode === "demo");
  state = {
    version: (state?.version ?? 0) + 1, mode, today, started: Number(getMeta("started")), stock, lots, order: orderFor(today + 1),
    incoming: new Map(query<{ productId: number; qty: number }>("SELECT productId, SUM(qty) AS qty FROM orders WHERE day BETWEEN ? AND ? GROUP BY productId", [today - WAIT_DAYS, today]).map((r) => [r.productId, r.qty])),
    pending: lots.filter((l) => l.pending).sort((a, b) => a.daysLeft - b.daysLeft || b.advice.wasteNow * b.product.cost - a.advice.wasteNow * a.product.cost),
  };
  listeners.forEach((fn) => fn());
}

// --- işlemler ---

function write<T>(task: () => T, sales = true) {
  let result!: T;
  db.withTransactionSync(() => {
    result = task();
  });
  refresh(sales);
  return result;
}
/** Kullanıcının girdiği kayıt; numarasını döndürür, undoMoves geri alabilir. */
const addMove = (lot: Pick<Batch, "id" | "productId" | "discount">, kind: MoveKind, qty: number, amount = 0, since = state.today) =>
  db.runSync(`INSERT INTO moves (${COLUMNS.moves.join(", ")}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [lot.id, lot.productId, state.today, kind, qty, lot.discount, amount, since]).lastInsertRowId;
const setQty = (lot: Batch, qty: number) => db.runSync("UPDATE batches SET qty = ? WHERE id = ?", [qty, lot.id]);
/** Rafta bu üründen bu tarihli başka açık parti. */
const twinOf = (productId: number, expiry: Day, id = 0) =>
  first<Batch>("SELECT * FROM batches WHERE productId = ? AND expiry = ? AND qty > 0 AND id <> ?", [productId, expiry, id]);

/** Aynı ürünün aynı tarihli iki partisini birleştirir. */
function merge(from: number, into: number) {
  db.runSync("UPDATE batches SET qty = qty + f.q, initial = initial + f.i, received = MIN(received, f.r) FROM (SELECT qty AS q, initial AS i, received AS r FROM batches WHERE id = ?) AS f WHERE id = ?", [from, into]);
  for (const table of ["moves", "decisions"]) db.runSync(`UPDATE ${table} SET batchId = ? WHERE batchId = ?`, [into, from]);
  db.runSync("DELETE FROM batches WHERE id = ?", [from]);
}

/** Etiketi değiştirir. Öneriyi geçmek de karardır: aynı gün yeniden sorulmaz. */
export function decide(lot: Lot, discount: number) {
  write(() => {
    db.runSync("INSERT INTO decisions (batchId, day, previous, suggested, chosen) VALUES (?, ?, ?, ?, ?)", [lot.id, state.today, lot.discount, lot.advice.suggested, discount]);
    db.runSync("UPDATE batches SET discount = ? WHERE id = ?", [discount, lot.id]);
  }, false);
}

/** Bugün verilen son kararı geri alır. */
export function undoDecision() {
  const last = first<{ id: number; batchId: number; previous: number }>("SELECT id, batchId, previous FROM decisions WHERE day = ? ORDER BY id DESC LIMIT 1", [state.today]);
  if (!last) return null;
  write(() => {
    db.runSync("DELETE FROM decisions WHERE id = ?", [last.id]);
    db.runSync("UPDATE batches SET discount = ? WHERE id = ?", [last.previous, last.batchId]);
  }, false);
  return last.batchId;
}

/** Yeni gelen mal. Aynı ürün ve tarihte açık parti varsa üstüne eklenir. */
export function receive(productId: number, expiry: Day, qty: number) {
  if (expiry < state.today) throw new Error("Tarihi geçmiş ürün rafa giremez.");
  if (!(qty >= 1)) throw new Error("Adet en az 1 olmalı.");
  return write(() => {
    const same = twinOf(productId, expiry);
    if (same) db.runSync("UPDATE batches SET qty = qty + ?, initial = initial + ? WHERE id = ?", [qty, qty, same.id]);
    const id = same?.id ?? db.runSync("INSERT INTO batches (productId, received, expiry, initial, qty) VALUES (?, ?, ?, ?, ?)", [productId, state.today, expiry, qty, qty]).lastInsertRowId;
    addMove({ id, productId, discount: 0 }, "in", qty);
    // Kendi rafında beklenen sipariş gelmiş oldu; yarınınki durur. Örnek markette sipariş yarın kendiliğinden gelir.
    if (state.mode === "own") db.runSync("DELETE FROM orders WHERE productId = ? AND day <= ?", [productId, state.today]);
    return id;
  });
}

/** Sayımda eksik çıkan ne oldu? error: hiç yoktu, kayıt yanlıştı. */
export type Missing = "sale" | "waste" | "error";
/**
 * Sayım: raftaki gerçek adet. Kendi rafında değişmeyen sayım da yazılır: son sayımdan beri hiç
 * satılmadığını öğretir.
 */
export function recount(lot: Lot, qty: number, missing: Missing) {
  const less = lot.qty - qty;
  if (qty < 0 || (!less && state.mode === "demo")) return null;
  return write(() => {
    setQty(lot, qty);
    if (less < 0 || (less && missing === "error")) return addMove(lot, "count", -less);
    if (less && missing === "waste") return addMove(lot, "waste", less);
    return addMove(lot, "sale", less, less * lot.price, state.today - lot.unseen);
  });
}

/** Rafta kalanı bağışa ya da çöpe ayırır. */
export const remove = (lot: Lot, kind: "donate" | "waste", qty = lot.qty) => removeAll([{ lot, qty }], kind)[0] ?? null;
export function removeAll(items: { lot: Lot; qty: number }[], kind: "donate" | "waste") {
  const taken = items.map(({ lot, qty }) => ({ lot, qty: Math.min(qty, lot.qty) })).filter((i) => i.qty > 0);
  if (kind === "donate" && taken.some((i) => i.lot.expired)) throw new Error("Tarihi geçmiş ürün bağışlanamaz.");
  if (!taken.length) return [];
  return write(() =>
    taken.map(({ lot, qty }) => {
      setQty(lot, lot.qty - qty);
      return addMove(lot, kind, qty);
    }),
  );
}

// --- yanlış kaydı düzeltme ---

/** Partinin yanlış girilmiş tarihini değiştirir. O tarihli açık parti varsa ikisi birleşir. Partinin yeni numarasını döndürür. */
export function redate(lot: Lot, expiry: Day) {
  if (expiry === lot.expiry) return lot.id;
  return write(() => {
    const twin = twinOf(lot.productId, expiry, lot.id), id = twin?.id ?? lot.id;
    if (twin) merge(lot.id, twin.id);
    else db.runSync("UPDATE batches SET expiry = ? WHERE id = ?", [expiry, lot.id]);
    // Bugünkü karar yanlış tarihe göreydi; öneri yeniden sorulabilsin.
    db.runSync("DELETE FROM decisions WHERE batchId = ? AND day = ?", [id, state.today]);
    return id;
  });
}

/**
 * Geri alınabilen kayıt: kullanıcı girmiştir, partisi ondan sonra yeniden sayılmamıştır (sayım son
 * sözü söyler) ve rafta hâlâ o kadar mal vardır (girilen mal satılmış olabilir).
 */
const CAN_UNDO = `m.since IS NOT NULL AND (m.kind NOT IN ('in', 'count') OR b.qty >= m.qty)
  AND NOT EXISTS (SELECT 1 FROM moves n WHERE n.batchId = m.batchId AND n.id > m.id AND n.since IS NOT NULL AND n.kind IN ('sale', 'count'))`;

/** Mal girişini, sayımı, bağışı ya da çöpü geri alır. Biri bile geri alınamıyorsa hiçbirine dokunmaz, false döner. */
export function undoMoves(ids: number[]) {
  const found = ids.map((id) =>
    first<Pick<Move, "batchId" | "kind" | "qty"> & { id: number }>(`SELECT m.id, m.batchId, m.kind, m.qty FROM moves m JOIN batches b ON b.id = m.batchId WHERE m.id = ? AND ${CAN_UNDO}`, [id]));
  const adds = (kind: MoveKind) => kind === "in" || kind === "count";
  if (!found.length || found.some((m) => !m)) return false;
  write(() => {
    for (const { id, batchId, kind, qty } of found) {
      db.runSync("DELETE FROM moves WHERE id = ?", [id]);
      db.runSync("UPDATE batches SET qty = qty + ?, initial = initial - ? WHERE id = ?", [adds(kind) ? -qty : qty, kind === "in" ? qty : 0, batchId]);
      const lot = first<Batch>("SELECT * FROM batches WHERE id = ?", [batchId]), twin = lot.qty ? twinOf(lot.productId, lot.expiry, lot.id) : undefined;
      if (twin) merge(batchId, twin.id);
      // Hiç girilmemiş gibi: geriye kaydı kalmayan parti silinir.
      else if (!first("SELECT 1 FROM moves WHERE batchId = ? LIMIT 1", [batchId]))
        for (const [table, key] of [["decisions", "batchId"], ["batches", "id"]]) db.runSync(`DELETE FROM ${table} WHERE ${key} = ?`, [batchId]);
    }
  });
  return true;
}

// --- sipariş ---

/** Kendi rafında, gününde girilmeyen sipariş bu kadar gün daha beklenir. */
const WAIT_DAYS = 3;

/** Yarın gelecek siparişi kaydeder; null iptal eder. */
export function saveOrder(order: Order | null) {
  const day = state.today + 1;
  write(() => {
    db.runSync("DELETE FROM orders WHERE day = ? OR day < ?", [day, state.today - WAIT_DAYS]);
    for (const [productId, qty] of order ?? []) if (qty > 0) db.runSync("INSERT INTO orders (day, productId, qty) VALUES (?, ?, ?)", [day, productId, qty]);
  }, false);
}

// --- ürün listesi ---

export const findByBarcode = (s: State, barcode: string) => s.stock.find((p) => p.product.barcode === barcode)?.product;

/** Barkodsuz ürüne verilecek, listede olmayan mağaza içi numara. */
export function freeBarcode(s: State) {
  let n = 1001;
  while (findByBarcode(s, storeBarcode(n))) n++;
  return storeBarcode(n);
}

const FIELDS = COLUMNS.products.slice(1) as (keyof ProductInput)[];

export function addProduct(p: ProductInput) {
  let id = 0;
  write(() => {
    id = db.runSync(`INSERT INTO products (${FIELDS.join(", ")}) VALUES (${FIELDS.map(() => "?").join(", ")})`, FIELDS.map((f) => p[f])).lastInsertRowId;
  });
  return id;
}

export function updateProduct(id: number, p: ProductInput) {
  write(() => db.runSync(`UPDATE products SET ${FIELDS.map((f) => `${f} = ?`).join(", ")} WHERE id = ?`, [...FIELDS.map((f) => p[f]), id]));
}

/** Ürünü, raftaki stoğunu ve geçmişini siler. */
export function deleteProduct(id: number) {
  write(() => {
    db.runSync("DELETE FROM decisions WHERE batchId IN (SELECT id FROM batches WHERE productId = ?)", [id]);
    for (const table of ["orders", "moves", "batches"]) db.runSync(`DELETE FROM ${table} WHERE productId = ?`, [id]);
    db.runSync("DELETE FROM products WHERE id = ?", [id]);
  });
}

// --- örnek marketin günü ---

/** canStay: tavsiye tarihi doldu, yarın ayrı reyonda satılabilir. */
export type Leftover = { product: Product; expiry: Day; qty: number; canStay: boolean };
/** spoiled: tarihi çoktan geçmiş ama raftan kaldırılmamış; kapanışta çöpe gider. */
export type ClosingDay = { market: Market; sales: Sales; leftovers: Leftover[]; spoiled: Leftover[] };

/** Şimdiye kadar verilmiş en büyük parti numarası; silinen ürünlerin numaraları yeniden kullanılmaz. */
const lastBatch = () => first<{ seq: number }>("SELECT seq FROM sqlite_sequence WHERE name = 'batches'")?.seq ?? 0;
const loadMarket = () => new Market(allProducts(), query<Batch>("SELECT * FROM batches WHERE qty > 0 ORDER BY expiry, id"), lastBatch() + 1);

function saveMarket(market: Market) {
  const last = lastBatch(), known = market.batches.filter((b) => b.id <= last).map((b) => [b.id, b.qty, b.discount, b.initial]);
  db.runSync(
    `UPDATE batches SET qty = json_extract(j.value, '$[1]'), discount = json_extract(j.value, '$[2]'), initial = json_extract(j.value, '$[3]')
     FROM json_each(?) AS j WHERE batches.id = json_extract(j.value, '$[0]')`,
    [JSON.stringify(known)],
  );
  insertMany("batches", market.batches.filter((b) => b.id > last));
  insertMany("moves", market.moves);
}

/** Günün müşterilerini yaşatır, henüz kaydetmez: kapanışta kalanlara kullanıcı karar verir. */
export function playDay(): ClosingDay {
  const market = loadMarket(), sales = market.open(state.today), byId = new Map(state.stock.map((p) => [p.product.id, p.product]));
  const leftovers: Leftover[] = [], spoiled: Leftover[] = [];
  for (const b of market.leftovers(state.today)) {
    const product = byId.get(b.productId)!, on = (day: Day) => dateState(product, b.expiry, day).expired;
    (on(state.today) ? spoiled : leftovers).push({ product, expiry: b.expiry, qty: b.qty, canStay: !on(state.today + 1) });
  }
  return { market, sales, leftovers, spoiled };
}

/** Kapanış kararını ve günü kaydeder, ertesi sabaha geçer. keepLate: canStay olanlar ayrı reyona geçer. */
export function finishDay({ market }: ClosingDay, leftover: "donate" | "waste", keepLate = false) {
  const { today } = state;
  write(() => {
    market.close(today, leftover, keepLate);
    market.deliver(today + 1, orderFor(today + 1));
    saveMarket(market);
    db.runSync("DELETE FROM orders WHERE day <= ?", [today + 1]);
    setMeta("today", today + 1);
  });
}

// --- raporlar ---
// İlk parametre görüntünün kendisidir: veri değişince ekranlar sonucu yeniden ister.

export type WasteDay = { day: Day; kind: "waste" | "donate" | "deal"; kg: number; cost: number };
/** Gün gün çöpe giden, bağışlanan ve indirimle satılan gıda. */
export const wasteByDay = (_: State) =>
  query<WasteDay>(
    `SELECT m.day, CASE m.kind WHEN 'sale' THEN 'deal' ELSE m.kind END AS kind, SUM(m.qty * p.weight) AS kg, SUM(m.qty * p.cost) AS cost
     FROM moves m JOIN products p ON p.id = m.productId
     WHERE m.kind IN ('waste', 'donate') OR (m.kind = 'sale' AND m.discount > 0) GROUP BY m.day, 2`,
  );

/** Rafa en az bir kez girmiş ürünler ve son 4 haftada günde ortalama kaç adet geldikleri. */
export const deliveriesPerDay = ({ today, started, mode }: State) => {
  const days = mode === "demo" ? 28 : Math.min(28, Math.max(7, today - started + 1));
  const rows = query<{ productId: number; qty: number }>("SELECT productId, SUM(CASE WHEN day > ? THEN qty ELSE 0 END) AS qty FROM moves WHERE kind = 'in' GROUP BY productId", [today - days]);
  return new Map(rows.map((r) => [r.productId, r.qty / days]));
};

/** Ürünün son günlerdeki satışı. Sayımla girilen satış, sayılmayan günlere eşit bölünür; o günlerin adedi küsuratlı olabilir. */
export const salesByDay = ({ today }: State, productId: number, days: number) => {
  const from = today - days, sold = Array.from({ length: days }, (_, i) => ({ day: from + i, qty: 0 }));
  for (const { since, day, qty } of query<{ since: Day; day: Day; qty: number }>("SELECT COALESCE(since, day) AS since, day, qty FROM moves WHERE productId = ? AND day >= ? AND kind = 'sale'", [productId, from])) {
    const span = Math.max(1, day - since);
    for (let d = since; d < since + span; d++) if (d >= from && d < today) sold[d - from].qty += qty / span;
  }
  return sold;
};

/** canUndo: kullanıcının girdiği, geri alınabilecek kayıt. */
export type HistoryRow = Pick<Move, "day" | "kind" | "qty" | "discount"> & { id: number; since: Day | null; canUndo: 0 | 1 };
export const productHistory = (_: State, productId: number, limit = 12) =>
  query<HistoryRow>(
    `SELECT m.id, m.day, m.since, m.kind, m.qty, m.discount, ${CAN_UNDO} AS canUndo
     FROM moves m JOIN batches b ON b.id = m.batchId WHERE m.productId = ? AND (m.qty <> 0 OR m.since IS NOT NULL) ORDER BY m.day DESC, m.id DESC LIMIT ?`,
    [productId, limit],
  );

/** Önümüzdeki günlerde son günü gelecek ürün sayısı; sabah bildirimi bununla yazılır. */
export const expiringOn = (s: State, day: Day) => s.lots.filter((l) => l.expiry === day).length;
