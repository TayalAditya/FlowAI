import Link from 'next/link';

/* ── FlowAI logo ─────────────────────────────────────────────
   Neo-brutalist mark: a jet-black tile with an offset accent
   shadow, containing a "decomposition" glyph — one goal node
   branching into task nodes. That IS the product: goals → tasks
   flowing into a plan. Scales cleanly from 24px (favicon) up.
──────────────────────────────────────────────────────────────*/

interface LogoMarkProps {
  size?: number;
  accent?: string;   // glyph + shadow colour
  bg?: string;       // tile background
  shadow?: boolean;  // brutalist offset shadow
}

export function LogoMark({ size = 32, accent = '#00C566', bg = '#0c0c0a', shadow = true }: LogoMarkProps) {
  return (
    <div
      style={{
        width: size, height: size,
        background: bg,
        border: '2px solid #0c0c0a',
        boxShadow: shadow ? `${Math.round(size * 0.1)}px ${Math.round(size * 0.1)}px 0 ${accent}` : 'none',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <svg width={size * 0.66} height={size * 0.66} viewBox="0 0 24 24" fill="none" aria-hidden>
        {/* branches: goal node → two task nodes */}
        <path d="M12 7.5 L12 11 M12 11 L5.5 16 M12 11 L18.5 16"
          stroke={accent} strokeWidth="2.2" strokeLinecap="square" strokeLinejoin="miter" />
        {/* goal node (top) */}
        <rect x="8.5" y="2.5" width="7" height="6" fill={accent} stroke="#0c0c0a" strokeWidth="1.4" />
        {/* task nodes (bottom) */}
        <rect x="2.5" y="16" width="6.5" height="5.5" fill={accent} stroke="#0c0c0a" strokeWidth="1.4" />
        <rect x="15" y="16" width="6.5" height="5.5" fill={accent} stroke="#0c0c0a" strokeWidth="1.4" />
      </svg>
    </div>
  );
}

interface LogoProps extends LogoMarkProps {
  href?: string | null;
  wordmark?: boolean;
  textColor?: string;
  accentText?: string;
  fontSize?: number;
}

export default function Logo({
  size = 32,
  accent = '#00C566',
  bg = '#0c0c0a',
  shadow = true,
  href = '/dashboard',
  wordmark = true,
  textColor = '#0c0c0a',
  accentText,
  fontSize = 20,
}: LogoProps) {
  const inner = (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.32 }}>
      <LogoMark size={size} accent={accent} bg={bg} shadow={shadow} />
      {wordmark && (
        <span style={{ fontFamily: 'var(--font-brutal)', fontWeight: 800, fontSize, letterSpacing: '-0.03em', color: textColor, lineHeight: 1 }}>
          Flow<span style={{ color: accentText ?? accent }}>AI</span>
        </span>
      )}
    </span>
  );

  if (href) {
    return (
      <Link href={href} style={{ textDecoration: 'none', flexShrink: 0 }}>
        {inner}
      </Link>
    );
  }
  return inner;
}
