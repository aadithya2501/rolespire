/**
 * Country and currency display names from the browser's Intl APIs, so the
 * app ships no translation tables.
 */
const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
const currencyNames = new Intl.DisplayNames(['en'], { type: 'currency' });

export function countryName(code) {
  if (!code) return '';
  try {
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

/** Country options sorted by name, with the given codes pinned to the top. */
export function countryOptions(codes = [], pinned = ['IN']) {
  const options = codes.map((code) => ({ value: code, label: countryName(code) }));
  const top = pinned.map((code) => options.find((option) => option.value === code)).filter(Boolean);
  const rest = options
    .filter((option) => !pinned.includes(option.value))
    .sort((a, b) => a.label.localeCompare(b.label));

  return [...top, ...rest];
}

export function currencyOptions(codes = []) {
  return codes.map((code) => {
    let name = code;
    try {
      name = currencyNames.of(code) ?? code;
    } catch {
      // Unknown to this browser: show the code only.
    }
    return { value: code, label: `${code} — ${name}` };
  });
}

/**
 * Where a public job is, as one short line: "Remote", "Bengaluru",
 * "Dubai, United Arab Emirates" (the country is only named outside India).
 */
export function jobPlace(job) {
  const country = job.location_country && job.location_country !== 'IN' ? countryName(job.location_country) : null;
  if (job.work_mode === 'remote') return ['Remote', country].filter(Boolean).join(' · ');
  return [job.location_city ?? job.location_state, country].filter(Boolean).join(', ') || countryName(job.location_country);
}

/** "Bengaluru, Karnataka, India" — skips empty parts. */
export function formatLocation({ city, state, country } = {}) {
  return [city, state, countryName(country)].filter(Boolean).join(', ');
}
