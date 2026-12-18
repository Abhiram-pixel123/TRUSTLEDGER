export function LiquidChromeArtwork() {
  return (
    <svg
      viewBox="0 0 400 560"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="lc-bg" cx="52%" cy="44%" r="65%">
          <stop offset="0%" stopColor="#4c1d95" stopOpacity="0.48" />
          <stop offset="45%" stopColor="#be185d" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#040407" />
        </radialGradient>
        <linearGradient id="lc-chrome" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f9a8d4" />
          <stop offset="28%" stopColor="#c084fc" />
          <stop offset="56%" stopColor="#22d3ee" />
          <stop offset="82%" stopColor="#1e1b4b" />
          <stop offset="100%" stopColor="#f472b6" />
        </linearGradient>
        <radialGradient id="lc-orb1" cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="18%" stopColor="#f472b6" stopOpacity="0.88" />
          <stop offset="55%" stopColor="#6d28d9" stopOpacity="0.85" />
          <stop offset="88%" stopColor="#090914" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.7" />
        </radialGradient>
        <radialGradient id="lc-orb2" cx="32%" cy="28%" r="68%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="22%" stopColor="#38bdf8" stopOpacity="0.85" />
          <stop offset="65%" stopColor="#3b0764" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#ec4899" stopOpacity="0.6" />
        </radialGradient>
        <filter id="lc-blur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="24" />
        </filter>
      </defs>
      <rect width="400" height="560" fill="#040407" />
      <rect width="400" height="560" fill="url(#lc-bg)" />
      {/* Volumetric ambient caustics */}
      <ellipse cx="210" cy="240" rx="140" ry="180" fill="#db2777" opacity="0.22" filter="url(#lc-blur)" />
      <ellipse cx="160" cy="320" rx="120" ry="130" fill="#38bdf8" opacity="0.18" filter="url(#lc-blur)" />
      {/* Liquid chrome ribbon */}
      <path
        d="M -30 390 C 60 220, 150 450, 230 250 C 290 100, 360 260, 440 130"
        fill="none"
        stroke="url(#lc-chrome)"
        strokeWidth="54"
        strokeLinecap="round"
        opacity="0.92"
      />
      <path
        d="M -30 386 C 60 216, 150 446, 230 246 C 290 96, 360 256, 440 126"
        fill="none"
        stroke="#ffffff"
        strokeWidth="4"
        strokeOpacity="0.45"
        strokeLinecap="round"
      />
      {/* Translucent 3D spheres */}
      <circle cx="155" cy="215" r="76" fill="url(#lc-orb1)" />
      <circle cx="268" cy="320" r="54" fill="url(#lc-orb2)" />
      <circle cx="112" cy="355" r="24" fill="url(#lc-orb2)" opacity="0.88" />
    </svg>
  )
}

export function DichroicRingsArtwork() {
  return (
    <svg
      viewBox="0 0 400 560"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="dr-bg" cx="50%" cy="46%" r="65%">
          <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.45" />
          <stop offset="48%" stopColor="#7e22ce" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#040407" />
        </radialGradient>
        <linearGradient id="dr-ring1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="35%" stopColor="#818cf8" />
          <stop offset="70%" stopColor="#e879f9" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
        <linearGradient id="dr-ring2" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f472b6" />
          <stop offset="50%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#22d3ee" />
        </linearGradient>
        <radialGradient id="dr-core" cx="34%" cy="28%" r="68%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
          <stop offset="20%" stopColor="#67e8f9" stopOpacity="0.9" />
          <stop offset="58%" stopColor="#4f46e5" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#090916" stopOpacity="0.98" />
        </radialGradient>
        <filter id="dr-blur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="22" />
        </filter>
      </defs>
      <rect width="400" height="560" fill="#040407" />
      <rect width="400" height="560" fill="url(#dr-bg)" />
      <circle cx="200" cy="255" r="145" fill="#6366f1" opacity="0.22" filter="url(#dr-blur)" />
      {/* Intersecting dichroic glass torus rings */}
      <g transform="translate(200, 255) rotate(-26)">
        <ellipse
          cx="0"
          cy="0"
          rx="156"
          ry="64"
          fill="none"
          stroke="url(#dr-ring1)"
          strokeWidth="22"
          opacity="0.9"
        />
        <ellipse
          cx="0"
          cy="0"
          rx="156"
          ry="64"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2"
          strokeOpacity="0.55"
        />
      </g>
      <circle cx="200" cy="255" r="68" fill="url(#dr-core)" />
      <g transform="translate(200, 255) rotate(32)">
        <ellipse
          cx="0"
          cy="0"
          rx="132"
          ry="52"
          fill="none"
          stroke="url(#dr-ring2)"
          strokeWidth="16"
          opacity="0.88"
        />
      </g>
      <circle cx="114" cy="146" r="22" fill="url(#dr-core)" opacity="0.9" />
      <circle cx="292" cy="364" r="28" fill="url(#dr-core)" opacity="0.85" />
    </svg>
  )
}

export function FrostedMonolithArtwork() {
  return (
    <svg
      viewBox="0 0 400 560"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="fm-bg" cx="48%" cy="42%" r="65%">
          <stop offset="0%" stopColor="#0891b2" stopOpacity="0.38" />
          <stop offset="50%" stopColor="#6d28d9" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#040407" />
        </radialGradient>
        <linearGradient id="fm-slab1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.34)" />
          <stop offset="45%" stopColor="rgba(129,140,248,0.22)" />
          <stop offset="100%" stopColor="rgba(168,85,247,0.12)" />
        </linearGradient>
        <linearGradient id="fm-edge" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#67e8f9" />
          <stop offset="50%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#f472b6" />
        </linearGradient>
        <radialGradient id="fm-orb" cx="35%" cy="30%" r="68%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="25%" stopColor="#c084fc" stopOpacity="0.88" />
          <stop offset="70%" stopColor="#1e1b4b" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.7" />
        </radialGradient>
        <filter id="fm-blur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="24" />
        </filter>
      </defs>
      <rect width="400" height="560" fill="#040407" />
      <rect width="400" height="560" fill="url(#fm-bg)" />
      <circle cx="220" cy="240" r="130" fill="#ec4899" opacity="0.2" filter="url(#fm-blur)" />
      <circle cx="150" cy="290" r="120" fill="#22d3ee" opacity="0.2" filter="url(#fm-blur)" />
      {/* Translucent glass monoliths */}
      <g transform="translate(88, 120) rotate(-12)">
        <rect
          width="150"
          height="240"
          rx="22"
          fill="url(#fm-slab1)"
          stroke="url(#fm-edge)"
          strokeWidth="1.8"
        />
      </g>
      <circle cx="245" cy="235" r="64" fill="url(#fm-orb)" />
      <g transform="translate(154, 175) rotate(14)">
        <rect
          width="158"
          height="230"
          rx="24"
          fill="url(#fm-slab1)"
          stroke="url(#fm-edge)"
          strokeWidth="1.8"
        />
      </g>
    </svg>
  )
}

export function IridescentOrbsArtwork() {
  const orbs = [
    { cx: 198, cy: 230, r: 86, g: 'io-orb-a' },
    { cx: 108, cy: 170, r: 42, g: 'io-orb-b' },
    { cx: 296, cy: 196, r: 36, g: 'io-orb-c' },
    { cx: 274, cy: 334, r: 58, g: 'io-orb-b' },
    { cx: 118, cy: 338, r: 46, g: 'io-orb-c' },
  ]
  return (
    <svg
      viewBox="0 0 400 560"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="io-bg" cx="50%" cy="45%" r="65%">
          <stop offset="0%" stopColor="#6d28d9" stopOpacity="0.45" />
          <stop offset="50%" stopColor="#0284c7" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#040407" />
        </radialGradient>
        <radialGradient id="io-orb-a" cx="32%" cy="28%" r="68%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
          <stop offset="20%" stopColor="#67e8f9" stopOpacity="0.9" />
          <stop offset="55%" stopColor="#7c3aed" stopOpacity="0.9" />
          <stop offset="88%" stopColor="#090915" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#f472b6" stopOpacity="0.8" />
        </radialGradient>
        <radialGradient id="io-orb-b" cx="30%" cy="26%" r="70%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="22%" stopColor="#f472b6" stopOpacity="0.88" />
          <stop offset="62%" stopColor="#4338ca" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.7" />
        </radialGradient>
        <radialGradient id="io-orb-c" cx="34%" cy="28%" r="70%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="24%" stopColor="#a78bfa" stopOpacity="0.88" />
          <stop offset="65%" stopColor="#0e7490" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ec4899" stopOpacity="0.65" />
        </radialGradient>
        <filter id="io-blur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="24" />
        </filter>
      </defs>
      <rect width="400" height="560" fill="#040407" />
      <rect width="400" height="560" fill="url(#io-bg)" />
      <circle cx="200" cy="245" r="150" fill="#a855f7" opacity="0.24" filter="url(#io-blur)" />
      {/* Silky luminous filaments */}
      <path
        d="M 40 310 C 120 120, 260 390, 360 170"
        fill="none"
        stroke="#22d3ee"
        strokeWidth="3"
        strokeOpacity="0.55"
      />
      <path
        d="M 55 180 C 150 370, 250 110, 355 340"
        fill="none"
        stroke="#f472b6"
        strokeWidth="3"
        strokeOpacity="0.5"
      />
      {orbs.map((o, idx) => (
        <circle key={idx} cx={o.cx} cy={o.cy} r={o.r} fill={`url(#${o.g})`} />
      ))}
    </svg>
  )
}
