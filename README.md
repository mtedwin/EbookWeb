# Ebook Reader - Mobile Web Application

A fully-featured, mobile-optimized ebook reader for smartphones and tablets with responsive text reflow, font controls, reading modes, bookmarking, and automatic position memory.

## Features

### Core Reading Features
- **Font Size Control**: Easily increase or decrease font size (12px - 28px) with A+ and A- buttons
- **Text Reflow**: Automatic text wrapping and responsive layout - no horizontal scrolling required
- **Reading Mode Selection**: 
  - Portrait Mode: Fixed portrait layout
  - Landscape Mode: Fixed landscape layout  
  - Auto Mode: Adapts to device orientation automatically

### Bookmarking System
- Add bookmarks at any reading position
- View all bookmarks in a convenient side panel
- Jump directly to any bookmarked position
- Remove unwanted bookmarks

### Position Memory & Auto-Save
- Automatically saves reading position every 5 seconds
- Remembers your last location, font size, and reading mode
- Auto-scrolls to your last position when reopening
- Data persists across browser refreshes

## How to Use

### 1. Opening the Reader
Open `index.html` in your web browser. The reader loads sample content automatically.

### 2. Using Font Controls
- Tap **A-** to decrease font size
- Tap **A+** to increase font size
- Current font size displays between the buttons

### 3. Reading Modes
- **⬆️ Portrait**: Lock to portrait mode
- **⬌ Landscape**: Lock to landscape mode
- **🔄 Auto**: Automatically adjusts to device orientation

Works even if device auto-rotate is disabled!

### 4. Bookmarking
- Tap **🔖** to add a bookmark at current position
- Tap **📑** to open bookmarks panel
- Click bookmark to jump to that location

### 5. Position Tracking
- Status bar shows your current reading position as percentage
- Position is automatically saved periodically

## Technical Details

- **HTML5**, **CSS3**, **JavaScript (ES6+)**
- **localStorage** for data persistence
- No external dependencies
- Mobile and desktop compatible
- Works offline

## Customization

### Add Your Own Content
Replace content in `content/sample.html` with your own HTML content.

### Adjust Font Size Range
In `js/app.js`, modify:
```javascript
this.minFontSize = 12;
this.maxFontSize = 28;
```

## Browser Support
- Chrome/Edge
- Firefox
- Safari
- Any modern mobile browser

---

**Happy Reading!** 📚
