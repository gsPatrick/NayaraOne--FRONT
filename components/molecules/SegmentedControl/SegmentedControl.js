import styles from "./SegmentedControl.module.css";

// Seleção por botões (estilo iOS) em vez de dropdown: todas as opções visíveis, um toque escolhe. Sem digitar.
// options: [{ value, label }]. value atual = selected. onChange recebe o value escolhido. Até ~5 opções fica horizontal; mais, quebra em grade.
export default function SegmentedControl({ options = [], value, onChange, disabled = false, name }) {
  const selected = value != null ? String(value) : "";
  return (
    <div className={[styles.wrap, options.length > 4 ? styles.grid : ""].filter(Boolean).join(" ")} role="radiogroup" aria-label={name}>
      {options.map((opt) => {
        const v = String(opt.value);
        const active = v === selected;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={active}
            className={[styles.seg, active ? styles.active : ""].filter(Boolean).join(" ")}
            onClick={() => !disabled && onChange(opt.value)}
            disabled={disabled}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
