"use client";

// Partes do contrato em criação: pessoa, papel e procurador opcional (com procurador, o checklist exige procuração).
// PERF (30/11/2026): a seleção de pessoa usa PersonPicker (busca no servidor por nome/CPF/CNPJ), no lugar de baixar
// toda a base de contatos; cada parte guarda nome e documento da pessoa escolhida para o resumo e para as variáveis do modelo.
import { useState } from "react";
import Card from "@/components/molecules/Card/Card";
import FormField from "@/components/molecules/FormField/FormField";
import Select from "@/components/atoms/Select/Select";
import Button from "@/components/atoms/Button/Button";
import Icon from "@/components/atoms/Icon/Icon";
import PersonPicker from "@/components/molecules/PersonPicker/PersonPicker";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import { PARTY_ROLE_LABELS } from "@/lib/labels/juridico";
import styles from "./page.module.css";

const EMPTY_NEW = { personId: "", personName: "", partyRole: "LANDLORD", representedByPersonId: "", representedByName: "" };

export default function PartiesEditor({ parties, onChange, subtitle }) {
  const [newParty, setNewParty] = useState(EMPTY_NEW);

  function addParty() {
    if (!newParty.personId) return;
    const hasProxy = newParty.representedByPersonId && newParty.representedByPersonId !== newParty.personId;
    onChange([...parties, {
      id: `tmp-${Date.now()}`,
      personId: newParty.personId,
      personName: newParty.personName,
      partyRole: newParty.partyRole,
      representedByPersonId: hasProxy ? newParty.representedByPersonId : "",
      representedByName: hasProxy ? newParty.representedByName : "",
    }]);
    setNewParty((prev) => ({ ...prev, personId: "", personName: "", representedByPersonId: "", representedByName: "" }));
  }

  return (
    <Card title="Partes do contrato" subtitle={subtitle}>
      <div className={styles.partiesList}>
        {parties.length === 0 ? (
          <EmptyState compact title="Nenhuma parte adicionada ainda." />
        ) : (
          parties.map((party) => (
            <div key={party.id} className={styles.partyRow}>
              <div className={styles.partyInfo}>
                <span className={styles.partyName}>{party.personName || "Pessoa não encontrada"}</span>
                <span className={styles.partyRole}>
                  {PARTY_ROLE_LABELS[party.partyRole] || "Parte"}
                  {party.representedByPersonId ? ` · representada por ${party.representedByName || "procurador cadastrado"}` : ""}
                </span>
              </div>
              <button type="button" className={styles.removeBtn} onClick={() => onChange(parties.filter((p) => p.id !== party.id))} aria-label="Remover parte">
                <Icon name="trash" size={16} />
              </button>
            </div>
          ))
        )}
      </div>

      <div className={styles.addPartyRow}>
        <FormField label="Pessoa" htmlFor="f-party-person">
          <PersonPicker
            id="f-party-person"
            personId={newParty.personId}
            value={newParty.personName}
            onSelect={(person) => setNewParty((prev) => ({ ...prev, personId: person.personId || "", personName: person.personId ? person.name : "" }))}
          />
        </FormField>
        <FormField label="Papel" htmlFor="f-party-role">
          <Select id="f-party-role" value={newParty.partyRole} onChange={(e) => setNewParty((prev) => ({ ...prev, partyRole: e.target.value }))}>
            {Object.entries(PARTY_ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </FormField>
        <FormField label="Procurador" htmlFor="f-party-proxy" helper="Opcional">
          <PersonPicker
            id="f-party-proxy"
            personId={newParty.representedByPersonId}
            value={newParty.representedByName}
            placeholder="Sem procurador — buscar contato..."
            onSelect={(person) => setNewParty((prev) => ({ ...prev, representedByPersonId: person.personId || "", representedByName: person.personId ? person.name : "" }))}
          />
        </FormField>
        <Button variant="secondary" onClick={addParty} data-testid="contract-add-party">
          <Icon name="plus" size={16} /> Adicionar
        </Button>
      </div>
    </Card>
  );
}
