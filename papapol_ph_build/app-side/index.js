function str2buf(str) {
  const buf = new ArrayBuffer(str.length * 2);
  const view = new Uint16Array(buf);
  for (let i = 0; i < str.length; i++) view[i] = str.charCodeAt(i);
  return buf;
}
function buf2str(buf) {
  return String.fromCharCode.apply(null, new Uint16Array(buf));
}
AppSideService({
  onInit() {
    messaging.peerSocket.addListener("message", async (payload) => {
      try {
        const req = JSON.parse(buf2str(payload));
        if (req.type === "TRANSLATE") {
          const { text, sl, tl, id } = req;
          const url = "https://googleapis.com" + sl + "&tl=" + tl + "&dt=t&dt=rm&q=" + encodeURIComponent(text);
          const res = await fetch({ url, method: "GET" });
          const body = typeof res.body === "string" ? JSON.parse(res.body) : res.body;
          let translated = "", pinyin = "";
          if (Array.isArray(body) && Array.isArray(body[0])) {
            body[0].forEach((seg) => {
              if (seg[0]) translated += seg[0];
              if (seg[2]) pinyin += seg[2];
            });
          }
          const reply = JSON.stringify({ type: "TRANSLATE_RESULT", id, ok: true, source: text, zh: sl === "en" ? translated : text, en: sl === "en" ? text : translated, py: pinyin || "" });
          messaging.peerSocket.send(str2buf(reply));
        }
      } catch (err) {
        messaging.peerSocket.send(str2buf(JSON.stringify({ type: "TRANSLATE_RESULT", ok: false })));
      }
    });
  },
  onRun() {},
  onDestroy() {}
});
