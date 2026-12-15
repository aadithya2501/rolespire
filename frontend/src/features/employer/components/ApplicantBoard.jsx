import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { changeApplicantStatus } from '@/api/employer';
import { DropdownMenu, Icon, useToast } from '@/components';
import { ApplicationStatusBadge } from '@/components/Badge/ApplicationStatusBadge';
import { formatRelativeTime } from '@/lib/format';
import { MoveConfirm } from './MoveConfirm';
import styles from './ApplicantBoard.module.scss';

/** One column per stage still in play (spec 6.4); ended ones share "Closed". */
const STAGES = ['submitted', 'reviewing', 'shortlisted', 'interview', 'offered', 'hired'];
const CLOSED = ['rejected', 'withdrawn'];
/** Dropping on "Closed" means not selected; nobody can be moved to withdrawn. */
const CLOSED_TARGET = 'rejected';
/** What a dragged card carries (so dragged text or files are ignored). */
const DRAG_TYPE = 'application/x-rolespire-application';

function Card({ application, moves, isSaving, onMove, onDragStart }) {
  const { applicant } = application;
  const canMove = application.can_change_status && application.status !== 'withdrawn';
  const isClosed = CLOSED.includes(application.status);

  return (
    <li
      className={styles.card}
      data-application={application.id}
      // Someone who deleted their account: an empty trace, shown dashed (privacy spec §5.6).
      data-deleted={applicant.deleted ? 'true' : undefined}
      aria-busy={isSaving || undefined}
      draggable={canMove && !isSaving}
      onDragStart={canMove && !isSaving ? (event) => onDragStart(event, application) : undefined}
    >
      <Link to={`/employer/applicants/${application.id}`} className={styles.name}>
        {applicant.name}
      </Link>
      <p className={styles.meta}>Applied {formatRelativeTime(application.applied_at)}</p>
      {application.has_cover_letter && (
        <p className={styles.letter}>
          <Icon name="file" size={14} /> Cover letter
        </p>
      )}
      {/* In Closed, say how it ended. */}
      {isClosed && (
        <p>
          <ApplicationStatusBadge status={application.status} label={application.status_label} />
        </p>
      )}
      {canMove && (
        <DropdownMenu
          floating
          label={`Move ${applicant.name} to…`}
          triggerClassName={styles.move}
          trigger={
            <>
              {isSaving ? 'Saving…' : 'Move to…'} <Icon name="chevronDown" size={14} />
            </>
          }
          items={moves
            .filter((stage) => stage.value !== application.status)
            .map((stage) => ({ label: stage.label, onSelect: () => onMove(application, stage.value) }))}
        />
      )}
    </li>
  );
}

/**
 * One job's applicants by stage (spec 6.4, sample 04). Moving — by the card's
 * "Move to…" menu (keyboard and touch) or by dragging — always asks first;
 * the card moves when confirmed and comes back if the server says no. One
 * save at a time per card. Column counts come from the server's totals, so
 * they stay right when the board shows only the newest 100.
 *
 * @param {{ applications: object[], statuses: { value: string, label: string }[], total: number,
 *   counts: Record<string, number> }} props
 */
export function ApplicantBoard({ applications, statuses, total, counts: initialCounts }) {
  const toast = useToast();
  const [items, setItems] = useState(applications);
  const [counts, setCounts] = useState(initialCounts);
  const [saving, setSaving] = useState(() => new Set());
  const [pending, setPending] = useState(null); // { application, to }
  const [closedOpen, setClosedOpen] = useState(false);
  const [dropTarget, setDropTarget] = useState(null);
  const boardRef = useRef(null);
  const focusAfter = useRef(null); // application id whose card gets focus after the next render

  // Keep keyboard focus with the card: after a move, a refusal or a cancel.
  // A card folded away in Closed hands focus to the Closed toggle.
  useEffect(() => {
    const id = focusAfter.current;
    if (id === null) return;
    focusAfter.current = null;
    const button = boardRef.current?.querySelector(`[data-application="${id}"] button[aria-haspopup="menu"]`);
    (button ?? boardRef.current?.querySelector('[data-closed-toggle]'))?.focus();
  });

  const labelOf = (value) => statuses.find((status) => status.value === value)?.label ?? value;
  const moves = [...STAGES, CLOSED_TARGET].map((value) => ({ value, label: labelOf(value) }));
  const countOf = (values) => values.reduce((sum, value) => sum + (counts?.[value] ?? 0), 0);

  function shift(from, to) {
    if (from === to) return;
    setCounts((current) => ({ ...current, [from]: Math.max((current?.[from] ?? 1) - 1, 0), [to]: (current?.[to] ?? 0) + 1 }));
  }

  function setStatus(id, status, extra = {}) {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, status, status_label: labelOf(status), ...extra } : item)));
  }

  function requestMove(application, to) {
    if (application.status === to) return;
    if (saving.has(application.id)) {
      toast.info(`Still saving ${application.applicant.name}’s last move. Try again in a moment.`);
      return;
    }
    setPending({ application, to });
  }

  function cancelMove() {
    focusAfter.current = pending?.application.id ?? null;
    setPending(null);
  }

  async function confirmMove(note) {
    const { application, to } = pending;
    const from = application.status;
    setPending(null);
    setSaving((current) => new Set(current).add(application.id));
    // Move it now; put it back if the server refuses.
    setStatus(application.id, to);
    shift(from, to);
    focusAfter.current = application.id;
    try {
      const updated = await changeApplicantStatus(application.id, to, note);
      setStatus(application.id, updated.status ?? to, updated);
      if (updated.status && updated.status !== to) shift(to, updated.status);
      toast.success(`${application.applicant.name}: ${updated.status_label ?? labelOf(to)}`);
    } catch (error) {
      setStatus(application.id, from, { status_label: application.status_label });
      shift(to, from);
      focusAfter.current = application.id;
      toast.error(error.message);
    } finally {
      setSaving((current) => {
        const next = new Set(current);
        next.delete(application.id);
        return next;
      });
    }
  }

  function handleDragStart(event, application) {
    event.dataTransfer.setData(DRAG_TYPE, String(application.id));
    event.dataTransfer.setData('text/plain', application.applicant.name);
    event.dataTransfer.effectAllowed = 'move';
  }

  /** Only our cards are accepted: text or files dragged in are ignored. */
  const carriesCard = (event) => [...(event.dataTransfer?.types ?? [])].includes(DRAG_TYPE);

  function dropProps(target) {
    return {
      onDragOver: (event) => {
        if (!carriesCard(event)) return;
        event.preventDefault(); // allow the drop
        event.dataTransfer.dropEffect = 'move';
        setDropTarget(target);
      },
      onDragLeave: () => setDropTarget((current) => (current === target ? null : current)),
      onDrop: (event) => {
        setDropTarget(null);
        if (!carriesCard(event)) return;
        event.preventDefault();
        const id = Number(event.dataTransfer.getData(DRAG_TYPE));
        const application = items.find((item) => item.id === id);
        if (application) requestMove(application, target);
      },
    };
  }

  const inStage = (values) => items.filter((item) => values.includes(item.status));
  const closed = inStage(CLOSED);

  return (
    <>
      {total > items.length && (
        <p className={styles.notice}>
          Showing {items.length} of {total}. Use List to see everyone.
        </p>
      )}

      <div ref={boardRef} className={styles.board} onDragEnd={() => setDropTarget(null)}>
        {STAGES.map((stage) => {
          const cards = inStage([stage]);
          return (
            <section
              key={stage}
              className={[styles.column, dropTarget === stage && styles.over].filter(Boolean).join(' ')}
              aria-labelledby={`stage-${stage}`}
              {...dropProps(stage)}
            >
              <h2 id={`stage-${stage}`} className={styles.columnHead}>
                {labelOf(stage)} <span className={styles.count}>{countOf([stage])}</span>
              </h2>
              <ul role="list" className={styles.cards}>
                {cards.map((application) => (
                  <Card
                    key={application.id}
                    application={application}
                    moves={moves}
                    isSaving={saving.has(application.id)}
                    onMove={requestMove}
                    onDragStart={handleDragStart}
                  />
                ))}
              </ul>
            </section>
          );
        })}

        <section
          className={[styles.column, styles.closed, closedOpen && styles.open, dropTarget === CLOSED_TARGET && styles.over]
            .filter(Boolean)
            .join(' ')}
          aria-labelledby="stage-closed"
          {...dropProps(CLOSED_TARGET)}
        >
          <h2 id="stage-closed" className={styles.columnHead}>
            <button
              type="button"
              className={styles.toggle}
              aria-expanded={closedOpen}
              data-closed-toggle=""
              onClick={() => setClosedOpen((open) => !open)}
            >
              Closed <span className={styles.count}>{countOf(CLOSED)}</span>
            </button>
          </h2>
          {closedOpen && (
            <ul role="list" className={styles.cards}>
              {closed.map((application) => (
                <Card
                  key={application.id}
                  application={application}
                  moves={moves}
                  isSaving={saving.has(application.id)}
                  onMove={requestMove}
                  onDragStart={handleDragStart}
                />
              ))}
            </ul>
          )}
        </section>
      </div>

      <MoveConfirm
        move={pending && { name: pending.application.applicant.name, toLabel: labelOf(pending.to) }}
        onConfirm={confirmMove}
        onCancel={cancelMove}
      />
    </>
  );
}

/**
 * Board / List switch (a radio group named "View"), styled as two segments.
 * @param {{ value: 'board'|'list', onChange: (view: 'board'|'list') => void }} props
 */
export function ViewToggle({ value, onChange }) {
  return (
    <div role="radiogroup" aria-label="View" className={styles.views}>
      {[
        { view: 'board', label: 'Board', icon: 'columns' },
        { view: 'list', label: 'List', icon: 'list' },
      ].map((option) => (
        <label key={option.view} className={[styles.view, value === option.view && styles.chosen].filter(Boolean).join(' ')}>
          <input
            type="radio"
            name="applicants-view"
            value={option.view}
            checked={value === option.view}
            onChange={() => onChange(option.view)}
            className="visually-hidden"
          />
          <Icon name={option.icon} size={16} />
          {option.label}
        </label>
      ))}
    </div>
  );
}
