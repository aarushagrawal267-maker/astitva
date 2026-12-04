/**
 * Server-rendered poster of The Haveli Alcove (instant, no 3D): an illustrated establishing view in the
 * room's palette until the artist's establishing still exists. Decorative; the label says what it is.
 */
export function AlcovePoster() {
  const holes: string[] = [];
  for (let r = 0; r < 9; r++)
    for (let c = 0; c < 5; c++) {
      const x = 84 + c * 13 + (r % 2 ? 6.5 : 0);
      const y = 150 + r * 13;
      if (x > 140) continue;
      holes.push(`M${x} ${y - 4.5}l1.6 2.9 2.9 1.6-2.9 1.6-1.6 2.9-1.6-2.9-2.9-1.6 2.9-1.6z`);
    }
  return (
    <figure className="vr-poster">
      <svg viewBox="0 0 640 480" role="img" aria-label="Illustration of The Haveli Alcove: a sandstone opening onto a lime-plastered room, a teak chowki in a pool of light from a jaali.">
        <defs>
          <linearGradient id="vrp-wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3b2117" />
            <stop offset="0.55" stopColor="#8a6448" />
            <stop offset="1" stopColor="#6d4a32" />
          </linearGradient>
          <linearGradient id="vrp-floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#6b4a30" />
            <stop offset="1" stopColor="#2a1810" />
          </linearGradient>
          <radialGradient id="vrp-pool" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffd59a" stopOpacity="0.75" />
            <stop offset="1" stopColor="#ffd59a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="vrp-lamp" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffb25c" stopOpacity="0.9" />
            <stop offset="1" stopColor="#ff9a3d" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="vrp-shaft" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffe2b0" stopOpacity="0.28" />
            <stop offset="1" stopColor="#ffe2b0" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="640" height="480" fill="#1d0d0b" />
        {/* back wall + side walls in perspective */}
        <polygon points="70,40 570,40 500,120 140,120" fill="#2c1912" />
        <rect x="140" y="120" width="360" height="200" fill="url(#vrp-wall)" />
        <polygon points="70,40 140,120 140,320 70,440" fill="#5a3b28" />
        <polygon points="570,40 500,120 500,320 570,440" fill="#4a2f20" />
        <polygon points="70,440 140,320 500,320 570,440" fill="url(#vrp-floor)" />
        {/* sandstone dado */}
        <rect x="140" y="262" width="360" height="58" fill="#a87c4c" opacity="0.85" />
        <polygon points="70,360 140,262 140,320 70,440" fill="#8a6038" opacity="0.8" />
        {/* dwar */}
        <rect x="290" y="168" width="60" height="152" fill="#1a0c07" />
        <rect x="284" y="160" width="72" height="10" fill="#4a2a16" />
        {/* niches + ledges */}
        <path d="M168 205h34v-22q-17-16-34 0z" fill="#3e2618" />
        <path d="M438 205h34v-22q-17-16-34 0z" fill="#3e2618" />
        <rect x="228" y="250" width="44" height="4" fill="#c79a62" />
        <rect x="368" y="250" width="44" height="4" fill="#c79a62" />
        {/* jaali on the left wall + shaft of light */}
        <path d="M80 270V160q30-36 60-10v120z" fill="#c9995c" />
        <path d={holes.join("")} fill="#fff0cc" />
        <polygon points="92,170 140,160 330,400 200,420" fill="url(#vrp-shaft)" />
        <ellipse cx="270" cy="392" rx="120" ry="30" fill="url(#vrp-pool)" />
        {/* diya */}
        <circle cx="128" cy="270" r="40" fill="url(#vrp-lamp)" />
        <ellipse cx="128" cy="276" rx="7" ry="3" fill="#b5862f" />
        <ellipse cx="128" cy="271" rx="1.6" ry="3.4" fill="#fff0c8" />
        {/* chowki + pieces as silhouettes */}
        <polygon points="250,352 390,352 404,364 236,364" fill="#9b6236" />
        <rect x="244" y="364" width="6" height="22" fill="#5d3518" />
        <rect x="390" y="364" width="6" height="22" fill="#5d3518" />
        <path d="M306 352c-14-6-14-30 0-38h-3v-6h34v6h-3c14 8 14 32 0 38z" fill="#c4923e" />
        <path d="M236 250c-6-3-6-14 0-18h28c6 4 6 15 0 18z" fill="#7d3a26" />
        <path d="M382 250v-34h16v34z" fill="#3d2a1a" />
        {/* trabeated opening on toda brackets */}
        <rect x="0" y="0" width="640" height="34" fill="#140806" />
        <rect x="0" y="0" width="56" height="480" fill="#140806" />
        <rect x="584" y="0" width="56" height="480" fill="#140806" />
        <path d="M56 34h528v14H56z" fill="#2b150e" />
        <path d="M56 48l26 14v-14zM584 48l-26 14v-14z" fill="#2b150e" />
      </svg>
      <figcaption className="vr-poster-label">Illustration · demo environment</figcaption>
    </figure>
  );
}
