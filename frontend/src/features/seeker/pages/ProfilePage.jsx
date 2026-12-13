import { useState } from 'react';
import { fetchProfile, saveProfile } from '@/api/seeker';
import { searchSkills } from '@/api/reference';
import { Alert, Button, Checkbox, SelectField, Skeleton, TagInput, TextareaField, TextField, useToast, RetryButton } from '@/components';
import { LocationFields } from '@/features/employer/components/LocationFields';
import formStyles from '@/features/employer/pages/FormPage.module.scss';
import { useFetch } from '@/hooks/useFetch';
import { useForm } from '@/hooks/useForm';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useReferenceData } from '@/hooks/useReferenceData';
import { StrengthPanel } from '../components/ProfileStrength';
import { countryOptions, currencyOptions } from '@/lib/locations';
import styles from '../Seeker.module.scss';

const fetchSkillSuggestions = (query, signal) => searchSkills(query, signal);
const FORM_ID = 'profile-form';

function toFormValues(profile) {
  return {
    headline: profile.headline ?? '',
    bio: profile.bio ?? '',
    phone: profile.phone ?? '',
    location_country: profile.location_country ?? 'IN',
    location_state: profile.location_state ?? '',
    location_city: profile.location_city ?? '',
    years_experience: profile.years_experience ?? '',
    desired_employment_type: profile.desired_employment_type ?? '',
    desired_salary_min: profile.desired_salary_min ?? '',
    desired_salary_currency: profile.desired_salary_currency ?? 'INR',
    is_open_to_work: profile.is_open_to_work ?? true,
    linkedin_url: profile.linkedin_url ?? '',
    portfolio_url: profile.portfolio_url ?? '',
    skills: profile.skills ?? [],
  };
}

const isLink = (value) => !value.trim() || /^https?:\/\/\S+\.\S+/i.test(value.trim());

function validate(values) {
  const errors = {};
  if (values.years_experience !== '' && !(Number(values.years_experience) >= 0 && Number(values.years_experience) <= 60)) {
    errors.years_experience = 'Enter a number of years from 0 to 60.';
  }
  if (!isLink(values.linkedin_url)) errors.linkedin_url = 'Enter a full link starting with https://';
  if (!isLink(values.portfolio_url)) errors.portfolio_url = 'Enter a full link starting with https://';
  return errors;
}

const toNumberOrNull = (value) => (value === '' || value === null ? null : Number(value));

function ProfileForm({ profile, maxSkills, reference, onSaved }) {
  const toast = useToast();
  const { values, errors, formError, isSubmitting, handleChange, setValue, handleSubmit } = useForm(toFormValues(profile), {
    validate,
    onSubmit: async (data) => {
      const saved = await saveProfile({
        ...data,
        location_state: data.location_state || null,
        years_experience: toNumberOrNull(data.years_experience),
        desired_salary_min: toNumberOrNull(data.desired_salary_min),
        desired_employment_type: data.desired_employment_type || null,
      });
      toast.success('Profile saved.');
      // Show what was stored (e.g. "reactjs" saved as the existing skill "React").
      onSaved(saved);
    },
  });

  return (
    <form id={FORM_ID} className={formStyles.card} onSubmit={handleSubmit} noValidate>
      {formError && <Alert tone="danger">{formError}</Alert>}

      <TextField
        label="Headline"
        name="headline"
        value={values.headline}
        onChange={handleChange}
        error={errors.headline}
        maxLength={160}
        placeholder="Senior frontend engineer · React, TypeScript"
        hint="One line employers see first."
      />
      <TextareaField
        label="About you"
        name="bio"
        value={values.bio}
        onChange={handleChange}
        error={errors.bio}
        maxLength={2000}
        rows={5}
        hint="A short summary of your experience and what you’re looking for."
      />
      <TagInput
        label="Skills"
        name="skills"
        value={values.skills}
        onChange={(skills) => setValue('skills', skills)}
        fetchSuggestions={fetchSkillSuggestions}
        max={maxSkills}
        error={errors.skills}
        hint={`Up to ${maxSkills}. Used to suggest jobs that fit you.`}
      />

      <fieldset className={formStyles.fieldset}>
        <legend>Where you are</legend>
        <LocationFields
          names={{ country: 'location_country', state: 'location_state', city: 'location_city' }}
          values={values}
          errors={errors}
          onChange={handleChange}
          setValue={setValue}
          countries={countryOptions(reference.countries)}
          indiaStates={reference.india_states}
        />
      </fieldset>

      <fieldset className={formStyles.fieldset}>
        <legend>What you’re looking for</legend>
        <div className={formStyles.grid2}>
          <TextField
            label="Years of experience"
            name="years_experience"
            type="number"
            inputMode="numeric"
            min={0}
            max={60}
            value={values.years_experience}
            onChange={handleChange}
            error={errors.years_experience}
          />
          <SelectField
            label="Preferred job type"
            name="desired_employment_type"
            value={values.desired_employment_type}
            onChange={handleChange}
            options={reference.employment_types}
            placeholder="Any"
            error={errors.desired_employment_type}
          />
        </div>
        <div className={formStyles.grid2}>
          <TextField
            label="Expected salary (minimum, per year)"
            name="desired_salary_min"
            type="number"
            inputMode="numeric"
            min={0}
            value={values.desired_salary_min}
            onChange={handleChange}
            error={errors.desired_salary_min}
          />
          <SelectField
            label="Currency"
            name="desired_salary_currency"
            value={values.desired_salary_currency}
            onChange={handleChange}
            options={currencyOptions(reference.currencies)}
            error={errors.desired_salary_currency}
          />
        </div>
        <Checkbox
          label="Open to work"
          name="is_open_to_work"
          checked={values.is_open_to_work}
          onChange={handleChange}
        />
      </fieldset>

      <fieldset className={formStyles.fieldset}>
        <legend>Contact and links</legend>
        <p className={formStyles.muted}>Shown only to employers whose jobs you apply to.</p>
        <TextField label="Phone" name="phone" type="tel" value={values.phone} onChange={handleChange} error={errors.phone} maxLength={30} />
        <div className={formStyles.grid2}>
          <TextField label="LinkedIn" name="linkedin_url" type="url" value={values.linkedin_url} onChange={handleChange} error={errors.linkedin_url} placeholder="https://linkedin.com/in/…" />
          <TextField label="Portfolio or website" name="portfolio_url" type="url" value={values.portfolio_url} onChange={handleChange} error={errors.portfolio_url} placeholder="https://" />
        </div>
      </fieldset>

      <div className={formStyles.actions}>
        <Button type="submit" isLoading={isSubmitting}>
          Save profile
        </Button>
      </div>
    </form>
  );
}

export function ProfilePage() {
  usePageTitle('Your profile');
  const { data, error, reload } = useFetch((signal) => fetchProfile({ signal }), 'my-profile');
  // The last save's response: the profile and its new strength.
  const [saved, setSaved] = useState(null);
  const profile = saved?.data ?? data?.data;
  const strength = saved?.meta.strength ?? data?.meta.strength;
  const { data: reference } = useReferenceData();

  return (
    <section className={styles.page}>
      <header className={styles.pageHeader}>
        <h1>Your profile</h1>
        <p className={styles.muted}>
          Not public. Employers see it, along with your resume, only when you apply to one of their jobs.
        </p>
      </header>

      {error ? (
        <Alert tone="danger" title="We couldn’t load your profile">
          {error.message} <RetryButton onRetry={reload} />
        </Alert>
      ) : !data || !reference ? (
        <Skeleton height="30rem" radius="12px" />
      ) : (
        <>
          <StrengthPanel strength={strength} formId={FORM_ID} />
          {/* Remounts with the saved values after each save. */}
          <ProfileForm key={saved ? JSON.stringify(saved.data) : 'loaded'} profile={profile} maxSkills={data.meta.max_skills} reference={reference} onSaved={setSaved} />
        </>
      )}
    </section>
  );
}
