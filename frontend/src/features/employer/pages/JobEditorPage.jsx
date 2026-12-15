import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams } from 'react-router';
import { changeJobStatus, createJob, fetchEmployerJob, updateJob } from '@/api/employer';
import { ApiError } from '@/api/client';
import { searchSkills } from '@/api/reference';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  Icon,
  RichTextEditor,
  SelectField,
  Skeleton,
  TagInput,
  TextField,
  useToast,
  RetryButton,
} from '@/components';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useReferenceData } from '@/hooks/useReferenceData';
import { formatRelativeTime, formatSalaryRange } from '@/lib/format';
import { countryOptions, currencyOptions } from '@/lib/locations';
import { bodyTextLength } from '@/lib/sanitizeHtml';
import { JobStatusBadge } from '../components/JobStatusBadge';
import { LocationFields } from '../components/LocationFields';
import { useEmployer } from '../EmployerContext';
import {
  DESCRIPTION_TEMPLATE,
  EXPIRY_OPTIONS,
  MIN_DESCRIPTION_LENGTH,
  missingForPublishing,
  PUBLISH_REQUIREMENTS,
} from '../jobOptions';
import styles from './FormPage.module.scss';

const EMPTY_VALUES = {
  title: '',
  industry_id: '',
  employment_type: '',
  work_mode: '',
  experience_level: '',
  location_country: 'IN',
  location_state: '',
  location_city: '',
  salary_currency: 'INR',
  salary_period: 'year',
  salary_min: '',
  salary_max: '',
  salary_visible: true,
  description: DESCRIPTION_TEMPLATE,
  skills: [],
};

function toFormValues(job, defaultIndustryId) {
  if (!job) return { ...EMPTY_VALUES, industry_id: defaultIndustryId ? String(defaultIndustryId) : '' };

  return {
    title: job.title ?? '',
    industry_id: job.industry_id ? String(job.industry_id) : '',
    employment_type: job.employment_type ?? '',
    work_mode: job.work_mode ?? '',
    experience_level: job.experience_level ?? '',
    location_country: job.location_country ?? 'IN',
    location_state: job.location_state ?? '',
    location_city: job.location_city ?? '',
    salary_currency: job.salary_currency ?? 'INR',
    salary_period: job.salary_period ?? 'year',
    salary_min: job.salary_min === null || job.salary_min === undefined ? '' : String(job.salary_min),
    salary_max: job.salary_max === null || job.salary_max === undefined ? '' : String(job.salary_max),
    salary_visible: job.salary_visible ?? true,
    description: job.description ?? '',
    skills: job.skills ?? [],
  };
}

/** Form values → API payload (empty strings become null, amounts become numbers). */
function toPayload(values) {
  const orNull = (value) => (value === '' || value === undefined ? null : value);
  const amount = (value) => (value === '' ? null : Number(value));

  return {
    title: values.title.trim(),
    industry_id: values.industry_id ? Number(values.industry_id) : null,
    employment_type: orNull(values.employment_type),
    work_mode: orNull(values.work_mode),
    experience_level: orNull(values.experience_level),
    location_country: values.location_country,
    location_state: orNull(values.location_state),
    location_city: orNull(values.location_city.trim()),
    salary_currency: values.salary_currency,
    salary_period: values.salary_period,
    salary_min: amount(values.salary_min),
    salary_max: amount(values.salary_max),
    salary_visible: values.salary_visible,
    description: values.description,
    skills: values.skills,
  };
}

function validate(values) {
  const errors = {};
  if (values.title.trim().length < 3) errors.title = 'Give the job a title (at least 3 characters).';
  if (values.salary_min && values.salary_max && Number(values.salary_max) < Number(values.salary_min)) {
    errors.salary_max = 'The maximum salary must be at least the minimum.';
  }
  return errors;
}

const firstMessages = (errors = {}) =>
  Object.fromEntries(Object.entries(errors).map(([key, messages]) => [key, Array.isArray(messages) ? messages[0] : messages]));

const fetchSkillSuggestions = (query, signal) => searchSkills(query, signal);

function JobEditor({ job, reference, defaultIndustryId }) {
  const navigate = useNavigate();
  const toast = useToast();
  const isNew = !job;

  const initialValues = useMemo(() => toFormValues(job, defaultIndustryId), [job, defaultIndustryId]);
  const [values, setValues] = useState(initialValues);
  const [savedValues, setSavedValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [missingFromServer, setMissingFromServer] = useState(null);
  const [busyAction, setBusyAction] = useState(null); // 'save' | 'publish'
  const [expiryDays, setExpiryDays] = useState('30');
  const bypassBlocker = useRef(false);

  const isDirty = JSON.stringify(values) !== JSON.stringify(savedValues);
  const descriptionLength = useMemo(() => bodyTextLength(values.description), [values.description]);
  const missing = missingForPublishing(values, descriptionLength);
  const status = job?.status ?? 'draft';
  // Held or removed by Rolespire: shown read-only; the API refuses changes too.
  const locked = job?.moderation ?? null;
  const canPublish = !locked && ['draft', 'closed'].includes(status);

  const setValue = useCallback((name, value) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => {
      if (!current[name]) return current;
      const { [name]: removed, ...rest } = current;
      return rest;
    });
  }, []);

  const handleChange = (event) => {
    const { name, type, value, checked } = event.target;
    setValue(name, type === 'checkbox' ? checked : value);
  };

  const handleAmountChange = (event) => setValue(event.target.name, event.target.value.replace(/\D/g, '').slice(0, 13));

  // Warn before leaving with unsaved changes (in-app navigation and tab close).
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty && !bypassBlocker.current && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!isDirty) return undefined;
    const onBeforeUnload = (event) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  function handleError(error) {
    if (error instanceof ApiError && Object.keys(error.errors).length) {
      const { missing: serverMissing, status: statusMessage, ...fieldErrors } = error.errors;
      setErrors(firstMessages(fieldErrors));
      setMissingFromServer(serverMissing ?? null);
      setFormError(statusMessage?.[0] ?? (Object.keys(fieldErrors).length ? 'Please fix the highlighted fields.' : null));
    } else {
      setFormError(error?.message ?? 'Something went wrong. Please try again.');
    }
  }

  /** Saves the form; returns the saved job, or null when validation failed. */
  async function save() {
    const clientErrors = validate(values);
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      setFormError('Please fix the highlighted fields.');
      return null;
    }

    setErrors({});
    setFormError(null);
    setMissingFromServer(null);

    const payload = toPayload(values);
    const saved = isNew ? await createJob(payload) : await updateJob(job.id, payload);
    setSavedValues(values);
    return saved;
  }

  async function handleSave(event) {
    event?.preventDefault();
    setBusyAction('save');
    try {
      const saved = await save();
      if (!saved) return;
      toast.success(saved.status === 'published' ? 'Changes are live.' : 'Draft saved.');
      if (isNew) {
        bypassBlocker.current = true;
        navigate(`/employer/jobs/${saved.id}/edit`, { replace: true });
      }
    } catch (error) {
      handleError(error);
    } finally {
      setBusyAction(null);
    }
  }

  async function handlePublish() {
    if (missing.length) {
      setFormError('Complete the items in “Ready to publish” first.');
      return;
    }
    setBusyAction('publish');
    try {
      const saved = await save();
      if (!saved) return;
      await changeJobStatus(saved.id, 'published', Number(expiryDays));
      toast.success(status === 'closed' ? 'Job reopened.' : 'Job published. Job seekers can now find it.');
      bypassBlocker.current = true;
      navigate('/employer/jobs?status=published');
    } catch (error) {
      handleError(error);
    } finally {
      setBusyAction(null);
    }
  }

  const salaryPreview = formatSalaryRange({
    min: values.salary_min === '' ? null : Number(values.salary_min),
    max: values.salary_max === '' ? null : Number(values.salary_max),
    currency: values.salary_currency,
    period: values.salary_period,
  });

  const missingList = missingFromServer ?? missing;

  return (
    <form className={styles.split} onSubmit={handleSave} noValidate>
      {/* A fieldset, so a held or removed listing's fields are all disabled at once. */}
      <fieldset className={`${styles.page} ${styles.lockable}`} disabled={Boolean(locked)}>
        {locked === 'held' && (
          <Alert tone="warning" title="Under review">
            Rolespire is checking this listing after reports. You can’t change it until then.
          </Alert>
        )}
        {locked === 'removed' && (
          <Alert tone="danger" title="Removed by Rolespire">
            “{job.moderation_reason}” It can’t be edited or republished.
            {reference?.support_email && <> Questions? Write to {reference.support_email}.</>}
          </Alert>
        )}
        {formError && <Alert tone="danger">{formError}</Alert>}

        <section className={styles.card} aria-labelledby="basics-title">
          <h2 id="basics-title" className={styles.cardTitle}>
            Basics
          </h2>
          <TextField
            label="Job title"
            name="title"
            value={values.title}
            onChange={handleChange}
            error={errors.title}
            placeholder="e.g. Senior React Developer"
            maxLength={160}
            required
          />
          <div className={styles.grid2}>
            <SelectField
              label="Industry"
              name="industry_id"
              value={values.industry_id}
              onChange={handleChange}
              error={errors.industry_id}
              placeholder="Choose an industry"
              options={reference.industries.map((industry) => ({ value: String(industry.id), label: industry.name }))}
            />
            <SelectField
              label="Job type"
              name="employment_type"
              value={values.employment_type}
              onChange={handleChange}
              error={errors.employment_type}
              placeholder="Choose a type"
              options={reference.employment_types}
            />
            <SelectField
              label="Work mode"
              name="work_mode"
              value={values.work_mode}
              onChange={handleChange}
              error={errors.work_mode}
              placeholder="Choose a work mode"
              options={reference.work_modes}
            />
            <SelectField
              label="Experience level"
              name="experience_level"
              value={values.experience_level}
              onChange={handleChange}
              error={errors.experience_level}
              placeholder="Choose a level"
              options={reference.experience_levels}
            />
          </div>
        </section>

        <section className={styles.card} aria-labelledby="location-title">
          <h2 id="location-title" className={styles.cardTitle}>
            Location
          </h2>
          <LocationFields
            names={{ country: 'location_country', state: 'location_state', city: 'location_city' }}
            values={values}
            errors={errors}
            onChange={handleChange}
            setValue={setValue}
            countries={countryOptions(reference.countries)}
            indiaStates={reference.india_states}
            cityRequired={values.work_mode !== 'remote'}
            cityHint={values.work_mode === 'remote' ? 'Optional for remote jobs.' : undefined}
          />
        </section>

        <section className={styles.card} aria-labelledby="salary-title">
          <h2 id="salary-title" className={styles.cardTitle}>
            Salary
          </h2>
          <div className={styles.grid2}>
            <SelectField
              label="Currency"
              name="salary_currency"
              value={values.salary_currency}
              onChange={handleChange}
              error={errors.salary_currency}
              options={currencyOptions(reference.currencies)}
            />
            <SelectField
              label="Pay period"
              name="salary_period"
              value={values.salary_period}
              onChange={handleChange}
              error={errors.salary_period}
              options={reference.salary_periods}
            />
            <TextField
              label="Minimum"
              name="salary_min"
              inputMode="numeric"
              value={values.salary_min}
              onChange={handleAmountChange}
              error={errors.salary_min}
              placeholder="e.g. 600000"
            />
            <TextField
              label="Maximum"
              name="salary_max"
              inputMode="numeric"
              value={values.salary_max}
              onChange={handleAmountChange}
              error={errors.salary_max}
              placeholder="e.g. 1200000"
            />
          </div>
          {salaryPreview && (
            <p className={styles.preview} aria-live="polite">
              Shown to job seekers as <strong>{salaryPreview}</strong>
              {!values.salary_visible && ' (currently hidden)'}
            </p>
          )}
          <Checkbox
            label="Show the salary on the listing"
            name="salary_visible"
            checked={values.salary_visible}
            onChange={handleChange}
          />
        </section>

        <section className={styles.card} aria-labelledby="description-title">
          <h2 id="description-title" className={styles.cardTitle}>
            Description
          </h2>
          <RichTextEditor
            label="Job description"
            value={values.description}
            onChange={(html) => setValue('description', html)}
            error={errors.description}
            placeholder="Describe the role, the team and what success looks like…"
            minTextLength={MIN_DESCRIPTION_LENGTH}
            required
          />
          <TagInput
            label="Skills"
            value={values.skills}
            onChange={(skills) => setValue('skills', skills)}
            fetchSuggestions={fetchSkillSuggestions}
            max={reference.max_skills_per_job}
            error={errors.skills}
            placeholder="e.g. React, SQL, Sales"
          />
        </section>
      </fieldset>

      <aside className={`${styles.card} ${styles.sticky}`} aria-label="Publishing">
        <div className={styles.headerRow}>
          <h2 className={styles.cardTitle}>Status</h2>
          {/* A job not yet saved has no API label; it will be created as a draft. */}
          {locked ? (
            <Badge tone={locked === 'removed' ? 'danger' : 'warning'}>{job.moderation_label}</Badge>
          ) : (
            <JobStatusBadge status={status} label={job?.status_label ?? 'Draft'} />
          )}
        </div>
        {job?.expires_at && status === 'published' && (
          <p className={styles.muted}>Closes {formatRelativeTime(job.expires_at)}.</p>
        )}

        {canPublish && (
          <>
            <hr className={styles.divider} />
            <h3 className={styles.cardTitle}>Ready to publish</h3>
            <ul className={styles.checklist} role="list" aria-label="Publishing checklist">
              {Object.entries(PUBLISH_REQUIREMENTS).map(([field, label]) => {
                const done = !missingList.includes(field);
                return (
                  <li key={field} className={done ? styles.done : undefined}>
                    <Icon name={done ? 'check' : 'dot'} size={16} />
                    {label}
                    <span className="visually-hidden">{done ? ' (done)' : ' (to do)'}</span>
                  </li>
                );
              })}
            </ul>
            <SelectField
              label="Keep it open for"
              value={expiryDays}
              onChange={(event) => setExpiryDays(event.target.value)}
              options={EXPIRY_OPTIONS}
            />
          </>
        )}

        {/* Nothing to save or publish while Rolespire holds or has removed it. */}
        {!locked && (
          <>
            <hr className={styles.divider} />
            <div className={styles.actions}>
              <Button type="submit" variant={canPublish ? 'secondary' : 'primary'} block isLoading={busyAction === 'save'} disabled={busyAction === 'publish'}>
                {status === 'published' ? 'Save changes' : 'Save draft'}
              </Button>
              {canPublish && (
                <Button
                  block
                  iconEnd="send"
                  onClick={handlePublish}
                  isLoading={busyAction === 'publish'}
                  disabled={busyAction === 'save'}
                >
                  {status === 'closed' ? 'Save & reopen' : 'Publish job'}
                </Button>
              )}
            </div>
          </>
        )}
        {isDirty && <p className={styles.muted}>You have unsaved changes.</p>}
      </aside>

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Discard unsaved changes?"
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        tone="danger"
        onConfirm={() => blocker.proceed?.()}
        onCancel={() => blocker.reset?.()}
      >
        <p>Your latest edits to this job haven’t been saved.</p>
      </ConfirmDialog>
    </form>
  );
}

export function JobEditorPage() {
  const { jobId } = useParams();
  const { company, isLoading: companyLoading } = useEmployer();
  const { data: reference, error: referenceError, reload: reloadReference } = useReferenceData();
  const [job, setJob] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [attempt, setAttempt] = useState(0); // bumped by Try again
  const isNew = !jobId;
  usePageTitle(isNew ? 'Post a job' : 'Edit job');

  useEffect(() => {
    if (isNew) return undefined;
    const controller = new AbortController();
    fetchEmployerJob(jobId, { signal: controller.signal }).then(
      (data) => {
        setJob(data);
        setLoadError(null);
      },
      (error) => error?.name !== 'AbortError' && setLoadError(error),
    );
    return () => controller.abort();
  }, [jobId, isNew, attempt]);

  const header = (
    <header className={styles.header}>
      <Link to="/employer/jobs" className={styles.back}>
        <Icon name="arrowRight" size={16} /> All jobs
      </Link>
      <h1>{isNew ? 'Post a job' : 'Edit job'}</h1>
    </header>
  );

  if (!companyLoading && !company) {
    return (
      <div className={styles.page}>
        {header}
        <Alert tone="info" title="Set up your company first">
          <Link to="/employer/company">Add your company details</Link> before posting a job.
        </Alert>
      </div>
    );
  }

  const error = referenceError ?? loadError;
  const isReady = reference && !companyLoading && (isNew || job);

  return (
    <div className={styles.page}>
      {header}
      {error ? (
        <Alert tone="danger">
          {error.status === 404 || error.status === 403 ? 'This job could not be found.' : error.message}{' '}
          {error.status !== 404 && error.status !== 403 && (
            <RetryButton
              onRetry={() => {
                if (referenceError) reloadReference();
                else {
                  setLoadError(null);
                  setAttempt((count) => count + 1);
                }
              }}
            />
          )}
        </Alert>
      ) : isReady ? (
        <JobEditor key={job?.id ?? 'new'} job={job} reference={reference} defaultIndustryId={company?.industry_id} />
      ) : (
        <Skeleton height="32rem" radius="12px" />
      )}
    </div>
  );
}
