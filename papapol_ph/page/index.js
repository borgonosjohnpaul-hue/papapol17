function pyToTagalog(py) {
  if (!py) return "";
  let s = String(py).toLowerCase()
    .replace(/[āáǎà]/g, "a").replace(/[ēéěè]/g, "e").replace(/[īíǐì]/g, "i")
    .replace(/[ōóǒò]/g, "o").replace(/[ūúǔùǖǘǚǜü]/g, "u");
  return s.split(/\s+/).map(w => {
    let t = w
      .replace(/^zh/, "dy").replace(/^ch/, "ts").replace(/^sh/, "sy")
      .replace(/^x/, "sy").replace(/^q/, "ts").replace(/^j/, "dy")
      .replace(/^c/, "ts").replace(/^z/, "dz")
      .replace(/ian\b/g, "yehn").replace(/iao\b/g, "yaw").replace(/uo\b/g, "wo")
      .replace(/ui\b/g, "wey").replace(/iu\b/g, "yow").replace(/ou\b/g, "ow")
      .replace(/ao\b/g, "aw").replace(/ai\b/g, "ay").replace(/ei\b/g, "ey")
      .replace(/e\b/g, "uh");
    return t;
  }).join(" ");
}

import { setPageBrightTime, resetPageBrightTime, pauseDropWristScreenOff, resetDropWristScreenOff } from "@zos/display";
import { launchApp } from "@zos/router";
import { createWidget, deleteWidget, widget, align, prop, text_style, createKeyboard, inputType, deleteKeyboard } from "@zos/ui";
import { onDigitalCrown, offDigitalCrown } from "@zos/interaction";
import { setScrollLock } from "@zos/page";
import { localStorage } from "@zos/storage";
import { CATEGORIES, searchWords, getSuggestions, translateSentenceOffline, convertNumberToZh } from "../shared/dictionary";

const STORAGE_KEY = "papapol17_saved_phrases_v1";
const MAX_SAVED = 500;

function loadSavedPhrases() {
try { const raw = localStorage.getItem(STORAGE_KEY); return raw ? JSON.parse(raw) : []; } catch (e) { return []; }
}
function savePhrasesToDisk(list) {
try {
  const pinned = list.filter((x) => x.pinned), unpinned = list.filter((x) => !x.pinned);
  const trimmed = [...pinned, ...unpinned.slice(0, Math.max(0, MAX_SAVED - pinned.length))];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  return trimmed;
} catch (e) { return list; }
}

Page({
state: { activeTab: "build", selectedCat: null, catPickerOpen: false, wordsQuery: "", buildText: "", liveInput: "", kbTarget: "build", kbVisible: false, kbMode: "abc", savedPhrases: [], liveStatus: "Ready", overlayItem: null, widgets: [] },
onInit() {
    
  this.state.savedPhrases = loadSavedPhrases();
    try { this.state.buildText = localStorage.getItem("papapol_build_text_v1") || ""; } catch (e) {}
  const app = getApp();
  if (app && app.globalData) {
    app.globalData.onMessageCallback = (msg) => {
      if (msg && msg.type === "TRANSLATE_RESULT") { this.state.liveBusy = false; if (this.liveTimer) { clearTimeout(this.liveTimer); this.liveTimer = null; }
        if (msg.ok) {
          const entry = { id: Date.now(), en: msg.en || this.state.liveInput, zh: msg.zh || "", py: msg.py || "", tl: "(Live)", pinned: false };
          this.state.savedPhrases = savePhrasesToDisk([entry, ...this.state.savedPhrases]);
          this.state.liveStatus = "Saved!"; this.state.overlayItem = entry; this.render();
        } else { this.state.liveStatus = "Offline"; this.runOfflineLiveFallback(); }
      }
    };
  }
},
build() {
    try { setScrollLock({ lock: true }); } catch (e) {}
    try {
      onDigitalCrown({
        callback: (key, degree) => {
          if (this._crownScroll) this._crownScroll(degree);
        }
      });
    } catch (e) {}
    try { setScrollLock({ lock: true }); } catch (e) {}
    try { onDigitalCrown((key, degree) => { if (this._crownScroll) this._crownScroll(degree); }); } catch (e) {}
    try { setPageBrightTime({ brightTime: 180000 }); pauseDropWristScreenOff({ duration: 180000 }); } catch (e) {} this.render(); },
clearWidgets() { for (let i = 0; i < this.state.widgets.length; i++) { try { deleteWidget(this.state.widgets[i]); } catch (e) {} } this.state.widgets = []; },
addW(type, props) { const w = createWidget(type, props); this.state.widgets.push(w); return w; },
render() {
    if (this._prevTimer) { clearInterval(this._prevTimer); this._prevTimer = null; }
    this._crownScroll = null;
    if (this._prevTimer) { clearInterval(this._prevTimer); this._prevTimer = null; }
  this.clearWidgets();
  this.addW(widget.FILL_RECT, { x: 0, y: 0, w: 480, h: 480, color: 0x000000 });
  if (this.state.overlayItem) { this.renderOverlay(this.state.overlayItem); return; }
  if (this.state.catPickerOpen) { this.renderCategoryPicker(); return; }
  this.addW(widget.TEXT, { x: 110, y: 18, w: 260, h: 28, color: 0x00e5ff, text_size: 22, align_h: align.CENTER_H, align_v: align.CENTER_V, text: "Papapol17" });
  [{ id: "build", label: "Build" }, { id: "words", label: "Words" }, { id: "live", label: "Live" }].forEach((t, idx) => {
    const isAct = this.state.activeTab === t.id;
    this.addW(widget.BUTTON, { x: 78 + idx * 110, y: 52, w: 102, h: 38, radius: 19, normal_color: isAct ? 0x00b8d4 : 0x1a1a1a, press_color: 0x00838f, color: isAct ? 0x000000 : 0xffffff, text_size: 20, text: t.label, click_func: () => { this.state.activeTab = t.id; this.state.kbVisible = false; this.render(); } });
  });
  if (this.state.activeTab === "words") this.renderWordsTab();
  else if (this.state.activeTab === "build") this.renderBuildTab();
  else this.renderLiveTab();
  if (this.state.kbVisible) this.renderKeyboard();
},
  renderWordsTab() {
    const q = (this.state.wordsQuery || "").trim();
    const selCat = this.state.selectedCat;
    const isGrid = !selCat && !q;

    if (isGrid) {
      this.addW(widget.BUTTON, {
        x: 54, y: 96, w: 372, h: 40, radius: 10,
        normal_color: 0x18181b, press_color: 0x27272a,
        color: 0x9ca3af, text_size: 18, text: "Search word...",
        click_func: () => { this.state.kbTarget = "words"; this.state.kbVisible = !this.state.kbVisible; this.state.cursorPos = (this.state.wordsQuery || "").length; this.render(); }
      });
      const cats = CATEGORIES.filter(c => c.id !== "all");
      const perPage = 8;
      const totalPages = Math.max(1, Math.ceil(cats.length / perPage));
      const page = Math.min(totalPages - 1, Math.max(0, this.state.catPage || 0));
      const slice = cats.slice(page * perPage, (page + 1) * perPage);
      slice.forEach((cat, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        this.addW(widget.BUTTON, {
          x: 54 + col * 190, y: 146 + row * 56, w: 182, h: 48, radius: 10,
          normal_color: 0x1e293b, press_color: 0x334155,
          color: 0xffffff, text_size: 17, text: cat.name,
          click_func: () => { this.state.selectedCat = cat.id; this.state.wordPage = 0; this.state.kbVisible = false; this.render(); }
        });
      });
      this.addW(widget.BUTTON, {
        x: 78, y: 378, w: 96, h: 42, radius: 10,
        normal_color: page > 0 ? 0x1e293b : 0x111827, press_color: 0x334155,
        color: page > 0 ? 0x38bdf8 : 0x4b5563, text_size: 17, text: "◀ Prev",
        click_func: () => { if (page > 0) { this.state.catPage = page - 1; this.render(); } }
      });
      this.addW(widget.TEXT, {
        x: 180, y: 386, w: 120, h: 30, color: 0x9ca3af, text_size: 17,
        align_h: align.CENTER_H, text: `${page + 1} / ${totalPages}`
      });
      this.addW(widget.BUTTON, {
        x: 306, y: 378, w: 96, h: 42, radius: 10,
        normal_color: page < totalPages - 1 ? 0x1e293b : 0x111827, press_color: 0x334155,
        color: page < totalPages - 1 ? 0x38bdf8 : 0x4b5563, text_size: 17, text: "Next ▶",
        click_func: () => { if (page < totalPages - 1) { this.state.catPage = page + 1; this.render(); } }
      });
      return;
    }

    const catObj = CATEGORIES.find(c => c.id === selCat);
    this.addW(widget.BUTTON, {
      x: 54, y: 96, w: 180, h: 40, radius: 10,
      normal_color: 0x1e293b, press_color: 0x334155,
      color: 0x38bdf8, text_size: 17, text: `◀ ${catObj ? catObj.name : "Categories"}`,
      click_func: () => { this.state.selectedCat = null; this.state.wordsQuery = ""; this.state.wordPage = 0; this.state.kbVisible = false; this.render(); }
    });
    this.addW(widget.BUTTON, {
      x: 242, y: 96, w: 184, h: 40, radius: 10,
      normal_color: 0x18181b, press_color: 0x27272a,
      color: q ? 0xffffff : 0x9ca3af, text_size: 17, text: q || "Search word...",
      click_func: () => { this.state.kbTarget = "words"; this.state.kbVisible = !this.state.kbVisible; this.state.cursorPos = (this.state.wordsQuery || "").length; this.render(); }
    });

    const allMatches = searchWords(q, selCat || "all", 2000);
    if (allMatches.length === 0) {
      this.addW(widget.TEXT, { x: 60, y: 210, w: 360, h: 40, color: 0x9ca3af, text_size: 20, align_h: align.CENTER_H, text: "No matching words found" });
      return;
    }
    const perPage = 4;
    const totalPages = Math.max(1, Math.ceil(allMatches.length / perPage));
    const page = Math.min(totalPages - 1, Math.max(0, this.state.wordPage || 0));
    const results = allMatches.slice(page * perPage, (page + 1) * perPage);
    results.forEach((item, idx) => {
      const y = 144 + idx * 56;
      this.addW(widget.BUTTON, {
        x: 52, y, w: 376, h: 50, radius: 10,
        normal_color: 0x121212, press_color: 0x262626,
        color: 0xffffff, text_size: 18,
        text: `${item.en} -> ${item.zh} (${item.tl})`,
        click_func: () => { this.state.overlayItem = item; this.render(); }
      });
    });
    this.addW(widget.BUTTON, {
      x: 78, y: 378, w: 96, h: 42, radius: 10,
      normal_color: page > 0 ? 0x1e293b : 0x111827, press_color: 0x334155,
      color: page > 0 ? 0x38bdf8 : 0x4b5563, text_size: 17, text: "◀ Prev",
      click_func: () => { if (page > 0) { this.state.wordPage = page - 1; this.render(); } }
    });
    this.addW(widget.TEXT, {
      x: 180, y: 386, w: 120, h: 30, color: 0x9ca3af, text_size: 17,
      align_h: align.CENTER_H, text: `${page + 1} / ${totalPages}`
    });
    this.addW(widget.BUTTON, {
      x: 306, y: 378, w: 96, h: 42, radius: 10,
      normal_color: page < totalPages - 1 ? 0x1e293b : 0x111827, press_color: 0x334155,
      color: page < totalPages - 1 ? 0x38bdf8 : 0x4b5563, text_size: 17, text: "Next ▶",
      click_func: () => { if (page < totalPages - 1) { this.state.wordPage = page + 1; this.render(); } }
    });
  },
  renderCategoryPicker() {
    this.addW(widget.TEXT, {
      x: 90, y: 26, w: 300, h: 32, color: 0x00e5ff,
      text_size: 22, align_h: align.CENTER_H, text: 'Select Category'
    })

    const list = CATEGORIES.slice(0, 12)
    list.forEach((cat, idx) => {
      const col = idx % 2
      const row = Math.floor(idx / 2)
      const isSel = this.state.selectedCat === cat.id
      this.addW(widget.BUTTON, {
        x: 54 + col * 190, y: 68 + row * 52, w: 182, h: 44, radius: 10,
        normal_color: isSel ? 0x00b8d4 : 0x1c1c1e, press_color: 0x333333,
        color: isSel ? 0x000000 : 0xffffff, text_size: 17, text: cat.name,
        click_func: () => {
          this.state.selectedCat = cat.id
          this.state.catPickerOpen = false
          this.render()
        }
      })
    })

    this.addW(widget.BUTTON, {
      x: 150, y: 396, w: 180, h: 44, radius: 22,
      normal_color: 0xdc2626, press_color: 0x991b1b,
      color: 0xffffff, text_size: 20, text: 'Close',
      click_func: () => {
        this.state.catPickerOpen = false
        this.render()
      }
    })
  },

    renderBuildTab() {
    const txt = this.state.buildText;
    if (this.state.kbVisible && this.state.kbTarget === "build") {
      this.addW(widget.FILL_RECT, { x: 46, y: 96, w: 388, h: 50, radius: 12, color: 0x18181b });
      const pos = this.getCursorPos();
      if (!txt) {
        this.addW(widget.TEXT, { x: 56, y: 104, w: 368, h: 34, color: 0xfacc15, text_size: 21, align_h: align.CENTER_H, text: "|" });
      } else {
        const tokens = [];
        let idx = 0;
        txt.split(/(\s+)/).forEach(part => {
          if (part.length > 0 && !/^\s+$/.test(part)) tokens.push({ word: part, start: idx, end: idx + part.length });
          idx += part.length;
        });
        let visTokens = tokens;
        while (visTokens.length > 1) {
          const totW = visTokens.reduce((acc, t) => acc + Math.min(140, Math.max(40, t.word.length * 13 + 14)) + 5, 0);
          if (54 + totW <= 392 || pos <= visTokens[0].end) break;
          visTokens = visTokens.slice(1);
        }
        const maxInputX = 392;
        let curX = 54;
        visTokens.forEach(tok => {
          const isBefore = pos <= tok.start && (tokens.indexOf(tok) === 0 || pos > tokens[tokens.indexOf(tok) - 1].end);
          const isInside = pos > tok.start && pos <= tok.end;
          let label = tok.word;
          if (isBefore) label = "|" + tok.word;
          else if (isInside) label = tok.word.slice(0, pos - tok.start) + "|" + tok.word.slice(pos - tok.start);
          const chipW = Math.min(140, Math.max(40, label.length * 13 + 14));
          if (curX + chipW <= 392) {
            this.addW(widget.BUTTON, { x: curX, y: 102, w: chipW, h: 38, radius: 8, normal_color: (isBefore || isInside) ? 0x1e3a8a : 0x27272a, press_color: 0x3b82f6, color: 0xffffff, text_size: 19, text: label, click_func: () => { this.state.cursorPos = tok.start; this.render(); } });
            curX += chipW + 5;
          }
        });
        const endActive = tokens.length === 0 || pos > tokens[tokens.length - 1].end;
        this.addW(widget.BUTTON, { x: Math.min(396, curX), y: 102, w: 32, h: 38, radius: 8, normal_color: endActive ? 0x1e3a8a : 0x27272a, press_color: 0x3b82f6, color: 0xfacc15, text_size: 19, text: endActive ? "|" : "+", click_func: () => { this.state.cursorPos = txt.length; this.render(); } });
      }
    } else {
      this.addW(widget.BUTTON, { x: 46, y: 96, w: 388, h: 50, radius: 12, normal_color: 0x18181b, press_color: 0x27272a, color: txt ? 0xffffff : 0x9ca3af, text_size: 21, text: txt || "Tap to type English or Number...", click_func: () => { this.state.kbTarget = "build"; this.state.kbVisible = true; this.state.cursorPos = this.state.buildText.length; this.render(); } });
    }
    if (this.state.kbVisible && this.state.kbTarget === "build") return;
  const numCheck = /^[0-9]+$/.test(txt.trim()) ? convertNumberToZh(txt.trim()) : null;
  const preview = numCheck || translateSentenceOffline(txt);
  this.addW(widget.FILL_RECT, { x: 50, y: 154, w: 380, h: 140, radius: 14, color: 0x111827 });
  const zR = (preview && preview.zh) ? String(preview.zh) : "---";
      const pR = (preview && preview.py) ? String(preview.py) : "";
      const tR = (preview && preview.tl) ? "Say: " + String(preview.tl) : "";
      const boxX = 56, boxW = 368;
      const zLines = Math.max(1, Math.ceil(zR.length / 11));
      const pLines = pR ? Math.max(1, Math.ceil(pR.length / 26)) : 0;
      const tLines = tR ? Math.max(1, Math.ceil(tR.length / 26)) : 0;
      const zH = zLines * 38 + 6;
      const pH = pLines > 0 ? pLines * 26 + 6 : 0;
      const tH = tLines > 0 ? tLines * 26 + 8 : 0;
      const vc = this.addW(widget.VIEW_CONTAINER, { x: boxX, y: 156, w: boxW, h: 138, scroll_enable: true });
      vc.createWidget(widget.TEXT, { x: 4, y: 2, w: boxW - 8, h: zH, color: 0xfacc15, text_size: 28, align_h: align.CENTER_H, text_style: text_style.WRAP, text: zR });
      if (pH > 0) vc.createWidget(widget.TEXT, { x: 4, y: 2 + zH, w: boxW - 8, h: pH, color: 0x38bdf8, text_size: 20, align_h: align.CENTER_H, text_style: text_style.WRAP, text: pR });
      if (tH > 0) vc.createWidget(widget.TEXT, { x: 4, y: 2 + zH + pH, w: boxW - 8, h: tH, color: 0x4ade80, text_size: 20, align_h: align.CENTER_H, text_style: text_style.WRAP, text: tR });
      this.addW(widget.BUTTON, { x: 64, y: 306, w: 165, h: 46, radius: 12, normal_color: 0x374151, press_color: 0x4b5563, color: 0xffffff, text_size: 20, text: "Clear", click_func: () => { this.state.buildText = ""; this.state.cursorPos = 0; try { localStorage.setItem("papapol_build_text_v1", ""); } catch (e) {} this.render(); } });
  this.addW(widget.BUTTON, { x: 250, y: 306, w: 165, h: 46, radius: 12, normal_color: 0x0284c7, press_color: 0x0369a1, color: 0xffffff, text_size: 20, text: "Show Big", click_func: () => { if (preview.zh) { this.state.overlayItem = preview; this.state.kbVisible = false; this.render(); } } });
    this.addW(widget.BUTTON, { x: 155, y: 362, w: 170, h: 38, radius: 19, normal_color: 0xfe0000, press_color: 0xb71c1c, text: "Papapol TW", text_size: 17, color: 0xffffff, click_func: () => launchApp({ appId: 1141240, url: "page/index" }) });
    this.addW(widget.FILL_RECT, { x: 166, y: 371, w: 22, h: 20, radius: 4, color: 0x000095 });

},
renderLiveTab() {
  const dir = this.state.liveDir || "en-zh";
  const isBusy = !!this.state.liveBusy;
  const txt = this.state.liveInput || "";

  // Full-Focus Mode while typing: move Input Box to y:96 above keyboard so text is 100% visible
  if (this.state.kbVisible && this.state.kbTarget === "live") {
    const displayTxt = txt.slice(0, this.getCursorPos()) + "|" + txt.slice(this.getCursorPos());
    this.addW(widget.BUTTON, {
      x: 46, y: 96, w: 324, h: 50, radius: 12,
      normal_color: 0x18181b, press_color: 0x27272a,
      color: 0xffffff, text_size: 20,
      text: displayTxt,
      click_func: () => {}
    });
    this.addW(widget.BUTTON, {
      x: 374, y: 96, w: 60, h: 50, radius: 12,
      normal_color: 0xdc2626, press_color: 0xb91c1c,
      color: 0xffffff, text_size: 15, text: "Cancel",
      click_func: () => {
        this.state.kbVisible = false;
        this.state.liveStatus = "Cancelled";
        this.render();
      }
    });
    return;
  }

  // Normal View: Row 1 (y: 94): EN<->ZH Switcher | Voice Mic | Translate / Cancel
  this.addW(widget.BUTTON, {
      x: 56, y: 94, w: 114, h: 42, radius: 10,
      normal_color: 0xfe0000, press_color: 0xb71c1c,
      color: 0xffffff, text_size: 13,
      text: "   Papapol TW",
      click_func: () => launchApp({ appId: 1141240, url: "page/index" })
    });
    this.addW(widget.FILL_RECT, { x: 61, y: 105, w: 14, h: 20, radius: 3, color: 0x000095 });

  this.addW(widget.BUTTON, {
    x: 176, y: 94, w: 132, h: 42, radius: 10,
    normal_color: 0x7c3aed, press_color: 0x6d28d9,
    color: 0xffffff, text_size: 18, text: "Voice Mic",
    click_func: () => {
      try {
        if (typeof createKeyboard === "function" && typeof inputType !== "undefined") {
          createKeyboard({
            inputType: inputType.VOICE,
            text: txt,
            onComplete: (_, result) => {
              try { if (typeof deleteKeyboard === "function") deleteKeyboard(); } catch (e) {}
              const spoken = result && result.data ? String(result.data).trim() : "";
              if (spoken) {
                this.state.liveInput = spoken;
                this.triggerLiveTranslate();
              } else {
                this.render();
              }
            },
            onCancel: () => {
              try { if (typeof deleteKeyboard === "function") deleteKeyboard(); } catch (e) {}
              this.render();
            }
          });
          return;
        }
      } catch (e) {}
      this.state.kbTarget = "live";
      this.state.kbVisible = true;
      this.state.cursorPos = txt.length;
      this.state.liveStatus = "Type phrase below";
      this.render();
    }
  });

  if (isBusy) {
    this.addW(widget.BUTTON, {
      x: 314, y: 94, w: 110, h: 42, radius: 10,
      normal_color: 0xdc2626, press_color: 0xb91c1c,
      color: 0xffffff, text_size: 17, text: "Cancel",
      click_func: () => {
        if (this.liveTimer) { clearTimeout(this.liveTimer); this.liveTimer = null; }
        this.state.liveBusy = false;
        this.state.liveStatus = "Cancelled";
        this.render();
      }
    });
  } else {
    this.addW(widget.BUTTON, {
      x: 314, y: 94, w: 110, h: 42, radius: 10,
      normal_color: 0x10b981, press_color: 0x059669,
      color: 0x000000, text_size: 18, text: "Translate",
      click_func: () => { this.triggerLiveTranslate(); }
    });
  }

  // Row 2 (y: 142): Full-width Keyboard Input Box
  this.addW(widget.BUTTON, {
    x: 56, y: 142, w: 368, h: 42, radius: 10,
    normal_color: 0x18181b, press_color: 0x27272a,
    color: txt ? 0xffffff : 0x9ca3af, text_size: 18,
    text: (txt ? (txt.length > 26 ? "..." + txt.slice(-24) : txt) : (dir === "zh-en" ? "Tap to type Chinese..." : "Tap to type phrase...")),
    click_func: () => { this.state.kbTarget = "live"; this.state.kbVisible = true; this.state.cursorPos = txt.length; this.render(); }
  });

  // Row 3 (y: 188): Status & Saved Counter
  const saved = this.state.savedPhrases || [];
  this.addW(widget.TEXT, {
    x: 56, y: 188, w: 368, h: 22, color: 0x9ca3af, text_size: 15, align_h: align.CENTER_H,
    text: `${this.state.liveStatus || "Ready"} | Saved: ${saved.length}/${typeof MAX_SAVED !== "undefined" ? MAX_SAVED : 500}`
  });

  // Saved Phrases (2 per page) with Show Big, Pin/Lock, and Red Del button
  const perPage = 2;
  const totalPages = Math.max(1, Math.ceil(saved.length / perPage));
  const page = Math.min(totalPages - 1, Math.max(0, this.state.livePage || 0));
  const list = saved.slice(page * perPage, (page + 1) * perPage);

  if (list.length === 0) {
    this.addW(widget.TEXT, {
      x: 60, y: 245, w: 360, h: 40, color: 0x6b7280, text_size: 18, align_h: align.CENTER_H,
      text: "No saved live phrases yet"
    });
    return;
  }

  list.forEach((item, idx) => {
    const y = 214 + idx * 78;
    const realIdx = page * perPage + idx;
    const topTxt = dir === "zh-en" ? (item.zh || item.en) : (item.en || item.zh);
    const botTxt = dir === "zh-en" ? (item.en || "") : (item.zh || "");
    this.addW(widget.BUTTON, {
      x: 48, y, w: 244, h: 70, radius: 12,
      normal_color: item.pinned ? 0x1e293b : 0x141414, press_color: 0x262626,
      color: 0xffffff, text_size: 17,
      text: `${item.pinned ? "[PIN] " : ""}${topTxt}\n${botTxt}`,
      click_func: () => { this.state.overlayItem = item; this.render(); }
    });
    this.addW(widget.BUTTON, {
      x: 296, y, w: 66, h: 70, radius: 12,
      normal_color: item.pinned ? 0xf59e0b : 0x27272a, press_color: 0x3f3f46,
      color: item.pinned ? 0x000000 : 0xffffff, text_size: 15,
      text: item.pinned ? "Locked" : "Pin",
      click_func: () => {
        item.pinned = !item.pinned;
        if (typeof savePhrasesToDisk === "function") this.state.savedPhrases = savePhrasesToDisk(this.state.savedPhrases);
        this.render();
      }
    });
    this.addW(widget.BUTTON, {
      x: 366, y, w: 66, h: 70, radius: 12,
      normal_color: 0x991b1b, press_color: 0xdc2626,
      color: 0xffffff, text_size: 15,
      text: "Del",
      click_func: () => {
        this.state.savedPhrases.splice(realIdx, 1);
        if (typeof savePhrasesToDisk === "function") this.state.savedPhrases = savePhrasesToDisk(this.state.savedPhrases);
        const maxP = Math.max(0, Math.ceil(this.state.savedPhrases.length / perPage) - 1);
        if ((this.state.livePage || 0) > maxP) this.state.livePage = maxP;
        this.render();
      }
    });
  });

  this.addW(widget.BUTTON, {
    x: 78, y: 378, w: 96, h: 42, radius: 10,
    normal_color: page > 0 ? 0x1e293b : 0x111827, press_color: 0x334155,
    color: page > 0 ? 0x38bdf8 : 0x4b5563, text_size: 17, text: "◀ Prev",
    click_func: () => { if (page > 0) { this.state.livePage = page - 1; this.render(); } }
  });
  this.addW(widget.TEXT, {
    x: 180, y: 386, w: 120, h: 30, color: 0x9ca3af, text_size: 17,
    align_h: align.CENTER_H, text: `${page + 1} / ${totalPages}`
  });
  this.addW(widget.BUTTON, {
    x: 306, y: 378, w: 96, h: 42, radius: 10,
    normal_color: page < totalPages - 1 ? 0x1e293b : 0x111827, press_color: 0x334155,
    color: page < totalPages - 1 ? 0x38bdf8 : 0x4b5563, text_size: 17, text: "Next ▶",
    click_func: () => { if (page < totalPages - 1) { this.state.livePage = page + 1; this.render(); } }
  });
},
triggerLiveTranslate() {
  const q = (this.state.liveInput || "").trim();
  if (!q) {
    this.state.liveStatus = "Type or speak a phrase first";
    this.render();
    return;
  }
  this.state.kbVisible = false;
  const dir = this.state.liveDir || "en-zh";
  const sl = dir === "zh-en" ? "zh-TW" : "en";
  const tl = dir === "zh-en" ? "en" : "zh-TW";
  const app = getApp();
  const sent = app && typeof app.sendToPhone === "function"
    ? app.sendToPhone({ type: "TRANSLATE", id: Date.now(), text: q, sl, tl })
    : false;
  if (sent) {
    this.state.liveBusy = true;
    this.state.liveStatus = (app && app.globalData ? app.globalData.lastBleState : "Ask") + " (6s)...";
    if (this.liveTimer) clearTimeout(this.liveTimer);
    this.liveTimer = setTimeout(() => {
      if (this.state.liveBusy) {
        this.state.liveBusy = false;
        this.state.liveStatus = "Phone timeout - Offline used";
        this.runOfflineLiveFallback();
      }
    }, 6000);
    this.render();
  } else {
    this.state.liveBusy = false;
    this.state.liveStatus = "Offline mode";
    this.runOfflineLiveFallback();
  }
},
  runOfflineLiveFallback() {
    const q = (this.state.liveInput || "").trim();
    if (!q) return;
    const low = q.toLowerCase();
    const exact = typeof ALL_WORDS !== "undefined"
      ? ALL_WORDS.find(w => w.en.toLowerCase() === low || w.en.toLowerCase().split("/").map(x => x.trim()).includes(low) || w.zh === q)
      : null;
    const res = exact || (typeof translateSentenceOffline === "function" ? translateSentenceOffline(q) : null);
    if (res && res.zh && res.zh !== "---") {
      const entry = {
        id: Date.now(),
        en: exact ? exact.en : q,
        zh: res.zh,
        py: res.py || "", tl: res.tl || pyToTagalog(res.py || ""), tl: res.tl || pyToTagalog(res.py || ""),
        tl: res.tl || "(Offline)",
        pinned: false
      };
      if (typeof savePhrasesToDisk === "function") {
        this.state.savedPhrases = savePhrasesToDisk([entry, ...(this.state.savedPhrases || [])]);
      }
      this.state.liveStatus = "Translated (Offline)";
      this.state.overlayItem = entry;
    } else {
      this.state.liveStatus = "Not in offline dict (connect phone)";
    }
    this.render();
  },

  renderOverlay(item) {
    this.addW(widget.BUTTON, {
      x: 212, y: 38, w: 56, h: 44, radius: 22,
      normal_color: 0x27272a, press_color: 0x3f3f46, color: 0xffffff, text_size: 22, text: 'X',
      click_func: () => { this.state.overlayItem = null; this.render() }
    })
    this.addW(widget.TEXT, {
      x: 40, y: 94, w: 400, h: 44, color: 0xd1d5db, text_size: 24, align_h: align.CENTER_H, text: item.en || ''
    })
    this.addW(widget.TEXT, {
      x: 24, y: 146, w: 432, h: 110, color: 0xfacc15, text_size: 54,
      align_h: align.CENTER_H, align_v: align.CENTER_V, text: item.zh || ''
    })
    this.addW(widget.TEXT, {
      x: 36, y: 266, w: 408, h: 42, color: 0x38bdf8, text_size: 24, align_h: align.CENTER_H, text: item.py || item.tl || ''
    })
    this.addW(widget.TEXT, {
      x: 36, y: 316, w: 408, h: 56, color: 0x4ade80, text_size: 26, align_h: align.CENTER_H, text: 'Say: ' + pyToTagalog(item.py || item.tl || '') })
    this.addW(widget.BUTTON, {
      x: 150, y: 395, w: 180, h: 48, radius: 24,
      normal_color: 0x0284c7, press_color: 0x0369a1, color: 0xffffff, text_size: 22, text: 'Back',
      click_func: () => { this.state.overlayItem = null; this.render() }
    })
  },

    renderKeyboard() {
    this.addW(widget.FILL_RECT, { x: 0, y: 150, w: 480, h: 330, color: 0x000000 });
    const currentVal = this.getActiveInputText();
    const pos = this.getCursorPos();
    const leftText = currentVal.slice(0, pos);
    const rightText = currentVal.slice(pos);
    const lastWord = leftText.split(/\s+/).pop() || "";
    getSuggestions(lastWord, 3).forEach((s, idx) => {
      this.addW(widget.BUTTON, { x: 36 + idx * 138, y: 154, w: 132, h: 42, radius: 10, normal_color: 0x1e293b, press_color: 0x334155, color: 0x38bdf8, text_size: 18, text: s.en.split("/")[0].trim(), click_func: () => { const chosen = s.en.split("/")[0].trim(); const cleanRight = rightText.replace(/^\S*/, ""); const replacedLeft = leftText.replace(/\S*$/, chosen + (cleanRight.startsWith(" ") ? "" : " ")); this.setActiveInputText(replacedLeft + cleanRight, replacedLeft.length); this.render(); } });
    });
        this.addW(widget.BUTTON, { x: 398, y: 102, w: 40, h: 38, radius: 8, normal_color: 0x991b1b, press_color: 0x7f1d1d, color: 0xffffff, text_size: 13, text: "CLR", click_func: () => { this.setActiveInputText("", 0); this.render(); } });
        const rows = this.state.kbMode === "abc" ? [["q","w","e","r","t","y","u","i","o","p"],["a","s","d","f","g","h","j","k","l"],["z","x","c","v","b","n","m","DEL"]] : [["1","2","3","4","5"],["6","7","8","9","0"],["?","!",".",",","DEL"]];
    rows.forEach((row, rIdx) => {
      const keyW = this.state.kbMode === "abc" ? 44 : 76, gap = 3, startX = Math.floor((480 - (row.length * (keyW + gap) - gap)) / 2), y = 204 + rIdx * 62;
      row.forEach((k, kIdx) => {
        this.addW(widget.BUTTON, { x: startX + kIdx * (keyW + gap), y, w: keyW, h: 56, radius: 8, normal_color: k === "DEL" ? 0x991b1b : 0x262626, press_color: 0x525252, color: 0xffffff, text_size: 24, text: k, click_func: () => { if (k === "DEL") { if (pos > 0) { this.setActiveInputText(leftText.slice(0, -1) + rightText, pos - 1); } } else { this.setActiveInputText(leftText + k + rightText, pos + 1); } this.render(); } });
      });
    });
        this.addW(widget.BUTTON, { x: 68, y: 396, w: 62, h: 46, radius: 10, normal_color: 0x374151, press_color: 0x4b5563, color: 0xffffff, text_size: 18, text: this.state.kbMode === "abc" ? "123" : "ABC", click_func: () => { this.state.kbMode = this.state.kbMode === "abc" ? "123" : "abc"; this.render(); } });
    this.addW(widget.BUTTON, { x: 134, y: 396, w: 46, h: 46, radius: 10, normal_color: 0x1e293b, press_color: 0x334155, color: 0x38bdf8, text_size: 20, text: "◀", click_func: () => { this.state.cursorPos = Math.max(0, this.getCursorPos() - 1); this.render(); } });
    this.addW(widget.BUTTON, { x: 184, y: 396, w: 112, h: 46, radius: 10, normal_color: 0x262626, press_color: 0x404040, color: 0xffffff, text_size: 18, text: "SPACE", click_func: () => { const p = this.getCursorPos(); const t = this.getActiveInputText(); this.setActiveInputText(t.slice(0, p) + " " + t.slice(p), p + 1); this.render(); } });
    this.addW(widget.BUTTON, { x: 300, y: 396, w: 46, h: 46, radius: 10, normal_color: 0x1e293b, press_color: 0x334155, color: 0x38bdf8, text_size: 20, text: "▶", click_func: () => { this.state.cursorPos = Math.min(this.getActiveInputText().length, this.getCursorPos() + 1); this.render(); } });
    this.addW(widget.BUTTON, { x: 350, y: 396, w: 62, h: 46, radius: 10, normal_color: 0x0284c7, press_color: 0x0369a1, color: 0xffffff, text_size: 18, text: "Done", click_func: () => { this.state.kbVisible = false; this.render(); } });
  },
  getCursorPos() {
    const len = this.getActiveInputText().length;
    if (typeof this.state.cursorPos !== "number") return len;
    return Math.max(0, Math.min(len, this.state.cursorPos));
  },
  getActiveInputText() {
    if (this.state.kbTarget === "words") return this.state.wordsQuery;
    if (this.state.kbTarget === "live") return this.state.liveInput;
    return this.state.buildText;
  },
  setActiveInputText(val, nextPos) {
    if (this.state.kbTarget === "words") this.state.wordsQuery = val;
    else if (this.state.kbTarget === "live") this.state.liveInput = val;
    else { this.state.buildText = val; try { localStorage.setItem("papapol_build_text_v1", val); } catch (e) {} }
    this.state.cursorPos = typeof nextPos === "number" ? nextPos : val.length;
  }
})
