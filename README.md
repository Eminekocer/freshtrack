# FreshTrack

Zincir marketlerde son kullanma tarihi yaklaşan ürünler çöpe gitmesin diye hazırlanmış bir mobil uygulama. Hangi üründen kaç adet kaldığını ve kaç günü olduğunu gösterir. İndirim oranını ve yarının siparişini önerir, satılamayacak ürünler için gıda bankasına gönderilecek listeyi hazırlar. Son karar market çalışanınındır. Android ve iPhone'da çalışır. Veritabanı, yapay zekâ ve tarih okuma telefonun içindedir. İnternet yalnızca yeni eklenen bir ürünün hazır fotoğrafını indirmek için kullanılır; yoksa fotoğrafı kendiniz çekersiniz.

![Raf, indirim önerisi, sipariş, bağış listesi, yeni ürün, tarih okuma, gün sonu ve etki ekranları](sunum/ekranlar.png)

## Telefonda açma

Gerekenler: bilgisayarda [Node.js](https://nodejs.org) LTS, telefonda Expo Go (Google Play ya da App Store). Telefon ve bilgisayar aynı Wi-Fi ağında olmalı.

1. `baslat.cmd` dosyasına çift tıklayın. Eksik paketler kendiliğinden indirilir. Windows güvenlik duvarı sorarsa özel ağlara izin verin.
2. Ekrana gelen kare kodu Android'de Expo Go içindeki **Scan QR code** ile, iPhone'da kamera uygulamasıyla okutun.

iPhone için bir kez ücretsiz [Expo hesabı](https://expo.dev/signup) açmak gerekir. Bilgisayarda `mobil` klasöründe `npx expo login` ile, telefonda Expo Go'nun içinden aynı hesaba girin.

| Sorun | Çözüm |
|---|---|
| Telefon bilgisayara bağlanamıyor | Okul ağları cihazları birbirinden ayırabilir. Bir telefonda kişisel erişim noktası açın, bilgisayarı ve diğer telefonu ona bağlayın. |
| Kare kodu okutunca uygulamanın eski hâli açılıyor | Bilgisayardaki siyah pencereyi kapatıp `baslat.cmd` dosyasını yeniden açın, kare kodu yeniden okutun. Sürerse Android'de Ayarlar > Uygulamalar > Expo Go > Depolama içinden verileri temizleyin. |
| Expo Go, projenin eski SDK kullandığını söylüyor | Proje Expo SDK 58 ile yazıldı. Sunum bitene kadar Expo Go'nun otomatik güncellemesini kapatın. Güncellendiyse `mobil` klasöründe önce `npm install expo@latest`, sonra `npx expo install --fix` çalıştırın. |
| Kamera açılmıyor | Telefonun ayarlarından Expo Go'ya kamera izni verin. İzin olmadan da ürünü listeden seçip tarihi elle girebilirsiniz. |

### Bilgisayara bağlı kalmadan (Android)

`mobil` klasöründe:

```
npx eas-cli login
npx eas-cli build -p android --profile preview
```

Derleme Expo'nun sunucusunda yapılır, bitince APK'nın indirme bağlantısı verilir. Ücretsiz Expo hesabı yeterlidir. iPhone'a ayrı bir uygulama olarak kurmak ücretli Apple geliştirici hesabı ister.

## Ürün ekleme

**Raf** ve **Ürünler** ekranlarındaki **Ürün ekle** düğmesiyle:

1. Barkodu okutun ya da adını yazmaya başlayıp çıkan önerilerden seçin. Türkiye'de satılan 11 bin ürünlük rehber uygulamanın içindedir; ürün orada varsa adı, markası ve fotoğrafı gelir.
2. Rehberde yoksa adını siz yazın, fotoğrafını çekin ya da galeriden seçin. Arka planı telefon siler.
3. Fiyatını yazın. **Kaydet, stok gir** derseniz tarihini okutup rafa koyarsınız.

Maliyet, raf ömrü ve günlük satış benzer ürünlere göre tahmin edilir, **Ayrıntılar** bölümünden değiştirilir. Hazır gelenler dahil her ürün, ürün sayfasındaki kalemle düzenlenir ya da silinir.

## Yanlış kaydı düzeltme

- **Yanlış tarih:** Ürün sayfasında tarihin yanındaki kaleme dokunun, paketteki tarihi seçin.
- **Yanlış adet, sayım, bağış ya da çöp:** Kayıttan hemen sonra çıkan **Geri al** düğmesine basın. Bildirim kapandıysa aynı düğme ürün sayfasındaki **Son hareketler** listesindedir. Sonradan yeniden sayılmış bir partinin eski kaydı geri alınamaz, son sayım geçerlidir.
- **Rafa hiç girmemiş ürün:** **Say** deyip gerçek adedi yazın, eksik için **Hiç yoktu** seçeneğini işaretleyin. Satış ya da çöp sayılmaz.

## Sunumda gösterme sırası

1. **Diğer > Örnek marketi baştan başlat:** Raflar o günün tarihine göre dolar.
2. **Raf > Önerileri incele:** Kartı sağa kaydırınca indirim uygulanır, sola kaydırınca geçilir. Oran, kartın üstünden değiştirilebilir.
3. **Raf > Ürün ekle:** Yanınızda getirdiğiniz paketli bir ürünün barkodunu okutun, fiyatını yazıp kaydedin.
4. **Kırmızı düğme:** [sunum/etiketler.html](sunum/etiketler.html) sayfasını yazdırın ya da başka bir ekranda açın. Barkodu okutun, tarihin fotoğrafını çekin, adedi onaylayın. Etiketlerdeki tarihler sayfanın açıldığı güne göre yazılır.
5. **Diğer > Yarının siparişi:** Bir ürüne dokunup neden o kadar önerildiğini gösterin, sonra siparişi onaylayın.
6. **Diğer > Bağış listesi:** Satılamadan kalması beklenen ürünler listede hazır gelir. **Gönder** düğmesi listeyi WhatsApp gibi bir uygulamayla gıda bankasına iletir. **Teslim edildi** derseniz ürünler raftan düşer.
7. **Diğer > Günü bitir:** Müşteriler gelir, satışlar işlenir. Son günü dolanları bağışlayın, tavsiye tarihi dolanları isterseniz ertesi gün ayrı reyonda satın. Onayladığınız sipariş ertesi sabah rafa gelir.
8. **Etki:** Çöpe giden gıdanın önceki haftalara göre değişimi.

## Tarihi geçen ürünler

| Pakette yazan | Tarih geçince uygulama ne yapar? |
|---|---|
| **SKT** (son tüketim tarihi) | Satışı ve bağışı kapatır, "raftan kaldır" der. |
| **TETT** (tavsiye edilen tüketim tarihi) | Ürünü ayrı reyona alır, yeniden indirim önerir. Çalışan kontrol ettikten sonra ürün müşteriye söylenerek satılabilir ya da bağışlanabilir. |

Kurallar haberlerden derlendi: [ayrı reyon, Mayıs 2026](https://www.cumhuriyet.com.tr/turkiye/bakanlik-talimati-marketlerde-tarihi-gecen-urunler-icin-ozel-reyon-2505176), [TETT'si geçen ürünün bağışı, Şubat 2026](https://www.cnnturk.com/yasam/tiderden-ramazan-ayinda-bilincli-tuketim-cagrisi-2400997), [yumurta](https://www.cnnturk.com/turkiye/yumurtada-tarih-etiketi-degisti-2312032). Yumurta TETT taşır ama yumurtlamadan 28 gün sonra sofralık satılamadığı için SKT gibi sayılır. Ayrı reyonda kalma süresi kuralda yazmıyor; uygulamadaki sınırı (raf ömrünün onda biri, en çok 30 gün) biz koyduk.

## Hangi veriler gerçek?

| | |
|---|---|
| **Gerçek** | 52 paketli ürünün adı, markası, barkodu ve fotoğrafı. 14 açık ürünün (meyve, sebze, et, ekmek) fotoğrafı. Barkod rehberi. İndirimin satışı ne kadar artırdığı: 1,1 milyon günlük satış kaydı. |
| **Yaklaşık** | Fiyatların 9'u yayımlanmış listelerden, 57'si 2026 sonu için tahmin. Maliyet, raf ömrü ve günlük satış ürünün türüne göre belirlendi. |
| **Simülasyon** | Örnek marketin stokları, teslimatları ve müşterileri. Tarihi yaklaşan ürünün daha az istenmesi ve ayrı reyondaki satışın normalin %30'u olması varsayımdır, satış verisinde son kullanma tarihi yoktur. |

Fiyat kaynakları: [BİM, 26 Ekim 2026](https://www.habergazetesi.com.tr/bim-aktuel-urunler-26-ekim-2026-gidadan-elektronige-guncel-fiyat-listesi), [Migros, 4 Kasım 2026](https://prices.openfoodfacts.org/products/8691365000099), [İstanbul ekmek tarifesi](https://www.diken.com.tr/ekmege-zam-yolda-2/), [İstanbul simit fiyatı](https://www.evrensel.net/haber/6002163/istanbul-da-simide-zam-30-liraya-cikti). Hangi fiyatın nereden geldiği ve fotoğrafların sahipleri uygulamada **Diğer > Veriler nereden geliyor?** ekranında yazar.

## Öneriler nasıl hesaplanıyor?

1. Model, bir indirimin satışı normalin kaç katına çıkardığını gerçek satışlardan öğrenir: Çin'deki bir market zincirinin 897 mağazası, 2024 ([FreshRetailNet-50K](https://huggingface.co/datasets/Dingdong-Inc/FreshRetailNet-50K)). İndirim oranına ve haftanın gününe bakar. Bilgisayarda scikit-learn ile eğitilir (Poisson regresyonu), sonuçları tablo olarak uygulamaya konur: [model/demand.py](model/demand.py)
2. Telefon, ürünün son 28 günlük normal satış hızını bulur. Kendi rafınızda bu hızı iki sayım arasındaki farktan öğrenir. %0'dan %70'e sekiz oranın her biri için kaç adet satılacağını ve kaçının kalacağını hesaplar, `ciro - kalan x maliyet x 0,5` değeri en büyük olanı önerir: [mobil/src/ai/pricing.ts](mobil/src/ai/pricing.ts)
3. Hiçbir oran onaysız uygulanmaz. Uygulanmış indirim için daha düşük oran önerilmez, kazanç 1 TL'nin altındaysa etikete dokunulmaz.
4. Sipariş için önümüzdeki günlerin satışı, tarihi en yakın olandan başlayarak raftaki maldan düşülür. Yetmeyen kısım ve biraz yedek önerilir; raf ömrü kısa üründe yedek azalır: [mobil/src/ai/ordering.ts](mobil/src/ai/ordering.ts)

## Tarih fotoğraftan nasıl okunuyor?

Yazılar telefonda, PP-OCRv6 modelleriyle okunur; fotoğraf telefondan çıkmaz. SKT, TETT ve EXP gibi etiketlerin yanındaki tarih son tarih, ÜT ve üretim gibi etiketlerin yanındaki tarih üretim tarihi sayılır. Paket yan ya da ters tutulabilir. Okunan satır yakından gösterilir, kayıt siz onaylayınca yapılır.

## Sonuçlar ve sınırları

Model, eğitimde hiç görmediği 270 mağazada denendi. %25 ve üstü indirimli günlerin satışını, yalnızca ürünün ortalamasına bakan tahminden %23 daha az hatayla bildi. Bütün günler birlikte sayılırsa fark %7'dir. %50'nin üstündeki indirimlerin gerçek örneği yok denecek kadar az olduğu için eğri o oranlarda düz uzatıldı.

| Aynı 600 simüle parti | Çöpe giden pay | Ciro |
|---|---|---|
| İndirim yapılmazsa | %39,0 | 2,22 milyon TL |
| Sabit kural (bir gün önce %20, son gün %50) | %26,5 | 2,29 milyon TL |
| FreshTrack | %3,8 | 2,35 milyon TL |

**Bu karşılaştırma simülasyondur.** Müşteriler modelin görmediği mağazalardaki gibi davranır, ama stoklar uydurmadır. Sonuç yöntemin çalıştığını gösterir, gerçek bir markette aynı başarıyı kanıtlamaz.

Sipariş önerisi örnek markette denendi. Bütün satırlarda müşteriler aynıdır ve indirim önerileri uygulanır, değişen yalnızca siparişin nasıl verildiğidir. Sayılar 12 ayrı başlangıç gününün ortalamasıdır, her denemenin ilk 28 günü alışma süresi olarak ölçüme katılmadı:

| 28 günde | Gelen ürün | İndirimle satılan | Satılamayan | Rafta bulunamayan |
|---|---|---|---|---|
| Marketin alışkanlığı | 15.397 | 4.045 | 368 | %0,4 |
| 1 günlük öneri | 13.075 | 383 | 12 | %7,5 |
| **2 günlük öneri** (uygulamanın seçtiği) | 14.017 | 952 | 51 | %1,3 |
| 3 günlük öneri | 14.055 | 1.458 | 93 | %1,0 |
| 1 haftalık öneri | 14.969 | 3.633 | 453 | %1,0 |

**Bu da simülasyondur.** Marketin alışkanlığını, yani ihtiyacından fazla sipariş vermesini biz varsaydık. Az sipariş vermenin bedeli son sütundadır: müşteri aradığını rafta daha sık bulamaz. Tablo `mobil` klasöründe `node tools/orders.mjs` ile yeniden üretilir.

Tarih okuma, bilgisayarda üretilmiş 160 etiket fotoğrafıyla denendi. 158'inde tarih doğru okundu, 2'sinde bulunamadı, yanlış tarih çıkmadı. Gerçek paketlerdeki başarısı ölçülmedi.

Bilinen eksikler:

- Kasa bağlantısı yok. Örnek markette satışları simülasyon üretir, kendi rafınızda sayımla işlersiniz. Ne kadar seyrek sayarsanız öneriler o kadar kaba olur.
- Sipariş önerisi koli içi adetleri, tedarikçinin teslim günlerini, bayram ve hava durumu gibi etkileri bilmez.
- Bağışın faturası ve teslim belgesi uygulamada düzenlenmez.
- Satış alışkanlıkları Çin'deki mağazalardan öğrenildi. Gerçek kullanımdan önce o marketin kendi satışlarıyla yeniden eğitilmelidir.
- Veriler tek telefondadır, telefonlar arasında eşitlenmez.
- İndirimli partinin, aynı ürünün yeni partisinden çaldığı satış hesaba katılmaz.
- CO₂ miktarı FAO'nun 2013 dünya ortalamasıyla hesaplanır (1 kg gıda için 2,5 kg).
- Tarih, satış ve bağış kurallarının resmî metnine ulaşamadık. Gerçek kullanımdan önce güncel mevzuata göre doğrulanmalıdır.

## İlk aşama: hane israf modeli (V14)

Projenin ilk aşamasında, evlerdeki gıda israfı riskini tahmin eden ayrı bir model eğitildi. Verisinde fiyat, stok ve satış olmadığı için uygulamadaki indirim ve sipariş önerileri bu modeli kullanmaz.

- **Veri hazırlığı:** Eksik ve hatalı kayıtlar temizlendi, kategorik veriler sayısallaştırıldı.
- **Veri sızıntısını önleme:** `GroupKFold` ile aynı hanenin kayıtlarının hem eğitim hem test setine düşmesi engellendi.
- **Model:** V1'den V14'e süren denemelerin sonunda birden çok modeli birleştiren bir topluluk modeli (stacking ensemble) seçildi.
- **Araçlar:** Python, Google Colab, pandas, NumPy, scikit-learn, joblib.

| Ölçüt | Skor |
|---|---|
| Doğruluk (accuracy) | %80,09 |
| ROC-AUC | 0,8309 |
| F1 | 0,8570 |

Dosyalar `emine` dalındadır: [eğitilmiş model](https://github.com/Eminekocer/freshtrack/blob/emine/gida_israf_final_v14.joblib), [temizlenmiş veri](https://github.com/Eminekocer/freshtrack/blob/emine/temizlenmis_gida_israf_verisi_v4.csv), [ürünlerin raf ömrü tablosu](https://github.com/Eminekocer/freshtrack/blob/emine/urun_raf_omru_referans.csv).

## Geliştirme

Komutlar `mobil` klasöründe çalışır:

| Komut | İş |
|---|---|
| `npm ci` | Paketleri kurar. Proje güncellendiğinde yeniden çalıştırın |
| `npx expo start` | Geliştirme sürümü, kod değişince uygulama yenilenir |
| `npm run web` | Uygulamayı bilgisayarın tarayıcısında açar |
| `npm test` | Birim testleri |
| `npm run typecheck` ve `npm run lint` | Kod denetimi |

| Klasör | İçinde |
|---|---|
| `mobil/src/app` | Ekranlar |
| `mobil/src/ui` | Ekranların ortak parçaları |
| `mobil/src/data` | Veritabanı, ürün listesi, barkod rehberi, tarih kuralları, bağış ve sipariş listeleri, örnek market, etki hesabı |
| `mobil/src/ai` | İndirim ve sipariş motorları, eğitilmiş tablo |
| `mobil/src/reader` | Fotoğraftan tarih okuma ve arka plan silme |
| `mobil/tools/catalog` | Örnek marketin ürünleri: `products.json` ve onu fotoğraflarla birlikte uygulamaya aktaran betik |
| `mobil/tools/directory` | Barkod rehberini üreten betik |
| `mobil/tools/reader` | Fotoğraf motorunun kaynağı ve derleyicisi |
| `mobil/tools/start.cjs` | `baslat.cmd` dosyasının çalıştırdığı başlatıcı; telefonda hep son sürümün açılmasını sağlar |
| `mobil/tools/orders.mjs` | Sipariş önerisini örnek markette deneyen simülasyon |
| `mobil/tools/labels.mjs`, `icons.mjs` | Deneme etiketleri ve uygulama ikonu |
| `model` | Modelin eğitimi (Python). `uv run train.py` satış verisini indirir, uygulamadaki tabloyu yeniler |
| `sunum` | Deneme etiketleri ve ekran görüntüleri |
| `tasarim` | Başta karşılaştırılan tasarım seçenekleri |

## Ekip

Bu proje 3 kişilik bir yazılım mühendisliği ekibi tarafından geliştirilmektedir.

## Kaynaklar ve lisanslar

- **Ürünler ve rehber:** [Open Food Facts](https://world.openfoodfacts.org). Veriler ODbL, fotoğraflar CC BY-SA 3.0.
- **Açık ürünlerin fotoğrafları:** Wikimedia Commons. Sahipleri ve lisansları [mobil/src/data/credits.ts](mobil/src/data/credits.ts) dosyasında ve uygulamada.
- **Satış verisi:** FreshRetailNet-50K, Dingdong-Inc, CC BY 4.0 ([makale](https://arxiv.org/abs/2505.16319)).
- **Modeller:** PP-OCRv6 ve U²-Netp (Apache 2.0). Hazır ürünlerin fotoğrafları bilgisayarda BiRefNet (MIT) ile ayıklandı.
- **Yazılım:** Expo ve React Native (MIT), ONNX Runtime Web (MIT), Sofia Sans yazı tipi (OFL).

Fotoğrafların arka planı silindi. Markalar ve ambalajlar sahiplerinindir, projenin bu firmalarla ilgisi yoktur.
