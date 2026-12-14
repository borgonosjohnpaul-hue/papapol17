import * as hmUI from "@zos/ui";
import { setPageBrightTime, resetPageBrightTime, pauseDropWristScreenOff, resetDropWristScreenOff } from "@zos/display";
import { localStorage } from "@zos/storage";
import { TW_DICT, ZHUYIN_ROWS, translateZhToEn, zyToPinyinAndTl } from "../utils/tw_data";

const HISTORY_KEY = "papapol_tw_history";
const MAX_HISTORY = 100;

Page({
  state: {
    tokens: [],
    zhuyinBuf: "",
    showBig: false,
    numMode: false,
    showSaved: false,
    savedList: [],
    savedOffset: 0
  },

  widgets: [],

  addW(type, props) {
    const w = hmUI.createWidget(type, props);
    this.widgets.push(w);
    return w;
  },

  clearW() {
    while (this.widgets.length) {
      const w = this.widgets.pop();
      try { hmUI.deleteWidget(w); } catch (e) {}
    }
  },

  onInit() {
    try {
      setPageBrightTime({ brightTime: 180000 });
      pauseDropWristScreenOff({ duration: 180000 });
    } catch (e) {}
    try {
      const saved = localStorage.getItem("papapol_tw_tokens", "");
      if (saved) this.state.tokens = JSON.parse(saved);
      const hist = localStorage.getItem(HISTORY_KEY, "");
      if (hist) this.state.savedList = JSON.parse(hist);
    } catch (e) {}
  },

  onResume() {
    try {
      setPageBrightTime({ brightTime: 180000 });
      pauseDropWristScreenOff({ duration: 180000 });
    } catch (e) {}
  },

  saveTokens() {
    try {
      localStorage.setItem("papapol_tw_tokens", JSON.stringify(this.state.tokens));
    } catch (e) {}
  },

  autoSaveSentence() {
    const zh = this.state.tokens.join(" ").trim();
    const en = translateZhToEn(this.state.tokens).trim();
    if (!zh || !en) return;
    const filtered = this.state.savedList.filter(item => item.zh !== zh);
    filtered.unshift({ zh, en, tokens: [...this.state.tokens] });
    this.state.savedList = filtered.slice(0, MAX_HISTORY);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(this.state.savedList));
    } catch (e) {}
  },

  addWord(zh) {
    this.state.tokens.push(zh);
    this.state.zhuyinBuf = "";
    this.render();
  },

  build() {
    this.render();
  },

  onDestroy() {
    this.saveTokens();
    this.clearW();
    try {
      resetPageBrightTime();
      resetDropWristScreenOff();
    } catch (e) {}
  },

  getSuggestions() {
    const q = this.state.zhuyinBuf;
    if (!q) return [];
    const exactInit = TW_DICT.filter(d => d.init === q);
    const startsInit = TW_DICT.filter(d => d.init !== q && d.init.startsWith(q));
    const startsFull = TW_DICT.filter(d => !d.init.startsWith(q) && d.zy.startsWith(q));
    return [...exactInit, ...startsInit, ...startsFull].slice(0, 4);
  },

  render() {
    this.clearW();
    this.addW(hmUI.widget.FILL_RECT, { x: 0, y: 0, w: 480, h: 480, color: 0x000000 });

    const zhSentence = this.state.tokens.join(" ");
    const enSentence = translateZhToEn(this.state.tokens);
    const fullZh = zhSentence ? (this.state.zhuyinBuf ? zhSentence + " [" + this.state.zhuyinBuf + "]" : zhSentence) : this.state.zhuyinBuf;
    const dispZh = fullZh.length > 14 ? "…" + fullZh.slice(-13) : (fullZh || "請輸入注音 (ㄅㄆㄇㄈ)");
    const dispEn = enSentence.length > 34 ? "…" + enSentence.slice(-33) : (enSentence || "English translation");

    if (this.state.showSaved) {
      this.addW(hmUI.widget.TEXT, {
        x: 90, y: 34, w: 300, h: 38,
        text: `Saved 已存 (${this.state.savedList.length})`,
        color: 0xffd54f, text_size: 22,
        align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V
      });

      const pageItems = this.state.savedList.slice(this.state.savedOffset, this.state.savedOffset + 4);
      if (!pageItems.length) {
        this.addW(hmUI.widget.TEXT, {
          x: 60, y: 180, w: 360, h: 60,
          text: "尚無紀錄 (No saved sentences)",
          color: 0x777777, text_size: 20,
          align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V
        });
      } else {
        pageItems.forEach((item, idx) => {
          const y = 82 + idx * 74;
          this.addW(hmUI.widget.BUTTON, {
            x: 46, y, w: 332, h: 66, radius: 12,
            normal_color: 0x181818, press_color: 0x2e7d32,
            text: `${item.zh}\n${item.en}`,
            text_size: 17, color: 0xffffff,
            click_func: () => {
              this.state.tokens = item.tokens ? [...item.tokens] : item.zh.split(" ");
              this.state.showSaved = false;
              this.state.showBig = true;
              this.render();
            }
          });
          this.addW(hmUI.widget.BUTTON, {
            x: 384, y: y + 11, w: 50, h: 44, radius: 10,
            normal_color: 0x8e0000, press_color: 0xc62828,
            text: "✕", text_size: 18, color: 0xffffff,
            click_func: () => {
              this.state.savedList = this.state.savedList.filter(x => x.zh !== item.zh);
              try { localStorage.setItem(HISTORY_KEY, JSON.stringify(this.state.savedList)); } catch (e) {}
              if (this.state.savedOffset >= this.state.savedList.length && this.state.savedOffset > 0) {
                this.state.savedOffset = Math.max(0, this.state.savedOffset - 4);
              }
              this.render();
            }
          });
        });
      }

      if (this.state.savedOffset > 0) {
        this.addW(hmUI.widget.BUTTON, {
          x: 78, y: 392, w: 72, h: 40, radius: 20,
          normal_color: 0x263238, press_color: 0x455a64,
          text: "▲", text_size: 18, color: 0xffffff,
          click_func: () => { this.state.savedOffset = Math.max(0, this.state.savedOffset - 4); this.render(); }
        });
      }

      this.addW(hmUI.widget.BUTTON, {
        x: 175, y: 392, w: 130, h: 40, radius: 20,
        normal_color: 0x0038a8, press_color: 0x1565c0,
        text: "Back 返回", text_size: 17, color: 0xffffff,
        click_func: () => { this.state.showSaved = false; this.render(); }
      });

      if (this.state.savedOffset + 4 < this.state.savedList.length) {
        this.addW(hmUI.widget.BUTTON, {
          x: 330, y: 392, w: 72, h: 40, radius: 20,
          normal_color: 0x263238, press_color: 0x455a64,
          text: "▼", text_size: 18, color: 0xffffff,
          click_func: () => { this.state.savedOffset += 4; this.render(); }
        });
      }
      return;
    }

    if (this.state.showBig) {
      const { py, tl } = zyToPinyinAndTl(this.state.tokens);
      this.addW(hmUI.widget.BUTTON, {
        x: 180, y: 38, w: 120, h: 40, radius: 20,
        normal_color: 0xc62828, press_color: 0xe53935,
        text: "Close 關閉", text_size: 17, color: 0xffffff,
        click_func: () => { this.state.showBig = false; this.render(); }
      });

      this.addW(hmUI.widget.TEXT, {
        x: 34, y: 84, w: 412, h: 86,
        text: zhSentence || this.state.zhuyinBuf || "請輸入文字",
        color: 0xffd54f, text_size: 36,
        align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V,
        text_style: hmUI.text_style.WRAP
      });

      this.addW(hmUI.widget.TEXT, {
        x: 34, y: 174, w: 412, h: 46,
        text: py || "",
        color: 0x4fc3f7, text_size: 22,
        align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V,
        text_style: hmUI.text_style.WRAP
      });

      this.addW(hmUI.widget.TEXT, {
        x: 34, y: 224, w: 412, h: 66,
        text: enSentence || "Tap Zhuyin to type",
        color: 0x00e676, text_size: 26,
        align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V,
        text_style: hmUI.text_style.WRAP
      });

      this.addW(hmUI.widget.TEXT, {
        x: 34, y: 296, w: 412, h: 82,
        text: tl ? "(" + tl + ")" : "",
        color: 0xffab40, text_size: 25,
        align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V,
        text_style: hmUI.text_style.WRAP
      });

      this.addW(hmUI.widget.BUTTON, {
        x: 180, y: 395, w: 120, h: 40, radius: 20,
        normal_color: 0x263238, press_color: 0x455a64,
        text: "Back 返回", text_size: 17, color: 0xffffff,
        click_func: () => { this.state.showBig = false; this.render(); }
      });
      return;
    }

    this.addW(hmUI.widget.FILL_RECT, {
      x: 78, y: 46, w: 324, h: 80, radius: 14, color: 0x141414
    });

    this.addW(hmUI.widget.TEXT, {
      x: 88, y: 50, w: 304, h: 36,
      text: dispZh,
      color: zhSentence || this.state.zhuyinBuf ? 0xffffff : 0x777777,
      text_size: 22, align_h: hmUI.align.LEFT, align_v: hmUI.align.CENTER_V
    });

    this.addW(hmUI.widget.TEXT, {
      x: 88, y: 86, w: 304, h: 36,
      text: dispEn,
      color: enSentence ? 0x00e676 : 0x555555,
      text_size: 18, align_h: hmUI.align.LEFT, align_v: hmUI.align.CENTER_V
    });

    const chips = this.getSuggestions();
    chips.forEach((item, idx) => {
      this.addW(hmUI.widget.BUTTON, {
        x: 50 + idx * 96, y: 132, w: 90, h: 38, radius: 10,
        normal_color: 0x1f2937, press_color: 0x00c853,
        text: item.zh, text_size: 19, color: 0xffd54f,
        click_func: () => this.addWord(item.zh)
      });
    });

    if (this.state.numMode) {
      const numRows = [
        ["1", "2", "3", "4", "5"],
        ["6", "7", "8", "9", "0"],
        ["%", "+", "-", "*", "."],
        ["ㄅㄆㄇ", "<", ">", "=", "元"]
      ];
      numRows.forEach((rowKeys, rIdx) => {
        const keyW = rowKeys.length === 5 ? 76 : 112;
        const keyH = 42;
        const gap = 6;
        const startX = Math.floor((480 - (rowKeys.length * (keyW + gap) - gap)) / 2);
        const y = 176 + rIdx * 47;
        rowKeys.forEach((k, kIdx) => {
          const isBack = k === "ㄅㄆㄇ";
          this.addW(hmUI.widget.BUTTON, {
            x: startX + kIdx * (keyW + gap), y, w: keyW, h: keyH, radius: 12,
            normal_color: isBack ? 0x0038a8 : 0x1c1c1c, press_color: 0x00c853,
            text: k, text_size: isBack ? 17 : 22, color: 0xffffff,
            click_func: () => {
              if (isBack) {
                this.state.numMode = false;
              } else if (/^[0-9.]$/.test(k) && this.state.tokens.length && /^[0-9.]+$/.test(this.state.tokens[this.state.tokens.length - 1])) {
                this.state.tokens[this.state.tokens.length - 1] += k;
              } else {
                this.state.tokens.push(k);
              }
              this.render();
            }
          });
        });
      });
    } else {
      ZHUYIN_ROWS.forEach((rowKeys, rIdx) => {
        const keyW = rowKeys.length <= 10 ? 40 : 37;
        const gap = rowKeys.length <= 10 ? 4 : 3;
        const startX = Math.floor((480 - (rowKeys.length * (keyW + gap) - gap)) / 2);
        const y = 176 + rIdx * 47;
        rowKeys.forEach((k, kIdx) => {
          this.addW(hmUI.widget.BUTTON, {
            x: startX + kIdx * (keyW + gap), y, w: keyW, h: 42, radius: 8,
            normal_color: 0x1c1c1c, press_color: 0x00c853,
            text: k, text_size: 21, color: 0xffffff,
            click_func: () => {
              this.state.zhuyinBuf += k;
              this.render();
            }
          });
        });
      });
    }

    this.addW(hmUI.widget.BUTTON, {
      x: 86, y: 370, w: 84, h: 38, radius: 19,
      normal_color: 0x424242, press_color: 0x616161,
      text: "Del 刪", text_size: 16, color: 0xffffff,
      click_func: () => {
        if (this.state.zhuyinBuf) {
          this.state.zhuyinBuf = this.state.zhuyinBuf.slice(0, -1);
        } else if (this.state.tokens.length) {
          this.state.tokens.pop();
        }
        this.render();
      }
    });

    this.addW(hmUI.widget.BUTTON, {
      x: 176, y: 370, w: 102, h: 38, radius: 19,
      normal_color: 0xb71c1c, press_color: 0xe53935,
      text: "Clear 清除", text_size: 16, color: 0xffffff,
      click_func: () => {
        this.state.tokens = [];
        this.state.zhuyinBuf = "";
        this.saveTokens();
        this.render();
      }
    });

    this.addW(hmUI.widget.BUTTON, {
      x: 284, y: 370, w: 114, h: 38, radius: 19,
      normal_color: 0x00c853, press_color: 0x009624,
      text: "Show Big 大字", text_size: 15, color: 0x000000,
      click_func: () => {
        this.autoSaveSentence();
        this.saveTokens();
        this.state.showBig = true;
        this.render();
      }
    });

    this.addW(hmUI.widget.BUTTON, {
      x: 112, y: 414, w: 86, h: 34, radius: 17,
      normal_color: this.state.numMode ? 0x00c853 : 0x37474f, press_color: 0x546e7a,
      text: this.state.numMode ? "ㄅㄆㄇ" : "123 數字", text_size: 14, color: this.state.numMode ? 0x000000 : 0xffffff,
      click_func: () => {
        this.state.numMode = !this.state.numMode;
        this.render();
      }
    });

    this.addW(hmUI.widget.BUTTON, {
      x: 204, y: 414, w: 164, h: 34, radius: 17,
      normal_color: 0x1565c0, press_color: 0x1976d2,
      text: `Saved 已存 (${this.state.savedList.length})`, text_size: 15, color: 0xffffff,
      click_func: () => {
        this.state.savedOffset = 0;
        this.state.showSaved = true;
        this.render();
      }
    });
  }
});
