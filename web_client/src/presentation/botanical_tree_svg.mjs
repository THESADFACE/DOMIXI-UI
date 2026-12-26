/**
 * Botanical Tree SVG Renderer across 5 growth stages with optional Tree Guard shield aura.
 * Uses DOMIXI Garden Sage (#426F5B), Mist (#E3EDE5), Studio Wine (#302126), Terracotta (#EB9C82).
 */
export function renderBotanicalTreeSvg({ stageKey = 'seed', guarded = false, size = 180 } = {}) {
  const aura = guarded
    ? `<circle cx="90" cy="86" r="76" fill="rgba(227,237,229,0.55)" stroke="#426F5B" stroke-width="2" stroke-dasharray="6 4" />
       <circle cx="90" cy="86" r="66" fill="none" stroke="#EB9C82" stroke-width="1.2" opacity="0.7" />`
    : `<circle cx="90" cy="86" r="68" fill="rgba(255,252,250,0.75)" />`;

  const soil = `<ellipse cx="90" cy="146" rx="52" ry="12" fill="#302126" opacity="0.16" />
                <path d="M52 146 Q90 132 128 146 Z" fill="#5C4045" opacity="0.35" />`;

  let plant = '';
  if (stageKey === 'seed') {
    plant = `
      <ellipse cx="90" cy="136" rx="14" ry="10" fill="#853D3D" />
      <path d="M90 128 Q94 118 100 116" stroke="#426F5B" stroke-width="3" fill="none" stroke-linecap="round" />
      <ellipse cx="102" cy="115" rx="7" ry="4" transform="rotate(-20 102 115)" fill="#426F5B" />
    `;
  } else if (stageKey === 'sprout') {
    plant = `
      <path d="M90 142 Q90 116 90 102" stroke="#426F5B" stroke-width="4.5" fill="none" stroke-linecap="round" />
      <path d="M90 114 Q70 102 64 114 Q76 126 90 118 Z" fill="#426F5B" />
      <path d="M90 108 Q112 94 118 108 Q106 122 90 112 Z" fill="#538870" />
    `;
  } else if (stageKey === 'sapling') {
    plant = `
      <rect x="85" y="96" width="10" height="48" rx="5" fill="#5C4045" />
      <circle cx="90" cy="78" r="28" fill="#426F5B" />
      <circle cx="72" cy="86" r="18" fill="#538870" />
      <circle cx="108" cy="86" r="18" fill="#538870" />
    `;
  } else if (stageKey === 'mature') {
    plant = `
      <path d="M84 144 L86 92 L94 92 L96 144 Z" fill="#302126" />
      <path d="M90 112 L72 96 M90 108 L108 94" stroke="#302126" stroke-width="4" stroke-linecap="round" />
      <circle cx="90" cy="64" r="34" fill="#426F5B" />
      <circle cx="64" cy="80" r="24" fill="#4D7E68" />
      <circle cx="116" cy="80" r="24" fill="#4D7E68" />
      <circle cx="90" cy="86" r="22" fill="#5A9178" />
    `;
  } else {
    // blooming
    plant = `
      <path d="M83 144 L86 90 L94 90 L97 144 Z" fill="#302126" />
      <circle cx="90" cy="62" r="36" fill="#426F5B" />
      <circle cx="62" cy="80" r="25" fill="#4D7E68" />
      <circle cx="118" cy="80" r="25" fill="#4D7E68" />
      <circle cx="90" cy="86" r="24" fill="#5A9178" />
      <circle cx="74" cy="56" r="6" fill="#EB9C82" />
      <circle cx="106" cy="60" r="7" fill="#F2B59E" />
      <circle cx="90" cy="44" r="6" fill="#FFE3C7" />
      <circle cx="66" cy="82" r="5" fill="#F2B59E" />
      <circle cx="114" cy="84" r="6" fill="#EB9C82" />
    `;
  }

  return `
    <svg viewBox="0 0 180 170" width="${size}" height="${Math.round(size * 0.94)}" aria-hidden="true">
      ${aura}
      ${soil}
      ${plant}
    </svg>
  `;
}
