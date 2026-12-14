import { createConnect, send } from '@zos/ble'

App({
  globalData: {
    bleReady: false,
    onMessageCallback: null
  },
  onCreate() {
    try {
      createConnect((index, data, size) => {
        try {
          const text = this.buf2str(data)
          const msg = JSON.parse(text)
          if (typeof this.globalData.onMessageCallback === 'function') {
            this.globalData.onMessageCallback(msg)
          }
        } catch (e) {}
      })
      this.globalData.bleReady = true
    } catch (e) {
      this.globalData.bleReady = false
    }
  },
  sendToPhone(payload) {
    try {
      const str = JSON.stringify(payload)
      const buf = this.str2buf(str)
      send(buf, buf.byteLength)
      return true
    } catch (e) {
      return false
    }
  },
  str2buf(str) {
    const buf = new ArrayBuffer(str.length * 2)
    const view = new Uint16Array(buf)
    for (let i = 0; i < str.length; i++) {
      view[i] = str.charCodeAt(i)
    }
    return buf
  },
  buf2str(buf) {
    return String.fromCharCode.apply(null, new Uint16Array(buf))
  },
  onDestroy() {}
})
