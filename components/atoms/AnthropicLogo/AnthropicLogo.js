"use client";

// Marca oficial da Anthropic (o "A" estilizado), traçado do Simple Icons (redistribuível). Renderizada em branco sobre o
// tile na cor institucional clay/laranja da Anthropic (#D97757) — mesmo tratamento de "tile de marca" dos outros provedores
// (Clicksign/Santander). O cartão ao lado é rotulado "Anthropic (Claude)" para quem procura pelo nome do modelo.
const ANTHROPIC_PATH =
  "M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z";

export default function AnthropicLogo({ size = 32 }) {
  const glyph = Math.round(size * 0.56);
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.26),
        background: "#D97757",
        userSelect: "none",
      }}
      title="Anthropic (Claude)"
      aria-hidden="true"
    >
      <svg width={glyph} height={glyph} viewBox="0 0 24 24" fill="#FFFFFF" xmlns="http://www.w3.org/2000/svg">
        <path d={ANTHROPIC_PATH} />
      </svg>
    </span>
  );
}
