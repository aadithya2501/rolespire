import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { changeApplicantStatus } from '@/api/employer';
import { DropdownMenu, Icon, useToast } from '@/components';
import { formatRelativeTime } from '@/lib/format';
import { MoveConfirm } from './MoveConfirm';
import styles from './ApplicantBoard.module.scss';

/** One column per stage still in play (spec 6.4); ended ones share "Closed". */
const STAGES = ['submitted', 'reviewing', 'shortlisted', 'interview', 'offered', 'hired'];
const CLOSED = ['rejected', 'withdrawn'];
/** Dropping on "Closed" means not selected; nobody can be moved to withdrawn. */
const CLOSED_TARGET = 'rejected';

function Card({ application, moves, onMove, onDragStart }) {
  const { applicant } = application;
  const canMove = application.can_change_status && application.status !== 'withdrawn';

  return (
    <li
      className={styles.card}
      draggable={canMove}
      onDragStart={canMove ? (event) => onDragStart(event, application) : undefined}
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
      {canMove && (
        <DropdownMenu
          label={`Move ${applicant.name} to…`}
          triggerClassName={styles.move}
          trigger={
            <>
              Move to… <Icon name="chevronDown" size={14} />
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
 * the card moves when confirmed and comes back if the server says no.
 *
 * @param {{ applications: object[], statuses: { value: string, label: string }[], total: number }} props
 */
export function ApplicantBoard({ applications, statuses, total }) {
  const toast = useToast();
  const [items, setItems] = useState(applications);
  const [pending, setPending] = useState(null); // { application, to }
  const [closedOpen, setClosedOpen] = useState(false);
  const [dropTarget, setDropTarget] = useState(null);
  const boardRef = useRef(null);
  const focusAfterMove = useRef(null); // the moved applicant's name

  // The card re-renders in its new column; keep keyboard focus on it.
  useEffect(() => {
    const name = focusAfterMove.current;
    if (!name) return;
    focusAfterMove.current = null;
    boardRef.current?.querySelector(`[aria-label="Move ${CSS.escape(name)} to…"]`)?.focus();
  }, [items]);

  const labelOf = (value) => statuses.find((status) => status.value === value)?.label ?? value;
  const moves = [...STAGES, CLOSED_TARGET].map((value) => ({ value, label: labelOf(value) }));

  function requestMove(application, to) {
    if (application.status === to) return;
    setPending({ application, to });
  }

  async function confirmMove(note) {
    const { application, to } = pending;
    setPending(null);
    const before = application;
    // Move it now; put it back if the server refuses.
    setItems((current) => current.map((item) => (item.id === application.id ? { ...item, status: to, status_label: labelOf(to) } : item)));
    focusAfterMove.current = application.applicant.name;
    try {
      const updated = await changeApplicantStatus(application.id, to, note);
      setItems((current) => current.map((item) => (item.id === application.id ? { ...item, ...updated } : item)));
      toast.success(`${application.applicant.name}: ${updated.status_label ?? labelOf(to)}`);
    } catch (error) {
      setItems((current) => current.map((item) => (item.id === application.id ? before : item)));
      toast.error(error.message);
    }
  }

  function handleDragStart(event, application) {
    event.dataTransfer.setData('text/plain', String(application.id));
    event.dataTransfer.effectAllowed = 'move';
  }

  function dropProps(target) {
    return {
      onDragOver: (event) => {
        event.preventDefault(); // allow the drop
        event.dataTransfer.dropEffect = 'move';
        setDropTarget(target);
      },
      onDragLeave: () => setDropTarget((current) => (current === target ? null : current)),
      onDrop: (event) => {
        event.preventDefault();
        setDropTarget(null);
        const id = Number(event.dataTransfer.getData('text/plain'));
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

      <div ref={boardRef} className={styles.board}>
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
                {labelOf(stage)} <span className={styles.count}>{cards.length}</span>
              </h2>
              <ul role="list" className={styles.cards}>
                {cards.map((application) => (
                  <Card key={application.id} application={application} moves={moves} onMove={requestMove} onDragStart={handleDragStart} />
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
            <button type="button" className={styles.toggle} aria-expanded={closedOpen} onClick={() => setClosedOpen((open) => !open)}>
              Closed <span className={styles.count}>{closed.length}</span>
            </button>
          </h2>
          {closedOpen && (
            <ul role="list" className={styles.cards}>
              {closed.map((application) => (
                <Card key={application.id} application={application} moves={moves} onMove={requestMove} onDragStart={handleDragStart} />
              ))}
            </ul>
          )}
        </section>
      </div>

      <MoveConfirm
        move={pending && { name: pending.application.applicant.name, toLabel: labelOf(pending.to) }}
        onConfirm={confirmMove}
        onCancel={() => setPending(null)}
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
