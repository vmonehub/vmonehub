'use client';

import { FormEvent, useMemo, useState } from 'react';
import { sortByLaunch, vmProducts } from '@/lib/products';

type WaitlistState = 'IDLE' | 'SUBMITTING' | 'SUCCESS' | 'ERROR';

const plannedProducts = sortByLaunch(vmProducts).filter((product) => product.status === 'PLANNED');

type FormData = {
  name: string;
  email: string;
  phone: string;
  company: string;
  productKey: string;
  website: string;
};

type WaitlistFormProps = {
  defaultProductKey?: string;
};

export function WaitlistForm({ defaultProductKey }: WaitlistFormProps) {
  const defaultCandidate = defaultProductKey ?? '';
  const safeDefaultProduct = plannedProducts.some((product) => product.key === defaultCandidate)
    ? defaultCandidate
    : plannedProducts[0]?.key || '';

  const [data, setData] = useState<FormData>({
    name: '',
    email: '',
    phone: '',
    company: '',
    productKey: safeDefaultProduct,
    website: '',
  });
  const [state, setState] = useState<WaitlistState>('IDLE');
  const [message, setMessage] = useState('');

  const selectedProductName = useMemo(() => {
    return plannedProducts.find((product) => product.key === data.productKey)?.name || 'selected product';
  }, [data.productKey]);

  const messageClass =
    state === 'SUCCESS'
      ? 'form-message-success'
      : state === 'ERROR'
        ? 'form-message-error'
        : 'form-message-neutral';

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!/^[6-9]\d{9}$/.test(data.phone)) {
      setState('ERROR');
      setMessage('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setState('SUBMITTING');
    setMessage('Submitting...');

    try {
      const response = await fetch('/api/waitlist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorBody = (await response.json()) as { message?: string };
        throw new Error(errorBody.message || 'Unable to submit waitlist request right now.');
      }

      setState('SUCCESS');
      setMessage(`You are added for ${selectedProductName}. We will contact you soon.`);
      setData((previous) => ({
        ...previous,
        name: '',
        email: '',
        phone: '',
        company: '',
        website: '',
      }));
    } catch (error) {
      setState('ERROR');
      setMessage(error instanceof Error ? error.message : 'Unexpected error while submitting form.');
    }
  }

  return (
    <form className="waitlist-form" onSubmit={onSubmit}>
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        value={data.website}
        onChange={(event) => setData((previous) => ({ ...previous, website: event.target.value }))}
        className="honey-field"
      />

      <label className="form-field" htmlFor="wl-name">
        Name
        <input
          id="wl-name"
          type="text"
          required
          value={data.name}
          onChange={(event) => setData((previous) => ({ ...previous, name: event.target.value }))}
        />
      </label>

      <label className="form-field" htmlFor="wl-email">
        Email
        <input
          id="wl-email"
          type="email"
          required
          value={data.email}
          onChange={(event) => setData((previous) => ({ ...previous, email: event.target.value }))}
        />
      </label>
 
      <label className="form-field" htmlFor="wl-phone">
        Phone Number
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>+91</span>
          <input
            id="wl-phone"
            type="tel"
            required
            maxLength={10}
            placeholder="9876543210"
            value={data.phone}
            onChange={(event) => setData((previous) => ({ ...previous, phone: event.target.value.replace(/\D/g, '') }))}
          />
        </div>
      </label>

      <label className="form-field" htmlFor="wl-company">
        Company (Optional)
        <input
          id="wl-company"
          type="text"
          value={data.company}
          onChange={(event) => setData((previous) => ({ ...previous, company: event.target.value }))}
        />
      </label>

      <label className="form-field" htmlFor="wl-product">
        Product of Interest
        <select
          id="wl-product"
          value={data.productKey}
          onChange={(event) => setData((previous) => ({ ...previous, productKey: event.target.value }))}
          required
        >
          {plannedProducts.map((product) => (
            <option key={product.key} value={product.key}>
              {product.name}
            </option>
          ))}
        </select>
      </label>

      <button className="btn btn-primary" type="submit" disabled={state === 'SUBMITTING'}>
        {state === 'SUBMITTING' ? 'Submitting...' : 'Join Waitlist'}
      </button>

      {message ? (
        <p className={`form-message ${messageClass}`}>{message}</p>
      ) : null}
    </form>
  );
}
