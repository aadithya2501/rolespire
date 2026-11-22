/** Shared constants and helpers for the job editor and job list. */

export const EXPIRY_OPTIONS = [7, 14, 30, 60, 90].map((days) => ({
  value: String(days),
  label: `${days} days${days === 30 ? ' (recommended)' : ''}`,
}));

const EMPLOYMENT_TYPE_LABELS = {
  full_time: 'Full-time',
  part_time: 'Part-time',
  contract: 'Contract',
  internship: 'Internship',
  temporary: 'Temporary',
};

export function labelForEmploymentType(value) {
  return EMPLOYMENT_TYPE_LABELS[value] ?? null;
}

export const MIN_DESCRIPTION_LENGTH = 100;

/** Field → human label for "what's missing before publishing" lists. */
export const PUBLISH_REQUIREMENTS = {
  industry_id: 'Industry',
  employment_type: 'Job type',
  work_mode: 'Work mode',
  experience_level: 'Experience level',
  location_city: 'City (not needed for remote jobs)',
  description: `Description (${MIN_DESCRIPTION_LENGTH}+ characters)`,
};

/**
 * Client-side mirror of JobListing::missingForPublishing() for live feedback.
 * @param {object} values editor form values
 * @param {number} descriptionLength visible text length of the description
 */
export function missingForPublishing(values, descriptionLength) {
  const missing = [];
  for (const field of ['industry_id', 'employment_type', 'work_mode', 'experience_level']) {
    if (!values[field]) missing.push(field);
  }
  if (values.work_mode !== 'remote' && !values.location_city?.trim()) missing.push('location_city');
  if (descriptionLength < MIN_DESCRIPTION_LENGTH) missing.push('description');
  return missing;
}

/** Starter structure for new job descriptions (empty blocks keep their height). */
export const DESCRIPTION_TEMPLATE =
  '<h3>About the role</h3><p><br></p>' +
  '<h3>What you will do</h3><ul><li><br></li></ul>' +
  '<h3>What we are looking for</h3><ul><li><br></li></ul>' +
  '<h3>Benefits</h3><ul><li><br></li></ul>';
