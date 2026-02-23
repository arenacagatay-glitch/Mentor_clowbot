const TelegramBot = require('node-telegram-bot-api');
const { GoogleGenAI } = require('@google/genai');
const fs = require('fs');
const path = require('path');
const config = require('./config');
const memory = require('./memory');
const voice = require('./voice');
const heartbeat = require('./heartbeat');
const axios = require('axios');

// Initialize GenAI
const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });

// Initialize Telegram Bot
const bot = new TelegramBot(config.telegramBotToken, { polling: true });

// Start Heartbeat
if (config.allowedUserId) {
    heartbeat.startHeartbeat(bot, config.allowedUserId);
} else {
    console.warn("ALLOWED_USER_ID is not set. Heartbeat and Whitelist will not function correctly.");
}

console.log("Agent Clow bot is starting...");

// Middleware to check whitelist
const isAllowedUser = (msg) => {
    return msg.from.id === config.allowedUserId;
};

// Helper: Download file from Telegram
const downloadFile = async (fileId, extension = 'ogg') => {
    try {
        const fileLink = await bot.getFileLink(fileId);
        const response = await axios({
            method: 'GET',
            url: fileLink,
            responseType: 'stream'
        });

        const tempFilePath = path.join(__dirname, `input_${Date.now()}.${extension}`);
        const writer = fs.createWriteStream(tempFilePath);

        response.data.pipe(writer);

        return new Promise((resolve, reject) => {
            writer.on('finish', () => resolve(tempFilePath));
            writer.on('error', reject);
        });

    } catch (error) {
        console.error("Error downloading file:", error);
        throw error;
    }
};

// Main message handler
bot.on('message', async (msg) => {
    const chatId = msg.chat.id;

    // Security: Only process messages from the allowed user
    if (!isAllowedUser(msg)) {
        console.log(`Unauthorized access attempt from User ID: ${msg.from.id}`);
        // Optionally, send a generic rejection or do nothing
        // bot.sendMessage(chatId, "I'm sorry, I am a private bot.");
        return;
    }

    let userText = "";
    bot.sendChatAction(chatId, 'typing');

    try {
        let uploadedFile = null;

        // Handle File and Photo Messages
        if (msg.photo || msg.document) {
            bot.sendMessage(chatId, "Dosyanızı aldım, inceliyorum...");
            const fileId = msg.photo ? msg.photo[msg.photo.length - 1].file_id : msg.document.file_id;
            // Get original extension if possible or default to jpg
            let ext = 'jpg';
            if (msg.document && msg.document.file_name) {
                const parts = msg.document.file_name.split('.');
                if (parts.length > 1) ext = parts.pop();
            }
            const filePath = await downloadFile(fileId, ext);

            // Upload to Google Gemini File API
            uploadedFile = await ai.files.upload({ file: filePath });
            fs.unlinkSync(filePath); // Cleanup downloaded file

            userText = msg.caption || "Eklediğim bu dosyayı inceler misin?";
            console.log("File uploaded to Gemini:", uploadedFile.uri);
        }
        // Handle Voice Messages
        else if (msg.voice) {
            bot.sendMessage(chatId, "Sesli mesajınızı algıladım, dinliyorum...");
            const audioPath = await downloadFile(msg.voice.file_id, 'ogg');
            userText = await voice.transcribeAudio(audioPath);
            fs.unlinkSync(audioPath); // Cleanup downloaded file
            console.log("Transcribed Text:", userText);
        } else if (msg.text) {
            // Handle Text Messages
            if (msg.text === '/start') {
                return bot.sendMessage(chatId, "Merhaba patron! Ben Agent Clow. Sistemlerim çevrimiçi, senin için ne yapabilirim?");
            }
            if (msg.text === '/clear') {
                memory.clearHistory();
                return bot.sendMessage(chatId, "Hafıza sıfırlandı. Yeni bir başlangıç!");
            }
            if (msg.text.startsWith('/kaydet')) {
                const noteText = msg.text.replace('/kaydet', '').trim();
                if (noteText) {
                    memory.addNote(noteText);
                    return bot.sendMessage(chatId, "Notunuz kalıcı hafızama kaydedildi.");
                } else {
                    return bot.sendMessage(chatId, "Kaydetmek için '/kaydet notunuzu yazın' şeklinde kullanın.");
                }
            }
            userText = msg.text;
        } else {
            return bot.sendMessage(chatId, "Şu an sadece metin, sesli mesaj, resim ve belgeleri anlayabiliyorum.");
        }

        if (!userText) return;

        // Save User Message to Memory
        memory.addMessage('user', userText);

        // Retrieve History for Context (default 20 as requested in memory.js, or passing 20 here)
        const history = memory.getHistory(20);

        // Format history for Gemini (converting role mapping if necessary. Gemini uses 'user' and 'model')
        const contents = history.map(item => ({
            role: item.role === 'ai' ? 'model' : 'user',
            parts: [{ text: item.content }]
        }));

        // If there's an uploaded file, attach it to the LAST user message (the one we just added)
        if (uploadedFile && contents.length > 0) {
            contents[contents.length - 1].parts.unshift({
                fileData: { fileUri: uploadedFile.uri, mimeType: uploadedFile.mimeType }
            });
        }

        // Read the system prompt to define bot's personality
        const soulPath = path.join(__dirname, 'soul.md');
        let systemInstruction = "Sen kişisel bir asistansın.";
        try {
            systemInstruction = fs.readFileSync(soulPath, 'utf8');
        } catch (err) {
            console.error("Could not read soul.md, using default prompt.", err);
        }

        // Append Persistent Notes
        const persistentNotes = memory.getNotes();
        if (persistentNotes) {
            systemInstruction += "\\n\\n## Çağatay'ın Kalıcı Notları:\\n- " + persistentNotes;
        }

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: contents,
            config: {
                systemInstruction: systemInstruction
            }
        });

        const botReplyText = response.text;
        memory.addMessage('ai', botReplyText); // Save AI reply to memory

        bot.sendMessage(chatId, botReplyText);

        // If the user sent a voice message, optionally reply with voice
        // (You can comment this out if you only want text replies even for voice inputs)
        if (msg.voice) {
            bot.sendMessage(chatId, "Sesli yanıt hazırlanıyor...");
            bot.sendChatAction(chatId, 'record_voice');
            try {
                const audioReplyPath = await voice.generateSpeech(botReplyText);
                await bot.sendVoice(chatId, fs.createReadStream(audioReplyPath));
                fs.unlinkSync(audioReplyPath); // Cleanup generated file
            } catch (err) {
                bot.sendMessage(chatId, "Sesli yanıt oluşturulurken bir sorun oluştu.");
            }
        }

    } catch (error) {
        console.error("Error processing message:", error);
        bot.sendMessage(chatId, "Üzgünüm, işlerken bir hata oluştu: " + error.message);
    }
});
