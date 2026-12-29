# Yontu

**Codex ve Claude Code için yerel 3D çalışma alanı.**

Bir ajan öneri hazırlasın, diğeri uygulasın, ilk ajan sonucu kontrol etsin. Yontu bu adımları tek sohbette yürütür. Çalışma sürerken ek bilgi verebilir, her ajana hangi kaynakların gönderildiğini inceleyebilir ve istediğin anda durdurabilirsin.

![Yontu’nun 3D ofisi ve toplantı ekranı](preview.png)

[Hızlı başlangıç](#hızlı-başlangıç) · [Kullanım rehberi](GUIDE.md) · [Gizlilik](#gizlilik)

## Hızlı başlangıç

### 1. Bilgisayarını hazırla

Yontu macOS ve Linux üzerinde çalışır. Önce [Node.js 22 veya üzeri](https://nodejs.org/en/download) ve [Python 3](https://www.python.org/downloads/) kur. Tarayıcı olarak WebGL destekli güncel bir Chrome veya Safari kullanabilirsin.

Yontu bilgisayarındaki yapay zekâ araçlarını kullanır. Başlamak için aşağıdakilerden birini kurman yeterli. İkisini konuşturmak istiyorsan ikisini de kur.

- [Codex kurulumu](https://developers.openai.com/codex/cli/) tamamlanınca Terminal’i aç, `codex` yaz ve hesabına giriş yap.
- [Claude Code kurulumu](https://code.claude.com/docs/en/quickstart) tamamlanınca Terminal’de `claude` yaz ve hesabına giriş yap.

Her aracın kendi ekranı açılıyorsa hazırsın. Yalnızca tarayıcıda hesabına giriş yapmak yeterli olmaz.

### 2. Yontu’yu indir ve aç

1. [Yontu ZIP dosyasını indir](https://github.com/alperenkesk/Yontu/archive/refs/heads/main.zip) ve sıkıştırılmış dosyayı aç.
2. Açılan `Yontu-main` klasöründe `server.js` dosyasını bul.
3. **Mac’te** aynı klasördeki `Yontu.command` dosyasına çift tıkla. Terminal penceresini açık bırak.
4. **Linux’ta veya çift tıklama çalışmazsa** klasörü Terminal’de aç ve aşağıdaki komutu çalıştır. Mac’te Terminal’e `cd` yazıp bir boşluk bırakabilir, klasörü pencereye sürükleyip Enter’a basabilirsin.

```sh
node server.js
```

Ayrıca npm paketi kurman gerekmez. Terminal’de yerel adresi gördüğünde [Yontu’yu tarayıcıda aç](http://127.0.0.1:19842/). İşin bittiğinde Terminal’de **Ctrl+C** ile kapatabilirsin.

### 3. İlk mesajını gönder

Mesaj kutusunun altındaki **Tüm ekip** menüsünden kurduğun aracı seç. “Bana üç kısa proje fikri öner” yazıp **Gönder** düğmesine bas. Bu deneme için klasör seçmen gerekmez.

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
