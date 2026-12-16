# İngilizce Eğitim pilotu

Pilot, bir test dağıtımında `/Eng/home/?pilot=1` ile açılır. Seçim o sekmenin oturumuna kaydedilir. Varsayılan arayüz klasiktir. Yeni tasarımı kapatmak için profilde **Klasik görünüme dön** bağlantısını kullanın veya `/Eng/home/?pilot=0` yolunu açın. Dalı oluşturmak yayını başlatmaz. Bu depoda ana dala geçiş GitHub Pages dağıtımını başlatır.

## Veri ve erişim

- Klasik arayüzün kelime, ders, seviye ve deneme kayıt anahtarları korunur. Veritabanı şeması değişmez.
- Pilot, aynı kullanıcıya ait ayrı kayıtlarda metin ziyareti ve okundu onayı, bağlam, tekrar olayları, okuma sorularının yanıtları, deneme geçmişi ve kişisel ayarları tutar.
- Eski kayıtlarda son ders için sunucudaki güncelleme tarihi kullanılır. Bitmiş eski deneme aynı soru sürümünde geçmişe alınana kadar yeniden başlatılmaz.
- Çevrimdışı kullanım için önce üyelik çevrimiçi doğrulanmalıdır. Erişim, etkin üyelik ve geçerli oturum süresiyle sınırlıdır. Yönetici yetkisi çevrimdışı verilmez.
- Test verilerini ayrı örnek hesaplarda tutun. Kullanıcı kayıtlarını, e-posta adreslerini, kimlik bilgilerini veya erişim anahtarlarını depoya eklemeyin.

## Doğrulama

`node tests/study-pilot.test.mjs` kaynak dosyalarını ve örnek hesapları kullanır. Tam derlemede `python3 scripts/build-pages.py` sonrasında `node scripts/check-pages.mjs` komutu üretilen sayfalarda aynı testleri, ders yollarını ve ses dosyalarını kontrol eder. Tam derleme için ses arşivi, ffmpeg ve espeak-ng gerekir.

| Kontrol | Otomatik kapsam | Pilot kabulünde doğrulanacak |
| --- | --- | --- |
| Üye erişimi | Oturum, üyelik süresi, pasif hesap ve yönetici kuralları | Beş rolün telefon ve bilgisayardaki 10 denemesi |
| Kayıtlar | Örnek iki hesap, ayrı cihaz önbellekleri, çevrimdışı değişiklik ve kurtarma | Gerçek iki cihazda kayıp veya yinelenme olmaması |
| Derse başlama | İlk ders, eski kayıttan devam, 50 tema ve filtreler | Beş gönüllüyle önce klasik sonra pilotta ders açma, sınav bulma ve kelime kaydetme süreleri |
| Okuma ve ses | Okuma sayfalarının kontrol öğeleri, derlemede ses dosyalarının varlığı | 390 ve 1280 pikselde, üç tema ve üç düzeyde ses, hız, odak, sözlük ve konum |
| Sorular | Dokuz sette 45 soru ve 30 yeni soruda metin alıntıları | Editörün 45 cevap, çeldirici ve gerekçeyi metinle karşılaştırması |
| Tekrar | 10 dakika, 1, 3, 7, 14 ve 30 gün, erken doğru ve tekrar sırası | Telefonda gizli anlam ve görev sayısı |
| Sınav | Dört kitapçık, 80 soru, sekiz ayrı sonuç ve yarım deneme | Yeniden girişte geçmiş ve yanlış açıklamaları |
| Günlük çalışma | 24 plan birleşimi ve iki haftanın örnek kayıtları | Mobilde hedefi değiştirip diğer cihazda doğrulama |
| Geri dönüş | Sekme seçimi, varsayılan görünüm, örnek kayıtları geri yükleme | Test dağıtımında klasik sürümle oturum, ilerleme ve kelime kontrolü |

## Yayın kararı

Kritik kontrollerin sonuçlarını iş planına kaydedin. Ürün sahibinin açık onayıyla kapsamı belirleyin. Pilot bağlantısı ile tüm üyelere açılışı ayrı değerlendirin. Onaylı yayının ilk 48 saatinde giriş hatalarını ve eşitlenmemiş kayıtları izleyin. Sorun halinde klasik görünüme dönün. Ortak kod etkilenmişse son sağlam sürümü yeniden dağıtın, bekleyen değişiklikler eşitlenmeden cihaz önbelleğini silmeyin. Kullanıcı verilerini koruyarak kontrol senaryolarını tekrarlayın.
