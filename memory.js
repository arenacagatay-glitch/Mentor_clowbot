const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'memory.db');
const db = new Database(dbPath, { verbose: console.log });

// Initialize database tables if they don't exist
db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  
  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    content TEXT NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

const insertMessage = db.prepare('INSERT INTO messages (role, content) VALUES (@role, @content)');
const selectHistory = db.prepare('SELECT role, content FROM (SELECT role, content, timestamp FROM messages ORDER BY timestamp DESC LIMIT @limit) ORDER BY timestamp ASC');

const insertNote = db.prepare('INSERT INTO notes (content) VALUES (@content)');
const selectNotes = db.prepare('SELECT content FROM notes ORDER BY timestamp ASC');

module.exports = {
    addMessage: (role, content) => {
        try {
            insertMessage.run({ role, content });
            return true;
        } catch (error) {
            console.error("Error adding message to memory:", error);
            return false;
        }
    },

    getHistory: (limit = 20) => {
        try {
            // Return recent history for context. Gemini expects "user" and "model" roles by default, handled later if needed.
            return selectHistory.all({ limit });
        } catch (error) {
            console.error("Error retrieving memory history:", error);
            return [];
        }
    },

    clearHistory: () => {
        try {
            db.exec('DELETE FROM messages');
            return true;
        } catch (err) {
            console.error("Error clearing memory history:", err);
            return false;
        }
    },

    addNote: (content) => {
        try {
            insertNote.run({ content });
            return true;
        } catch (error) {
            console.error("Error adding note to memory:", error);
            return false;
        }
    },

    getNotes: () => {
        try {
            const notes = selectNotes.all();
            return notes.map(n => n.content).join("\\n- ");
        } catch (error) {
            console.error("Error retrieving notes:", error);
            return "";
        }
    }
};
