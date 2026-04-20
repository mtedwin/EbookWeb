# Ebook Reader Project - Setup Guide

## Project Overview
Mobile-friendly web ebook reader with responsive text reflow, font controls, reading mode switching, and auto-bookmark functionality.

## Tech Stack
- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **Storage**: localStorage for bookmarks and reading position
- **Target**: Mobile browsers (smartphones, tablets)

## Key Features
- Font size increase/decrease (12px - 28px)
- Horizontal/Vertical reading mode toggle (works without device auto-rotate)
- Text reflow (fully responsive)
- Auto bookmark with position memory
- Auto-scroll to last reading position on page load
- Persist reading state across refreshes

## Project Structure
```
.
├── index.html           (Main reader interface)
├── css/
│   └── styles.css       (Responsive styling)
├── js/
│   └── app.js          (Reader logic, bookmarks, storage)
├── content/
│   └── sample.html     (Sample ebook content)
└── README.md           (User documentation)
```

## Getting Started

1. **Open in Browser**: Open `index.html` in any modern web browser
2. **Load Sample Content**: The reader automatically loads sample.html
3. **Customize Font**: Use A+ and A- buttons to adjust text size
4. **Choose Reading Mode**: Select portrait, landscape, or auto mode
5. **Add Bookmarks**: Tap the bookmark button to save your position
6. **Auto-Save**: Your progress is automatically saved to localStorage

## Development Guidelines
- Mobile-first responsive design
- No external dependencies (vanilla JS)
- localStorage for data persistence
- Cross-browser compatible
- Touch-friendly UI controls

## Adding Custom Content

Replace the content in `content/sample.html` with your own HTML:

```html
<h1>Your Book Title</h1>
<p>Your content here...</p>
```

## Troubleshooting

- **Content not loading**: Ensure `content/sample.html` exists
- **Bookmarks not saving**: Check if localStorage is enabled
- **Position not remembered**: Clear browser cache and try again

## Browser Support
- Chrome/Edge (mobile and desktop)
- Firefox (mobile and desktop)
- Safari (iOS and macOS)
- Any modern mobile browser
