# ZEPP OS / AMAZFIT BALANCE 2 STRICT RULES (NEVER VIOLATE)

1. **Required Files & Targets (`app.json` + `package.json`)**:
   - Always include a valid `package.json` (`{"name":"...","version":"1.0.0","private":true}`) or `zeus preview` fails with `package name is undefined`.
   - Always use `configVersion: "v3"` and target `"balance2"` with `deviceSource`: `9568512`, `9568513`, `9568515`, `designWidth: 480`.
   - Always copy `icon.png` into both `assets/` and `assets/balance2/`.

2. **Avoid `Missing App module scope` & ZML Crashes**:
   - Do NOT use `@zeppos/zml` (`BasePage` / `BaseApp`) unless strictly needed for `app-side` HTTP calls; use standard `App({})` and `Page({})` with `@zos/ui`, `@zos/storage`, `@zos/display`, `@zos/router`.
   - Wrap `app-side/index.js` fetch calls with `AbortController` timeouts and safe `try/catch` so phone disconnects never crash the watch.

3. **Prevent Watch Freeze & RAM Overflow**:
   - **Never stack widgets on re-render**: Track every created widget in `this.widgets = []` (`addW`) and call `clearW()` (`hmUI.deleteWidget`) at the start of every `render()`.
   - **Dictionary / Array Cap**: Keep offline lookup arrays at **<= 3,500 entries** in a flat array (`<= 280 KB`). Never build giant prefix-index maps on startup (`5,000+` items freeze Balance 2).
   - **Avoid heavy `localStorage.setItem` on every keystroke**: Save on action buttons (`Show Big`, `Log`, `onDestroy`) instead of every keyboard tap.

4. **Screen Wake & Circular Safe Zone (`480x480`)**:
   - Lock 3-minute screen wake (`setPageBrightTime({ brightTime: 180000 })` + `pauseDropWristScreenOff({ duration: 180000 })`) inside `onInit()`, `build()`, AND `onResume()`; reset in `onDestroy()`.
   - Keep interactive buttons inside the circular safe zone (`x: 46..434`, `y: 28..448`).

5. **Safe File Writing in Bash**:
   - Never use `node -e` with complex regexes or literal `\n` replacements on multi-line JS files; always write full files cleanly using `cat << 'EOF' > file.js`.
