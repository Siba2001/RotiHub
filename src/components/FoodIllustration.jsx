export function BrandEmblem({ size = 44 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="#FFD43B" stroke="#FFFFFF" strokeWidth="2.5" />
      <circle cx="32" cy="32" r="26" fill="#7A1118" />
      {/* Golden Wheat Accent */}
      <path d="M13 38C12 31 14 25 18 20" stroke="#FFD43B" strokeWidth="1.7" strokeLinecap="round" />
      <ellipse cx="13.8" cy="31" rx="2.2" ry="1.2" transform="rotate(-35 13.8 31)" fill="#FFD43B" />
      <ellipse cx="15.8" cy="25.5" rx="2.2" ry="1.2" transform="rotate(-35 15.8 25.5)" fill="#FFD43B" />
      {/* Chef Hat */}
      <path
        d="M21 29C18 29 16 26.5 16 23.5C16 20.5 18.5 18 21.5 18C22.4 15 26 13 32 13C38 13 41.6 15 42.5 18C45.5 18 48 20.5 48 23.5C48 26.5 46 29 43 29V34H21V29Z"
        fill="#FFFBF2"
        stroke="#F6B800"
        strokeWidth="1.5"
      />
      {/* Stacked Rotis */}
      <ellipse cx="32" cy="45" rx="15" ry="5" fill="#E8B86D" stroke="#8F5B00" strokeWidth="1.5" />
      <ellipse cx="32" cy="42" rx="14" ry="4.5" fill="#F4C97E" stroke="#8F5B00" strokeWidth="1.2" />
      <circle cx="27" cy="41.5" r="1.1" fill="#9A5B13" />
      <circle cx="34" cy="42.5" r="1.2" fill="#9A5B13" />
      <circle cx="38" cy="40.8" r="0.9" fill="#9A5B13" />
    </svg>
  );
}

export function FoodIllustration({ illustrationKey = 'roti' }) {
  const key = (illustrationKey || 'roti').toLowerCase();

  if (key === 'dalma' || key === 'tadka') {
    const isTadka = key === 'tadka';
    return (
      <svg viewBox="0 0 180 120" width="150" height="100" aria-hidden="true">
        <ellipse cx="90" cy="94" rx="58" ry="14" fill="#E3C391" opacity="0.55" />
        <path d="M36 52C36 82 54 96 90 96C126 96 144 82 144 52H36Z" fill="#B8C0CC" stroke="#5A6270" strokeWidth="2.5" />
        <ellipse cx="90" cy="52" rx="54" ry="16" fill="#E2E8F0" stroke="#5A6270" strokeWidth="2.5" />
        <ellipse cx="90" cy="53" rx="48" ry="13" fill={isTadka ? '#F59E0B' : '#EAB308'} />
        {/* Garnish */}
        {isTadka ? (
          <>
            <path d="M68 52C76 47 94 49 104 54" stroke="#B91C1C" strokeWidth="4" strokeLinecap="round" />
            <circle cx="82" cy="56" r="2.2" fill="#78350F" />
            <circle cx="106" cy="48" r="2" fill="#78350F" />
          </>
        ) : (
          <>
            <circle cx="72" cy="52" r="4" fill="#EA580C" />
            <circle cx="106" cy="54" r="3.8" fill="#16A34A" />
            <rect x="88" y="48" width="7" height="6" rx="1.5" fill="#F97316" />
          </>
        )}
        <circle cx="90" cy="50" r="3.5" fill="#15803D" />
        <circle cx="85" cy="48" r="2.8" fill="#22C55E" />
        <circle cx="95" cy="48" r="2.8" fill="#22C55E" />
      </svg>
    );
  }

  if (key === 'chana-masala' || key === 'paneer') {
    const isPaneer = key === 'paneer';
    return (
      <svg viewBox="0 0 180 120" width="150" height="100" aria-hidden="true">
        <ellipse cx="90" cy="95" rx="56" ry="13" fill="#E3C391" opacity="0.55" />
        <path d="M38 52C38 82 55 95 90 95C125 95 142 82 142 52H38Z" fill="#FFFDF9" stroke="#9C1B24" strokeWidth="2.5" />
        <ellipse cx="90" cy="52" rx="52" ry="15" fill="#FFFFFF" stroke="#9C1B24" strokeWidth="2.5" />
        <ellipse cx="90" cy="53" rx="46" ry="12" fill={isPaneer ? '#EA580C' : '#B45309'} />
        {isPaneer ? (
          <>
            <rect x="64" y="48" width="12" height="9" rx="2" fill="#FFFBEB" stroke="#FDE68A" />
            <rect x="84" y="45" width="13" height="9" rx="2" fill="#FFFBEB" stroke="#FDE68A" />
            <rect x="103" y="50" width="12" height="9" rx="2" fill="#FFFBEB" stroke="#FDE68A" />
            <rect x="75" y="54" width="11" height="8" rx="2" fill="#FFFBEB" stroke="#FDE68A" />
          </>
        ) : (
          <>
            <circle cx="68" cy="52" r="4.2" fill="#D97706" />
            <circle cx="79" cy="48" r="4.2" fill="#F59E0B" />
            <circle cx="91" cy="54" r="4.2" fill="#D97706" />
            <circle cx="102" cy="49" r="4.2" fill="#F59E0B" />
            <circle cx="112" cy="53" r="4.2" fill="#D97706" />
            <circle cx="84" cy="57" r="4" fill="#B45309" />
          </>
        )}
        <circle cx="90" cy="46" r="3" fill="#16A34A" />
      </svg>
    );
  }

  if (key === 'parata' || key === 'alu-parata') {
    const isAlu = key === 'alu-parata';
    return (
      <svg viewBox="0 0 180 120" width="150" height="100" aria-hidden="true">
        <ellipse cx="90" cy="90" rx="60" ry="14" fill="#D9B37C" opacity="0.5" />
        <ellipse cx="90" cy="76" rx="54" ry="18" fill="#D99B43" stroke="#92400E" strokeWidth="2" />
        <ellipse cx="90" cy="68" rx="52" ry="18" fill="#F3BA52" stroke="#92400E" strokeWidth="2" />
        {/* Golden puff spots */}
        <circle cx="66" cy="66" r="4" fill="#B45309" opacity="0.5" />
        <circle cx="112" cy="69" r="3.5" fill="#B45309" opacity="0.5" />
        <circle cx="88" cy="75" r="3" fill="#B45309" opacity="0.45" />
        {isAlu ? (
          <path d="M55 62L90 48L125 62" stroke="#FDE047" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        ) : (
          <rect x="81" y="59" width="18" height="12" rx="2" fill="#FEF08A" stroke="#CA8A04" strokeWidth="1.5" />
        )}
      </svg>
    );
  }

  if (key === 'combo') {
    return (
      <svg viewBox="0 0 180 120" width="150" height="100" aria-hidden="true">
        <ellipse cx="90" cy="64" rx="64" ry="38" fill="#E2E8F0" stroke="#64748B" strokeWidth="2.5" />
        <ellipse cx="90" cy="64" rx="56" ry="32" fill="#F8FAFC" />
        <circle cx="68" cy="48" r="14" fill="#EAB308" stroke="#94A3B8" strokeWidth="2" />
        <circle cx="106" cy="48" r="14" fill="#EA580C" stroke="#94A3B8" strokeWidth="2" />
        <ellipse cx="88" cy="76" rx="26" ry="12" fill="#F3C77C" stroke="#92400E" strokeWidth="1.8" />
        <circle cx="82" cy="75" r="2" fill="#92400E" />
        <circle cx="94" cy="77" r="1.8" fill="#92400E" />
      </svg>
    );
  }

  // Default: fresh stacked Rotis
  return (
    <svg viewBox="0 0 180 120" width="150" height="100" aria-hidden="true">
      <ellipse cx="90" cy="92" rx="56" ry="13" fill="#D9B37C" opacity="0.55" />
      <ellipse cx="90" cy="80" rx="50" ry="15" fill="#DFAF67" stroke="#8F5B00" strokeWidth="1.8" />
      <ellipse cx="90" cy="72" rx="50" ry="15" fill="#ECC078" stroke="#8F5B00" strokeWidth="1.8" />
      <ellipse cx="90" cy="63" rx="50" ry="15" fill="#F7D392" stroke="#8F5B00" strokeWidth="2" />
      <circle cx="70" cy="61" r="3" fill="#9A5B13" opacity="0.6" />
      <circle cx="94" cy="65" r="3.5" fill="#9A5B13" opacity="0.55" />
      <circle cx="108" cy="59" r="2.6" fill="#9A5B13" opacity="0.6" />
      <circle cx="82" cy="56" r="2.2" fill="#9A5B13" opacity="0.5" />
      {/* Steam lines */}
      <path d="M74 39C71 33 77 29 74 23" stroke="#C27803" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.65" />
      <path d="M90 36C87 30 93 26 90 20" stroke="#C27803" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.65" />
      <path d="M106 39C103 33 109 29 106 23" stroke="#C27803" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.65" />
    </svg>
  );
}
