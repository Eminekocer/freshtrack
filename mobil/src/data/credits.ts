// Bu dosya tools/catalog/build.py ile üretilir, elle değiştirmeyin.
/** Wikimedia Commons fotoğrafları. Paketli ürünlerin fotoğrafları Open Food Facts'ten. */
export const CREDITS = [
  { name: "Dana kıyma 400 g", author: "Gajda-13", license: "CC BY-SA 3.0", page: "https://commons.wikimedia.org/wiki/File:Hakket-oksekoed.jpg" },
  { name: "Tavuk göğsü 500 g", author: "kakyusei", license: "CC0", page: "https://commons.wikimedia.org/wiki/File:Raw_chicken_slices.jpg" },
  { name: "Muz 1 kg", author: "Augustus Binu", license: "CC BY-SA 3.0", page: "https://commons.wikimedia.org/wiki/File:Bananas_white_background_DS.jpg" },
  { name: "Kırmızı elma 1 kg", author: "Abhijit Tembhekar", license: "CC BY 2.0", page: "https://commons.wikimedia.org/wiki/File:Red_Apple.jpg" },
  { name: "Mandalina 1 kg", author: "Joe Ravi", license: "CC BY-SA 3.0", page: "https://commons.wikimedia.org/wiki/File:Mandarin_Oranges_(Citrus_Reticulata).jpg" },
  { name: "Limon 1 kg", author: "André Karwath", license: "CC BY 2.5", page: "https://commons.wikimedia.org/wiki/File:Lemon-edit1.jpg" },
  { name: "Beyaz üzüm 500 g", author: "Renee Comet, National Cancer Institute", license: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Grapes_(2).jpg" },
  { name: "Çilek 250 g", author: "Darren Hester", license: "CC BY-SA 2.5", page: "https://commons.wikimedia.org/wiki/File:Three_Strawberries_on_White.jpg" },
  { name: "Çeri domates 500 g", author: "Fructibus", license: "CC0", page: "https://commons.wikimedia.org/wiki/File:Cherry_Nebula_tomatoes_2017_A1.jpg" },
  { name: "Renkli biber 500 g", author: "AntanO", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Red_and_green_bell_peppers.jpg" },
  { name: "Marul", author: "Rainer Zenz", license: "CC BY-SA 3.0", page: "https://commons.wikimedia.org/wiki/File:Romaine_lettuce.jpg" },
  { name: "Somun ekmek 200 g", author: "Dmitry Makeev", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Breads_of_Moskovskaya_Oblast._img_010.jpg" },
  { name: "Simit", author: "Barbarossa", license: "CC BY-SA 3.0", page: "https://commons.wikimedia.org/wiki/File:Simit-2x.JPG" },
  { name: "Tereyağlı kruvasan", author: "Petr Kratochvil", license: "CC0", page: "https://commons.wikimedia.org/wiki/File:Croissant-Petr_Kratochvil.jpg" },
];
/** Yayımlanmış fiyatlar. Kalan ürünlerin fiyatı tahmindir. */
export const PRICE_SOURCES = [
  { from: "BİM, 26 Ekim 2026", page: "https://www.habergazetesi.com.tr/bim-aktuel-urunler-26-ekim-2026-gidadan-elektronige-guncel-fiyat-listesi", products: ["Dana kıyma 400 g", "Muz 1 kg", "Kırmızı elma 1 kg", "Mandalina 1 kg", "Limon 1 kg", "Nescafé Xpress original 250 ml"] },
  { from: "Migros, 4 Kasım 2026", page: "https://prices.openfoodfacts.org/products/8691365000099", products: ["Keskinoğlu Yumurta L boy 15'li"] },
  { from: "İstanbul tarifesi, 2026", page: "https://www.diken.com.tr/ekmege-zam-yolda-2/", products: ["Somun ekmek 200 g"] },
  { from: "İstanbul, 26 Eylül 2026", page: "https://www.evrensel.net/haber/6002163/istanbul-da-simide-zam-30-liraya-cikti", products: ["Simit"] },
];
