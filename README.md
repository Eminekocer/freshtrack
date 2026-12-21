# FreshTrack – Gıda İsrafı Tahminleme ve Takip Sistemi

FreshTrack, gıda ürünlerinin yalnızca son kullanma tarihlerini takip etmekle kalmayıp, **israf riskini makine öğrenmesi ile önceden tahminlemeyi** amaçlayan bir yazılım projesidir. 

> **Proje Durumu:** 🚧 *Aktif olarak geliştirilmektedir.* Veri ön işleme ve makine öğrenmesi (ML) modelleme aşamaları tamamlanmış olup, mobil uygulama ve veritabanı entegrasyonu devam etmektedir.

---

## 🎯 Projenin Amacı
Ev ve işletme düzeyinde oluşan gıda israfını azaltmak için ürün özellikleri, saklama koşulları ve raf ömrü verilerini analiz ederek hangi ürünlerin israf olma riskinin yüksek olduğunu önceden tespit etmek.

## ✅ Tamamlanan Aşamalar (ML & Veri Hattı)
- **Veri Ön İşleme:** Kategorik verilerin kodlanması (encoding) ve eksik/hatalı verilerin temizlenmesi.
- **Veri Sızıntısını (Data Leakage) Önleme:** Aynı haneye ait verilerin hem eğitim hem de test setine düşmesini engellemek için **`GroupKFold`** çapraz doğrulama yöntemi uygulandı.
- **Modelleme:** Iterative deneyler (V1 → V14) sonucunda geliştirilen **Stacking Ensemble (Topluluk Modeli)** ile en yüksek başarı elde edildi.
- **Referans Verisi:** Ürün bazlı raf ömrü tahminleri için `urun_raf_omru_referans.csv` tablosu oluşturuldu.

## 📊 Model Performansı (V14)
| Metrik | Skor |
| :--- | :--- |
| **Accuracy (Doğruluk)** | **%80,09** |
| **ROC-AUC** | **0,8309** |
| **F1-Score** | **0,8570** |

## 🛠️ Kullanılan Teknolojiler ve Araçlar
- **Dil & Ortam:** Python, Google Colab
- **Veri Bilimi & ML:** `pandas`, `numpy`, `scikit-learn`, `joblib` (`RandomForestClassifier`, `ExtraTreesClassifier`, `HistGradientBoostingClassifier`, `GroupKFold`)
- **Çıktılar:** `gida_israf_final_v14.joblib` (Eğitilmiş final model), `urun_raf_omru_referans.csv` (Raf ömrü referans verisi)

## 🗺️ Yol Haritası (Sonraki Aşamalar)
- [x] Veri seti analizi ve ön işleme hattının kurulması
- [x] `GroupKFold` ile sızıntısız makine öğrenmesi modelinin eğitilmesi (V14)
- [x] Ürün raf ömrü referans verisinin hazırlanması
- [ ] Backend / Veritabanı entegrasyonu
- [ ] Mobil uygulama arayüzü ve model entegrasyonu

## 👥 Ekip
Bu proje 3 kişilik bir yazılım mühendisliği ekibi tarafından geliştirilmektedir.
