"use client";

// Partes formais do processo (Caderno M5 §14): pessoa do cadastro + papel processual.
import { useEffect, useState } from "react";
import Card from "@/components/molecules/Card/Card";
import Badge from "@/components/atoms/Badge/Badge";
import Button from "@/components/atoms/Button/Button";
import Select from "@/components/atoms/Select/Select";
import FormField from "@/components/molecules/FormField/FormField";
import Alert from "@/components/molecules/Alert/Alert";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import PersonPicker from "@/components/molecules/PersonPicker/PersonPicker";
import { listLegalCaseParties, addLegalCaseParty } from "@/lib/api/legal";
import { getPeopleNames } from "@/lib/api/people";
import { legalErrorMessage } from "@/lib/legal/legalErrors";
import { CASE_PARTY_ROLE_LABELS } from "@/lib/labels/juridico";
import styles from "./page.module.css";

export default function CasePartiesCard({ legalCase, onChanged }) {
  const [parties, setParties] = useState([]);
  const [form, setForm] = useState({ personId: "", partyRole: "PLAINTIFF" });
  const [personName, setPersonName] = useState("");
  // Nomes das pessoas das partes já cadastradas (por id), sem baixar toda a base de contatos.
  const [names, setNames] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    listLegalCaseParties(legalCase.id)
      .then(async (list) => {
        if (!alive) return;
        const arr = Array.isArray(list) ? list : [];
        setParties(arr);
        const map = await getPeopleNames(arr.map((p) => p.personId)).catch(() => ({}));
        if (alive) setNames(map);
      })
      .catch((err) => alive && setError(legalErrorMessage(err, "Não foi possível carregar as partes.")));
    return () => {
      alive = false;
    };
  }, [legalCase.id]);

  const partyPersonName = (id) => names[id] || "Pessoa sem acesso no cadastro";

  async function handleAdd() {
    if (!form.personId) return;
    setError("");
    setBusy(true);
    try {
      const created = await addLegalCaseParty(legalCase.id, form);
      setParties((prev) => [...prev, created]);
      setNames((prev) => ({ ...prev, [created.personId]: personName }));
      setForm((prev) => ({ ...prev, personId: "" }));
      setPersonName("");
      onChanged?.();
    } catch (err) {
      setError(legalErrorMessage(err, "Não foi possível incluir a parte."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Partes do processo" subtitle="Autor, réu, testemunhas e terceiros interessados">
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {parties.length === 0 ? (
        <EmptyState icon="users" title="Sem partes" description="Nenhuma parte formal registrada no processo." />
      ) : (
        parties.map((p) => (
          <div key={p.id} className={styles.deadlineRow}>
            <div className={styles.deadlineInfo}>
              <span className={styles.deadlineDesc}>{partyPersonName(p.personId)}</span>
            </div>
            <Badge tone="info">{CASE_PARTY_ROLE_LABELS[p.partyRole] || "Parte"}</Badge>
          </div>
        ))
      )}
      <div className={styles.formRow}>
        <FormField label="Pessoa" htmlFor="f-case-party-person">
          <PersonPicker
            id="f-case-party-person"
            personId={form.personId}
            value={personName}
            onSelect={({ name, personId }) => { setPersonName(personId ? name : ""); setForm((prev) => ({ ...prev, personId: personId || "" })); }}
          />
        </FormField>
        <FormField label="Papel no processo" htmlFor="f-case-party-role">
          <Select id="f-case-party-role" value={form.partyRole} onChange={(e) => setForm((prev) => ({ ...prev, partyRole: e.target.value }))}>
            {Object.entries(CASE_PARTY_ROLE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </Select>
        </FormField>
      </div>
      <div className={styles.formActions}>
        <Button size="sm" variant="secondary" onClick={handleAdd} loading={busy} disabled={busy || !form.personId}>Incluir parte</Button>
      </div>
    </Card>
  );
}
