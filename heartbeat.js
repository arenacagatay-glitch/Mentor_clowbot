const cron = require('node-cron');
const { GoogleGenAI } = require('@google/genai');
const config = require('./config');

const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });

module.exports = {
    startHeartbeat: (bot, allowedUserId) => {
        // Schedule task to run every day at 08:00 AM server time
        cron.schedule('0 8 * * *', async () => {
            console.log('Running daily heartbeat task...');

            try {
                const prompt = "Sen benim kişisel asistanım Agent Clow'sun. Bana kısaca enerjik bir günaydın mesajı yaz ve bugüne odaklanmam için kısa, motive edici bir cümle kur. Sadece mesajı ver.";

                const response = await ai.models.generateContent({
                    model: 'gemini-2.5-flash',
                    contents: prompt,
                });

                const dailyMessage = response.text;

                bot.sendMessage(allowedUserId, dailyMessage)
                    .catch(err => console.error("Error sending daily heartbeat:", err));

            } catch (error) {
                console.error("Error generating daily heartbeat message:", error);
            }
        });

        console.log("Heartbeat scheduled for 08:00 AM daily.");
    }
};
