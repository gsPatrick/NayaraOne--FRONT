"use client";

// IPTU do contrato (1:1): inscrição, descrição, valores, parcelas, tipo de pagamento, mês/ano,
// isenção, parcelas restantes, se passa para o próximo ano e observação. Campos do legado
// contract_iptu. Seção editável: carrega o registro atual (ou vazio) e salva via upsert (PUT).
import { useState } from "react";
import Card from "@/components/molecules/Card/Card";
import Button from "@/components/atoms/Button/Button";
import Alert from "@/components/molecules/Alert/Alert";
import FormField from "@/components/molecules/FormField/FormField";
import Input from "@/components/atoms/Input/Input";
import DecimalInput from "@/components/atoms/DecimalInput/DecimalInput";
import Switch from "@/components/atoms/Switch/Switch";
import { getContractIptu, saveContractIptu } from "@/lib/api/legal";
import { legalErrorMessage } from "@/lib/legal/legalErrors";
import { toNumber } from "@/lib/format";
import styles from "./page.module.css";

const decInput = (v) => (v != null && v !== "" ? String(v).replace(".", ",") : "");
const intInput = (v) => (v != null && v !== "" ? String(v) : "");
const dateInput = (v) => (v ? String(v).slice(0, 10) : "");

export function initialIptuForm(iptu) {
  return {
    registrationNumber: iptu?.registrationNumber || "",
    description: iptu?.description || "",
    iptuValue: decInput(iptu?.iptuValue),
    annualValue: decInput(iptu?.annualValue),
    installments: intInput(iptu?.installments),
    paymentType: iptu?.paymentType || "",
    monthYear: iptu?.monthYear || "",
    exemptionUntil: dateInput(iptu?.exemptionUntil),
    remainingInstallments: intInput(iptu?.remainingInstallments),
    carriesToNextYear: Boolean(iptu?.carriesToNextYear),
    observation: iptu?.observation || "",
  };
}

// Converte o formulário para o payload da API (número para valores/parcelas, null quando vazio).
function toPayload(form) {
  const numOrNull = (s) => (s === "" ? null : toNumber(s));
  const intOrNull = (s) => (s === "" ? null : Number(s));
  const strOrNull = (s) => (s.trim() === "" ? null : s.trim());
  return {
    registrationNumber: strOrNull(form.registrationNumber),
    description: strOrNull(form.description),
    iptuValue: numOrNull(form.iptuValue),
    annualValue: numOrNull(form.annualValue),
    installments: intOrNull(form.installments),
    paymentType: strOrNull(form.paymentType),
    monthYear: strOrNull(form.monthYear),
    exemptionUntil: form.exemptionUntil === "" ? null : form.exemptionUntil,
    remainingInstallments: intOrNull(form.remainingInstallments),
    carriesToNextYear: form.carriesToNextYear,
    observation: strOrNull(form.observation),
  };
}

export default function IptuCard({ contractId, iptu }) {
  const [form, setForm] = useState(() => initialIptuForm(iptu));
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const set = (field) => (e) => {
    setSaved(false);
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };
  const setBool = (field) => (e) => {
    setSaved(false);
    setForm((prev) => ({ ...prev, [field]: e.target.checked }));
  };

  async function handleSave() {
    setError("");
    setSaved(false);
    setBusy(true);
    try {
      const next = await saveContractIptu(contractId, toPayload(form));
      setForm(initialIptuForm(next));
      setSaved(true);
    } catch (err) {
      setError(legalErrorMessage(err, "Não foi possível salvar o IPTU do contrato."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card
      title="IPTU"
      subtitle="Inscrição, valores, parcelas e isenção do IPTU deste contrato"
      actions={<Button size="sm" onClick={handleSave} loading={busy} disabled={busy}>Salvar IPTU</Button>}
    >
      {error ? <Alert tone="danger" className={styles.notice}>{error}</Alert> : null}
      {saved ? <Alert tone="success" className={styles.notice}>IPTU salvo.</Alert> : null}
      <div className={styles.formGrid}>
        <FormField label="Inscrição" htmlFor="f-iptu-registration">
          <Input id="f-iptu-registration" value={form.registrationNumber} onChange={set("registrationNumber")} />
        </FormField>
        <FormField label="Descrição" htmlFor="f-iptu-description">
          <Input id="f-iptu-description" value={form.description} onChange={set("description")} />
        </FormField>
        <FormField label="Valor do IPTU (R$)" htmlFor="f-iptu-value">
          <DecimalInput id="f-iptu-value" value={form.iptuValue} onChange={set("iptuValue")} placeholder="0,00" />
        </FormField>
        <FormField label="Valor anual (R$)" htmlFor="f-iptu-annual">
          <DecimalInput id="f-iptu-annual" value={form.annualValue} onChange={set("annualValue")} placeholder="0,00" />
        </FormField>
        <FormField label="Nº de parcelas" htmlFor="f-iptu-installments">
          <Input id="f-iptu-installments" type="number" min="0" step="1" value={form.installments} onChange={set("installments")} />
        </FormField>
        <FormField label="Parcelas restantes" htmlFor="f-iptu-remaining">
          <Input id="f-iptu-remaining" type="number" min="0" step="1" value={form.remainingInstallments} onChange={set("remainingInstallments")} />
        </FormField>
        <FormField label="Tipo de pagamento" htmlFor="f-iptu-payment">
          <Input id="f-iptu-payment" value={form.paymentType} onChange={set("paymentType")} placeholder="Ex.: À vista / Parcelado" />
        </FormField>
        <FormField label="Mês/ano" htmlFor="f-iptu-monthyear">
          <Input id="f-iptu-monthyear" value={form.monthYear} onChange={set("monthYear")} placeholder="Ex.: 01/2026" />
        </FormField>
        <FormField label="Isento até" htmlFor="f-iptu-exemption">
          <Input id="f-iptu-exemption" type="date" min="1900-01-01" max="2100-12-31" value={form.exemptionUntil} onChange={set("exemptionUntil")} />
        </FormField>
        <FormField label="Passa para o próximo ano" htmlFor="f-iptu-carries">
          <Switch id="f-iptu-carries" checked={form.carriesToNextYear} onChange={setBool("carriesToNextYear")} />
        </FormField>
        <FormField label="Observação" htmlFor="f-iptu-observation">
          <Input id="f-iptu-observation" value={form.observation} onChange={set("observation")} />
        </FormField>
      </div>
    </Card>
  );
}
