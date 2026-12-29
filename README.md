# Yontu

**Codex ve Claude Code için yerel 3D çalışma alanı.**

Bir ajan öneri hazırlasın, diğeri uygulasın, ilk ajan sonucu kontrol etsin. Yontu bu adımları tek sohbette yürütür. Çalışma sürerken ek bilgi verebilir, her ajana hangi kaynakların gönderildiğini inceleyebilir ve istediğin anda durdurabilirsin.

![Yontu’nun 3D ofisi ve toplantı ekranı](preview.png)

[Hızlı başlangıç](#hızlı-başlangıç) · [Kullanım rehberi](GUIDE.md) · [Gizlilik](#gizlilik)

## Hızlı başlangıç

[ZIP’i indir](https://github.com/alperenkesk/Yontu/archive/refs/heads/main.zip) ve aç. Terminal’de klasöre gir. Mac’te `cd` yazıp bir boşluk bırak, klasörü Terminal’e sürükle ve Enter’a bas.

### Sadece ofisi denemek istiyorum

Python 3 varsa aşağıdaki tek komut yeterli. Node.js, hesap ve API anahtarı gerekmez.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory web
```

[Demoyu aç](http://127.0.0.1:8000/?demo=1) → ekip büyüklüğünü seç → **Toplantıya çağır**. Örnek ekip gerçek model çağrısı yapmaz. Gece modunu dene veya bir ajanın adına tıklayarak odasına yaklaş.

![Sekiz kişilik demo ofisi](demo.png)

### Kendi hesabımla çalışmak istiyorum

macOS veya Linux’ta proje klasöründe şu komutu çalıştır. Mac’te **Yontu.command** dosyasına çift tıklayarak da başlatabilirsin.

```sh
sh start.sh
```

Başlatıcı Node.js kurulumunu ve sürümünü kontrol eder. Eksikse [Node.js’in LTS sürümünü indir](https://nodejs.org/en/download) (22 veya üzeri), kur, Terminal’i yeniden aç ve komutu tekrar çalıştır. Ayrı bir `npm install` gerekmez. Sunum işlemleri için [Python 3](https://www.python.org/downloads/) kur.

Tarayıcı otomatik açılır. Açılmazsa Terminal’de **Yontu hazır** yazısının yanındaki adresi kopyala. Terminal’i açık tut. İşin bittiğinde Ctrl+C ile kapatabilirsin.

> Yontu önce 19842 numaralı portu dener. Bu adres doluysa açık uygulamayı kapatmadan başka bir port seçer. Tarayıcı her adresin proje ve sohbet kayıtlarını ayrı tutar. Önceki kayıtlarını göremiyorsan eski sekmenin adresini kontrol et.

İlk açılışta **Yontu’ya hoş geldin** ekranı gelir.

- **Bir hesap hazırsa** o ajanla başla. Diğer sağlayıcının profilleri otomatik olarak beklemeye alınır.
- **İki hesap da hazırsa** Ofise geç → Örnek görev yaz → Gönder adımlarını izle.
- **Henüz giriş yapmadıysan** bir araç seç ve **Nasıl bağlarım?** bölümünü aç. İstersen doğrudan hesapsız demoyu dene.

Sonradan hesap bağlamak için **Bağlantılar → Tekrar kontrol et** yolunu kullan. Daha önce pasifleştirdiğin ajanlar kapalı kalır.

### Codex ve Claude nasıl bağlanır?

Yontu aynı bilgisayarda açılmış komut satırı oturumlarını kullanır. **Oturum açık** yazıyorsa ilgili araç için kurulumu atla. Tek hesapla da başlayabilirsin.

| Araç | İlk kurulum | Yeni bir Terminal penceresinde çalıştır |
| --- | --- | --- |
| Codex | [Codex’i kur](https://developers.openai.com/codex/cli/) | `codex login` |
| Claude Code | [Claude Code’u kur](https://code.claude.com/docs/en/quickstart) | `claude auth login` |

Tarayıcıdaki giriş adımlarını tamamla. Yontu’da **Bağlantılar → Tekrar kontrol et** düğmesine bas. Şifreni veya API anahtarını sohbete yazma. **Bulunamadı** mesajı devam ederse yeni bir Terminal açıp Yontu’yu yeniden başlat. Oturum kontrolü model kotasını doğrulamaz.

### İlk mesaj ve proje

Mesaj kutusunun altındaki **Tüm ekip** menüsünden kurduğun aracı seç. “Bana üç kısa proje fikri öner” yazıp **Gönder** düğmesine bas. Bu deneme için klasör seçmen gerekmez.

Kendi dosyalarınla çalışmak için **Hafıza** bölümünde bir proje oluştur, **Klasör seç** ile klasörü bağla. **Kaynaklar** içinden göndermek istediğin belgeyi seç. **Gönderim kontrolü** ile içeriği gözden geçir. Çalışmayı hemen kesmek için **Esc** tuşuna bas.

### Sohbeti takip et

Normal sohbette Codex ve Claude yanıtlarını yazıldıkça okuyabilirsin. Dosya düzenlemede ve bazı görsel incelemelerde yanıt tamamlanınca gösterilir. **Genişlet** ile sohbet alanını büyüt, **Ofise dön** ile 3D görünümü geri getir. Eski bir mesajı okurken **Son mesaja git** düğmesi seni güncel yanıta götürür.

**Kopyala** tek mesajın metnini, üstteki **↓ .md** düğmesi tüm sohbeti Markdown olarak verir. İndirilen metin özel bilgiler içerebilir.

## Birden fazla ajanla çalışma

Codex ve Claude hazır profil olarak gelir. İkisini de kurduysan **Tüm ekip** seçeneğini aç. Her ajana ayrı bir satırda görev ver.

```text
@Codex Bir kitap kulübü için üç etkinlik öner.
@Claude Önerilerden birini seç ve kısa bir davet yaz.
```

Göndermeden önce mesaj kutusunun yanındaki görev sırasını kontrol et. Ajanlar sırayla çalışır. Claude, Codex’in önerilerini görür. Çalışma sürerken “Davet 50 kelimeyi geçmesin” diye ek bilgi gönderebilirsin.

### Üçüncü ajanı ekle

1. Üst menüden **Ajanlar → + Ajan oluştur** seçeneğini aç.
2. Ad olarak **Editör** yaz. Sağlayıcı olarak kurduğun Codex veya Claude’u seç. Model alanını boş bırakırsan varsayılan model kullanılır.
3. Rol alanına “Metni sadeleştir ve yazım hatalarını düzelt” yaz. **Ajanı kaydet** düğmesine bas.
4. Listede **Ekipte ✓** yazdığını kontrol et. **Pasif** görünüyorsa bu düğmeye tıkla.
5. Toplantıya dön. **Tüm ekip** seçiliyken örneğe üçüncü satır olarak `@Editör Daveti gözden geçir ve son hâlini yaz.` ekle.

Aynı sağlayıcıyla farklı rollerde sekize kadar profil oluşturabilirsin. Her profil bağlı olduğu sağlayıcının hesabını ve kullanım kotasını kullanır.

## Ofiste neler var?

| Alan | Yapabileceklerin |
| --- | --- |
| Ajanlar | Sekize kadar profil oluştur, her birine rol, model ve kurallar ata. |
| Hafıza | Projelerin kararlarını ve becerilerini ayrı tut. Gönderimden önce seçilen bağlamı incele. |
| Kaynaklar | Markdown ve metin belgelerinde ara. ChatGPT veya Claude Code geçmişinden bir konuşma seç. |
| Görevler | Yanıtlardan kart oluştur ve ilerlemeyi panoda takip et. |
| Toplantı | Tartışmaya yanıt sınırı koy, sırayı beklet veya `Esc` ve `/dur` seçeneklerinden biriyle durdur. |
| Kullanım | `/usage` ile bildirilen token tüketimini ve erişilebilen kota bilgilerini incele. |

## Gizlilik

Ofis yerel bilgisayarda çalışır. Model çağrılarında mesajın ve seçilen içerikler ilgili sağlayıcıya iletilir. **Gönderimden önce kaynakları kontrol et.** Tarayıcıdaki kayıtlar, özel profil, hesap bilgileri ve sohbet arşivleri dağıtıma dahil değildir. Kendi yedeklerini depo dışında tut.

## Geliştirme

Testleri proje kökünde `node --test` ile çalıştır. Sunum düzenleme, ek bilgiyle revizyon ve isteğe bağlı önizleme araçları [kullanım rehberinde](GUIDE.md) açıklanmıştır.

3D görünüm Three.js 0.160.0 kullanır. [Three.js lisans bildirimi](THREE-LICENSE).

## Lisans ve marka

Yontu’nun kaynak kodu incelemeye açıktır. [Kişisel Kullanım Lisansı](LICENSE) kişisel, ticari olmayan yerel kullanıma ve özel değişikliklere izin verir. Ticari veya kurumsal kullanım ve yeniden dağıtım için yazılı izin gerekir. Yontu adını ve logosunu kendi ürününün markası olarak kullanma izni verilmez.

Resmî depo [alperenkesk/Yontu](https://github.com/alperenkesk/Yontu).
