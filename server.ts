import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";

const app = express();
const PORT = 3000;

// Increase payload limit for backup of processed images
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Path for storing database
const DB_PATH = path.join(process.cwd(), "backups_db.json");

// Helper to load/save mock database on server container
function loadDb() {
  if (!fs.existsSync(DB_PATH)) {
    const initialData = {
      users: {} as Record<string, string>, // username -> password
      backups: {} as Record<string, Array<{
        id: string;
        fileName: string;
        fileSize: number;
        format: string;
        timestamp: string;
        dataUrl: string;
      }>>,
      autoBackups: {} as Record<string, boolean>
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initialData, null, 2));
    return initialData;
  }
  try {
    const content = fs.readFileSync(DB_PATH, "utf-8");
    return JSON.parse(content);
  } catch (e) {
    console.error("Error reading database", e);
    return { users: {}, backups: {}, autoBackups: {} };
  }
}

function saveDb(data: any) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error("Error writing database", e);
  }
}

// Ensure database file exists on startup
loadDb();

// ----------------------------------------------------
// API ROUTES
// ----------------------------------------------------

// Auth routes
app.post("/api/auth/register", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required" });
  }
  const db = loadDb();
  if (db.users[username]) {
    return res.status(400).json({ error: "Username already exists" });
  }
  db.users[username] = password;
  db.backups[username] = [];
  db.autoBackups[username] = true;
  saveDb(db);
  res.json({ success: true, username });
});

app.post("/api/auth/login", (req, res) => {
  const { username, password } = req.body;
  const db = loadDb();
  if (!db.users[username] || db.users[username] !== password) {
    return res.status(401).json({ error: "Invalid username or password" });
  }
  res.json({
    success: true,
    username,
    autoBackupEnabled: db.autoBackups[username] ?? true,
    backupsCount: (db.backups[username] || []).length
  });
});

// Backup management routes
app.get("/api/backup/list", (req, res) => {
  const username = req.query.username as string;
  if (!username) {
    return res.status(400).json({ error: "Username is required" });
  }
  const db = loadDb();
  const backups = db.backups[username] || [];
  // Return list without full heavy dataUrls for light load
  const list = backups.map((b: any) => ({
    id: b.id,
    fileName: b.fileName,
    fileSize: b.fileSize,
    format: b.format,
    timestamp: b.timestamp
  }));
  res.json({ backups: list, autoBackupEnabled: db.autoBackups[username] ?? true });
});

app.get("/api/backup/download/:id", (req, res) => {
  const { id } = req.params;
  const username = req.query.username as string;
  if (!username || !id) {
    return res.status(400).json({ error: "Username and backup ID are required" });
  }
  const db = loadDb();
  const backups = db.backups[username] || [];
  const backup = backups.find((b: any) => b.id === id);
  if (!backup) {
    return res.status(404).json({ error: "Backup file not found" });
  }
  res.json({ backup });
});

app.post("/api/backup/save", (req, res) => {
  const { username, backupItem } = req.body;
  if (!username || !backupItem) {
    return res.status(400).json({ error: "Username and backup data are required" });
  }
  const db = loadDb();
  if (!db.backups[username]) {
    db.backups[username] = [];
  }
  
  // Clean duplicate backup entries within the user's list
  db.backups[username] = db.backups[username].filter((item: any) => item.fileName !== backupItem.fileName);
  db.backups[username].unshift(backupItem); // Add to beginning
  
  // Cap at 30 cloud backups per user to prevent large container growth
  if (db.backups[username].length > 30) {
    db.backups[username].pop();
  }
  
  saveDb(db);
  res.json({ success: true, count: db.backups[username].length });
});

app.post("/api/backup/delete", (req, res) => {
  const { username, id } = req.body;
  if (!username || !id) {
    return res.status(400).json({ error: "Username and backup ID are required" });
  }
  const db = loadDb();
  if (db.backups[username]) {
    db.backups[username] = db.backups[username].filter((b: any) => b.id !== id);
    saveDb(db);
  }
  res.json({ success: true });
});

app.post("/api/backup/toggle-auto", (req, res) => {
  const { username, enabled } = req.body;
  if (!username) {
    return res.status(400).json({ error: "Username is required" });
  }
  const db = loadDb();
  db.autoBackups[username] = enabled;
  saveDb(db);
  res.json({ success: true, enabled });
});

// ----------------------------------------------------
// VITE DEV SERVER OR STATIC SERVING
// ----------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Media PDF Converter Backend] Running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
