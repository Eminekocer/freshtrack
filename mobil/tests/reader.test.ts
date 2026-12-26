import assert from "node:assert/strict";
import { test } from "node:test";
import { fromDay } from "../src/lib/date.ts";
import { ReaderSession } from "../src/reader/session.ts";

/** Motorun yerine geçen sahte sayfa: gelen komutları kaydeder, istenen satırları döner. */
function fakePage(session: ReaderSession, lines: string[], opts: { silent?: boolean; error?: string; early?: boolean } = {}) {
  const chunks: Record<string, string> = {}, calls: string[] = [];
  const reply = (m: object) => setTimeout(() => session.receive(JSON.stringify(m)), 1);
  const page = {
    addChunk: (name: string, part: string) => void (chunks[name] = (chunks[name] ?? "") + part),
    start: () => reply(opts.error ? { type: "error", message: opts.error } : { type: "ready" }),
    readPhoto: (id: number, jpeg: string) => (calls.push(jpeg), opts.silent || reply({ type: "lines", id, lines })),
    cutLine: (id: number, i: number) => (calls.push(`satır ${i}`), reply({ type: "cut", id, jpeg: "QUJD" })),
    cutProduct: (id: number, jpeg: string) => (calls.push(jpeg), opts.silent || reply({ type: "product", id, image: "data:image/webp;base64,QUJD", sure: 0.9 })),
  };
  const open = () => session.receive('{"type":"open"}');
  if (opts.early) open();
  const disconnect = session.connect((js) => void new Function(...Object.keys(page), js)(...Object.values(page)));
  if (!opts.early) open();
  return { chunks, calls, disconnect };
}

const big = "A".repeat(512 * 1024 * 2 + 40);
const load = async (file: string) => (file === "detect" ? big : `dosya-${file}`);

test("okuyucu: dosyalar parçalanıp eksiksiz gider, tarih ve satırı döner", async () => {
  const session = new ReaderSession("date", load), page = fakePage(session, ["ÜT 20.12.2026", "SKT 14.03.2027", "L 4512"]);
  const r = await session.read("RkFUTw==", 2026);
  assert.equal(page.chunks.detect, big);
  assert.equal(page.chunks.runtime, "dosya-runtime");
  assert.deepEqual(fromDay(r.day!), { year: 2027, month: 3, day: 14 });
  assert.equal(r.certain, true);
  assert.equal(r.proof, "data:image/jpeg;base64,QUJD");
  assert.deepEqual(page.calls, ["RkFUTw==", "satır 1"]);
});

test("okuyucu: tarih yoksa boş döner, satır istemez", async () => {
  const session = new ReaderSession("date", load), page = fakePage(session, ["Net 500 g"]);
  assert.deepEqual(await session.read("x", 2026), { day: null, certain: false });
  assert.equal(page.calls.length, 1);
});

test("okuyucu: motor açılamazsa, susarsa ya da ekran kapanırsa okuma hata verir", async () => {
  const broken = new ReaderSession("date", load);
  fakePage(broken, [], { error: "wasm yok" });
  await assert.rejects(broken.read("x", 2026), /wasm yok/);

  const silent = new ReaderSession("date", load, 60);
  fakePage(silent, [], { silent: true });
  await assert.rejects(silent.read("x", 2026), /uzun sürdü/);

  const closing = new ReaderSession("date", load), page = fakePage(closing, [], { silent: true });
  const reading = closing.read("x", 2026);
  setTimeout(page.disconnect, 80);
  await assert.rejects(reading, /kapatıldı|kapalı/);

  const unreadable = new ReaderSession("date", async () => { throw new Error("dosya yok"); });
  fakePage(unreadable, []);
  await assert.rejects(unreadable.read("x", 2026), /dosya yok/);
});

test("okuyucu: sayfa bağlantıdan önce açılırsa dosyalar yine bir kez gider", async () => {
  const session = new ReaderSession("date", load, 2000), page = fakePage(session, ["SKT 14.03.2027"], { early: true });
  assert.deepEqual(fromDay((await session.read("x", 2026)).day!), { year: 2027, month: 3, day: 14 });
  assert.equal(page.chunks.detect, big);
});

test("arka plan silme: yalnızca kendi dosyaları yüklenir, görsel ve netliği döner", async () => {
  const session = new ReaderSession("product", load), page = fakePage(session, []);
  assert.deepEqual(await session.cutOut("RkFUTw=="), { image: "data:image/webp;base64,QUJD", sure: 0.9 });
  assert.deepEqual(Object.keys(page.chunks), ["runtime", "cutout"]);
  assert.deepEqual(page.calls, ["RkFUTw=="]);
});
