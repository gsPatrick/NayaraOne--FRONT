import Link from "next/link";
import Icon from "@/components/atoms/Icon/Icon";
import CommandItem from "./CommandItem";
import { formatDateTime } from "@/lib/format";
import { metricTitle } from "@/lib/analytics/ptLabels";
import styles from "./CommandCenter.module.css";

// Ícone do bloco a partir da chave (só decoração; o sentido está sempre no título e na pergunta escritos). Sem correspondência, um ícone neutro.
function blockIcon(key = "") {
  const k = String(key).toUpperCase();
  if (k.includes("PRAZO")) return "clock";
  if (k.includes("DECIS")) return "bell";
  if (k.includes("DINHEIRO") || k.includes("PARADO") || k.includes("PERDIDO") || k.includes("CAIXA")) return "money";
  if (k.includes("RISCO")) return "shield";
  if (k.includes("ACONTEC") || k.includes("VARIA") || k.includes("FATO") || k.includes("MOVIMENT")) return "chart";
  if (k.includes("OPORT") || k.includes("DESTAQUE") || k.includes("GANHO")) return "radar";
  return "layers";
}

// M9-D685 — um dos seis blocos (as seis perguntas do livro). Bloco que depende de indicador ruim mostra "Conclusão adiada" e a razão, nunca itens (M9-D697).
export default function CommandBlock({ block, projects = {} }) {
  return (
    <section className={styles.block} data-command-block={block.key} data-deferred={block.deferred ? "true" : "false"} aria-labelledby={`bloco-${block.key}`}>
      <div className={styles.blockHead}>
        <span className={styles.blockIcon} aria-hidden="true"><Icon name={blockIcon(block.key)} size={18} /></span>
        <div className={styles.blockHeadText}>
          <h3 id={`bloco-${block.key}`} className={styles.blockTitle}>{block.title}</h3>
          <p className={styles.blockQuestion}>{block.question}</p>
        </div>
      </div>
      {block.deferred ? (
        <div className={styles.deferred} role="status">
          <p className={styles.deferredHead}><Icon name="clock" size={14} /> <strong>{block.deferredText}</strong></p>
          <ul className={styles.deferredList}>
            {(block.reasons || []).map((r) => (
              <li key={r.metricCode} className={styles.deferredItem} data-command-reason>
                <strong className={styles.deferredName}>{metricTitle(r.metricCode, r.name)}</strong>: {r.reason}.{" "}
                {r.lastUpdateAt ? `Última atualização em ${formatDateTime(r.lastUpdateAt)}.` : "Este indicador ainda não foi atualizado."}
              </li>
            ))}
          </ul>
        </div>
      ) : block.items.length ? (
        <ul className={styles.items}>{block.items.map((item) => <CommandItem key={item.id} item={item} projects={projects} />)}</ul>
      ) : (
        <p className={styles.empty}><Icon name="check" size={15} /> Nada a mostrar neste bloco.</p>
      )}
      {block.hiddenText ? <p className={styles.hidden} data-command-hidden>{block.hiddenText}</p> : null}
      {block.viewAllHref ? <Link className={styles.viewAll} href={block.viewAllHref}>Ver todos ({block.total}) <Icon name="chevronRight" size={14} /></Link> : null}
    </section>
  );
}
