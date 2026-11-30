"use client";

// Dados de apoio do formulário de garantia: recebimentos de caução do Financeiro e fluxos de "outra
// garantia" homologados. Cada leitura que falha vira aviso (nunca lista vazia em silêncio, M9-D850).
// PERF (30/11/2026): a pessoa fiadora é escolhida por PersonPicker (busca no servidor), então não se
// baixa mais toda a base de contatos aqui.
import { useEffect, useState } from "react";
import { listFinancialEntries } from "@/lib/api/finance";
import { listGuaranteeFlows } from "@/lib/api/legal";
import { reportLookupProblem } from "@/lib/asyncState/lookup";

export function useGuaranteeSupport() {
  const [support, setSupport] = useState({ entries: [], otherFlows: [], flowsReadable: true });
  useEffect(() => {
    let alive = true;
    Promise.all([
      listFinancialEntries({ nature: "RECEIVABLE" }).catch((e) => { reportLookupProblem("os recebimentos do Financeiro", e); return []; }),
      // GET /legal/guarantee-flows (legal:create): fluxos homologados de "outra garantia"; falha vira aviso e OTHER fica desabilitado.
      listGuaranteeFlows().then((list) => ({ flows: Array.isArray(list) ? list : [], readable: true })).catch((e) => { reportLookupProblem("os fluxos de outra garantia", e); return { flows: [], readable: false }; }),
    ]).then(([entries, flows]) => {
      if (alive) setSupport({ entries: entries || [], otherFlows: flows.flows, flowsReadable: flows.readable });
    });
    return () => {
      alive = false;
    };
  }, []);
  return support;
}
