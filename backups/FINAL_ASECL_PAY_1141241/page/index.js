import * as hmUI from "@zos/ui";
import { setPageBrightTime, resetPageBrightTime, pauseDropWristScreenOff, resetDropWristScreenOff } from "@zos/display";
import { localStorage } from "@zos/storage";

// ASECL 2A Shift 2026 Calendar (Jul-Dec 2026 from card)
// N=Normal, Y=Yellow(休息日), R=Red(例假/國定), B=Blue(組休日), P=Purple(組休日優)
const CAL_2026 = {
  7:  {1:"B",2:"B",3:"Y",6:"B",7:"R",10:"B",11:"Y",14:"Y",15:"P",18:"R",19:"Y",22:"R",23:"B",26:"B",27:"R",30:"B",31:"Y"},
  8:  {3:"B",4:"R",7:"B",8:"Y",11:"Y",12:"B",15:"R",16:"B",19:"R",20:"B",23:"R",24:"B",27:"B",28:"Y",31:"B"},
  9:  {1:"R",4:"B",5:"Y",8:"Y",9:"B",12:"R",13:"Y",16:"R",17:"B",20:"B",21:"R",24:"B",25:"Y",28:"R",29:"B"},
  10: {2:"B",3:"Y",6:"Y",7:"B",10:"R",11:"Y",14:"R",15:"B",18:"P",19:"R",22:"B",23:"Y",26:"B",27:"R",30:"B",31:"Y"},
  11: {3:"Y",4:"B",7:"R",8:"Y",11:"R",12:"B",15:"B",16:"R",19:"B",20:"Y",23:"B",24:"R",27:"B",28:"Y"},
  12: {1:"Y",2:"B",5:"R",6:"Y",9:"R",10:"B",13:"P",14:"R",17:"B",18:"Y",21:"B",22:"R",25:"R",26:"Y",29:"R",30:"B"}
};

const TYPE_META = {
  N: { label: "Normal 平日", color: 0x546e7a, bg: 0x1c2529 },
  Y: { label: "Yellow 休息日", color: 0xffd54f, bg: 0x332900 },
  R: { label: "Red 例/國假日", color: 0xff5252, bg: 0x330d0d },
  B: { label: "Blue 組休日", color: 0x40c4ff, bg: 0x0a2636 },
  P: { label: "Purple 組休日(優)", color: 0xe040fb, bg: 0x2b0b33 }
};

function calcShiftNtd(type, hours, baseMonthly, purpleMult) {
  const hr = baseMonthly / 240;
  if (type === "N") {
    const reg = Math.min(8, hours) * hr;
    const ot1 = Math.max(0, Math.min(2, hours - 8)) * hr * 1.34;
    const ot2 = Math.max(0, hours - 10) * hr * 1.67;
    return reg + ot1 + ot2;
  }
  if (type === "Y" || type === "B") {
    const h1 = Math.min(2, hours) * hr * 1.34;
    const h2 = Math.max(0, Math.min(6, hours - 2)) * hr * 1.67;
    const h3 = Math.max(0, hours - 8) * hr * 2.67;
    return h1 + h2 + h3;
  }
  if (type === "R") {
    const h1 = Math.min(8, hours) * hr * 2.0;
    const h2 = Math.max(0, hours - 8) * hr * 2.67;
    return h1 + h2;
  }
  if (type === "P") {
    return hours * hr * purpleMult;
  }
  return hours * hr;
}

Page({
  state: {
    tab: 0, // 0=Shift, 1=Calc, 2=Total
    month: 12,
    day: 14,
    hours: 8,
    overrideType: "",
    baseSalary: 39300,
    fxRate: 1.82,
    purpleMult: 2.0,
    logs: {}, // "12-14": { type, hours, ntd }
    calcInput: "1000",
    ntdToPhp: true,
    calcMult: 1.0
  },

  widgets: [],
  addW(type, props) {
    const w = hmUI.createWidget(type, props);
    this.widgets.push(w);
    return w;
  },
  clearW() {
    while (this.widgets.length) {
      try { hmUI.deleteWidget(this.widgets.pop()); } catch (e) {}
    }
  },

  onInit() {
    try {
      setPageBrightTime({ brightTime: 180000 });
      pauseDropWristScreenOff({ duration: 180000 });
    } catch (e) {}
    try {
      const d = new Date();
      const m = d.getMonth() + 1;
      const day = d.getDate();
      if (m >= 7 && m <= 12) { this.state.month = m; this.state.day = day; }
      const saved = localStorage.getItem("asecl_pay_state", "");
      if (saved) {
        const p = JSON.parse(saved);
        if (p.baseSalary) this.state.baseSalary = p.baseSalary;
        if (p.fxRate) this.state.fxRate = p.fxRate;
        if (p.purpleMult) this.state.purpleMult = p.purpleMult;
        if (p.logs) this.state.logs = p.logs;
      }
    } catch (e) {}
  },

  onResume() {
    try {
      setPageBrightTime({ brightTime: 180000 });
      pauseDropWristScreenOff({ duration: 180000 });
    } catch (e) {}
  },

  saveData() {
    try {
      localStorage.setItem("asecl_pay_state", JSON.stringify({
        baseSalary: this.state.baseSalary,
        fxRate: this.state.fxRate,
        purpleMult: this.state.purpleMult,
        logs: this.state.logs
      }));
    } catch (e) {}
  },

  getDayType(m, d) {
    if (this.state.overrideType) return this.state.overrideType;
    return (CAL_2026[m] && CAL_2026[m][d]) || "N";
  },

  build() { try { setPageBrightTime({ brightTime: 180000 }); pauseDropWristScreenOff({ duration: 180000 }); } catch (e) {} this.render(); },
  onDestroy() {
    this.saveData();
    this.clearW();
    try { resetPageBrightTime(); resetDropWristScreenOff(); } catch (e) {}
  },

  render() {
    this.clearW();
    this.addW(hmUI.widget.FILL_RECT, { x: 0, y: 0, w: 480, h: 480, color: 0x000000 });

    // Top 3 Tabs
    const tabs = ["Shift 班別", "Calc 換算", "Total 統計"];
    tabs.forEach((label, idx) => {
      const active = this.state.tab === idx;
      this.addW(hmUI.widget.BUTTON, {
        x: 72 + idx * 114, y: 34, w: 108, h: 36, radius: 18,
        normal_color: active ? 0x00c853 : 0x1c1c1c,
        press_color: 0x009624,
        text: label, text_size: 15,
        color: active ? 0x000000 : 0xffffff,
        click_func: () => { this.state.tab = idx; this.render(); }
      });
    });

    if (this.state.tab === 0) {
      // SCREEN 1: Shift Logger
      const m = this.state.month;
      const d = this.state.day;
      const curType = this.getDayType(m, d);
      const meta = TYPE_META[curType];
      const ntd = calcShiftNtd(curType, this.state.hours, this.state.baseSalary, this.state.purpleMult);
      const php = ntd * this.state.fxRate;
      const key = `${m}-${d}`;
      const isLogged = !!this.state.logs[key];

      // Date Stepper
      this.addW(hmUI.widget.BUTTON, {
        x: 84, y: 80, w: 48, h: 38, radius: 19,
        normal_color: 0x263238, press_color: 0x455a64,
        text: "<", text_size: 20, color: 0xffffff,
        click_func: () => {
          this.state.overrideType = "";
          if (this.state.day > 1) this.state.day--;
          else if (this.state.month > 7) { this.state.month--; this.state.day = 30; }
          this.render();
        }
      });

      this.addW(hmUI.widget.TEXT, {
        x: 138, y: 80, w: 204, h: 38,
        text: `2026/${m}/${d} (2A)`,
        color: 0xffffff, text_size: 21,
        align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V
      });

      this.addW(hmUI.widget.BUTTON, {
        x: 348, y: 80, w: 48, h: 38, radius: 19,
        normal_color: 0x263238, press_color: 0x455a64,
        text: ">", text_size: 20, color: 0xffffff,
        click_func: () => {
          this.state.overrideType = "";
          if (this.state.day < 31) this.state.day++;
          else if (this.state.month < 12) { this.state.month++; this.state.day = 1; }
          this.render();
        }
      });

      // Shift Color Badge (tap to cycle color if needed)
      this.addW(hmUI.widget.BUTTON, {
        x: 90, y: 126, w: 300, h: 42, radius: 12,
        normal_color: meta.bg, press_color: 0x333333,
        text: meta.label + (isLogged ? " ✓" : ""),
        text_size: 19, color: meta.color,
        click_func: () => {
          const order = ["N", "Y", "R", "B", "P"];
          this.state.overrideType = order[(order.indexOf(curType) + 1) % order.length];
          this.render();
        }
      });

      // Pay Display Card
      this.addW(hmUI.widget.FILL_RECT, { x: 64, y: 176, w: 352, h: 92, radius: 14, color: 0x141414 });
      this.addW(hmUI.widget.TEXT, {
        x: 74, y: 182, w: 332, h: 42,
        text: `NT$ ${Math.round(ntd).toLocaleString()}`,
        color: 0xffd54f, text_size: 30,
        align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V
      });
      this.addW(hmUI.widget.TEXT, {
        x: 74, y: 224, w: 332, h: 36,
        text: `≈ ₱ ${Math.round(php).toLocaleString()} (${this.state.hours} hrs)`,
        color: 0x00e676, text_size: 21,
        align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V
      });

      // Hours Buttons: 8h Reg | 10h OT | 12h OT
      [8, 10, 12].forEach((h, idx) => {
        const sel = this.state.hours === h;
        this.addW(hmUI.widget.BUTTON, {
          x: 68 + idx * 116, y: 278, w: 110, h: 44, radius: 12,
          normal_color: sel ? 0x1565c0 : 0x1f2937, press_color: 0x1976d2,
          text: h === 8 ? "8h Reg" : `${h}h OT`,
          text_size: 18, color: 0xffffff,
          click_func: () => { this.state.hours = h; this.render(); }
        });
      });

      // Save / Remove Log Button
      this.addW(hmUI.widget.BUTTON, {
        x: 110, y: 334, w: 165, h: 44, radius: 22,
        normal_color: 0x00c853, press_color: 0x009624,
        text: isLogged ? "Update 更新" : "Log Duty 紀錄",
        text_size: 17, color: 0x000000,
        click_func: () => {
          this.state.logs[key] = { type: curType, hours: this.state.hours, ntd };
          this.saveData();
          this.render();
        }
      });

      if (isLogged) {
        this.addW(hmUI.widget.BUTTON, {
          x: 285, y: 334, w: 85, h: 44, radius: 22,
          normal_color: 0xb71c1c, press_color: 0xe53935,
          text: "Del 刪", text_size: 16, color: 0xffffff,
          click_func: () => {
            delete this.state.logs[key];
            this.saveData();
            this.render();
          }
        });
      }

      this.addW(hmUI.widget.TEXT, {
        x: 80, y: 386, w: 320, h: 30,
        text: `Base: NT$${this.state.baseSalary} | 1 NTD = ₱${this.state.fxRate}`,
        color: 0x777777, text_size: 14,
        align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V
      });
      return;
    }

    if (this.state.tab === 1) {
      // SCREEN 2: NTD <-> PHP & Multiplier Calculator
      const raw = parseFloat(this.state.calcInput || "0") || 0;
      const resVal = this.state.ntdToPhp
        ? raw * this.state.calcMult * this.state.fxRate
        : (raw * this.state.calcMult) / this.state.fxRate;

      this.addW(hmUI.widget.FILL_RECT, { x: 64, y: 78, w: 352, h: 74, radius: 12, color: 0x141414 });
      this.addW(hmUI.widget.TEXT, {
        x: 76, y: 82, w: 230, h: 32,
        text: `${this.state.ntdToPhp ? "NT$" : "₱"} ${this.state.calcInput || "0"} ×${this.state.calcMult}`,
        color: 0xffffff, text_size: 20, align_h: hmUI.align.LEFT, align_v: hmUI.align.CENTER_V
      });
      this.addW(hmUI.widget.TEXT, {
        x: 76, y: 114, w: 230, h: 34,
        text: `= ${this.state.ntdToPhp ? "₱" : "NT$"} ${resVal.toFixed(1)}`,
        color: 0x00e676, text_size: 22, align_h: hmUI.align.LEFT, align_v: hmUI.align.CENTER_V
      });

      this.addW(hmUI.widget.BUTTON, {
        x: 312, y: 92, w: 94, h: 46, radius: 12,
        normal_color: 0x0038a8, press_color: 0x1565c0,
        text: "Swap ⇄", text_size: 16, color: 0xffffff,
        click_func: () => { this.state.ntdToPhp = !this.state.ntdToPhp; this.render(); }
      });

      // Multiplier Pills
      [1.0, 1.34, 1.67, 2.0].forEach((mult, idx) => {
        const active = this.state.calcMult === mult;
        this.addW(hmUI.widget.BUTTON, {
          x: 68 + idx * 88, y: 158, w: 82, h: 34, radius: 10,
          normal_color: active ? 0xffd54f : 0x222222, press_color: 0x444444,
          text: `${mult}x`, text_size: 16, color: active ? 0x000000 : 0xffffff,
          click_func: () => { this.state.calcMult = mult; this.render(); }
        });
      });

      // Number Pad
      const rows = [
        ["1","2","3","4","5"],
        ["6","7","8","9","0"],
        [".","DEL","CLR"]
      ];
      rows.forEach((rk, rIdx) => {
        const kw = rk.length === 5 ? 68 : 112;
        const gap = 5;
        const sx = Math.floor((480 - (rk.length * (kw + gap) - gap)) / 2);
        const y = 200 + rIdx * 54;
        rk.forEach((k, kIdx) => {
          this.addW(hmUI.widget.BUTTON, {
            x: sx + kIdx * (kw + gap), y, w: kw, h: 48, radius: 10,
            normal_color: k === "CLR" ? 0xb71c1c : (k === "DEL" ? 0x424242 : 0x1c1c1c),
            press_color: 0x00c853,
            text: k, text_size: 20, color: 0xffffff,
            click_func: () => {
              if (k === "CLR") this.state.calcInput = "";
              else if (k === "DEL") this.state.calcInput = this.state.calcInput.slice(0, -1);
              else if (this.state.calcInput.length < 9) this.state.calcInput += k;
              this.render();
            }
          });
        });
      });
      return;
    }

    // SCREEN 3: Monthly Summary & Settings
    const entries = Object.entries(this.state.logs).filter(([k]) => k.startsWith(`${this.state.month}-`));
    let totNtd = 0, totHrs = 0, holDays = 0;
    for (const [, v] of entries) {
      totNtd += v.ntd;
      totHrs += v.hours;
      if (v.type !== "N") holDays++;
    }

    this.addW(hmUI.widget.FILL_RECT, { x: 64, y: 80, w: 352, h: 112, radius: 14, color: 0x141414 });
    this.addW(hmUI.widget.TEXT, {
      x: 74, y: 86, w: 332, h: 28,
      text: `Month ${this.state.month} Logged: ${entries.length} days (${totHrs}h)`,
      color: 0x4fc3f7, text_size: 17, align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V
    });
    this.addW(hmUI.widget.TEXT, {
      x: 74, y: 116, w: 332, h: 38,
      text: `NT$ ${Math.round(totNtd).toLocaleString()}`,
      color: 0xffd54f, text_size: 28, align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V
    });
    this.addW(hmUI.widget.TEXT, {
      x: 74, y: 156, w: 332, h: 30,
      text: `≈ ₱ ${Math.round(totNtd * this.state.fxRate).toLocaleString()} | Holiday Shifts: ${holDays}`,
      color: 0x00e676, text_size: 17, align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V
    });

    // Editable Settings: Base Salary, FX Rate, Purple Multiplier
    const settings = [
      { label: `Base: NT$${this.state.baseSalary}`, minus: () => { this.state.baseSalary = Math.max(20000, this.state.baseSalary - 100); }, plus: () => { this.state.baseSalary += 100; } },
      { label: `Rate: ₱${this.state.fxRate.toFixed(2)}`, minus: () => { this.state.fxRate = Math.max(1.0, +(this.state.fxRate - 0.02).toFixed(2)); }, plus: () => { this.state.fxRate = +(this.state.fxRate + 0.02).toFixed(2); } },
      { label: `Purple: ${this.state.purpleMult.toFixed(2)}x`, minus: () => { this.state.purpleMult = Math.max(1.34, +(this.state.purpleMult - 0.33).toFixed(2)); }, plus: () => { this.state.purpleMult = Math.min(3.0, +(this.state.purpleMult + 0.33).toFixed(2)); } }
    ];

    settings.forEach((st, idx) => {
      const y = 202 + idx * 54;
      this.addW(hmUI.widget.BUTTON, {
        x: 74, y, w: 54, h: 44, radius: 12,
        normal_color: 0x263238, press_color: 0x455a64,
        text: "-", text_size: 22, color: 0xffffff,
        click_func: () => { st.minus(); this.saveData(); this.render(); }
      });
      this.addW(hmUI.widget.TEXT, {
        x: 134, y, w: 212, h: 44,
        text: st.label, color: 0xffffff, text_size: 19,
        align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V
      });
      this.addW(hmUI.widget.BUTTON, {
        x: 352, y, w: 54, h: 44, radius: 12,
        normal_color: 0x263238, press_color: 0x455a64,
        text: "+", text_size: 22, color: 0xffffff,
        click_func: () => { st.plus(); this.saveData(); this.render(); }
      });
    });

    this.addW(hmUI.widget.BUTTON, {
      x: 155, y: 372, w: 170, h: 38, radius: 19,
      normal_color: 0xb71c1c, press_color: 0xe53935,
      text: "Clear Month 清除", text_size: 15, color: 0xffffff,
      click_func: () => {
        for (const k of Object.keys(this.state.logs)) {
          if (k.startsWith(`${this.state.month}-`)) delete this.state.logs[k];
        }
        this.saveData();
        this.render();
      }
    });
  }
});
