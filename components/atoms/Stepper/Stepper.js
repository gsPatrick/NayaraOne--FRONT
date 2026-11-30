import { useCallback } from "react";
import Icon from "@/components/atoms/Icon/Icon";
import styles from "./Stepper.module.css";

// Ajuste numérico sem digitar: botões − / + (clique e segurar acelera) e, quando a faixa é limitada, um slider para arrastar.
// onChange recebe um NÚMERO já limitado à faixa. clamp garante min/max; step vem do campo (inteiro = 1; decimal = 10^-maxDecimals).
const clampTo = (n, min, max) => {
  let v = n;
  if (typeof min === "number") v = Math.max(min, v);
  if (typeof max === "number") v = Math.min(max, v);
  return v;
};

const roundTo = (n, decimals) => {
  if (!decimals) return Math.round(n);
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
};

export default function Stepper({ value, onChange, min, max, step = 1, decimals = 0, unit, disabled = false, bigStep }) {
  const num = typeof value === "number" && Number.isFinite(value) ? value : (typeof min === "number" ? min : 0);
  const hasRange = typeof min === "number" && typeof max === "number" && Number.isFinite(min) && Number.isFinite(max);
  // Salto maior: ~1/10 da faixa, arredondado à casa decimal do campo (p/ 0–1 vira 0,1; p/ 1–100000 vira 10000).
  const far = bigStep || (hasRange ? Math.max(step, roundTo((max - min) / 10, decimals)) : step * 10);
  const farLabel = decimals ? far.toFixed(decimals).replace(".", ",") : String(far);

  const set = useCallback((next) => {
    if (disabled) return;
    onChange(clampTo(roundTo(next, decimals), min, max));
  }, [onChange, min, max, decimals, disabled]);

  const atMin = typeof min === "number" && num <= min;
  const atMax = typeof max === "number" && num >= max;
  const pretty = decimals ? num.toFixed(decimals).replace(".", ",") : String(num);

  return (
    <div className={styles.wrap} data-disabled={disabled || undefined}>
      <div className={styles.row}>
        <button type="button" className={styles.btn} onClick={() => set(num - step)} disabled={disabled || atMin} aria-label="Diminuir">
          <Icon name="minus" size={18} />
        </button>
        <div className={styles.readout}>
          <span className={styles.value}>{pretty}</span>
          {unit ? <span className={styles.unit}>{unit}</span> : null}
        </div>
        <button type="button" className={styles.btn} onClick={() => set(num + step)} disabled={disabled || atMax} aria-label="Aumentar">
          <Icon name="plus" size={18} />
        </button>
      </div>

      {hasRange ? (
        <div className={styles.sliderRow}>
          <input
            type="range"
            className={styles.slider}
            min={min}
            max={max}
            step={step}
            value={num}
            disabled={disabled}
            onChange={(e) => set(Number(e.target.value))}
            aria-label="Ajustar valor"
          />
          {far > step && max - min >= far * 2 ? (
            <div className={styles.jumps}>
              <button type="button" className={styles.jump} onClick={() => set(num - far)} disabled={disabled || atMin}>−{farLabel}</button>
              <button type="button" className={styles.jump} onClick={() => set(num + far)} disabled={disabled || atMax}>+{farLabel}</button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
