# Yontu kullanım rehberi

[README dosyasına dön](README.md)

## Başlatma ve hesap seçimi

`sh start.sh` tarayıcıyı açar. Bunun yerine yalnızca sunucuyu başlatmak için `YONTU_OPEN=0 sh start.sh` çalıştırabilirsin. Adresi Terminal’den al. Tarayıcı verileri port ve tarayıcı profiline bağlıdır.

Bağlantı kontrolü Codex ve Claude Code’un oturum durumunu okur. Sohbet mesajı göndermez. Kullanılamayan sağlayıcının ajanları görev sırasından geçici olarak çıkarılır. Profiller ve kurallar silinmez. Birden fazla etkin profil aynı hesaba bağlıysa ekip olarak çalışabilirler.

## İlk çalışma

1. **Ajanlar** içinde Codex ve Claude için varsayılan modeli ayarla veya boş bırak. Aynı sağlayıcıya bağlı farklı ad, rol, model ve kurallarla sekiz adede kadar profil oluşturabilirsin. Profilin kendi modeli önceliklidir. Pasif ajan ekip sırasına girmez, tek başına seçilebilir.
2. **Hafıza** içinde proje oluştur. Ortak bağlam, kararlar ve beceriler tüm ajanlara açıktır. Genel kayıtlar her zaman, diğerleri otomatik algılanan veya seçilen iş türüne göre eklenir. Bir mesajdan karar oluşturduğunda kaydetmeden önce metni ve kapsamı kontrol et.
3. İstersen ChatGPT conversations.json veya Claude Code JSONL dosyası seç. Yalnız seçip eklediğin konuşma ortak bağlama alınır. ChatGPT'de geçerli dal, Claude Code'da metin mesajları okunur. Araç çıktıları ve görseller alınmaz.
4. Klasör seçimi tarayıcıdaki dosya listesini açar. MD ve TXT dosyalarını tarayıp otomatik kaynak seçimini açabilirsin. 32 MB sınırı taranan toplam metin için geçerlidir. Arama Türkçe harfleri normalleştirir, sayısal ifadeleri ayrı tutar ve sözcük benzerliğine göre altı bölüm seçer. Yedek ayrımı dosya ve klasör adlarına dayanır. Otomatik seçim açıkken tek eşleşen numaralı PPTX, gönderim sırasında metin kaynağına dönüşebilir. Kesin önizleme için sunumu doğrudan seç.
5. İsteği yaz ve Bağlam düğmesinden ilk girdiyi incele. Varsayılan akışta ilk ajan önerir, diğerleri geliştirir, ilk ajan son kontrolü yapar. Mesajda ilk adı geçen ekip üyesi başlar. Alternatif tartışma akışlarında 2, 4 veya 8 yanıt sınırı vardır. Model erken bitiş ya da soru bildirebilir. Çalışma sırasında gönderilen ek metin bir sonraki ajana aktarılır. Son turda aynı ajan bir takip yanıtı verir. Beklet sonraki ajanı duraklatır. Esc, Durdur veya /dur etkin çalışmayı keser. Toplam süre sınırı bekleme dahil on dakikadır.
6. Girdiler bölümünde son isteğin CLI girişlerini kontrol et. Mesajları Markdown olarak indir veya görev ve karar oluştur. Görevlerde otomatik eklemeyi açarsan modelin açıkça işaretlediği takip işleri bekleyenlere eklenir.
7. /usage tamamlanan yanıtların bildirdiği tokenları toplar. Codex hesap limitleri yerel CLI üzerinden sorgulanır. Claude son kota olayını gösterir. Her sürüm veya hesap bu bilgiyi bildirmeyebilir.

## Dosya düzenleme

Hafıza içinden TXT, Markdown veya PPTX seç. Düzenlenmiş kopya için kutuyu işaretle ve değişikliği açıkça iste. En az iki etkin ajan ve öneri akışı gerekir. Kaynak metniyle birebir eşleşmeyen düzenleme reddedilir. Son ajan değiştirilmiş metni inceler. Kopyayı indirip incele. Kaynak dosyanın üzerine yazılmaz. PPTX’te varsayılan olarak metin parçaları değiştirilir. Konum ve boyut izniyle gruplandırılmamış resim ve şekillerin koordinatları düzenlenebilir. Resim oranı doğrulanır. LibreOffice ile özgün dosyayı ve kopyayı PDF olarak görüntüleyebilirsin. İsteğe bağlı görsel kontrol için pdftoppm ve LibreOffice gerekir. Bir sayfa numarası girersen o sayfanın resmi Codex’e gönderilir. Claude metin ve varsa şekil koordinatlarını alır. Slayt XML numarası her zaman görünür sıra numarasına karşılık gelmez. Düzen ve taşmalar ayrıca gözden geçirilmelidir. Son kontrolün yapılması onay verildiği anlamına gelmez.

## Veri, gizlilik ve sınırlar

- Sunucu yalnızca yerel bilgisayarda çalışır. İnternete açık biçimde dağıtma. Aynı anda tek iş çalışır.
- Seçilen kaynaklar, konuşma, kararlar ve beceriler her turda ilgili sağlayıcıya gönderilir. Gizli içerik ekleme. Model ücretleri ve sağlayıcı kayıt koşulları geçerlidir. Çalışmayı kesmek önceki tüketimi geri almaz.
- Projeler, kurallar, ajanlar ve görevler tarayıcının yerel depolamasında tutulur. Sohbet saklama ve kaynakları projede saklama isteğe bağlıdır. Bu alan şifreli kasa değildir. Tarayıcı kotası sınırlıdır. Proje değişiminde kalıcı olmayan ekler, indeks ve kaydedilmemiş mesajlar temizlenir. Hafıza yedeğini özel tut.
- Modeller geçici çalışma klasöründe çağrılır. Sadece güvendiğin yapılandırmaları ve belgeleri kullan. Yerel CLI ayarlarının tam izolasyonu garanti edilmez.
- İstek üst sınırı JSON dahil 24 milyon UTF-16 birimidir. Metin dosyalarında tek seçim 4 MB, PPTX kaynağında 24 MB sınırı vardır. Modelin daha düşük bir sınırı olabilir.
- Komut satırı araçları depoya dahil değildir. Bu bağımsız araç OpenAI veya Anthropic tarafından yayımlanmamıştır.

## İsteğe bağlı yerel hafıza

Özel profil, varsa deponun yanındaki .yontu-local dizininden ilk açılışta tarayıcıya alınır. Sonraki proje düzenlemeleri tarayıcıda tutulur. Özel arşiv, dizin ve model dosyaları dağıtıma dahil değildir. Yerel anlamsal arama için ayrı Python ortamı, NumPy, ONNX Runtime, tokenizers ve uyumlu bir metin modeli gerekir. Profil yoksa normal proje ve tarayıcıdan kaynak seçimi kullanılabilir.

Ekonomik ve dengeli aramada sırasıyla iki ve beş arşiv bölümü seçilir. Proje belgeleri açılırsa ayrıca ilgili dosya bölümleri eklenebilir. Tam mod tüm sohbet arşivini göndermeden önce onay ister. İçeriği ve modelin sınırlarını kontrol et. Hafıza dışa aktarımları özel kayıtlar içerebilir. Bunları yayımlama.

## Görev dağıtımı ve ofis

Tüm ekip modunda birden fazla açık hitap varsa görev sırasını mesaj kutusunda kontrol et. Örneğin “ChatGPT tasarımı öner, ardından Claude öneriyi uygula” ilk çıktıyı ikinci ajana verir. Ekipte ChatGPT adlı özel profil yoksa bu ad Codex sağlayıcısına bağlı ilk uygun ajanı belirtir. Web oturumu açılmaz. Ayrı satırlarda @Ajan adı ve görev de kullanılabilir. Tam mesaj ortak kalır. Standart akış görünüyorsa ayrı görevler algılanmamıştır. Düzenlenen kopya için iki görev verildiğinde ilk ajan ayrıca son kontrolü yapar.

Her etkin ajan için ayrı bir çalışma odası açılır. Ajan düğmesine tıklamak ilgili odaya yaklaşır ve mesaj hedefini değiştirir. Toplantı görünümünde sekiz kişiye kadar yer ayrılır. Hafıza panelinde Bu mesaj sekmesinden kaynakları, Kararlar ve Beceriler sekmelerinden kalıcı kuralları yönetebilirsin.

## Yerel dosya takibi ve modeller

Özel profilin klasör bağlantısı mevcutsa sunucu çalışırken 15 saniyede bir MD ve TXT belgeleri kontrol edilir. Gizli klasörler, yedekler, sembolik bağlantılar ve 3 MB üstü belgeler alınmaz. Anlık kopya depo dışındaki özel klasörde docs.json olarak tutulur. Dosya içeriğinin konuşmaya katılması için proje belgeleri seçeneğini ayrıca aç. Tarayıcıyla seçilen geçici klasörler elle taranır.

Model listeleri sağlayıcıların yerel komut satırı araçlarından istenir. Kullanılabilirlik hesap ve sağlayıcıya göre değişebilir. Canlı liste alınamadığında Codex önbelleği ve Claude kısa adları kullanılır. Manuel model kimliği de girilebilir.

## Toplantı kısayolları

Ana ekrandaki Klasör seç, Sohbet aktar ve Modeller düğmeleri sık kullanılan işlemleri açar. Desteklenen tarayıcılarda klasörün okuma izni projeye özgü bir dizin tanıtıcısıyla IndexedDB'de tutulur. Tarayıcı izni yeniden isteyebilir. Destek yoksa geçici klasör seçilir. Klasör seçimi aynı projeye belge kaynağı bağlar. Ayrı bir hafıza için önce Hafıza bölümünde proje oluştur. Klasörün tamamı modele gönderilmez. Otomatik arama için Kaynaklar içindeki klasör taramasını kullan. Bağlı özel arşivin arka plan izleyicisi kendi klasörünü izlemeye devam eder.

Arşiv, Toplantı, Görevler ve Test odası düğmelerinden birini seç. Odanın yanında beliren eylem düğmesi ilgili aracı açar. Test odası son model girdilerini incelemek içindir. Panodaki kartlar her aşamadan en çok üç öğeyi temsil eder. Görevlerin tamamı Görevler panelindedir.

## Son kontrolde ek bilgi

Kopya düzenleme açıkken düzenleme turunun girdisi hazırlandıktan sonra gelen ek bilgiyi Codex değerlendirir. Gerekiyorsa Claude güncel metni revize eder ve Codex yeniden denetler. En fazla iki ek düzenleme yapılır. Onay alınamazsa yeni kopya sunulmaz. Çalışma tamamlandıktan sonra yazılan mesaj yeni bir istektir.
