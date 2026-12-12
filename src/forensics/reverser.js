export class ForensicReverser {
  constructor() {
    this.active = false;
  }

  async computeLensHash(manifestString) {
    const encoder = new TextEncoder();
    const data = encoder.encode(manifestString);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  embedWatermark(canvas, hashHex) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const imgData = ctx.getImageData(0, 0, 64, 1);
    for (let i = 0; i < 64; i++) {
      const bit = parseInt(hashHex[i % hashHex.length], 16) % 2;
      imgData.data[i * 4 + 2] = (imgData.data[i * 4 + 2] & 0xFE) | bit;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  extractWatermarkBits(canvas) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return '';
    const imgData = ctx.getImageData(0, 0, 64, 1);
    let bits = '';
    for (let i = 0; i < 64; i++) {
      bits += (imgData.data[i * 4 + 2] & 1).toString();
    }
    return bits;
  }

  verifyHashMatchesWatermark(hashHex, extractedBits) {
    let expectedBits = '';
    for (let i = 0; i < 64; i++) {
      expectedBits += (parseInt(hashHex[i % hashHex.length], 16) % 2).toString();
    }
    return expectedBits === extractedBits;
  }

  invertTransform(ctx, videoElement, landmarks, manifest) {
    ctx.save();
    const warpFactor = manifest?.capabilities?.warpScale ?? 1.0;
    const invScale = warpFactor !== 0 ? 1 / warpFactor : 1.0;
    ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2);
    ctx.scale(invScale, invScale);
    ctx.translate(-ctx.canvas.width / 2, -ctx.canvas.height / 2);
    if (manifest?.capabilities?.colorInvertible) {
      ctx.filter = 'contrast(100%) saturate(100%)';
    }
    ctx.drawImage(videoElement, 0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
  }
}
