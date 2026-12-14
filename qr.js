/* ==========================================================================
   Ember & Bloom — Pure-JS ISO/IEC 18004 QR Code Generator (Versions 1–6, EC-L)
   Zero external dependencies; renders scannable QR codes onto HTML5 Canvas.
   ========================================================================== */

(function (global) {
  "use strict";

  // Version specs for Error Correction Level L (Byte mode):
  // [version, size, dataCodewords, ecCodewordsPerBlock, numBlocks, alignmentCoords]
  const QR_VERSIONS = [
    null,
    { version: 1, size: 21, dataCw: 19, ecCw: 7, blocks: 1, align: [] },
    { version: 2, size: 25, dataCw: 34, ecCw: 10, blocks: 1, align: [6, 18] },
    { version: 3, size: 29, dataCw: 55, ecCw: 15, blocks: 1, align: [6, 22] },
    { version: 4, size: 33, dataCw: 80, ecCw: 20, blocks: 1, align: [6, 26] },
    { version: 5, size: 37, dataCw: 108, ecCw: 26, blocks: 1, align: [6, 30] },
    { version: 6, size: 41, dataCw: 136, ecCw: 18, blocks: 2, align: [6, 34] }
  ];

  // GF(256) with primitive polynomial 0x11D
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGalois() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const buffer = new Array(data.length + ecCount).fill(0);
    for (let i = 0; i < data.length; i++) buffer[i] = data[i];

    for (let i = 0; i < data.length; i++) {
      const coef = buffer[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          buffer[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return buffer.slice(data.length);
  }

  function encodeDataBits(bytes, spec) {
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) {
        bits.push((val >>> i) & 1);
      }
    };

    // Byte mode indicator (0100) + 8-bit character count (versions 1–9)
    pushBits(0b0100, 4);
    pushBits(bytes.length, 8);
    for (let i = 0; i < bytes.length; i++) {
      pushBits(bytes[i], 8);
    }

    const totalDataBits = spec.dataCw * 8;
    const termLen = Math.min(4, totalDataBits - bits.length);
    pushBits(0, termLen);

    while (bits.length % 8 !== 0) bits.push(0);

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let cw = 0;
      for (let b = 0; b < 8; b++) cw = (cw << 1) | bits[i + b];
      codewords.push(cw);
    }

    let padToggle = 0;
    while (codewords.length < spec.dataCw) {
      codewords.push(padToggle === 0 ? 0xec : 0x11);
      padToggle ^= 1;
    }

    // Split into blocks if blocks > 1 (all versions 1–6 have equal block sizes for EC-L)
    const blockSize = Math.floor(spec.dataCw / spec.blocks);
    const dataBlocks = [];
    const ecBlocks = [];
    for (let b = 0; b < spec.blocks; b++) {
      const slice = codewords.slice(b * blockSize, (b + 1) * blockSize);
      dataBlocks.push(slice);
      ecBlocks.push(rsEncode(slice, spec.ecCw));
    }

    const interleaved = [];
    for (let i = 0; i < blockSize; i++) {
      for (let b = 0; b < spec.blocks; b++) interleaved.push(dataBlocks[b][i]);
    }
    for (let i = 0; i < spec.ecCw; i++) {
      for (let b = 0; b < spec.blocks; b++) interleaved.push(ecBlocks[b][i]);
    }
    return interleaved;
  }

  function chooseSpec(byteLen) {
    // 4 bits mode + 8 bits len + 4 bits terminator = 2 bytes overhead
    const needed = byteLen + 2;
    for (let v = 1; v < QR_VERSIONS.length; v++) {
      if (QR_VERSIONS[v].dataCw >= needed) return QR_VERSIONS[v];
    }
    return QR_VERSIONS[QR_VERSIONS.length - 1];
  }

  function createMatrix(size) {
    return Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  }

  function placeFinder(matrix, reserved, r0, c0) {
    const size = matrix.length;
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const isCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        matrix[r][c] = inOuter && (isBorder || isCore) ? 1 : 0;
        reserved[r][c] = 1;
      }
    }
  }

  function placeAlignment(matrix, reserved, centerR, centerC) {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const r = centerR + dr;
        const c = centerC + dc;
        const isEdge = Math.abs(dr) === 2 || Math.abs(dc) === 2;
        const isCenter = dr === 0 && dc === 0;
        matrix[r][c] = isEdge || isCenter ? 1 : 0;
        reserved[r][c] = 1;
      }
    }
  }

  function computeFormatBits(mask) {
    // EC Level L = 01
    const data = (0b01 << 3) | mask;
    let rem = data << 10;
    const poly = 0b10100110111;
    for (let bit = 14; bit >= 10; bit--) {
      if ((rem >>> bit) & 1) {
        rem ^= poly << (bit - 10);
      }
    }
    return ((data << 10) | rem) ^ 0b101010000010010;
  }

  function placeFormatInfo(matrix, reserved, mask) {
    const size = matrix.length;
    const fmt = computeFormatBits(mask);

    for (let i = 0; i < 15; i++) {
      const bit = (fmt >>> (14 - i)) & 1;

      // Top-left horizontal & vertical
      if (i < 6) {
        matrix[8][i] = bit;
        reserved[8][i] = 1;
      } else if (i < 8) {
        matrix[8][i + 1] = bit;
        reserved[8][i + 1] = 1;
      } else {
        matrix[14 - i][8] = bit;
        reserved[14 - i][8] = 1;
      }

      // Bottom-left & top-right
      if (i < 7) {
        matrix[size - 1 - i][8] = bit;
        reserved[size - 1 - i][8] = 1;
      } else {
        matrix[8][size - 15 + i] = bit;
        reserved[8][size - 15 + i] = 1;
      }
    }
    // Fixed dark module
    matrix[size - 8][8] = 1;
    reserved[size - 8][8] = 1;
  }

  function maskCondition(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  }

  function penaltyScore(matrix) {
    const size = matrix.length;
    let score = 0;

    // Rule 1: consecutive runs >= 5
    for (let r = 0; r < size; r++) {
      let runRow = 1;
      let runCol = 1;
      for (let c = 1; c < size; c++) {
        if (matrix[r][c] === matrix[r][c - 1]) {
          runRow++;
          if (runRow === 5) score += 3;
          else if (runRow > 5) score += 1;
        } else {
          runRow = 1;
        }
        if (matrix[c][r] === matrix[c - 1][r]) {
          runCol++;
          if (runCol === 5) score += 3;
          else if (runCol > 5) score += 1;
        } else {
          runCol = 1;
        }
      }
    }

    // Rule 2: 2x2 blocks
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = matrix[r][c];
        if (v === matrix[r][c + 1] && v === matrix[r + 1][c] && v === matrix[r + 1][c + 1]) {
          score += 3;
        }
      }
    }
    return score;
  }

  function buildQRMatrix(text) {
    const encoder = new TextEncoder();
    const rawBytes = encoder.encode(String(text));
    const spec = chooseSpec(rawBytes.length);
    const maxPayload = spec.dataCw - 2;
    const bytes = rawBytes.slice(0, maxPayload);
    const codewords = encodeDataBits(bytes, spec);

    const size = spec.size;
    const base = createMatrix(size);
    const reserved = createMatrix(size);

    placeFinder(base, reserved, 0, 0);
    placeFinder(base, reserved, 0, size - 7);
    placeFinder(base, reserved, size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      const bit = i % 2 === 0 ? 1 : 0;
      base[6][i] = bit;
      reserved[6][i] = 1;
      base[i][6] = bit;
      reserved[i][6] = 1;
    }

    // Alignment patterns
    if (spec.align.length >= 2) {
      for (const r of spec.align) {
        for (const c of spec.align) {
          if (reserved[r][c] !== 1) {
            placeAlignment(base, reserved, r, c);
          }
        }
      }
    }

    // Reserve format areas before placing data
    placeFormatInfo(base, reserved, 0);

    // Place data bits in zig-zag order
    const bitStream = [];
    for (const cw of codewords) {
      for (let b = 7; b >= 0; b--) bitStream.push((cw >>> b) & 1);
    }

    let bestMatrix = null;
    let bestScore = Infinity;

    for (let mask = 0; mask < 8; mask++) {
      const m = base.map((row) => Int8Array.from(row));
      let bitIdx = 0;
      let dir = -1;
      for (let col = size - 1; col > 0; col -= 2) {
        if (col === 6) col--;
        for (let step = 0; step < size; step++) {
          const row = dir === -1 ? size - 1 - step : step;
          for (let offset = 0; offset < 2; offset++) {
            const c = col - offset;
            if (reserved[row][c] === 1) continue;
            const rawBit = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
            m[row][c] = maskCondition(mask, row, c) ? rawBit ^ 1 : rawBit;
          }
        }
        dir *= -1;
      }
      placeFormatInfo(m, reserved, mask);
      const s = penaltyScore(m);
      if (s < bestScore) {
        bestScore = s;
        bestMatrix = m;
      }
    }

    return bestMatrix;
  }

  function renderQRToCanvas(canvas, text, options = {}) {
    const matrix = buildQRMatrix(text);
    const size = matrix.length;
    const quiet = options.quietZone ?? 3;
    const pixelSize = options.size ?? 180;
    const darkColor = options.dark ?? "#1E1612";
    const lightColor = options.light ?? "#FFFFFF";

    const totalModules = size + quiet * 2;
    const scale = Math.max(2, Math.floor(pixelSize / totalModules));
    const finalDim = totalModules * scale;

    canvas.width = finalDim;
    canvas.height = finalDim;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = lightColor;
    ctx.fillRect(0, 0, finalDim, finalDim);

    ctx.fillStyle = darkColor;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (matrix[r][c] === 1) {
          ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
        }
      }
    }
    return canvas;
  }

  global.EBQR = {
    buildMatrix: buildQRMatrix,
    renderToCanvas: renderQRToCanvas
  };
})(window);
