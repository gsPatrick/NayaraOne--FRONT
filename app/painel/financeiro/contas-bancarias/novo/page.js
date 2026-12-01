"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Card from "@/components/molecules/Card/Card";
import FormField from "@/components/molecules/FormField/FormField";
import Input from "@/components/atoms/Input/Input";
import Button from "@/components/atoms/Button/Button";
import Alert from "@/components/molecules/Alert/Alert";
import BankSelect from "@/components/molecules/BankSelect/BankSelect";
import PersonPicker from "@/components/molecules/PersonPicker/PersonPicker";
import { createBankAccount } from "@/lib/api/finance";
import styles from "./page.module.css";

export default function NovaContaBancariaPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [form, setForm] = useState({
    ownerPersonId: "",
    ownerName: "",
    bankCode: "",
    agency: "",
    accountNumber: "",
    pixKey: "",
  });

  const isValid = (form.bankCode && form.agency && form.accountNumber) || form.pixKey;

  function update(field) {
    return (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));
  }

  async function handleSubmit() {
    if (!isValid) return;
    setSubmitting(true);
    setActionError("");
    try {
      await createBankAccount({
        ownerPersonId: form.ownerPersonId || undefined,
        bankCode: form.bankCode || undefined,
        agency: form.agency || undefined,
        accountNumber: form.accountNumber || undefined,
        pixKey: form.pixKey || undefined,
      });
      router.push("/painel/financeiro/contas-bancarias");
    } catch (err) {
      setActionError(err?.message || "Não foi possível criar a conta bancária.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell title="Nova conta bancária" backHref="/painel/financeiro/contas-bancarias">
      <div className={styles.wrap}>
        <Alert tone="warning" title="Resfriamento antifraude de 48h">
          Toda conta nova nasce com status “Em resfriamento” e só fica elegível para pagamentos após 48h — essa regra é aplicada automaticamente, sem exceção.
        </Alert>

        {actionError ? <Alert tone="danger">{actionError}</Alert> : null}

        <Card title="Dados da conta">
            <div className={styles.formGrid}>
              <FormField label="Proprietário vinculado" htmlFor="f-owner" helper="Busque um contato pelo nome — deixe em branco para conta operacional da empresa">
                <PersonPicker
                  id="f-owner"
                  value={form.ownerName}
                  personId={form.ownerPersonId}
                  onSelect={({ name, personId }) => setForm((prev) => ({ ...prev, ownerName: name, ownerPersonId: personId || "" }))}
                  placeholder="Buscar contato pelo nome..."
                />
              </FormField>

              <FormField label="Banco" htmlFor="f-bank">
                <BankSelect value={form.bankCode} onChange={(code) => setForm((prev) => ({ ...prev, bankCode: code }))} />
              </FormField>

              <FormField label="Agência" htmlFor="f-agency">
                <Input id="f-agency" value={form.agency} onChange={update("agency")} placeholder="Ex: 0021" />
              </FormField>

              <FormField label="Conta" htmlFor="f-accnum">
                <Input id="f-accnum" value={form.accountNumber} onChange={update("accountNumber")} placeholder="Ex: 88213-4" />
              </FormField>

              <FormField label="Chave PIX" htmlFor="f-pix" helper="Alternativa a banco/agência/conta">
                <Input id="f-pix" value={form.pixKey} onChange={update("pixKey")} placeholder="Ex: nome@email.com" />
              </FormField>
            </div>
          </Card>

        <div className={styles.actionBar}>
          <Button variant="secondary" onClick={() => router.push("/painel/financeiro/contas-bancarias")}>Cancelar</Button>
          <Button requires="finance:bankAccounts" onClick={handleSubmit} loading={submitting} disabled={!isValid}>Criar conta</Button>
        </div>
      </div>
    </AppShell>
  );
}
