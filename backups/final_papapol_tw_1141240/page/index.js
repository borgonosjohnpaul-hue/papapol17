import * as hmUI from "@zos/ui";
import { launchApp } from "@zos/router";
import { setPageBrightTime, resetPageBrightTime, pauseDropWristScreenOff, resetDropWristScreenOff } from "@zos/display";
import { localStorage } from "@zos/storage";
import { TW_DICT, TW_CATS as CATS, ZHUYIN_ROWS, translateZhToEn } from "../utils/tw_data";

Page({
  state: {
    tokens: [],
    zhuyinBuf: "",
    catIndex: 0,
    wordOffset: 0,
    showBig: false
  },

  onInit() {
    try {
      setPageBrightTime({ brightTime: 180000 });
      pauseDropWristScreenOff({ duration: 180000 });
    } catch (e) {}
    try {
      const saved = localStorage.getItem("papapol_tw_tokens", "");
      if (saved) this.state.tokens = JSON.parse(saved);
    } catch (e) {}
  },

  saveTokens() {
    try {
      localStorage.setItem("papapol_tw_tokens", JSON.stringify(this.state.tokens));
    } catch (e) {}
  },

  addWord(zh) {
    this.state.tokens.push(zh);
    this.state.zhuyinBuf = "";
    this.saveTokens();
    this.render();
  },

  build() {
    this.render();
  },

  onDestroy() {
    try {
      resetPageBrightTime();
      resetDropWristScreenOff();
    } catch (e) {}
  },

  getSuggestions() {
    const q = this.state.zhuyinBuf;
    if (!q) {
      const cat = CATS[this.state.catIndex];
      const pool = TW_DICT.filter(d => d.cat === cat);
      return pool.slice(this.state.wordOffset, this.state.wordOffset + 4);
    }
    return TW_DICT.filter(d => d.zy.startsWith(q) || d.zy.includes(q)).slice(0, 4);
  },

  render() {
    hmUI.createWidget(hmUI.widget.FILL_RECT, { x: 0, y: 0, w: 480, h: 480, color: 0x000000 });

    const zhSentence = this.state.tokens.join(" ");
    const enSentence = translateZhToEn(this.state.tokens);

    if (this.state.showBig) {
      hmUI.createWidget(hmUI.widget.BUTTON, {
        x: 180, y: 38, w: 120, h: 40, radius: 20,
        normal_color: 0xc62828, press_color: 0xe53935,
        text: "Close 關閉", text_size: 17, color: 0xffffff,
        click_func: () => { this.state.showBig = false; this.render(); }
      });

      hmUI.createWidget(hmUI.widget.TEXT, {
        x: 34, y: 98, w: 412, h: 130,
        text: zhSentence || this.state.zhuyinBuf || "請輸入文字",
        color: 0xffd54f, text_size: 38,
        align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V,
        text_style: hmUI.text_style.WRAP
      });

      hmUI.createWidget(hmUI.widget.TEXT, {
        x: 34, y: 240, w: 412, h: 135,
        text: enSentence || "Tap words or Zhuyin",
        color: 0x00e676, text_size: 30,
        align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V,
        text_style: hmUI.text_style.WRAP
      });

      hmUI.createWidget(hmUI.widget.BUTTON, {
        x: 180, y: 395, w: 120, h: 40, radius: 20,
        normal_color: 0x263238, press_color: 0x455a64,
        text: "Back 返回", text_size: 17, color: 0xffffff,
        click_func: () => { this.state.showBig = false; this.render(); }
      });
      return;
    }

    const cat = CATS[this.state.catIndex];
    hmUI.createWidget(hmUI.widget.BUTTON, {
      x: 92, y: 28, w: 44, h: 34, radius: 17,
      normal_color: 0x222222, press_color: 0x444444,
      text: "<", text_size: 18, color: 0xffffff,
      click_func: () => {
        this.state.catIndex = (this.state.catIndex + 1) % CATS.length;
        this.state.wordOffset = 0;
        this.render();
      }
    });

    hmUI.createWidget(hmUI.widget.TEXT, {
      x: 140, y: 28, w: 200, h: 34,
      text: "Papapol TW · " + cat,
      color: 0xffd54f, text_size: 18,
      align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V
    });

    hmUI.createWidget(hmUI.widget.BUTTON, {
      x: 344, y: 28, w: 44, h: 34, radius: 17,
      normal_color: 0x222222, press_color: 0x444444,
      text: ">", text_size: 18, color: 0xffffff,
      click_func: () => {
        const poolLen = TW_DICT.filter(d => d.cat === cat).length;
        this.state.wordOffset = (this.state.wordOffset + 4) % poolLen;
        this.render();
      }
    });

    hmUI.createWidget(hmUI.widget.FILL_RECT, {
      x: 52, y: 68, w: 376, h: 86, radius: 14, color: 0x141414
    });

    hmUI.createWidget(hmUI.widget.TEXT, {
      x: 62, y: 72, w: 356, h: 40,
      text: zhSentence ? (this.state.zhuyinBuf ? zhSentence + " [" + this.state.zhuyinBuf + "]" : zhSentence) : (this.state.zhuyinBuf || "點選詞語或注音組句"),
      color: zhSentence || this.state.zhuyinBuf ? 0xffffff : 0x777777,
      text_size: 22, align_h: hmUI.align.LEFT, align_v: hmUI.align.CENTER_V
    });

    hmUI.createWidget(hmUI.widget.TEXT, {
      x: 62, y: 112, w: 356, h: 38,
      text: enSentence || "English translation",
      color: enSentence ? 0x00e676 : 0x555555,
      text_size: 19, align_h: hmUI.align.LEFT, align_v: hmUI.align.CENTER_V
    });

    const chips = this.getSuggestions();
    chips.forEach((item, idx) => {
      hmUI.createWidget(hmUI.widget.BUTTON, {
        x: 46 + idx * 98, y: 160, w: 92, h: 36, radius: 10,
        normal_color: 0x1f2937, press_color: 0x00c853,
        text: item.zh, text_size: 18, color: 0xffd54f,
        click_func: () => this.addWord(item.zh)
      });
    });

    ZHUYIN_ROWS.forEach((rowKeys, rIdx) => {
      const keyW = 35;
      const gap = 3;
      const startX = Math.floor((480 - (rowKeys.length * (keyW + gap) - gap)) / 2);
      const y = 202 + rIdx * 38;
      rowKeys.forEach((k, kIdx) => {
        hmUI.createWidget(hmUI.widget.BUTTON, {
          x: startX + kIdx * (keyW + gap), y, w: keyW, h: 34, radius: 7,
          normal_color: 0x1c1c1c, press_color: 0x00c853,
          text: k, text_size: 18, color: 0xffffff,
          click_func: () => {
            this.state.zhuyinBuf += k;
            this.render();
          }
        });
      });
    });

    hmUI.createWidget(hmUI.widget.BUTTON, {
      x: 68, y: 358, w: 72, h: 36, radius: 18,
      normal_color: 0x424242, press_color: 0x616161,
      text: "⌫", text_size: 18, color: 0xffffff,
      click_func: () => {
        if (this.state.zhuyinBuf) {
          this.state.zhuyinBuf = this.state.zhuyinBuf.slice(0, -1);
        } else if (this.state.tokens.length) {
          this.state.tokens.pop();
          this.saveTokens();
        }
        this.render();
      }
    });

    hmUI.createWidget(hmUI.widget.BUTTON, {
      x: 148, y: 358, w: 118, h: 36, radius: 18,
      normal_color: 0xb71c1c, press_color: 0xe53935,
      text: "Clear 清除", text_size: 16, color: 0xffffff,
      click_func: () => {
        this.state.tokens = [];
        this.state.zhuyinBuf = "";
        this.saveTokens();
        this.render();
      }
    });

    hmUI.createWidget(hmUI.widget.BUTTON, {
      x: 274, y: 358, w: 138, h: 36, radius: 18,
      normal_color: 0x00c853, press_color: 0x009624,
      text: "Show Big 大字", text_size: 16, color: 0x000000,
      click_func: () => {
        this.state.showBig = true;
        this.render();
      }
    });

    hmUI.createWidget(hmUI.widget.BUTTON, {
      x: 155, y: 400, w: 170, h: 36, radius: 18,
      normal_color: 0x0038a8, press_color: 0xce1126,
      text: "   Papapol PH", text_size: 16, color: 0xffffff,
      click_func: () => launchApp({ appId: 1141239, url: "page/index" })
    });
    hmUI.createWidget(hmUI.widget.FILL_RECT, {
      x: 165, y: 408, w: 18, h: 20, radius: 4, color: 0xfcd116
    });
  }
});
