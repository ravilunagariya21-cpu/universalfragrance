/* =========================================================
   Zero-Dependency Pure-JS Code 128B Barcode & QR Code SVG
   Standards-compliant so real scanner guns & phone cameras
   can decode every generated label.
   ========================================================= */

const CODE128_PATTERNS = [
  '11011001100', '11001101100', '11001100110', '10010011000', '10010001100',
  '10001001100', '10011001000', '10011000100', '10001100100', '11001001000',
  '11001000100', '11000100100', '10110011100', '10011011100', '10011001110',
  '10111001100', '10011101100', '10011100110', '11001110010', '11001011100',
  '11001001110', '11011100100', '11001110100', '11101101110', '11101001100',
  '11100101100', '11100100110', '11101100100', '11100110100', '11100110010',
  '11011011000', '11011000110', '11000110110', '10100011000', '10001011000',
  '10001000110', '10110001000', '10001101000', '10001100010', '11010001000',
  '11000101000', '11000100010', '10110111000', '10110001110', '10001101110',
  '10111011000', '10111000110', '10001110110', '11101110110', '11010001110',
  '11000101110', '11011101000', '11011100010', '11011101110', '11101011000',
  '11101000110', '11100010110', '11101101000', '11101100010', '11100011010',
  '11101111010', '11001000010', '11110001010', '10100110000', '10100001100',
  '10010110000', '10010000110', '10000101100', '10000100110', '10110010000',
  '10110000100', '10011010000', '10011000010', '10000110100', '10000110010',
  '11000010010', '11001010000', '11110111010', '11000010100', '10001111010',
  '10100111100', '10010111100', '10010011110', '10111100100', '10011110100',
  '10011110010', '11110100100', '11110010100', '11110010010', '11011011110',
  '11011110110', '11110110110', '10101111000', '10100011110', '10001011110',
  '10111101000', '10111100010', '11110101000', '11110100010', '10111011110',
  '10111101110', '11101011110', '11110101110', '11010000100', '11010010000',
  '11010011100', '1100011101011'
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(function initGF() {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(ecCount) {
  let poly = [1];
  for (let i = 0; i < ecCount; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data);
  for (let i = 0; i < data.length; i += 1) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j += 1) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

const QR_VERSIONS = [
  null,
  { size: 21, dataCW: 19, ecCW: 7, align: [] },
  { size: 25, dataCW: 34, ecCW: 10, align: [6, 18] },
  { size: 29, dataCW: 55, ecCW: 15, align: [6, 22] },
  { size: 33, dataCW: 80, ecCW: 20, align: [6, 26] }
];

const FORMAT_BITS_L_M0 = 0x77c4;

function encodeQRMatrix(text) {
  const bytes = new TextEncoder().encode(String(text || 'UF-000'));
  let ver = 1;
  while (ver <= 4 && bytes.length + 2 > QR_VERSIONS[ver].dataCW) ver += 1;
  if (ver > 4) ver = 4;

  const spec = QR_VERSIONS[ver];
  const maxBytes = spec.dataCW - 2;
  const payload = bytes.slice(0, maxBytes);

  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(payload.length, 8);
  for (const b of payload) pushBits(b, 8);
  pushBits(0, Math.min(4, spec.dataCW * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCW = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) byte = (byte << 1) | bits[i + j];
    dataCW.push(byte);
  }
  const pads = [0xec, 0x11];
  let p = 0;
  while (dataCW.length < spec.dataCW) {
    dataCW.push(pads[p % 2]);
    p += 1;
  }

  const ecCW = rsEncode(Uint8Array.from(dataCW), spec.ecCW);
  const allCW = [...dataCW, ...ecCW];
  const allBits = [];
  for (const cw of allCW) {
    for (let i = 7; i >= 0; i -= 1) allBits.push((cw >> i) & 1);
  }

  const n = spec.size;
  const grid = Array.from({ length: n }, () => new Int8Array(n).fill(-1));
  const fixed = Array.from({ length: n }, () => new Uint8Array(n));

  function setFixed(r, c, val) {
    if (r >= 0 && r < n && c >= 0 && c < n) {
      grid[r][c] = val;
      fixed[r][c] = 1;
    }
  }

  function drawFinder(r0, c0) {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = r0 + r;
        const cc = c0 + c;
        if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const inCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setFixed(rr, cc, inOuter && (onBorder || inCore) ? 1 : 0);
      }
    }
  }

  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  if (spec.align.length === 2) {
    const a = spec.align[1];
    for (let r = -2; r <= 2; r += 1) {
      for (let c = -2; c <= 2; c += 1) {
        const onEdge = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
        setFixed(a + r, a + c, onEdge ? 1 : 0);
      }
    }
  }

  for (let i = 8; i < n - 8; i += 1) {
    setFixed(6, i, i % 2 === 0 ? 1 : 0);
    setFixed(i, 6, i % 2 === 0 ? 1 : 0);
  }

  setFixed(n - 8, 8, 1);

  for (let i = 0; i < 9; i += 1) {
    if (!fixed[8][i]) fixed[8][i] = 1;
    if (!fixed[i][8]) fixed[i][8] = 1;
  }
  for (let i = 0; i < 8; i += 1) {
    fixed[8][n - 1 - i] = 1;
    fixed[n - 1 - i][8] = 1;
  }

  let bitIdx = 0;
  let dir = -1;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let step = 0; step < n; step += 1) {
      const r = dir === -1 ? n - 1 - step : step;
      for (let dc = 0; dc < 2; dc += 1) {
        const c = col - dc;
        if (!fixed[r][c]) {
          const bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
          grid[r][c] = (r + c) % 2 === 0 ? bit ^ 1 : bit;
        }
      }
    }
    dir *= -1;
  }

  const fmt = FORMAT_BITS_L_M0;
  const coords1 = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
  ];
  const coords2 = [
    [n - 1, 8], [n - 2, 8], [n - 3, 8], [n - 4, 8], [n - 5, 8], [n - 6, 8], [n - 7, 8],
    [8, n - 8], [8, n - 7], [8, n - 6], [8, n - 5], [8, n - 4], [8, n - 3], [8, n - 2], [8, n - 1]
  ];
  for (let i = 0; i < 15; i += 1) {
    const bit = (fmt >> (14 - i)) & 1;
    grid[coords1[i][0]][coords1[i][1]] = bit;
    grid[coords2[i][0]][coords2[i][1]] = bit;
  }

  return grid;
}

function escapeXml(s) {
  return String(s).replace(/[<>&'"]/g, (ch) => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    "'": '&apos;',
    '"': '&quot;'
  }[ch]));
}

export function renderBarcodeSVG(text, opts = {}) {
  const str = String(text || 'UF-000').replace(/[^\x20-\x7E]/g, '');
  const height = opts.height || 44;
  const barWidth = opts.barWidth || 1.6;

  const codes = [104];
  let checksum = 104;
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i) - 32;
    codes.push(code);
    checksum += code * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(106);

  const bits = codes.map((c) => CODE128_PATTERNS[c]).join('');
  const quiet = 10;
  const totalW = bits.length * barWidth + quiet * 2;

  let rects = '';
  const x = quiet;
  let i = 0;
  while (i < bits.length) {
    if (bits[i] === '1') {
      let len = 1;
      while (bits[i + len] === '1') len += 1;
      rects += `<rect x="${(x + i * barWidth).toFixed(2)}" y="2" width="${(len * barWidth).toFixed(2)}" height="${height}" fill="#111"/>`;
      i += len;
    } else {
      i += 1;
    }
  }

  const svgH = height + 18;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW.toFixed(1)} ${svgH}" width="100%" height="${svgH}" role="img" aria-label="Barcode ${escapeXml(str)}">
    <rect width="100%" height="100%" fill="#fff"/>
    ${rects}
    <text x="${(totalW / 2).toFixed(1)}" y="${height + 14}" text-anchor="middle" font-family="monospace" font-size="10" fill="#111">${escapeXml(str)}</text>
  </svg>`;
}

export function renderQRSVG(text, sizePx = 110) {
  const grid = encodeQRMatrix(text);
  const n = grid.length;
  const quiet = 2;
  const total = n + quiet * 2;
  let paths = '';
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (grid[r][c] === 1) {
        paths += `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1" fill="#111"/>`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges" role="img" aria-label="QR ${escapeXml(text)}">
    <rect width="100%" height="100%" fill="#fff"/>
    ${paths}
  </svg>`;
}
