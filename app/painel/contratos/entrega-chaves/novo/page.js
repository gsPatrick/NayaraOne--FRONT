"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Card from "@/components/molecules/Card/Card";
import FormField from "@/components/molecules/FormField/FormField";
import Select from "@/components/atoms/Select/Select";
import SearchInput from "@/components/molecules/SearchInput/SearchInput";
import Button from "@/components/atoms/Button/Button";
import Alert from "@/components/molecules/Alert/Alert";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import { UI_STATE } from "@/lib/asyncState/states";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import { listContracts, listInspections, createKeyDelivery, listContractParties } from "@/lib/api/legal";
import { getPeopleNames } from "@/lib/api/people";
import { formatContractLabel, formatDate } from "@/lib/format";
import {
  CONTRACT_TYPE_LABELS, CONTRACT_STATUS_LABELS, PARTY_ROLE_LABELS,
  INSPECTION_TYPE_LABELS, INSPECTION_STATUS_LABELS, normalizeInspectionType,
  KEY_DELIVERY_TERM_TYPE_LABELS as TERM_TYPE_LABELS, keyDeliveryInspectionTypes as deliveryInspectionTypes,
} from "@/lib/labels/juridico";
import { legalErrorMessage } from "@/lib/legal/legalErrors";
import styles from "./page.module.css";


import { reportLookupProblem } from "@/lib/asyncState/lookup";
export default function NovaEntregaChavesPage() {
  const router = useRouter();
  const [contracts, setContracts] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [actionError, setActionError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    contractId: "",
    inspectionId: "",
    deliveredToPersonId: "",
    termType: "KEY_DELIVERY",
    notes: "",
  });

  // M9-D940: carregando, erro com "tentar de novo", 403 e offline vêm do padrão único de estados.
  const loadQuery = useAsyncState(() => {
    return Promise.all([listContracts(), listInspections()])
      .then(([contractsRes, inspectionsRes]) => {
        // O7: sem duplicados (por id) e ordenado pelo número.
        const seen = new Set();
        setContracts((contractsRes || []).filter((c) => (seen.has(c.id) ? false : seen.add(c.id))));
        setInspections(inspectionsRes || []);
        setForm((prev) => ({
          ...prev,
          contractId: prev.contractId || contractsRes?.[0]?.id || "",
        }));
      })
      .then(() => true);
  }, { deps: [], isEmpty: () => false });

  // F6 (auditoria M45): recebedor só pode ser PARTE do contrato (a API também recusa).
  const [parties, setParties] = useState(null);
  // PERF: em vez de baixar toda a base de pessoas (~30s), resolvemos só o mapa id→nome das partes
  // do contrato escolhido (conjunto pequeno).
  const [partyNames, setPartyNames] = useState({});
  const [contractSearch, setContractSearch] = useState("");
  useEffect(() => {
    if (!form.contractId) { setParties([]); setPartyNames({}); return undefined; }
    let cancelled = false;
    setParties(null);
    listContractParties(form.contractId)
      .then(async (res) => {
        if (cancelled) return;
        const list = res || [];
        setParties(list);
        const names = await getPeopleNames(list.map((p) => p.personId)).catch(() => ({}));
        if (!cancelled) setPartyNames(names || {});
      })
      .catch((error) => { reportLookupProblem("as partes", error); if (!cancelled) setParties([]); });
    return () => { cancelled = true; };
  }, [form.contractId]);

  const partyOptions = useMemo(() => {
    const seen = new Set();
    return (parties || []).filter((p) => (seen.has(p.personId) ? false : seen.add(p.personId)));
  }, [parties]);
  useEffect(() => {
    if (parties === null) return;
    setForm((prev) => (partyOptions.some((p) => p.personId === prev.deliveredToPersonId)
      ? prev
      : { ...prev, deliveredToPersonId: partyOptions[0]?.personId || "" }));
  }, [parties, partyOptions]);

  const contractOptionLabel = (c) => [
    formatContractLabel(c),
    CONTRACT_TYPE_LABELS[c.contractType],
    CONTRACT_STATUS_LABELS[c.status],
  ].filter(Boolean).join(" · ");
  const filteredContracts = useMemo(() => {
    const q = contractSearch.trim().toLowerCase();
    const list = q ? contracts.filter((c) => contractOptionLabel(c).toLowerCase().includes(q)) : contracts;
    // mantém o selecionado visível mesmo fora do filtro
    const sel = contracts.find((c) => c.id === form.contractId);
    return sel && !list.includes(sel) ? [sel, ...list] : list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contracts, contractSearch, form.contractId]);

  // O4: vistorias do contrato escolhido que liberam a entrega (entrada; na venda também a final), sem UUID cru.
  const selectedContract = contracts.find((c) => c.id === form.contractId) || null;
  const allowedTypes = deliveryInspectionTypes(selectedContract);
  const contractInspections = inspections.filter((i) => (!form.contractId || i.contractId === form.contractId) && allowedTypes.includes(normalizeInspectionType(i.inspectionType)));
  const inspectionLabel = (i) => [
    `Vistoria de ${(INSPECTION_TYPE_LABELS[i.inspectionType] || "").toLowerCase()}`,
    INSPECTION_STATUS_LABELS[i.status] || "situação não identificada",
    i.completedAt || i.scheduledAt ? formatDate(i.completedAt || i.scheduledAt) : null,
  ].filter(Boolean).join(" · ");

  const isValid = form.contractId && form.deliveredToPersonId;

  function update(field) {
    return (e) => setForm((prev) => ({
      ...prev,
      [field]: e.target.value,
      ...(field === "contractId" ? { inspectionId: "", deliveredToPersonId: "" } : {}),
    }));
  }

  async function handleSubmit() {
    if (!isValid) return;
    setActionError("");
    setSubmitting(true);
    try {
      const delivery = await createKeyDelivery({
        contractId: form.contractId,
        inspectionId: form.inspectionId || undefined,
        deliveredToPersonId: form.deliveredToPersonId,
        notes: form.notes || undefined,
        termType: form.termType,
      });
      router.push(`/painel/contratos/entrega-chaves/${delivery.id}`);
    } catch (err) {
      setActionError(legalErrorMessage(err, "Erro ao criar entrega de chaves."));
    } finally {
      setSubmitting(false);
    }
  }

  if (loadQuery.status !== UI_STATE.CONTENT) {
    return (
      <AppShell title="Nova entrega de chaves" backHref="/painel/contratos/entrega-chaves">
        <AsyncState result={loadQuery} loadingLabel="Carregando dados..." />
      </AppShell>
    );
  }

  return (
    <AppShell title="Nova entrega de chaves" backHref="/painel/contratos/entrega-chaves">
      <div className={styles.wrap}>
        {actionError ? <Alert tone="danger">{actionError}</Alert> : null}

        <Alert tone="info" title="Trava de liberação">
          A liberação das chaves só é permitida com o contrato assinado ou ativo, o checklist da entrega atendido, a vistoria de entrada concluída e assinada pelo locador e pelo locatário, garantia vigente e a via do termo de entrega assinada pelo recebedor (anexada na liberação).
        </Alert>

        <Card title="Dados da entrega">
          <div className={styles.formGrid}>
            <FormField label="Contrato" htmlFor="f-contract" required helper={`${filteredContracts.length} de ${contracts.length} contrato(s)`}>
              <SearchInput
                placeholder="Buscar contrato por número, tipo ou status"
                value={contractSearch}
                onChange={(e) => setContractSearch(e.target.value)}
              />
              <Select id="f-contract" value={form.contractId} onChange={update("contractId")}>
                {filteredContracts.map((c) => (
                  <option key={c.id} value={c.id}>{contractOptionLabel(c)}</option>
                ))}
              </Select>
            </FormField>

            <FormField label="Tipo de termo" htmlFor="f-term-type" required helper="Imóvel usado: o termo registra o estado do imóvel e exige fotos.">
              <Select id="f-term-type" value={form.termType} onChange={update("termType")}>
                {Object.entries(TERM_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </Select>
            </FormField>

            <FormField label="Vistoria vinculada" htmlFor="f-inspection" helper={allowedTypes.includes("FINAL") ? "Opcional — vistoria final ou de entrada deste contrato" : "Opcional — vistoria de entrada deste contrato"}>
              <Select id="f-inspection" value={form.inspectionId} onChange={update("inspectionId")}>
                <option value="">Nenhuma</option>
                {contractInspections.map((i) => (
                  <option key={i.id} value={i.id}>{inspectionLabel(i)}</option>
                ))}
              </Select>
            </FormField>

            <FormField
              label="Entregue para"
              htmlFor="f-person"
              required
              helper={parties !== null && partyOptions.length === 0 ? "Este contrato não tem partes cadastradas — cadastre as partes no contrato antes." : "Somente partes do contrato."}
            >
              <Select id="f-person" value={form.deliveredToPersonId} onChange={update("deliveredToPersonId")} disabled={parties === null || partyOptions.length === 0}>
                {parties === null ? <option value="">Carregando partes…</option> : null}
                {partyOptions.map((p) => (
                  <option key={p.personId} value={p.personId}>
                    {(partyNames[p.personId] || "Pessoa")} — {PARTY_ROLE_LABELS[p.partyRole] || "Parte"}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <FormField label="Observações" htmlFor="f-notes" helper="Opcional">
            <textarea
              id="f-notes"
              className={styles.textarea}
              value={form.notes}
              onChange={update("notes")}
              placeholder="Ex: Entregues 2 jogos de chave + controle do portão."
              rows={4}
            />
          </FormField>
        </Card>

        <div className={styles.actionBar}>
          <Button variant="secondary" onClick={() => router.push("/painel/contratos/entrega-chaves")}>Cancelar</Button>
          <Button onClick={handleSubmit} loading={submitting} disabled={!isValid}>Criar entrega</Button>
        </div>
      </div>
    </AppShell>
  );
}
