import { useId, useState } from "react";
import Switch from "@/components/atoms/Switch/Switch";
import Stepper from "@/components/atoms/Stepper/Stepper";
import SegmentedControl from "@/components/molecules/SegmentedControl/SegmentedControl";
import Icon from "@/components/atoms/Icon/Icon";
import { toNumber } from "@/lib/format";
import styles from "./SettingField.module.css";

// Linha de configuração estilo iOS: rótulo curto à esquerda, controle à direita, e a explicação longa recolhida atrás de um ⓘ.
//  - boolean -> Switch (toggle)   - enum/select -> SegmentedControl (botões)   - integer/number/decimal -> Stepper (−valor+ e slider)
//  - text -> campo de texto (último recurso). Nada de parede de texto: `helper` só aparece quando a pessoa toca no ⓘ.
export default function SettingField({ field, value, onChange, id, helper, badge, error, disabled = false }) {
  const [open, setOpen] = useState(false);
  const autoId = useId();
  const fieldId = id || autoId;
  const type = field.type;

  let control;
  if (type === "boolean") {
    control = <Switch id={fieldId} checked={Boolean(value)} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />;
  } else if ((type === "enum" || type === "select") && Array.isArray(field.options) && field.options.length > 0) {
    control = (
      <SegmentedControl
        name={field.label}
        options={field.options.map((o) => ({ value: o.value, label: o.label ?? String(o.value) }))}
        value={value}
        disabled={disabled}
        onChange={(v) => onChange(v)}
      />
    );
  } else if (type === "integer" || type === "number" || type === "decimal") {
    const decimals = type === "integer" ? 0 : (field.maxDecimals || (type === "decimal" ? 2 : 0));
    const step = decimals ? Number((10 ** -decimals).toFixed(decimals)) : (field.step || 1);
    const current = toNumber(String(value ?? "").replace(",", "."));
    control = (
      <Stepper
        value={Number.isFinite(current) ? current : undefined}
        min={typeof field.min === "number" ? field.min : undefined}
        max={typeof field.max === "number" ? field.max : undefined}
        step={step}
        decimals={decimals}
        unit={field.unit}
        disabled={disabled}
        onChange={(n) => onChange(String(n))}
      />
    );
  } else {
    control = (
      <input id={fieldId} className={styles.text} type="text" value={value ?? ""} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
    );
  }

  const wide = type !== "boolean"; // toggle fica inline à direita; os demais controles ganham a própria linha
  return (
    <div className={[styles.row, wide ? styles.rowWide : ""].filter(Boolean).join(" ")}>
      <div className={styles.head}>
        <label htmlFor={fieldId} className={styles.label}>{field.label}</label>
        {badge ? <span className={styles.badge}>{badge}</span> : null}
        {helper ? (
          <button type="button" className={[styles.info, open ? styles.infoOpen : ""].filter(Boolean).join(" ")} aria-label="Detalhes" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            <Icon name="chevronDown" size={15} />
          </button>
        ) : null}
        {!wide ? <div className={styles.inlineControl}>{control}</div> : null}
      </div>
      {wide ? <div className={styles.control}>{control}</div> : null}
      {open && helper ? <p className={styles.helper}>{helper}</p> : null}
      {error ? <p className={styles.error}>{error}</p> : null}
    </div>
  );
}
