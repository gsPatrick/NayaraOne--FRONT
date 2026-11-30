"use client";

import { useEffect, useRef, useState } from "react";
import Card from "@/components/molecules/Card/Card";
import Button from "@/components/atoms/Button/Button";
import Alert from "@/components/molecules/Alert/Alert";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import SettingField from "./SettingField";
import { canResetForm } from "@/lib/asyncState/formSync";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import { listSettings, updateSetting } from "@/lib/api/settings";
import { toSettingValue, settingsByKey, integerRangeText, decimalRangeText } from "./settingsFormat";
import styles from "./page.module.css";
import { isMfaSettingError, isSettingForbidden, mfaSettingMessage } from "@/lib/settings/errorLabel";

export const BILLING_KEYS = {
  lateFeePercentage: "billing.late_fee_percentage",
  interestPercentage: "billing.interest_percentage",
  gracePeriodDays: "billing.grace_period_days",
  defaultIndexCode: "billing.default_index_code",
};

// Campos da aba, descritos para o SettingField (controle Apple-like por tipo): percentuais e carência viram Stepper com faixa; o índice segue como texto.
const BILLING_FIELDS = [
  { key: "lateFeePercentage", label: "Multa por atraso (%)", type: "decimal", min: 0, max: 100, maxDecimals: 2 },
  { key: "interestPercentage", label: "Juros de mora (%)", type: "decimal", min: 0, max: 100, maxDecimals: 2 },
  { key: "gracePeriodDays", label: "Dias de carência", type: "integer", min: 0 },
  { key: "defaultIndexCode", label: "Índice de reajuste padrão", type: "text", helper: "Ex.: IGPM" },
];

// A API valida por schema (SETTINGS_SCHEMA em settings.service.js) e exige o tipo certo —
// number de verdade para os campos numéricos, não a string que <input type="number"> devolve
// em e.target.value. Sem essa conversão, salvar sempre voltava 400 (SETTING_INVALID_VALUE).
const BILLING_NUMERIC_FIELDS = new Set(["lateFeePercentage", "interestPercentage", "gracePeriodDays"]);

export default function CobrancaTab() {
  const [values, setValues] = useState({
    lateFeePercentage: "",
    interestPercentage: "",
    gracePeriodDays: "",
    defaultIndexCode: "",
  });
  const [original, setOriginal] = useState(null);
  const [saving, setSaving] = useState(false);
  // Dado fresco que chega depois de o usuário digitar não apaga o que foi digitado.
  const formRef = useRef({ values: null, original: null });
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(false);
  const [success, setSuccess] = useState("");

  // M9-D940: carregando, erro com "tentar de novo", sem acesso (403) e sem conexão vêm do padrão único de estados.
  const settingsQuery = useAsyncState(() => listSettings("billing.").then((data) => settingsByKey(data)), { key: "configuracoes:billing.", isEmpty: () => false });
  useEffect(() => {
    const byKey = settingsQuery.data;
    if (!byKey) return;
    if (!canResetForm(formRef.current.values, formRef.current.original)) return;
    const next = {
      lateFeePercentage: byKey[BILLING_KEYS.lateFeePercentage] ?? "",
      interestPercentage: byKey[BILLING_KEYS.interestPercentage] ?? "",
      gracePeriodDays: byKey[BILLING_KEYS.gracePeriodDays] ?? "",
      defaultIndexCode: byKey[BILLING_KEYS.defaultIndexCode] ?? "",
    };
    setValues(next);
    setOriginal(next);
  }, [settingsQuery.data]);

  formRef.current = { values, original };

  function handleChange(field, value) {
    setValues((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSave() {
    if (!original) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const changed = Object.keys(BILLING_KEYS).filter((field) => values[field] !== original[field]);
      for (const field of changed) {
        const value = toSettingValue(field, values[field], BILLING_NUMERIC_FIELDS);
        if (value === null) continue; // campo limpo/inválido — não manda pra API, evita 400 à toa
        await updateSetting(BILLING_KEYS[field], value);
      }
      setOriginal(values);
      setSuccess("Configurações de cobrança salvas.");
    } catch (err) {
      if (isSettingForbidden(err)) {
        setForbidden(true);
      } else {
        setError(isMfaSettingError(err) ? mfaSettingMessage(err) : err?.message || "Não foi possível salvar as configurações de cobrança.");
      }
    } finally {
      setSaving(false);
    }
  }

  if (forbidden || settingsQuery.status === "PERMISSION_DENIED") {
    return (
      <Card title="Cobrança">
        <Alert tone="warning" title="Sem permissão">
          Você não tem permissão para visualizar ou alterar as configurações de cobrança.
        </Alert>
      </Card>
    );
  }

  return (
    <Card
      title="Cobrança"
      subtitle="Regras aplicadas aos boletos e lançamentos financeiros desta empresa."
      actions={
        <Button onClick={handleSave} loading={saving} disabled={settingsQuery.status !== "CONTENT"}>
          Salvar
        </Button>
      }
    >
      <AsyncState result={settingsQuery} loadingLabel="Carregando configurações de cobrança...">
        <div className={styles.formGrid}>
          {error || success ? (
            <div className="formGridFull">
              {error ? <Alert tone="danger" title="Erro">{error}</Alert> : null}
              {success ? <Alert tone="success">{success}</Alert> : null}
            </div>
          ) : null}

          <p className="formGridFull">
            Multa, juros e carência valem pelo Motor de Regras: ao salvar, o sistema publica uma nova versão da regra da locação que o valor alimenta
            (multa e juros: REG-LOC-001; carência: REG-LOC-002), e é essa versão que o cálculo da cobrança usa dali em diante.
          </p>

          <div className={styles.settingsList}>
            {BILLING_FIELDS.map((field) => {
              const hasRange = typeof field.min === "number" || typeof field.max === "number";
              const range = hasRange ? (field.type === "integer" ? integerRangeText(field) : (field.type === "decimal" ? decimalRangeText(field) : "")) : "";
              const helper = [field.helper, range].filter(Boolean).join(" ");
              return (
                <SettingField
                  key={field.key}
                  id={`billing-${field.key}`}
                  field={field}
                  value={values[field.key]}
                  helper={helper}
                  onChange={(v) => handleChange(field.key, v)}
                />
              );
            })}
          </div>
        </div>
      </AsyncState>
    </Card>
  );
}
