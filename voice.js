const fs = require('fs');
const path = require('path');
const axios = require('axios');
const FormData = require('form-data');
const config = require('./config');

module.exports = {
    // Speech to Text (Whisper via Groq)
    transcribeAudio: async (audioFilePath) => {
        if (!config.groqApiKey) {
            throw new Error("GROQ_API_KEY is not configured.");
        }

        const form = new FormData();
        form.append('file', fs.createReadStream(audioFilePath));
        form.append('model', 'whisper-large-v3'); // Groq supported Whisper model

        try {
            const response = await axios.post('https://api.groq.com/openai/v1/audio/transcriptions', form, {
                headers: {
                    ...form.getHeaders(),
                    'Authorization': `Bearer ${config.groqApiKey}`,
                },
            });
            return response.data.text;
        } catch (error) {
            console.error("Error transcribing audio with Groq:", error.response ? error.response.data : error.message);
            throw error;
        }
    },

    // Text to Speech (11Labs)
    generateSpeech: async (text) => {
        if (!config.elevenlabsApiKey) {
            throw new Error("ELEVENLABS_API_KEY is not configured.");
        }

        // Default voice ID for 11Labs. You can change this ID based on your preference from ElevenLabs panel.
        const voiceId = "EXAVITQu4vr4xnSDxMaL"; // e.g., 'Rachel', 'Clyde' etc. You can find this in 11Labs voice library

        try {
            const response = await axios.post(
                `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
                {
                    text: text,
                    model_id: "eleven_multilingual_v2",
                    voice_settings: {
                        stability: 0.5,
                        similarity_boost: 0.75
                    }
                },
                {
                    headers: {
                        'Accept': 'audio/mpeg',
                        'xi-api-key': config.elevenlabsApiKey,
                        'Content-Type': 'application/json'
                    },
                    responseType: 'stream'
                }
            );

            const tempAudioFile = path.join(__dirname, `output_${Date.now()}.mp3`);
            const writer = fs.createWriteStream(tempAudioFile);

            response.data.pipe(writer);

            return new Promise((resolve, reject) => {
                writer.on('finish', () => resolve(tempAudioFile));
                writer.on('error', reject);
            });

        } catch (error) {
            console.error("Error generating speech with 11Labs:", error.response ? error.response.data : error.message);
            throw error;
        }
    }
};
