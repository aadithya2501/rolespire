import { SelectField, TextField } from '@/components';
import styles from '../pages/FormPage.module.scss';

/**
 * Country → state → city inputs shared by the company and job forms.
 * For India the state is a dropdown of states/UTs; elsewhere it is free text.
 *
 * @param {{ names: { country: string, state: string, city: string }, values: object, errors: object,
 *           onChange: Function, setValue: Function, countries: {value,label}[], indiaStates: string[],
 *           cityRequired?: boolean, cityHint?: string }} props
 */
export function LocationFields({ names, values, errors, onChange, setValue, countries, indiaStates, cityRequired, cityHint }) {
  const isIndia = values[names.country] === 'IN';

  function handleCountryChange(event) {
    onChange(event);
    // A state from one country makes no sense in another.
    setValue(names.state, '');
  }

  return (
    <div className={styles.grid3}>
      <SelectField
        label="Country"
        name={names.country}
        value={values[names.country]}
        onChange={handleCountryChange}
        error={errors[names.country]}
        options={countries}
        required
      />

      {isIndia ? (
        <SelectField
          label="State / UT"
          name={names.state}
          value={values[names.state]}
          onChange={onChange}
          error={errors[names.state]}
          placeholder="Choose a state"
          options={indiaStates.map((state) => ({ value: state, label: state }))}
        />
      ) : (
        <TextField
          label="State / region"
          name={names.state}
          value={values[names.state]}
          onChange={onChange}
          error={errors[names.state]}
        />
      )}

      <TextField
        label="City"
        name={names.city}
        value={values[names.city]}
        onChange={onChange}
        error={errors[names.city]}
        hint={cityHint}
        required={cityRequired}
      />
    </div>
  );
}
