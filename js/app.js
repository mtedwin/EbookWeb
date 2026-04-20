class EbookReader {
  constructor() {
    this.currentFontSize = 16;
    this.minFontSize = 12;
    this.maxFontSize = 28;
    this.readingMode = "auto";
    this.bookmarks = [];
    this.activeBook = null;
    this.readyToSave = false;
    // Do NOT call init() here — called externally after DOMContentLoaded
  }

  async init() {
    try {
      this.setupEventListeners();
    } catch (e) {
      console.error("setupEventListeners error:", e);
    }
    this.applyReadingMode();
    // Try to restore last book from server
    const restored = await this.restoreServerReadingState();
    // If nothing was restored, load sample.html
    if (!restored) {
      this.loadContent();
    }
    this.setupAutoSave();
  }

  setupEventListeners() {
    const decBtn = document.getElementById("decreaseFont");
    if (decBtn) decBtn.addEventListener("click", () => this.decreaseFont());
    const incBtn = document.getElementById("increaseFont");
    if (incBtn) incBtn.addEventListener("click", () => this.increaseFont());
    const portraitBtn = document.getElementById("portraitBtn");
    if (portraitBtn)
      portraitBtn.addEventListener("click", () =>
        this.setReadingMode("portrait"),
      );
    const landscapeBtn = document.getElementById("landscapeBtn");
    if (landscapeBtn)
      landscapeBtn.addEventListener("click", () =>
        this.setReadingMode("landscape"),
      );
    const autoBtn = document.getElementById("autoBtn");
    if (autoBtn)
      autoBtn.addEventListener("click", () => this.setReadingMode("auto"));
    const openEpubBtn = document.getElementById("openEpubBtn");
    const epubInput = document.getElementById("epubInput");
    if (openEpubBtn && epubInput) {
      openEpubBtn.addEventListener("click", () => epubInput.click());
      epubInput.addEventListener("change", (e) => {
        if (e.target.files[0]) this.loadEpub(e.target.files[0]);
      });
    }
    // Upload button — AJAX upload, no page navigation
    const uploadBtn = document.getElementById("uploadEpubBtn");
    const epubFileInput = document.getElementById("epubFileInput");
    if (uploadBtn && epubFileInput) {
      uploadBtn.addEventListener("click", () => epubFileInput.click());
      epubFileInput.addEventListener("change", async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const formData = new FormData();
        formData.append("epubFile", file);
        uploadBtn.textContent = "Uploading…";
        uploadBtn.disabled = true;
        try {
          const res = await fetch("/upload", {
            method: "POST",
            body: formData,
          });
          const data = await res.json();
          if (data.ok) {
            uploadBtn.textContent = "Uploaded!";
            setTimeout(() => {
              uploadBtn.textContent = "⬆️ Upload";
              uploadBtn.disabled = false;
            }, 2000);
          } else {
            throw new Error(data.error || "Upload failed");
          }
        } catch (err) {
          uploadBtn.textContent = "⬆️ Upload";
          uploadBtn.disabled = false;
          alert("Upload failed: " + err.message);
        }
        epubFileInput.value = "";
      });
    }
    const libraryBtn = document.getElementById("libraryBtn");
    if (libraryBtn)
      libraryBtn.addEventListener("click", () => this.toggleLibrary());
    const readerContainer = document.getElementById("readerContainer");
    if (readerContainer)
      readerContainer.addEventListener("scroll", () =>
        this.updatePositionInfo(),
      );

    window.addEventListener("orientationchange", () => {
      const anchor = this.getTextAnchor();
      this.applyReadingMode();
      // iOS Safari resets scrollTop after orientation settles — wait longer than rAF
      setTimeout(() => {
        if (anchor) this.scrollToTextAnchor(anchor);
        this.updatePositionInfo();
      }, 350);
    });

    // Landscape swipe: body is rotated 90°, so translate horizontal touch → vertical scroll
    // Includes momentum/inertia after finger lift
    let _touchLastX = 0;
    let _touchVelocity = 0;
    let _momentumRAF = null;
    if (readerContainer) {
      readerContainer.addEventListener(
        "touchstart",
        (e) => {
          _touchLastX = e.touches[0].clientX;
          _touchVelocity = 0;
          if (_momentumRAF) {
            cancelAnimationFrame(_momentumRAF);
            _momentumRAF = null;
          }
        },
        { passive: true },
      );

      readerContainer.addEventListener(
        "touchmove",
        (e) => {
          if (!document.body.classList.contains("force-landscape")) return;
          const dx = e.touches[0].clientX - _touchLastX;
          _touchVelocity = dx;
          _touchLastX = e.touches[0].clientX;
          e.preventDefault();
          readerContainer.scrollTop += dx;
        },
        { passive: false },
      );

      readerContainer.addEventListener(
        "touchend",
        () => {
          if (!document.body.classList.contains("force-landscape")) return;
          let velocity = _touchVelocity;
          const decay = 0.92;
          const step = () => {
            if (Math.abs(velocity) < 0.5) return;
            readerContainer.scrollTop += velocity;
            velocity *= decay;
            _momentumRAF = requestAnimationFrame(step);
          };
          _momentumRAF = requestAnimationFrame(step);
        },
        { passive: true },
      );
    }
  }

  async loadContent() {
    try {
      const response = await fetch("content/sample.html");
      const html = await response.text();
      document.getElementById("content").innerHTML = html;
    } catch (error) {
      console.error("Error loading content:", error);
      document.getElementById("content").innerHTML =
        "<p>Error loading content</p>";
    }
  }

  decreaseFont() {
    if (this.currentFontSize > this.minFontSize) {
      this.currentFontSize -= 2;
      this.applyFontSize();
    }
  }

  increaseFont() {
    if (this.currentFontSize < this.maxFontSize) {
      this.currentFontSize += 2;
      this.applyFontSize();
    }
  }

  applyFontSize() {
    const anchor = this.getTextAnchor();
    const wasReady = this.readyToSave;
    this.readyToSave = false;
    const content = document.getElementById("content");
    content.style.fontSize = this.currentFontSize + "px";
    document.getElementById("fontDisplay").textContent =
      this.currentFontSize + "px";
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (anchor) this.scrollToTextAnchor(anchor);
        this.updatePositionInfo();
        setTimeout(() => {
          this.readyToSave = wasReady;
        }, 600);
      });
    });
  }

  setReadingMode(mode) {
    // Capture where we are before the layout reflows
    const anchor = this.getTextAnchor();
    // Block autosave: when the CSS class changes, scrollTop resets to 0 which fires
    // scroll events — we must not save that transient position as the reading state.
    const wasReady = this.readyToSave;
    this.readyToSave = false;
    this.readingMode = mode;
    this.updateModeButtons();
    this.applyReadingMode();
    // After CSS class change the page reflows; restore position via text anchor.
    // Reading offsetTop forces a synchronous layout flush, so two rAF passes are
    // sufficient to guarantee the new layout geometry is available.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (anchor) this.scrollToTextAnchor(anchor);
        this.updatePositionInfo();
        // Re-enable autosave after a short grace period so any residual
        // scroll events from the transition are ignored.
        setTimeout(() => {
          this.readyToSave = wasReady;
        }, 600);
      });
    });
  }

  updateModeButtons() {
    document.getElementById("portraitBtn").classList.remove("active");
    document.getElementById("landscapeBtn").classList.remove("active");
    document.getElementById("autoBtn").classList.remove("active");

    if (this.readingMode === "portrait") {
      document.getElementById("portraitBtn").classList.add("active");
    } else if (this.readingMode === "landscape") {
      document.getElementById("landscapeBtn").classList.add("active");
    } else {
      document.getElementById("autoBtn").classList.add("active");
    }
  }

  applyReadingMode() {
    const body = document.body;
    body.classList.remove("force-portrait", "force-landscape");

    if (this.readingMode === "portrait") {
      body.classList.add("force-portrait");
    } else if (this.readingMode === "landscape") {
      body.classList.add("force-landscape");
    }
  }

  updatePositionInfo() {
    const readerContainer = document.getElementById("readerContainer");
    const scrollTop = readerContainer.scrollTop;
    const totalScrollHeight =
      readerContainer.scrollHeight - readerContainer.clientHeight;
    const progress =
      totalScrollHeight > 0 ? (scrollTop / totalScrollHeight) * 100 : 0;

    document.getElementById("positionInfo").textContent =
      `Position: ${Math.round(progress)}%`;
  }

  setupAutoSave() {
    // Only save when user actively scrolls (debounced 800ms)
    // Never save during restore (readyToSave flag)
    let saveDebounce = null;
    const readerContainer = document.getElementById("readerContainer");
    if (readerContainer) {
      readerContainer.addEventListener("scroll", () => {
        if (!this.readyToSave) return;
        clearTimeout(saveDebounce);
        saveDebounce = setTimeout(() => this.saveServerReadingState(), 800);
      });
    }
  }

  // ── SERVER-SYNCED READING STATE (text-anchor based) ─────────────────

  // Get the first visible paragraph's text as an anchor (first 80 non-space chars)
  // Uses offsetTop instead of getBoundingClientRect so it works in rotated landscape mode
  _getOffsetTopInContainer(el, container) {
    // readerContainer has no CSS position, so it never appears in the offsetParent chain.
    // Compute absolute positions for both el and container, then subtract so the result
    // is the element's offset within the container's scrollable content area.
    function absTop(node) {
      let top = 0;
      while (node) {
        top += node.offsetTop;
        node = node.offsetParent;
      }
      return top;
    }
    return absTop(el) - absTop(container);
  }

  getTextAnchor() {
    const readerContainer = document.getElementById("readerContainer");
    const content = document.getElementById("content");
    if (!content) return "";
    const els = content.querySelectorAll("p, h1, h2, h3, h4, h5, h6, span");
    const scrollTop = readerContainer.scrollTop;
    for (let i = 0; i < els.length; i++) {
      const offsetTop = this._getOffsetTopInContainer(els[i], readerContainer);
      if (offsetTop + els[i].offsetHeight > scrollTop + 4) {
        const text = els[i].textContent.replace(/\s+/g, " ").trim();
        if (text.length > 10) return text.substring(0, 80);
      }
    }
    return "";
  }

  // Scroll to the element whose text starts with the saved anchor
  scrollToTextAnchor(anchor) {
    if (!anchor) return false;
    const readerContainer = document.getElementById("readerContainer");
    const content = document.getElementById("content");
    if (!content) return false;
    const els = content.querySelectorAll("p, h1, h2, h3, h4, h5, h6, span");
    const normalized = anchor.replace(/\s+/g, " ").trim();
    for (let i = 0; i < els.length; i++) {
      const text = els[i].textContent.replace(/\s+/g, " ").trim();
      if (text.startsWith(normalized.substring(0, 40))) {
        readerContainer.scrollTop = this._getOffsetTopInContainer(
          els[i],
          readerContainer,
        );
        return true;
      }
    }
    return false;
  }

  async saveServerReadingState() {
    if (!this.activeBook) return;
    const anchor = this.getTextAnchor();
    // Load existing full state first to preserve other books
    let fullState = await this.loadServerReadingState(true);
    if (!fullState || typeof fullState.books !== "object") {
      fullState = { activeBook: "", books: {} };
    }
    fullState.activeBook = this.activeBook;
    fullState.books[this.activeBook] = {
      textAnchor: anchor,
      timestamp: Date.now(),
    };
    try {
      await fetch("/reading-state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fullState),
      });
    } catch (e) {
      /* ignore */
    }
  }

  // raw=true returns the full multi-book state; raw=false (default) returns active book's state
  async loadServerReadingState(raw) {
    try {
      const res = await fetch("/reading-state");
      if (!res.ok) return null;
      const data = await res.json();
      if (raw) return data;
      // New multi-book format
      if (data.activeBook && data.books) {
        const bookState = data.books[data.activeBook];
        if (bookState)
          return { book: data.activeBook, textAnchor: bookState.textAnchor };
      }
      // Legacy single-book format
      if (data.book) return data;
      return null;
    } catch (e) {
      return null;
    }
  }

  async restoreServerReadingState() {
    const state = await this.loadServerReadingState();
    if (state && state.book) {
      const url = `uploads/${state.book}`;
      try {
        const head = await fetch(url, { method: "HEAD" });
        if (head.ok) {
          await this.loadEpubFromUrl(url, state.book, state.textAnchor || "");
          return true;
        } else {
          throw new Error("Not found");
        }
      } catch (e) {
        alert("Please upload your last reading book: " + state.book);
      }
    }
    return false;
  }

  // ── EPUB SUPPORT ─────────────────────────────────────────────────────────

  async loadEpub(file) {
    const contentEl = document.getElementById("content");
    contentEl.innerHTML = '<p style="padding:20px">Loading EPUB…</p>';
    // Set activeBook when loading EPUB
    this.activeBook = file.name;
    try {
      const zip = await JSZip.loadAsync(file);
      const parser = new DOMParser();

      // 1. Find OPF path from META-INF/container.xml
      const containerXml = await zip
        .file("META-INF/container.xml")
        .async("text");
      const containerDoc = parser.parseFromString(
        containerXml,
        "application/xml",
      );
      const opfPath = containerDoc
        .querySelector("rootfile")
        .getAttribute("full-path");
      const opfDir = opfPath.includes("/")
        ? opfPath.substring(0, opfPath.lastIndexOf("/") + 1)
        : "";

      // 2. Parse OPF manifest + spine
      const opfText = await zip.file(opfPath).async("text");
      const opfDoc = parser.parseFromString(opfText, "application/xml");

      const manifest = {};
      opfDoc.querySelectorAll("manifest item").forEach((item) => {
        manifest[item.getAttribute("id")] = {
          href: opfDir + decodeURIComponent(item.getAttribute("href")),
          mediaType: item.getAttribute("media-type"),
        };
      });

      // 3. Pre-load images as data URLs
      const imageCache = {};
      for (const item of Object.values(manifest)) {
        if (item.mediaType && item.mediaType.startsWith("image/")) {
          const imgFile = zip.file(item.href);
          if (imgFile) {
            const b64 = await imgFile.async("base64");
            imageCache[item.href] = `data:${item.mediaType};base64,${b64}`;
          }
        }
      }

      // 4. Walk spine and collect HTML
      const spineIds = Array.from(opfDoc.querySelectorAll("spine itemref")).map(
        (ref) => ref.getAttribute("idref"),
      );

      // CSS reset and forced font for cross-browser consistency
      const resetCSS = `<style>
                .epub-chapter, .epub-chapter * {
                    font-family: 'Georgia', 'Garamond', serif !important;
                    font-size: inherit !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    box-sizing: border-box !important;
                    line-height: 1.8 !important;
                    color: #222 !important;
                    background: transparent !important;
                }
                .epub-chapter img { display: block; max-width: 100%; height: auto; margin: 10px auto; }
                .epub-chapter h1, .epub-chapter h2, .epub-chapter h3, .epub-chapter h4, .epub-chapter h5, .epub-chapter h6 {
                    font-weight: bold !important;
                    margin: 1em 0 0.5em 0 !important;
                }
                .epub-chapter p { margin: 0.7em 0 !important; text-align: justify !important; }
            </style>`;

      let combinedHtml = resetCSS;
      for (const idref of spineIds) {
        if (!manifest[idref]) continue;
        const itemHref = manifest[idref].href;
        const f = zip.file(itemHref);
        if (!f) continue;

        const text = await f.async("text");
        const doc = parser.parseFromString(text, "text/html");

        // Resolve images
        doc.querySelectorAll("img[src]").forEach((img) => {
          const resolved = this.resolveEpubPath(
            itemHref,
            img.getAttribute("src"),
          );
          if (imageCache[resolved]) img.src = imageCache[resolved];
        });

        // Remove epub scripts/stylesheets (reader uses its own styles)
        doc
          .querySelectorAll('script, link[rel="stylesheet"]')
          .forEach((el) => el.remove());

        // Wrap bare text nodes so they are queryable as anchors
        const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
        const textNodes = [];
        let currentNode;
        while ((currentNode = walker.nextNode())) {
          const parent = currentNode.parentNode;
          const txt = currentNode.textContent.replace(/\s+/g, " ").trim();
          if (!parent) continue;
          if (txt.length <= 10) continue;
          if (parent.closest("script, style")) continue;
          textNodes.push(currentNode);
        }
        textNodes.forEach((node) => {
          const span = doc.createElement("span");
          span.textContent = node.textContent;
          node.parentNode.replaceChild(span, node);
        });

        combinedHtml += `<div class="epub-chapter">${doc.body.innerHTML}</div>`;
      }

      contentEl.innerHTML =
        combinedHtml || "<p>No readable content found in this EPUB.</p>";

      // Set title
      const titleEl =
        opfDoc.querySelector("title") ||
        opfDoc.querySelector("dc\\:title") ||
        opfDoc.querySelector("[*|title]");
      if (titleEl)
        document.title = titleEl.textContent.trim() + " — Ebook Reader";
      else document.title = file.name.replace(".epub", "") + " — Ebook Reader";

      document.getElementById("readerContainer").scrollTop = 0;
      this.updatePositionInfo();
      // If loaded manually by user (not from restore), allow saving immediately
      if (!this._restoringFromServer) this.readyToSave = true;
    } catch (err) {
      console.error("EPUB load error:", err);
      contentEl.innerHTML = `<p style="padding:20px;color:red">Failed to load EPUB: ${err.message}</p>`;
    }
  }

  resolveEpubPath(basePath, relativePath) {
    if (relativePath.startsWith("data:") || relativePath.startsWith("http"))
      return relativePath;
    const baseDir = basePath.includes("/")
      ? basePath.substring(0, basePath.lastIndexOf("/") + 1)
      : "";
    const parts = (baseDir + relativePath).split("/");
    const resolved = [];
    for (const part of parts) {
      if (part === "..") resolved.pop();
      else if (part && part !== ".") resolved.push(part);
    }
    return resolved.join("/");
  }

  // Load EPUB from a URL and restore by text anchor
  async loadEpubFromUrl(url, bookName, textAnchor) {
    this.readyToSave = false;
    this._restoringFromServer = true;
    const contentEl = document.getElementById("content");
    contentEl.innerHTML = '<p style="padding:20px">Loading EPUB…</p>';
    this.activeBook = bookName;
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error("EPUB not found on server");
      const blob = await response.blob();
      const file = new File([blob], bookName, { type: "application/epub+zip" });
      await this.loadEpub(file);
      // Wait for all images so layout is stable
      const readerContainer = document.getElementById("readerContainer");
      const images = Array.from(readerContainer.querySelectorAll("img"));
      await Promise.all(
        images.map((img) => {
          if (img.complete) return Promise.resolve();
          return new Promise((res) => {
            img.onload = img.onerror = res;
          });
        }),
      );
      // Scroll to the saved text anchor
      if (textAnchor) this.scrollToTextAnchor(textAnchor);
      this.updatePositionInfo();
      setTimeout(() => {
        this._restoringFromServer = false;
        this.readyToSave = true;
      }, 1500);
    } catch (err) {
      contentEl.innerHTML = `<p style="padding:20px;color:red">Failed to load EPUB from server: ${err.message}</p>`;
    }
  }

  // ── LIBRARY ──────────────────────────────────────────────────────────────

  async toggleLibrary() {
    const panel = document.getElementById("libraryPanel");
    if (!panel) return;
    if (panel.style.display === "none" || !panel.style.display) {
      await this.renderLibrary();
      panel.style.display = "block";
    } else {
      panel.style.display = "none";
    }
  }

  async renderLibrary() {
    const booksList = document.getElementById("booksList");
    if (!booksList) return;
    booksList.innerHTML = '<div style="padding:10px">Loading...</div>';
    try {
      const res = await fetch("/books");
      const books = await res.json();
      if (!books.length) {
        booksList.innerHTML =
          '<div style="padding:10px">No books uploaded</div>';
        return;
      }
      booksList.innerHTML = books
        .map(
          (name) => `
      <div class="book-item">
        <span class="book-name" onclick="reader.openBookFromLibrary('${name}')">${name.replace(/^\d+-/, "")}</span>
        <button class="book-delete-btn" onclick="reader.deleteBook('${name}')">Delete</button>
      </div>
    `,
        )
        .join("");
    } catch (e) {
      booksList.innerHTML =
        '<div style="padding:10px;color:red">Failed to load books</div>';
    }
  }

  async openBookFromLibrary(filename) {
    const panel = document.getElementById("libraryPanel");
    if (panel) {
      panel.style.display = "none";
    }
    this.activeBook = filename;
    // Save activeBook change immediately before loading
    let fullState = await this.loadServerReadingState(true);
    if (!fullState || typeof fullState.books !== "object") {
      fullState = { activeBook: "", books: {} };
    }
    fullState.activeBook = filename;
    await fetch("/reading-state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fullState),
    }).catch(() => {});
    // Restore last position for this book if available, else start from top
    const bookState = fullState.books[filename];
    await this.loadEpubFromUrl(
      `uploads/${filename}`,
      filename,
      bookState ? bookState.textAnchor : "",
    );
  }

  async deleteBook(filename) {
    if (
      !confirm(
        `Delete "${filename.replace(/^\d+-/, "")}"? This cannot be undone.`,
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/delete-book/${encodeURIComponent(filename)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");

      // If deleted book is currently active, clear it and load sample content
      if (this.activeBook === filename) {
        this.activeBook = null;
        // Remove from reading state on server
        let fullState = await this.loadServerReadingState(true);
        if (fullState && fullState.books) {
          delete fullState.books[filename];
          if (fullState.activeBook === filename) {
            fullState.activeBook = "";
          }
          await fetch("/reading-state", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(fullState),
          }).catch(() => {});
        }
        this.loadContent(); // Load sample.html
      }

      // Refresh library list
      await this.renderLibrary();
      alert("Book deleted successfully");
    } catch (err) {
      alert("Failed to delete book: " + err.message);
    }
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  window.reader = new EbookReader();
  await window.reader.init();
});
