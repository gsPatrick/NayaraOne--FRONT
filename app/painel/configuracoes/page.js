"use client";

import { useEffect, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/organisms/AppShell/AppShell";
import Tabs from "@/components/molecules/Tabs/Tabs";
import { tabSlug } from "@/app/painel/_search";
import CobrancaTab from "./CobrancaTab";
import FinanceiroTab from "./FinanceiroTab";
import JuridicoTab from "./JuridicoTab";
import SegurancaTab from "./SegurancaTab";
import IntegracoesTab from "./IntegracoesTab";
import GovernancaTab from "./GovernancaTab";
import IntegracoesRegistroTab from "./IntegracoesRegistroTab";
import BiTab from "./BiTab";
import IaNayTab from "./IaNayTab";
import MarketingTab from "./MarketingTab";
import PessoasTab from "./PessoasTab";
import CrmCarteiraTab from "./CrmCarteiraTab";
import CrmTab from "./CrmTab";
import ImoveisCrmTab from "./ImoveisCrmTab";
import AparenciaTab from "./AparenciaTab";
import styles from "./page.module.css";

const TABS = [
  { label: "Aparência", content: <AparenciaTab /> },
  { label: "Cobrança", content: <CobrancaTab /> },
  { label: "Financeiro", content: <FinanceiroTab /> },
  { label: "Locação e Jurídico", content: <JuridicoTab /> },
  { label: "Segurança", content: <SegurancaTab /> },
  { label: "Pessoas", content: <PessoasTab /> },
  { label: "Imóveis e CRM", content: <ImoveisCrmTab /> },
  { label: "Integrações", content: <IntegracoesTab /> },
  { label: "Registro de integrações", content: <IntegracoesRegistroTab /> },
  { label: "Governança", content: <GovernancaTab /> },
  { label: "IA NAY", content: <IaNayTab /> },
  { label: "CRM: carteira e exportação", content: <CrmCarteiraTab /> },
  { label: "CRM", content: <CrmTab /> },
  { label: "Marketing", content: <MarketingTab /> },
  { label: "BI e Centro de Comando", content: <BiTab /> },
];

export default function ConfiguracoesPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const activeIndex = useMemo(() => {
    if (!tabParam) return 0;
    const i = TABS.findIndex((t) => tabSlug(t.label) === tabParam);
    return i >= 0 ? i : 0;
  }, [tabParam]);

  // Normaliza a URL quando o ?tab= está ausente ou inválido (sem recarregar a página).
  useEffect(() => {
    const slug = tabSlug(TABS[activeIndex].label);
    if (tabParam !== slug) {
      router.replace(`${pathname}?tab=${slug}`, { scroll: false });
    }
  }, [activeIndex, tabParam, pathname, router]);

  const handleChange = (i) => {
    router.replace(`${pathname}?tab=${tabSlug(TABS[i].label)}`, { scroll: false });
  };

  return (
    <AppShell title="Configurações">
      <div className={styles.wrap}>
        <header className={styles.pageHeader}>
          <h2 className={styles.pageTitle}>Configurações</h2>
          <p className={styles.pageIntro}>
            Regras da empresa aplicadas a todos os usuários — apenas administradores enxergam e
            alteram esta área. A aba Aparência é uma preferência deste navegador.
          </p>
        </header>
        <Tabs
          orientation="vertical"
          items={TABS}
          activeIndex={activeIndex}
          onChange={handleChange}
        />
      </div>
    </AppShell>
  );
}
