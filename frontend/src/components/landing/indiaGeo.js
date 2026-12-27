// A simplified outline of India (lon, lat), used only to lay out a dotted map. It is a stylised
// illustration, not a survey-accurate boundary.
export const OUTLINE = [
  [74.3, 36.9], [76.0, 37.0], [77.8, 35.6], [79.2, 34.4], [78.9, 32.9], [79.8, 32.3], [78.7, 31.2], [80.3, 30.3], [81.1, 30.1], [80.2, 28.8],
  [82.0, 27.9], [83.8, 27.4], [85.8, 26.6], [88.1, 26.5], [88.1, 27.8], [88.9, 27.3], [89.9, 26.8], [91.6, 27.0], [92.8, 27.8], [94.5, 29.3],
  [96.2, 28.3], [97.4, 28.3], [96.8, 27.2], [95.9, 26.7], [95.1, 26.0], [94.6, 25.2], [94.3, 23.9], [93.4, 23.1], [93.1, 22.2], [92.5, 22.1],
  [92.0, 23.6], [91.4, 24.0], [91.0, 25.2], [90.1, 25.2], [89.8, 26.0], [89.0, 26.1], [88.6, 25.2], [88.4, 24.6], [88.8, 23.5], [88.7, 22.5],
  [89.0, 21.7], [87.0, 21.3], [86.9, 20.3], [85.5, 19.6], [84.5, 18.8], [83.2, 17.6], [82.2, 16.8], [80.9, 15.7], [80.3, 13.9], [80.3, 13.0],
  [79.8, 11.6], [79.3, 10.3], [78.2, 8.9], [77.5, 8.1], [76.6, 8.8], [76.2, 10.2], [75.3, 12.0], [74.6, 13.6], [74.1, 15.0], [73.7, 16.5],
  [73.0, 17.8], [72.8, 19.3], [72.7, 20.7], [72.6, 21.8], [72.3, 21.0], [71.0, 20.8], [70.2, 21.2], [69.2, 22.3], [68.8, 22.9], [68.3, 23.6],
  [68.7, 23.9], [69.5, 24.3], [70.3, 24.9], [71.0, 24.5], [70.9, 25.6], [70.0, 26.5], [70.4, 27.6], [71.9, 27.9], [73.0, 29.4], [74.5, 30.6],
  [75.0, 31.5], [74.6, 32.5], [74.0, 33.8], [73.8, 35.2],
];

export const W = 560, H = 620, SX = 0.93 * 19.5, SY = 19.5;
export const px = (lon) => 10 + (lon - 68) * SX;
export const py = (lat) => 10 + (37.5 - lat) * SY;

export const inside = (lon, lat) => {
  let c = false;
  for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
    const [xi, yi] = OUTLINE[i], [xj, yj] = OUTLINE[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

// One path of tiny round dots (a zero-length line with round caps), computed once
export const DOTS = (() => {
  let d = '';
  for (let lat = 7.8; lat <= 37; lat += 0.55) {
    for (let lon = 68.2; lon <= 97.5; lon += 0.55) {
      if (inside(lon, lat)) d += `M${px(lon).toFixed(1)} ${py(lat).toFixed(1)}h0`;
    }
  }
  return d;
})();

// A gentle curve from p to q that bows upwards
export function arcPath(p, q, maxBow = 70) {
  const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len, ny = dx / len;
  if (ny > 0) { nx = -nx; ny = -ny; }
  const bow = Math.min(maxBow, len * 0.3);
  return `M${p.x.toFixed(1)} ${p.y.toFixed(1)} Q${((p.x + q.x) / 2 + nx * bow).toFixed(1)} ${((p.y + q.y) / 2 + ny * bow).toFixed(1)} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
}
