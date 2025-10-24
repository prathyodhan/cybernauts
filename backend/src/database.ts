import sqlite3 from 'sqlite3';

const db = new sqlite3.Database('./database.db', (err) => {
  if (err) {
    console.error('Error opening database', err.message);
  } else {
    console.log('Connected to the SQLite database.');
    createTable();
  }
});

const createTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      age INTEGER NOT NULL,
      hobbies TEXT NOT NULL,
      friends TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      popularityScore REAL NOT NULL
    );
  `, (err) => {
    if (err) {
      console.error('Error creating table', err.message);
    }
  });
};

export default db;