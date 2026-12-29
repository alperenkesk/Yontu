# Yontu

**Codex ve Claude Code için yerel 3D çalışma alanı.**

Bir ajan öneri hazırlasın, diğeri uygulasın, ilk ajan sonucu kontrol etsin. Yontu bu adımları tek sohbette yürütür. Çalışma sürerken ek bilgi verebilir, her ajana hangi kaynakların gönderildiğini inceleyebilir ve istediğin anda durdurabilirsin.

![Yontu’nun 3D ofisi ve toplantı ekranı](preview.png)

[Hızlı başlangıç](#hızlı-başlangıç) · [Kullanım rehberi](GUIDE.md) · [Gizlilik](#gizlilik)

## İlk toplantı

**Tüm ekip** seçiliyken şu mesajı gönder.

> Codex, bu sunumu ilk kez izleyen biri için anlaşılması zor üç noktayı bul. Claude, önerilere göre daha sade bir metin hazırla.

Codex incelemeyi başlatır. Claude ilk yanıtı ve ortak isteği görür. Öneri ve kontrol akışında son söz yeniden Codex’e gelir. Çalışma sırasında “Teknik terimleri ilk geçtikleri yerde açıkla” diye ekleyebilirsin. Ek bilgi sonraki tura taşınır.

## Ofiste neler var?

| Alan | Yapabileceklerin |
| --- | --- |
| Ajanlar | Sekize kadar profil oluştur, her birine rol, model ve kurallar ata. |
| Hafıza | Projelerin kararlarını ve becerilerini ayrı tut. Gönderimden önce seçilen bağlamı incele. |
| Kaynaklar | Markdown ve metin belgelerinde ara. ChatGPT veya Claude Code geçmişinden bir konuşma seç. |
| Görevler | Yanıtlardan kart oluştur ve ilerlemeyi panoda takip et. |
| Toplantı | Tartışmaya yanıt sınırı koy, sırayı beklet veya `Esc` ve `/dur` seçeneklerinden biriyle durdur. |
| Kullanım | `/usage` ile bildirilen token tüketimini ve erişilebilen kota bilgilerini incele. |

## Hızlı başlangıç

macOS veya Linux, Node.js 22+, Python 3 ve WebGL destekli bir tarayıcı kullan. Çalıştıracağın ajanların komut satırı araçlarını kur ve oturum aç. İki ajanlı örnek için hem `codex` hem de `claude` terminalde çalışmalı.

Proje klasöründe aşağıdaki komutu çalıştır. Ayrı bir npm kurulumu gerekmez.

```sh
node server.js
```

[Ofisi tarayıcıda aç](http://127.0.0.1:19842/). macOS’ta `Yontu.command` ile de başlatabilirsin. Sunucuyu kapatmak için terminalde Ctrl+C kullan.

## Gizlilik

Ofis yerel bilgisayarda çalışır. Model çağrılarında mesajın ve seçilen içerikler ilgili sağlayıcıya iletilir. **Gönderimden önce kaynakları kontrol et.** Tarayıcıdaki kayıtlar, özel profil, hesap bilgileri ve sohbet arşivleri dağıtıma dahil değildir. Kendi yedeklerini depo dışında tut.

## Geliştirme

Testleri proje kökünde `node --test` ile çalıştır. Sunum düzenleme, ek bilgiyle revizyon ve isteğe bağlı önizleme araçları [kullanım rehberinde](GUIDE.md) açıklanmıştır.

3D görünüm Three.js 0.160.0 kullanır. [Three.js lisans bildirimi](THREE-LICENSE).

## Lisans ve marka

Yontu’nun kaynak kodu incelemeye açıktır. [Kişisel Kullanım Lisansı](LICENSE) kişisel, ticari olmayan yerel kullanıma ve özel değişikliklere izin verir. Ticari veya kurumsal kullanım ve yeniden dağıtım için yazılı izin gerekir. Yontu adını ve logosunu kendi ürününün markası olarak kullanma izni verilmez.

Resmî depo [alperenkesk/Yontu](https://github.com/alperenkesk/Yontu).
