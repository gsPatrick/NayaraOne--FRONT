"use client";

// Perfil do usuário em modal: dados de identidade + últimas atividades da pessoa.
// Montado uma única vez no layout do painel (via ProfileModalProvider); abre com o userId
// que o UserAvatar passar. Busca perfil e feed só quando abre e quando o userId muda.

import { useEffect, useState } from "react";
import Modal from "@/components/organisms/Modal/Modal";
import Avatar from "@/components/atoms/Avatar/Avatar";
import Badge from "@/components/atoms/Badge/Badge";
import Icon from "@/components/atoms/Icon/Icon";
import Skeleton from "@/components/atoms/Skeleton/Skeleton";
import EmptyState from "@/components/molecules/EmptyState/EmptyState";
import Alert from "@/components/molecules/Alert/Alert";
import { getUserProfile } from "@/lib/api/users";
import { fetchActivityFeed } from "@/lib/api/audit";
import { activityColor } from "@/lib/audit/activityColors";
import { formatDate, formatDateTime } from "@/lib/format";
import styles from "./ProfileModal.module.css";

const STATUS = {
  ACTIVE: { tone: "success", label: "Ativo" },
  SUSPENDED: { tone: "danger", label: "Suspenso" },
  INVITED: { tone: "info", label: "Convidado" },
  INACTIVE: { tone: "neutral", label: "Inativo" },
};

function statusBadge(status) {
  return STATUS[status] || { tone: "neutral", label: status || "—" };
}

export default function ProfileModal({ userId, open, onClose }) {
  const [profile, setProfile] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !userId) return undefined;
    let cancelled = false;
    setLoading(true);
    setError("");
    setProfile(null);
    setActivities([]);
    Promise.all([
      getUserProfile(userId),
      fetchActivityFeed({ userId, meaningful: false, limit: 10 }).catch(() => []),
    ])
      .then(([prof, feed]) => {
        if (cancelled) return;
        setProfile(prof || null);
        setActivities(Array.isArray(feed) ? feed : []);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || "Não foi possível carregar o perfil.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, userId]);

  const st = profile ? statusBadge(profile.status) : null;

  return (
    <Modal open={open} onClose={onClose} title="Perfil do usuário">
      {loading ? (
        <div className={styles.wrap}>
          <div className={styles.header}>
            <Skeleton circle width={72} height={72} />
            <div className={styles.headerText}>
              <Skeleton width="60%" height="1.3em" />
              <Skeleton width="80%" height="1em" />
              <Skeleton width="40%" height="1em" />
            </div>
          </div>
          <Skeleton width="100%" height="4em" />
        </div>
      ) : error ? (
        <Alert tone="danger" title="Erro ao carregar">{error}</Alert>
      ) : profile ? (
        <div className={styles.wrap}>
          <div className={styles.header}>
            <Avatar name={profile.name} src={profile.avatarUrl} size="xl" />
            <div className={styles.headerText}>
              <span className={styles.name}>{profile.name}</span>
              {profile.email ? <span className={styles.email}>{profile.email}</span> : null}
              <div className={styles.badges}>
                {st ? <Badge tone={st.tone}>{st.label}</Badge> : null}
                {(profile.roles || []).map((r) => (
                  <Badge key={r.name} tone="neutral">{r.name}</Badge>
                ))}
              </div>
            </div>
          </div>

          <dl className={styles.facts}>
            {profile.company?.name ? (
              <div className={styles.fact}>
                <dt>Empresa</dt>
                <dd>{profile.company.name}</dd>
              </div>
            ) : null}
            <div className={styles.fact}>
              <dt>Membro desde</dt>
              <dd>{profile.createdAt ? formatDate(profile.createdAt) : "—"}</dd>
            </div>
            <div className={styles.fact}>
              <dt>Último acesso</dt>
              <dd>{profile.lastLoginAt ? formatDateTime(profile.lastLoginAt) : "Nunca acessou"}</dd>
            </div>
          </dl>

          <div className={styles.activitySection}>
            <p className={styles.activityLabel}>Atividade recente</p>
            {activities.length === 0 ? (
              <EmptyState variant="activity" title="Sem atividade recente" description="As ações desta pessoa aparecem aqui." compact />
            ) : (
              <ul className={styles.activityList}>
                {activities.map((entry) => {
                  const c = activityColor(entry.category);
                  return (
                    <li key={entry.id} className={styles.activityRow}>
                      <span className={styles.activityIcon} style={{ background: c.soft, color: c.strong }}>
                        <Icon name={entry.icon || "document"} size={14} />
                      </span>
                      <div className={styles.activityInfo}>
                        <span className={styles.activityTitle}>{entry.title}</span>
                        <span className={styles.activityWhen}>{formatDateTime(entry.occurredAt)}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
