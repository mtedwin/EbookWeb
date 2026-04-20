// Simple Node.js Express server for EPUB uploads
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 5000;

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

// Serve static files (your ebook app)

app.use(express.static(__dirname));
app.use(express.json());

const stateFile = path.join(__dirname, 'reading-state.json');

// Load reading state
app.get('/reading-state', (req, res) => {
  if (!fs.existsSync(stateFile)) return res.json({});
  try {
    const data = fs.readFileSync(stateFile, 'utf8');
    res.json(JSON.parse(data));
  } catch (e) {
    res.status(500).json({ error: 'Failed to load state' });
  }
});

// Save reading state
app.post('/reading-state', (req, res) => {
  try {
    fs.writeFileSync(stateFile, JSON.stringify(req.body, null, 2));
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Failed to save state' });
  }
});

// Handle EPUB uploads — save with original filename, redirect back
app.post('/upload', upload.single('epubFile'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded.' });
  res.json({ ok: true, filename: req.file.filename });
});

// List uploaded books
app.get('/books', (req, res) => {
  try {
    const files = fs.readdirSync(uploadDir)
      .filter(f => f.toLowerCase().endsWith('.epub'));
    res.json(files);
  } catch (e) {
    res.status(500).json({ error: 'Failed to list books' });
  }
});

// Delete a book
app.delete('/delete-book/:filename', (req, res) => {
  try {
    const filename = decodeURIComponent(req.params.filename);
    const filepath = path.join(uploadDir, filename);
    
    // Security: ensure file is actually in uploadDir (prevent directory traversal)
    if (!path.resolve(filepath).startsWith(path.resolve(uploadDir))) {
      return res.status(400).json({ error: 'Invalid filename' });
    }
    
    if (!fs.existsSync(filepath)) {
      return res.status(404).json({ error: 'Book not found' });
    }
    
    fs.unlinkSync(filepath);
    res.json({ ok: true, deleted: filename });
  } catch (e) {
    res.status(500).json({ error: 'Failed to delete book' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Ebook server running at http://0.0.0.0:${PORT}`);
});