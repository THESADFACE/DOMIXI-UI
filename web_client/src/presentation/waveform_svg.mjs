/**
 * Real-Peak SVG Waveform Renderer for Instant Replay and Dual-Waveform A/B Replay.
 */
export function renderWaveformSvg({ peaks = [], progress = 0, accent = 'burgundy', height = 52 } = {}) {
  const safePeaks = peaks && peaks.length ? peaks : Array.from({ length: 40 }, (_, i) => 0.12 + 0.1 * Math.abs(Math.sin(i * 0.6)));
  const count = safePeaks.length;
  const barW = 6;
  const gap = 3;
  const totalW = count * (barW + gap);
  const activeColor = accent === 'sage' ? '#426F5B' : '#853D3D';
  const idleColor = accent === 'sage' ? '#A4C3B2' : '#EB9C82';
  const playedIdx = Math.floor(Math.max(0, Math.min(1, progress)) * count);

  const rects = safePeaks
    .map((p, idx) => {
      const h = Math.max(6, Math.round(Math.min(1, p) * (height - 8)));
      const y = Math.round((height - h) / 2);
      const x = idx * (barW + gap);
      const fill = idx <= playedIdx && progress > 0 ? activeColor : idleColor;
      return `<rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="3" fill="${fill}" />`;
    })
    .join('');

  return `<svg viewBox="0 0 ${totalW} ${height}" width="100%" height="${height}" preserveAspectRatio="none" aria-hidden="true">${rects}</svg>`;
}
