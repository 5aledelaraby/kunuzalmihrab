/* global AudioWorkletProcessor, registerProcessor, sampleRate */
/**
 * Kunuz Al Mihrab — the memorization page's live recitation (src/scripts/hifz/live.ts).
 * An AudioWorklet that turns the microphone's samples into 16 kHz mono (what speech recognition
 * uses) and posts them to the page every 100 ms. Nothing leaves the page from here.
 */
class HifzCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000;
    this.acc = 0;
    this.sum = 0;
    this.count = 0;
    this.out = new Float32Array(1600);
    this.len = 0;
  }
  process(inputs) {
    const input = inputs[0];
    const ch = input && input[0];
    if (ch) {
      for (let i = 0; i < ch.length; i++) {
        this.sum += ch[i];
        this.count++;
        this.acc += 1;
        if (this.acc >= this.ratio) {
          this.acc -= this.ratio;
          this.out[this.len++] = this.sum / this.count;
          this.sum = 0;
          this.count = 0;
          if (this.len === this.out.length) {
            this.port.postMessage(this.out, [this.out.buffer]);
            this.out = new Float32Array(1600);
            this.len = 0;
          }
        }
      }
    }
    return true;
  }
}
registerProcessor("hifz-capture", HifzCapture);
