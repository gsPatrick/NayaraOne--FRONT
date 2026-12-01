"use client";

import AppShell from "@/components/organisms/AppShell/AppShell";
import Card from "@/components/molecules/Card/Card";
import Badge from "@/components/atoms/Badge/Badge";
import Avatar from "@/components/atoms/Avatar/Avatar";
import Icon from "@/components/atoms/Icon/Icon";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import AsyncState from "@/components/molecules/AsyncState/AsyncState";
import { useAsyncState } from "@/lib/asyncState/useAsyncState";
import { getCondominium } from "@/lib/api/condominios";
import { formatBRL } from "@/lib/format";
import styles from "./page.module.css";

// Rótulos do status do empreendimento (mesmo conjunto do formulário de cadastro).
const REGISTER_STATUS_LABELS = {
  condominium: "Condomínio",
  launch: "Lançamento",
  allotment: "Loteamento",
  plant: "Planta",
};

function InfoRow({ label, children }) {
  return (
    <div className={styles.infoRow}>
      <dt className={styles.infoLabel}>{label}</dt>
      <dd className={styles.infoValue}>{children}</dd>
    </div>
  );
}

export default function CondominioDetailPage({ params }) {
  const condoQuery = useAsyncState(() => getCondominium(params.id), { deps: [params.id], isEmpty: () => false });
  // Blindagem: nunca acessa campo aninhado sem default — a API pode devolver parcial.
  const condo = condoQuery.data || {};

  const addressLine = [condo.street, condo.number].filter(Boolean).join(", ");
  const cityLine = [condo.district, [condo.city, condo.state].filter(Boolean).join(" / ")].filter(Boolean).join(" · ");
  const hasAddress = Boolean(condo.street || condo.city || condo.zipCode);
  const towers = condo.towers || [];
  const characteristics = condo.characteristics || [];
  const photos = condo.photos || [];

  return (
    <AppShell title={condo.name || "Condomínio"} backHref="/painel/condominios">
      <AsyncState
        result={condoQuery}
        loadingLabel="Carregando condomínio…"
        emptyTitle="Condomínio não encontrado"
        emptyDescription="Não foi possível localizar este condomínio."
      >
        {() => (
          <div className={styles.wrap}>
            <header className={styles.header}>
              <Avatar name={condo.name || "?"} size="lg" className={styles.headerAvatar} />
              <div className={styles.headerInfo}>
                <h2 className={styles.headerName}>{condo.name || "Sem nome"}</h2>
                <p className={styles.headerSub}>
                  {condo.condominiumType || "Tipo não informado"}
                  {cityLine ? ` · ${cityLine}` : ""}
                </p>
                <div className={styles.headerBadges}>
                  <Badge tone={condo.status === "ACTIVE" ? "success" : "neutral"}>
                    {condo.statusLabel || condo.status || "—"}
                  </Badge>
                  {REGISTER_STATUS_LABELS[condo.registerStatus] ? (
                    <Badge tone="info">{REGISTER_STATUS_LABELS[condo.registerStatus]}</Badge>
                  ) : null}
                  {condo.isOwn ? <Badge tone="brand">Administradora própria</Badge> : null}
                  {condo.sendToSite ? <Badge tone="neutral">No site</Badge> : null}
                </div>
              </div>
            </header>

            <div className={styles.grid}>
              <div className={styles.mainCol}>
                <Card title="Informações">
                  <dl className={styles.infoList}>
                    <InfoRow label="Nome">{condo.name || "—"}</InfoRow>
                    <InfoRow label="Tipo">{condo.condominiumType || "Não informado"}</InfoRow>
                    <InfoRow label="Síndico / Administradora">{condo.managerName || "Não informado"}</InfoRow>
                    <InfoRow label="Status">
                      <Badge tone={condo.status === "ACTIVE" ? "success" : "neutral"}>{condo.statusLabel || condo.status || "—"}</Badge>
                    </InfoRow>
                    <InfoRow label="Valor do condomínio">
                      {condo.monthlyFeeAmount ? formatBRL(condo.monthlyFeeAmount) : "Não informado"}
                    </InfoRow>
                    <InfoRow label="Dia de pagamento">{condo.paymentDay || "Não informado"}</InfoRow>
                    <InfoRow label="Andares">{condo.floors || "Não informado"}</InfoRow>
                    {condo.landingPageSlug ? <InfoRow label="Landing page">{condo.landingPageSlug}</InfoRow> : null}
                  </dl>
                </Card>

                <Card title="Endereço">
                  {hasAddress ? (
                    <dl className={styles.infoList}>
                      <InfoRow label="Logradouro">{addressLine || "—"}</InfoRow>
                      {condo.complementCondominium ? <InfoRow label="Complemento">{condo.complementCondominium}</InfoRow> : null}
                      {condo.addressObservation ? <InfoRow label="Observação do endereço">{condo.addressObservation}</InfoRow> : null}
                      <InfoRow label="Bairro">{condo.district || "—"}</InfoRow>
                      <InfoRow label="Cidade / UF">{[condo.city, condo.state].filter(Boolean).join(" / ") || "—"}</InfoRow>
                      <InfoRow label="CEP">{condo.zipCode || "—"}</InfoRow>
                    </dl>
                  ) : (
                    <EmptyState title="Sem endereço" description="Nenhum endereço cadastrado para este condomínio." />
                  )}
                </Card>

                {condo.observation ? (
                  <Card title="Observação">
                    <p className={styles.obs}>{condo.observation}</p>
                  </Card>
                ) : null}
              </div>

              <div className={styles.sideCol}>
                <Card title={`Torres${towers.length ? ` (${towers.length})` : ""}`}>
                  {towers.length ? (
                    <ul className={styles.tagList}>
                      {towers.map((t) => (
                        <li key={t.id || t.name} className={styles.tagItem}>
                          <Icon name="building" size={14} /> {t.name}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState title="Sem torres" description="Nenhuma torre cadastrada." compact />
                  )}
                </Card>

                <Card title={`Características${characteristics.length ? ` (${characteristics.length})` : ""}`}>
                  {characteristics.length ? (
                    <dl className={styles.infoList}>
                      {characteristics.map((c) => (
                        <InfoRow key={c.id || c.description} label={c.description}>{c.information || "—"}</InfoRow>
                      ))}
                    </dl>
                  ) : (
                    <EmptyState title="Sem características" description="Nenhuma característica cadastrada." compact />
                  )}
                </Card>

                <Card title={`Fotos${photos.length ? ` (${photos.length})` : ""}`}>
                  {photos.length ? (
                    <div className={styles.photoGrid}>
                      {photos.map((p) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={p.id || p.url} src={p.url} alt="" className={styles.photo} />
                      ))}
                    </div>
                  ) : (
                    <EmptyState title="Sem fotos" description="Nenhuma foto cadastrada." compact />
                  )}
                </Card>
              </div>
            </div>
          </div>
        )}
      </AsyncState>
    </AppShell>
  );
}
