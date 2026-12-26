/**
 * Gizli web görünümünde çalışan fotoğraf motoruyla (tools/reader/engine.js) konuşan katman.
 *
 * Motorun iki işi var: pakette yazan tarihi okumak ve ürünün arka planını silmek. Telefonda
 * Reader.tsx, tarayıcıda Reader.web.tsx taşır. Fotoğraf cihazdan çıkmaz.
 */
import { parseExpiry, type Expiry } from "./parse.ts";

/** Her iş yalnızca kendi dosyalarını yükler. */
const FILES = { date: ["runtime", "detect", "recognize"], product: ["runtime", "cutout"] } as const;
export type Job = keyof typeof FILES;
export type EngineFile = (typeof FILES)[Job][number];
type Answer = { error?: string; lines?: string[]; jpeg?: string; image?: string; sure?: number };
type Message = { type: "open" } | { type: "ready" } | { type: "error"; message: string } | ({ type: "lines" | "cut" | "product"; id: number } & Answer);
export type Reading = Expiry & {
  /** Tarihin yazdığı satırın yakından, düz görüntüsü. */
  proof?: string;
};
/** image: rafta duran, arka planı silinmiş ürün. Ürün bulunamadıysa boş. sure: kesimin netliği, 0-1. */
export type Cutout = { image?: string; sure: number };

/** 4'ün katı olmalı ki her parça tek başına çözülebilsin. */
const CHUNK = 512 * 1024;
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class ReaderSession {
  private run: ((js: string) => void) | null = null;
  private job: Job;
  private load: (file: EngineFile) => Promise<string>;
  private patience: number;
  private jobs = new Map<number, (m: Answer) => void>();
  private lastId = 0;
  /** Sayfa açıldı, dosyalarını bekliyor. */
  private waiting = false;
  private opened!: () => void;
  private failed!: (e: Error) => void;
  private ready = new Promise<void>((resolve, reject) => {
    this.opened = resolve;
    this.failed = reject;
  });

  /**
   * load: motor dosyasını base64 verir. patience: motorun açılması ya da bir fotoğraf için
   * beklenecek en uzun süre.
   */
  constructor(job: Job, load: (file: EngineFile) => Promise<string>, patience = 25_000) {
    this.job = job;
    this.load = load;
    this.patience = patience;
    this.ready.catch(() => {}); // Hata, iş istendiğinde bildirilir.
  }

  /** run: motorun sayfasında kod çalıştırır. Dönen işlev bağlantıyı keser. */
  connect(run: (js: string) => void) {
    this.run = run;
    if (this.waiting) void this.fill(); // Sayfa bağlantıdan önce açılmış.
    return () => {
      this.run = null;
      this.dropJobs("Kamera kapatıldı.");
    };
  }

  /** Motordan gelen ileti. */
  receive(data: string) {
    const m = JSON.parse(data) as Message;
    if (m.type === "open") {
      this.waiting = true;
      void this.fill();
    } else if (m.type === "ready") this.opened();
    else if (m.type === "error") this.fail(m.message);
    else {
      const done = this.jobs.get(m.id);
      this.jobs.delete(m.id);
      done?.(m);
    }
  }

  fail(message: string) {
    this.failed(new Error(message));
    this.dropJobs(message);
  }

  private dropJobs(message: string) {
    const waiting = [...this.jobs.values()];
    this.jobs.clear();
    waiting.forEach((done) => done({ error: message }));
  }

  /** Motor dosyalarını küçük parçalar hâlinde yollar; aralarda ekran takılmaz. */
  private async fill() {
    if (!this.run) return;
    this.waiting = false;
    try {
      for (const file of FILES[this.job]) {
        const data = await this.load(file);
        for (let i = 0; i < data.length; i += CHUNK) {
          if (!this.run) return;
          this.run(`addChunk("${file}","${data.slice(i, i + CHUNK)}");true;`);
          await pause(12);
        }
      }
      this.run?.("start();true;");
    } catch (e) {
      this.fail(String((e as Error)?.message ?? e));
    }
  }

  private async within<T>(work: Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout>;
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Okuma çok uzun sürdü.")), this.patience);
    });
    return Promise.race([work, late]).finally(() => clearTimeout(timer));
  }

  private async ask(id: number, js: string) {
    if (!this.run) throw new Error("Okuyucu kapalı.");
    const answer = new Promise<Answer>((resolve) => this.jobs.set(id, resolve));
    this.run(js);
    const m = await this.within(answer);
    if (m.error) throw new Error(m.error);
    return m;
  }

  /** JPEG'deki (base64) son kullanma tarihini arar. */
  async read(jpeg: string, thisYear: number): Promise<Reading> {
    await this.within(this.ready);
    const id = ++this.lastId;
    const { lines = [] } = await this.ask(id, `readPhoto(${id},"${jpeg}");true;`);
    const { day, certain } = parseExpiry(lines, thisYear);
    const line = day === null ? -1 : lines.findIndex((l) => parseExpiry([l], thisYear).day === day);
    if (line < 0) return { day, certain };
    const cut = await this.ask(id, `cutLine(${id},${line});true;`).catch(() => null);
    return { day, certain, proof: cut?.jpeg ? `data:image/jpeg;base64,${cut.jpeg}` : undefined };
  }

  /** JPEG'deki (base64) ürünün arka planını siler. */
  async cutOut(jpeg: string): Promise<Cutout> {
    await this.within(this.ready);
    const id = ++this.lastId, { image, sure = 0 } = await this.ask(id, `cutProduct(${id},"${jpeg}");true;`);
    return { image, sure };
  }
}

export type ReaderHandle = Pick<ReaderSession, "read" | "cutOut">;
