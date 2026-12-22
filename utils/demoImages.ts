/**
 * Provides a high-resolution illustrative graphic of a real civic dual-issue:
 * A damaged asphalt road with hazardous potholes directly alongside an overflowing municipal sewage drain.
 */
export const getDemoCompoundImage = (): string => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
    <defs>
      <linearGradient id="roadGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#334155" />
        <stop offset="40%" stop-color="#1e293b" />
        <stop offset="100%" stop-color="#0f172a" />
      </linearGradient>
      <linearGradient id="sewageGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0d9488" stop-opacity="0.85" />
        <stop offset="50%" stop-color="#115e59" stop-opacity="0.9" />
        <stop offset="100%" stop-color="#042f2e" stop-opacity="0.95" />
      </linearGradient>
      <radialGradient id="potholeGrad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#020617" />
        <stop offset="70%" stop-color="#0f172a" />
        <stop offset="100%" stop-color="#1e293b" />
      </radialGradient>
      <pattern id="cracks" width="40" height="40" patternUnits="userSpaceOnUse">
        <path d="M 0,20 L 15,10 L 25,25 L 40,15" fill="none" stroke="#0f172a" stroke-width="2.5" opacity="0.6"/>
        <path d="M 20,0 L 25,18 L 15,30 L 20,40" fill="none" stroke="#020617" stroke-width="2" opacity="0.5"/>
      </pattern>
    </defs>

    <!-- Sky / Urban Horizon Background -->
    <rect x="0" y="0" width="800" height="200" fill="#cbd5e1" />
    <rect x="0" y="140" width="800" height="60" fill="#94a3b8" />
    
    <!-- Distant City Skyline / Trees -->
    <polygon points="40,200 80,110 120,200" fill="#64748b" opacity="0.7"/>
    <polygon points="100,200 150,90 200,200" fill="#475569" opacity="0.8"/>
    <rect x="230" y="80" width="70" height="120" fill="#64748b" opacity="0.6"/>
    <rect x="330" y="110" width="60" height="90" fill="#475569" opacity="0.5"/>
    <rect x="420" y="60" width="80" height="140" fill="#64748b" opacity="0.7"/>
    <polygon points="560,200 620,100 680,200" fill="#334155" opacity="0.8"/>

    <!-- Pavement Kerb / Footpath -->
    <rect x="0" y="190" width="800" height="30" fill="#e2e8f0" />
    <line x1="0" y1="190" x2="800" y2="190" stroke="#94a3b8" stroke-width="4" />
    <line x1="0" y1="220" x2="800" y2="220" stroke="#64748b" stroke-width="3" />

    <!-- Main Road Surface (PWD Jurisdiction) -->
    <rect x="0" y="220" width="800" height="380" fill="url(#roadGrad)" />
    <rect x="0" y="220" width="800" height="380" fill="url(#cracks)" />

    <!-- Broken Yellow Road Centerline -->
    <line x1="390" y1="220" x2="390" y2="280" stroke="#facc15" stroke-width="8" stroke-linecap="round" />
    <line x1="390" y1="330" x2="390" y2="410" stroke="#facc15" stroke-width="8" stroke-dasharray="25,15" stroke-linecap="round" />
    <line x1="390" y1="460" x2="390" y2="580" stroke="#facc15" stroke-width="9" stroke-linecap="round" />

    <!-- ============================================== -->
    <!-- ISSUE 1: SEVERE ROAD POTHOLE (PWD ROADS) -->
    <!-- ============================================== -->
    <g id="issue1-pothole">
      <!-- Outer jagged fracture -->
      <path d="M 120,380 C 150,330 240,320 280,350 C 310,380 320,440 270,490 C 220,530 140,510 110,470 C 90,430 100,400 120,380 Z" fill="url(#potholeGrad)" stroke="#090d16" stroke-width="5" />
      <!-- Inner deep cavity -->
      <ellipse cx="205" cy="425" rx="75" ry="50" fill="#020617" />
      <path d="M 160,410 Q 210,380 260,420 Q 220,460 170,440 Z" fill="#0b0f19" />
      <!-- Asphalt fracture lines radiating outward -->
      <path d="M 280,350 L 340,330 L 370,345" stroke="#0f172a" stroke-width="3" fill="none" />
      <path d="M 270,490 L 330,520 L 360,510" stroke="#020617" stroke-width="3.5" fill="none" />
      <path d="M 110,470 L 60,500 L 30,490" stroke="#0f172a" stroke-width="3" fill="none" />
      <path d="M 120,380 L 80,340 L 50,355" stroke="#0f172a" stroke-width="2.5" fill="none" />
      <!-- Crushed stones & gravel in pothole -->
      <circle cx="170" cy="430" r="6" fill="#64748b" />
      <circle cx="195" cy="450" r="8" fill="#475569" />
      <circle cx="230" cy="415" r="7" fill="#64748b" />
      <circle cx="215" cy="440" r="5" fill="#94a3b8" />
      
      <!-- Issue 1 Annotation Callout Badge -->
      <rect x="60" y="270" width="220" height="42" rx="10" fill="#1e1b4b" stroke="#6366f1" stroke-width="2" />
      <text x="75" y="292" font-family="sans-serif" font-size="12" font-weight="900" fill="#ffffff">CIVIC ISSUE 1: ROAD POTHOLE</text>
      <text x="75" y="304" font-family="sans-serif" font-size="9" font-weight="700" fill="#a5b4fc">PWD / Highways Engineering</text>
      <line x1="170" y1="312" x2="190" y2="360" stroke="#6366f1" stroke-width="2.5" stroke-dasharray="4,3" />
      <circle cx="190" cy="360" r="4" fill="#6366f1" />
    </g>

    <!-- ============================================== -->
    <!-- ISSUE 2: SEWAGE OVERFLOW DRAIN (SANITATION/LOCAL BODY) -->
    <!-- ============================================== -->
    <g id="issue2-sewage">
      <!-- Clogged / displaced iron manhole cover -->
      <ellipse cx="580" cy="360" rx="65" ry="32" fill="#334155" stroke="#1e293b" stroke-width="4" />
      <ellipse cx="580" cy="360" rx="50" ry="24" fill="#1e293b" stroke="#0f172a" stroke-width="2" />
      <!-- Displaced drain opening gap -->
      <ellipse cx="590" cy="355" rx="35" ry="16" fill="#042f2e" />

      <!-- Overflowing Stagnant Sewage wastewater pool spreading onto road -->
      <path d="M 520,360 C 460,370 430,420 460,470 C 490,520 560,560 630,550 C 710,540 760,480 740,420 C 720,380 660,345 590,355 Z" fill="url(#sewageGrad)" stroke="#14b8a6" stroke-width="2.5" opacity="0.9" />
      
      <!-- Stagnant bubbles and ripples on effluent surface -->
      <circle cx="510" cy="420" r="14" fill="#0f766e" opacity="0.6" stroke="#2dd4bf" stroke-width="1.5" />
      <circle cx="560" cy="460" r="18" fill="#115e59" opacity="0.7" stroke="#2dd4bf" stroke-width="2" />
      <circle cx="620" cy="440" r="12" fill="#0f766e" opacity="0.5" stroke="#5eead4" stroke-width="1.5" />
      <circle cx="540" cy="495" r="9" fill="#042f2e" opacity="0.8" />
      
      <!-- Liquid spill tongues trickling toward pothole -->
      <path d="M 450,440 Q 370,450 330,465 Q 360,485 440,470 Z" fill="#0d9488" opacity="0.85" />
      <path d="M 460,470 Q 390,500 360,525 Q 390,545 470,510 Z" fill="#042f2e" opacity="0.7" />

      <!-- Issue 2 Annotation Callout Badge -->
      <rect x="520" y="270" width="240" height="42" rx="10" fill="#042f2e" stroke="#14b8a6" stroke-width="2" />
      <text x="535" y="292" font-family="sans-serif" font-size="12" font-weight="900" fill="#ffffff">CIVIC ISSUE 2: SEWAGE OVERFLOW</text>
      <text x="535" y="304" font-family="sans-serif" font-size="9" font-weight="700" fill="#5eead4">Municipal Sewerage / Sanitation</text>
      <line x1="640" y1="312" x2="620" y2="380" stroke="#14b8a6" stroke-width="2.5" stroke-dasharray="4,3" />
      <circle cx="620" cy="380" r="4" fill="#14b8a6" />
    </g>

    <!-- Top Overlay Header Banner (Watermark Proof) -->
    <rect x="20" y="20" width="760" height="40" rx="8" fill="#0f172a" opacity="0.9" />
    <text x="40" y="45" font-family="sans-serif" font-size="13" font-weight="900" fill="#f8fafc" letter-spacing="1">
      COMPOUND CIVIC EVIDENCE: ROAD CARRIAGEWAY CRATER + SEWERAGE RUNOFF
    </text>
    <rect x="660" y="28" width="105" height="24" rx="6" fill="#e11d48" />
    <text x="670" y="44" font-family="sans-serif" font-size="10" font-weight="900" fill="#ffffff">2 AUTHORITIES</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

/**
 * Provides a fallback illustrative SVG for sewage/drainage overflow complaints
 * (used in place of unavailable external image assets).
 */
export const getSewageFallbackImage = (): string => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#0f172a" />
        <stop offset="100%" stop-color="#042f2e" />
      </linearGradient>
    </defs>
    <rect width="800" height="500" fill="url(#bg)" />
    <ellipse cx="400" cy="310" rx="220" ry="70" fill="#134e4a" stroke="#2dd4bf" stroke-width="3" opacity="0.85" />
    <ellipse cx="400" cy="270" rx="110" ry="42" fill="#334155" stroke="#1e293b" stroke-width="8" />
    <ellipse cx="400" cy="270" rx="85" ry="30" fill="#0f172a" />
    <circle cx="320" cy="330" r="14" fill="#0f766e" stroke="#5eead4" stroke-width="2" />
    <circle cx="485" cy="325" r="18" fill="#115e59" stroke="#5eead4" stroke-width="2" />
    <circle cx="410" cy="350" r="10" fill="#0d9488" stroke="#99f6e4" stroke-width="1.5" />
    <rect x="40" y="36" width="720" height="56" rx="12" fill="#020617" opacity="0.8" />
    <text x="400" y="72" text-anchor="middle" font-family="sans-serif" font-size="24" font-weight="900" fill="#5eead4" letter-spacing="1.5">SEWAGE &amp; DRAINAGE REPORT</text>
    <text x="400" y="445" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="700" fill="#cbd5e1">Municipal Sanitation &amp; Drainage Evidence Placeholder</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

/**
 * Provides a fallback illustrative SVG for vandalism/public safety complaints
 * (used in place of unavailable external image assets).
 */
export const getVandalismFallbackImage = (): string => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
    <defs>
      <linearGradient id="bgv" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#1e1b4b" />
        <stop offset="100%" stop-color="#3f1d2e" />
      </linearGradient>
    </defs>
    <rect width="800" height="500" fill="url(#bgv)" />
    <rect x="180" y="150" width="440" height="220" rx="18" fill="#0f172a" stroke="#f43f5e" stroke-width="3" opacity="0.85" />
    <path d="M 400 185 L 455 290 L 345 290 Z" fill="none" stroke="#fb7185" stroke-width="8" stroke-linejoin="round" />
    <line x1="400" y1="220" x2="400" y2="255" stroke="#fb7185" stroke-width="8" stroke-linecap="round" />
    <circle cx="400" cy="274" r="5" fill="#fb7185" />
    <text x="400" y="335" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="900" fill="#fda4af" letter-spacing="1.5">PUBLIC PROPERTY / VANDALISM</text>
    <text x="400" y="445" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="700" fill="#cbd5e1">Public Safety Incident Evidence Placeholder</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

