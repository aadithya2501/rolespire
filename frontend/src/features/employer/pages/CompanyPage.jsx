import { useState } from 'react';
import { removeCompanyLogo, saveCompany, uploadCompanyLogo } from '@/api/employer';
import { ApiError } from '@/api/client';
import {
  Alert,
  Button,
  FileDropzone,
  SelectField,
  Skeleton,
  TextareaField,
  TextField,
  useToast,
  RetryButton,
} from '@/components';
import { useForm } from '@/hooks/useForm';
import { useReferenceData } from '@/hooks/useReferenceData';
import { countryOptions } from '@/lib/locations';
import { LocationFields } from '../components/LocationFields';
import { useEmployer } from '../EmployerContext';
import styles from './FormPage.module.scss';
import { usePageTitle } from '@/hooks/usePageTitle';

const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const LOGO_MAX_BYTES = 2 * 1024 * 1024;

function toFormValues(company) {
  return {
    name: company?.name ?? '',
    industry_id: company?.industry_id ? String(company.industry_id) : '',
    size_range: company?.size_range ?? '',
    website: company?.website ?? '',
    description: company?.description ?? '',
    headquarters_country: company?.headquarters_country ?? 'IN',
    headquarters_state: company?.headquarters_state ?? '',
    headquarters_city: company?.headquarters_city ?? '',
  };
}

function validate(values) {
  const errors = {};
  if (values.name.trim().length < 2) errors.name = 'Enter your company name.';
  if (!values.industry_id) errors.industry_id = 'Choose an industry.';
  return errors;
}

function CompanyForm({ company, reference, onSaved }) {
  const toast = useToast();
  const { values, errors, formError, isSubmitting, handleChange, setValue, handleSubmit } = useForm(
    toFormValues(company),
    {
      validate,
      onSubmit: async (data) => {
        const saved = await saveCompany({
          ...data,
          industry_id: Number(data.industry_id),
          size_range: data.size_range || null,
          website: data.website.trim() || null,
          description: data.description.trim() || null,
          headquarters_state: data.headquarters_state || null,
          headquarters_city: data.headquarters_city.trim() || null,
        });
        onSaved(saved);
        toast.success(company ? 'Company profile updated.' : 'Company profile created. You can post jobs now.');
      },
    },
  );

  return (
    <form className={styles.card} onSubmit={handleSubmit} noValidate>
      <h2 className={styles.cardTitle}>Company details</h2>
      {formError && <Alert tone="danger">{formError}</Alert>}

      <TextField label="Company name" name="name" value={values.name} onChange={handleChange} error={errors.name} required />

      <div className={styles.grid2}>
        <SelectField
          label="Industry"
          name="industry_id"
          value={values.industry_id}
          onChange={handleChange}
          error={errors.industry_id}
          placeholder="Choose an industry"
          options={reference.industries.map((industry) => ({ value: String(industry.id), label: industry.name }))}
          required
        />
        <SelectField
          label="Company size"
          name="size_range"
          value={values.size_range}
          onChange={handleChange}
          error={errors.size_range}
          placeholder="Choose a size"
          options={reference.company_sizes}
        />
      </div>

      <TextField
        label="Website"
        name="website"
        type="url"
        inputMode="url"
        placeholder="example.com"
        value={values.website}
        onChange={handleChange}
        error={errors.website}
      />

      <TextareaField
        label="About the company"
        name="description"
        value={values.description}
        onChange={handleChange}
        error={errors.description}
        maxLength={5000}
        rows={5}
        hint="A few sentences about what you do. Shown on your job listings."
      />

      <fieldset className={styles.fieldset}>
        <legend>Headquarters</legend>
        <LocationFields
          names={{ country: 'headquarters_country', state: 'headquarters_state', city: 'headquarters_city' }}
          values={values}
          errors={errors}
          onChange={handleChange}
          setValue={setValue}
          countries={countryOptions(reference.countries)}
          indiaStates={reference.india_states}
        />
      </fieldset>

      <div className={styles.actions}>
        <Button type="submit" isLoading={isSubmitting}>
          {company ? 'Save changes' : 'Create company profile'}
        </Button>
      </div>
    </form>
  );
}

function LogoCard({ company, onChange }) {
  const toast = useToast();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState(null);

  async function run(action, successMessage) {
    setIsBusy(true);
    setError(null);
    try {
      onChange(await action());
      toast.success(successMessage);
    } catch (err) {
      setError(err instanceof ApiError ? (err.fieldError('logo') ?? err.message) : 'Upload failed.');
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <section className={styles.card} aria-labelledby="logo-title">
      <h2 id="logo-title" className={styles.cardTitle}>
        Logo
      </h2>
      {!company && <p className={styles.muted}>Save your company details first, then add a logo.</p>}
      <FileDropzone
        label="Company logo"
        accept={LOGO_TYPES}
        maxBytes={LOGO_MAX_BYTES}
        previewUrl={company?.logo_url}
        disabled={!company}
        isBusy={isBusy}
        error={error}
        onFile={(file) => run(() => uploadCompanyLogo(file), 'Logo updated.')}
        onRemove={() => run(removeCompanyLogo, 'Logo removed.')}
        hint="Square works best. PNG, JPG or WebP, up to 2 MB."
      />
    </section>
  );
}

export function CompanyPage() {
  usePageTitle('Company profile');
  const { company, setCompany, isLoading } = useEmployer();
  const { data: reference, error, reload: reloadReference } = useReferenceData();

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>Company profile</h1>
        <p>This is how job seekers will see your company.</p>
      </header>

      {error ? (
        <Alert tone="danger" title="We couldn’t load the form options">
          {error.message} <RetryButton onRetry={reloadReference} />
        </Alert>
      ) : isLoading || !reference ? (
        <Skeleton height="28rem" radius="12px" />
      ) : (
        <div className={styles.split}>
          <CompanyForm key={company?.id ?? 'new'} company={company} reference={reference} onSaved={setCompany} />
          <LogoCard company={company} onChange={setCompany} />
        </div>
      )}
    </div>
  );
}
