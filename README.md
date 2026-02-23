# Agent Clow

Agent Clow, Telegram üzerinden çalışan, Node.js tabanlı, yapay zeka destekli kişisel bir asistandır.

## Özellikler

*   **Telegram Botu**: Kullanıcı dostu arayüz.
*   **Google Gemini AI**: Metinsel analiz ve yanıt üretimi modeli.
*   **Yerel Hafıza (SQLite)**: Geçmiş mesajları ve bağlamı hatırlar (`better-sqlite3`).
*   **Ses Desteği**:
    *   **Speech-to-Text**: Telegram sesli mesajlarını Groq üzerinden Whisper modeliyle metne çevirir.
    *   **Text-to-Speech**: 11Labs API'sini kullanarak Agent Clow'un yanıtlarını sese dönüştürür.
*   **Proaktif Bildirimler**: Her sabah 08:00'de (`node-cron`) motivasyon amaçlı bir mesaj gönderir.
*   **Whitelist Güvenliği**: Yalnızca belirtilen kullanıcının (`ALLOWED_USER_ID`) komutlarına yanıt verir, başkalarına kapalıdır.

## Kurulum ve Çalıştırma

### 1. Gereksinimler

*   [Node.js](https://nodejs.org/) (Sürüm 18 veya üzeri önerilir)
*   **API Anahtarları:**
    *   Telegram Bot Token (Telegram'da `@BotFather` üzerinden alınır)
    *   Google Gemini API Key (Google AI Studio)
    *   Groq API Key (GroqCloud - Whisper için)
    *   11Labs API Key (11Labs.io - Metin seslendirme için)

### 2. Projeyi Klonlayın veya İndirin

```bash
git clone <sizin-repo-linkiniz> agent_clow
cd agent_clow
```

### 3. Bağımlılıkları Yükleyin

```bash
npm install
```

### 4. Ortam Değişkenlerini (Environment Variables) Ayarlayın

Proje kök dizininde bulunan `.env.example` dosyasının adını `.env` olarak değiştirin ve içini doldurun:

```bash
cp .env.example .env
```

`.env` içeriği:
```ini
TELEGRAM_BOT_TOKEN=telegram_bot_tokeniniz
ALLOWED_USER_ID=kendi_telegram_user_id_niz (Sayısal ID'yi öğrenmek için @userinfobot'u kullanabilirsiniz)
GEMINI_API_KEY=google_gemini_api_keyiniz
GROQ_API_KEY=groq_api_keyiniz
ELEVENLABS_API_KEY=elevenlabs_api_keyiniz
PORT=3000
```

### 5. Çalıştırma

Botu başlatmak için:

```bash
node bot.js
```

Eğer üretim ortamında arka planda sürekli çalışmasını istiyorsanız, `pm2` gibi bir process yöneticisi kullanmanız tavsiye edilir:
```bash
npm install -g pm2
pm2 start bot.js --name "agent_clow"
```

## Komutlar

Bot ile konuşmaya başladığınızda aşağıdaki komutları kullanabilirsiniz:

*   `/start` - Asistanı uyandırır.
*   `/clear` - Botun SQLite üzerindeki kısa süreli sohbet hafızasını temizler.
*   Ayrıca doğrudan sesli mesaj veya normal metin göndererek konuşabilirsiniz.
