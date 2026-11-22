import { describe, expect, it } from 'vitest';
import { isEmail, isStrongPassword, safeRedirect } from './validation';

describe('isStrongPassword', () => {
  it('mirrors the backend rules', () => {
    expect(isStrongPassword('Secret123')).toBe(true);
    expect(isStrongPassword('secret123')).toBe(false); // no upper case
    expect(isStrongPassword('SecretPwd')).toBe(false); // no number
    expect(isStrongPassword('Sec1')).toBe(false); // too short
  });
});

describe('isEmail', () => {
  it('accepts normal addresses and rejects obvious mistakes', () => {
    expect(isEmail('asha@example.co.in')).toBe(true);
    expect(isEmail('asha@example')).toBe(false);
    expect(isEmail('asha example.com')).toBe(false);
  });
});

describe('safeRedirect', () => {
  it('only allows same-site paths', () => {
    expect(safeRedirect('/employer?tab=jobs', '/')).toBe('/employer?tab=jobs');
    expect(safeRedirect('//evil.example', '/')).toBe('/');
    expect(safeRedirect('/\\evil.example', '/')).toBe('/');
    expect(safeRedirect('https://evil.example', '/')).toBe('/');
    expect(safeRedirect(null, '/seeker')).toBe('/seeker');
  });
});
