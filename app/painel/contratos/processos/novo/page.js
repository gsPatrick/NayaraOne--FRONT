"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Card from "@/components/molecules/Card/Card";
import FormField from "@/components/molecules/FormField/FormField";
import Input from "@/components/atoms/Input/Input";
import Select from "@/components/atoms/Select/Select";
import DecimalInput from "@/components/atoms/DecimalInput/DecimalInput";
import Button from "@/components/atoms/Button/Button";
import Alert from "@/components/molecules/Alert/Alert";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import { UI_STATE } from "@/lib/asyncState/states";
import { lookupFallback } from "@/lib/asyncState/lookup";
import { withCurrentUser } from "@/lib/legal/useActiveUsers";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import { listContracts, createLegalCase } from "@/lib/api/legal";
import { listPropertiesLean } from "@/lib/api/properties";
import { apiFetch } from "@/lib/api/client";
import { CASE_TYPE_LABELS } from "@/lib/mock/legal";
import { CASE_RISK_LABELS } from "@/lib/labels/juridico";
import { legalErrorMessage } from "@/lib/legal/legalErrors";
import { CASE_RISK_OPTIONS, newCaseProblems, newCaseRiskValuePayload } from "@/lib/legal/caseRequired";
import { formatContractLabel } from "@/lib/format";
import styles from "./page.module.css";

export default function NovoProcessoPage() {
  const router = useRouter();
  const [contracts, setContracts] = useState([]);
  const [properties, setProperties] = useState([]);
  const [users, setUsers] = useState([]);
  const [actionError, setActionError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    caseNumber: "",
    caseType: "CONSULTATIVE",
    contractId: "",
    propertyId: "",
    responsibleUserId: "",
    summary: "",
    // M5:244: risco e valor estimado são obrigatórios (sem escolha prévia: a pessoa decide o risco e digita o valor).
    riskLevel: "",
    estimatedAmount: "",
  });

  // M9-D940: carregando, erro com "tentar de novo", 403 e offline vêm do padrão único de estados.
  const loadQuery = useAsyncState(() => {
    // FIX (reportado pela cliente): usuário suspenso/de QA aparecia no seletor e, pior, vinha
    // PRÉ-SELECIONADO por padrão. Além de filtrar por ACTIVE, agora nunca pré-selecionamos
    // nenhum usuário — o campo começa vazio e obriga escolha explícita.
    return Promise.all([listContracts(), listPropertiesLean(), apiFetch("/users?status=ACTIVE").catch(lookupFallback("os usuários"))])
      .then(([contractsRes, propertiesRes, usersRes]) => {
        setContracts(contractsRes || []);
        setProperties(propertiesRes || []);
        setUsers(withCurrentUser(usersRes));
      })
      .then(() => true);
  }, { deps: [], isEmpty: () => false });

  const isValid = Boolean(form.caseNumber.trim() && form.caseType && form.summary.trim()) && newCaseProblems(form).length === 0;

  function update(field) {
    return (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));
  }

  async function handleSubmit() {
    if (!isValid) return;
    setActionError("");
    setSubmitting(true);
    try {
      const legalCase = await createLegalCase({
        caseNumber: form.caseNumber,
        caseType: form.caseType,
        contractId: form.contractId || undefined,
        propertyId: form.propertyId || undefined,
        responsibleUserId: form.responsibleUserId || undefined,
        summary: form.summary,
        ...newCaseRiskValuePayload(form),
      });
      router.push(`/painel/contratos/processos/${legalCase.id}`);
    } catch (err) {
      setActionError(legalErrorMessage(err, "Erro ao criar processo."));
    } finally {
      setSubmitting(false);
    }
  }

  if (loadQuery.status !== UI_STATE.CONTENT) {
    return (
      <AppShell title="Novo processo" backHref="/painel/contratos/processos">
        <AsyncState result={loadQuery} loadingLabel="Carregando dados..." />
      </AppShell>
    );
  }

  return (
    <AppShell title="Novo processo" backHref="/painel/contratos/processos">
      <div className={styles.wrap}>
        {actionError ? <Alert tone="danger">{actionError}</Alert> : null}

        <Alert tone="info" title="Judicial, consultivo ou cobrança">
          Vincule o processo a um contrato e/ou imóvel quando aplicável — ambos são opcionais.
        </Alert>

        <Card title="Dados do processo">
          <div className={styles.formGrid}>
            <FormField label="Número do processo" htmlFor="f-number" required>
              <Input id="f-number" value={form.caseNumber} onChange={update("caseNumber")} placeholder="Ex: PROC-2026-030" />
            </FormField>

            <FormField label="Tipo de processo" htmlFor="f-type" required>
              <Select id="f-type" value={form.caseType} onChange={update("caseType")}>
                {Object.entries(CASE_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </Select>
            </FormField>

            <FormField label="Risco" htmlFor="f-risk" required>
              <Select id="f-risk" value={form.riskLevel} onChange={update("riskLevel")}>
                <option value="" disabled>Selecionar…</option>
                {CASE_RISK_OPTIONS.map((k) => (
                  <option key={k} value={k}>{CASE_RISK_LABELS[k]}</option>
                ))}
              </Select>
            </FormField>

            <FormField label="Valor estimado (R$)" htmlFor="f-estimated" required helper="Estimativa processual (use 0 quando não houver valor em disputa).">
              <DecimalInput id="f-estimated" value={form.estimatedAmount} onChange={update("estimatedAmount")} placeholder="0,00" />
            </FormField>

            <FormField label="Contrato" htmlFor="f-contract" helper="Opcional">
              <Select id="f-contract" value={form.contractId} onChange={update("contractId")}>
                <option value="">Nenhum</option>
                {contracts.map((c) => (
                  <option key={c.id} value={c.id}>{formatContractLabel(c)}</option>
                ))}
              </Select>
            </FormField>

            <FormField label="Imóvel" htmlFor="f-property" helper="Opcional">
              <Select id="f-property" value={form.propertyId} onChange={update("propertyId")}>
                <option value="">Nenhum</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </Select>
            </FormField>

            <FormField label="Responsável" htmlFor="f-responsible" helper="Opcional">
              <Select id="f-responsible" value={form.responsibleUserId} onChange={update("responsibleUserId")}>
                <option value="">Selecionar…</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </Select>
            </FormField>
          </div>

          <FormField label="Resumo" htmlFor="f-summary" required>
            <textarea
              id="f-summary"
              className={styles.textarea}
              value={form.summary}
              onChange={update("summary")}
              placeholder="Descreva o objeto do processo..."
              rows={4}
            />
          </FormField>
        </Card>

        <div className={styles.actionBar}>
          <Button variant="secondary" onClick={() => router.push("/painel/contratos/processos")}>Cancelar</Button>
          <Button onClick={handleSubmit} loading={submitting} disabled={!isValid}>Criar processo</Button>
        </div>
      </div>
    </AppShell>
  );
}
