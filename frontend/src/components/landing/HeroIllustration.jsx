// ── Hero illustration: a traveller with luggage carrying a parcel between two cities
export default function HeroIllustration() {
  return (
    <svg viewBox="0 0 560 470" className="w-full h-auto" role="img"
      aria-label="Illustration of a traveller with a suitcase carrying a parcel from New Delhi to Lucknow">
      <defs>
        <pattern id="kb-dots" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.3" fill="#F2D6BF" />
        </pattern>
      </defs>
      <rect width="560" height="470" rx="28" fill="#FFF5ED" />
      <rect width="560" height="470" rx="28" fill="url(#kb-dots)" opacity="0.7" />

      {/* Route */}
      <path d="M84 176 C 180 40, 360 40, 476 116" fill="none" stroke="#FF6B0A" strokeWidth="3"
        strokeDasharray="1 11" strokeLinecap="round" />
      <g transform="translate(84 176)">
        <circle r="17" fill="#FF6B0A" opacity="0.14" />
        <circle r="8" fill="#FF6B0A" />
        <circle r="3.2" fill="#fff" />
      </g>
      <g transform="translate(476 116)">
        <path d="M0 -36 C -13 -36 -21 -26 -21 -15 C -21 1 0 18 0 18 C 0 18 21 1 21 -15 C 21 -26 13 -36 0 -36Z" fill="#0F172A" />
        <circle cy="-15" r="7" fill="#fff" />
      </g>
      <g transform="translate(40 200)">
        <rect width="100" height="32" rx="16" fill="#fff" stroke="#EBDDD0" />
        <text x="50" y="21" textAnchor="middle" fontSize="13" fontWeight="600" fill="#0F172A" fontFamily="Inter, sans-serif">New Delhi</text>
      </g>
      <g transform="translate(430 146)">
        <rect width="92" height="32" rx="16" fill="#fff" stroke="#EBDDD0" />
        <text x="46" y="21" textAnchor="middle" fontSize="13" fontWeight="600" fill="#0F172A" fontFamily="Inter, sans-serif">Lucknow</text>
      </g>

      {/* Ground */}
      <ellipse cx="290" cy="432" rx="150" ry="11" fill="#F3DCC8" />

      {/* Traveller */}
      <path d="M262 330 L248 422" stroke="#1E293B" strokeWidth="17" strokeLinecap="round" />
      <path d="M282 330 L298 422" stroke="#334155" strokeWidth="17" strokeLinecap="round" />
      <ellipse cx="243" cy="427" rx="14" ry="6.5" fill="#0F172A" />
      <ellipse cx="305" cy="427" rx="14" ry="6.5" fill="#0F172A" />
      <path d="M254 254 C 238 286, 232 304, 230 322" stroke="#E85D00" strokeWidth="15" strokeLinecap="round" fill="none" />
      <circle cx="230" cy="326" r="7.5" fill="#B9805A" />
      <rect x="246" y="228" width="56" height="112" rx="26" fill="#FF6B0A" />
      <path d="M262 236 L262 300" stroke="#E85D00" strokeWidth="3" strokeLinecap="round" />
      <rect x="266" y="210" width="15" height="24" rx="6" fill="#B9805A" />
      <circle cx="273" cy="190" r="25" fill="#C68A62" />
      <path d="M248 188 C 247 162, 298 158, 299 186 C 291 174, 262 172, 248 188Z" fill="#1F2937" />
      <circle cx="285" cy="192" r="2.2" fill="#1F2937" />
      <path d="M292 250 C 312 272, 322 290, 330 306" stroke="#E85D00" strokeWidth="15" strokeLinecap="round" fill="none" />
      <circle cx="332" cy="310" r="7.5" fill="#B9805A" />

      {/* Suitcase + parcel */}
      <path d="M325 342 V 312 H 339 V 342" stroke="#475569" strokeWidth="5" fill="none" strokeLinejoin="round" />
      <rect x="350" y="300" width="42" height="40" rx="5" fill="#E9A46B" />
      <rect x="367" y="300" width="8" height="40" fill="#F8D6B3" />
      <rect x="352" y="318" width="12" height="8" rx="2" fill="#FF6B0A" />
      <rect x="314" y="340" width="86" height="82" rx="11" fill="#0F172A" />
      <rect x="330" y="352" width="6" height="58" rx="3" fill="#334155" />
      <rect x="378" y="352" width="6" height="58" rx="3" fill="#334155" />
      <circle cx="328" cy="426" r="6" fill="#475569" />
      <circle cx="386" cy="426" r="6" fill="#475569" />
    </svg>
  );
}
