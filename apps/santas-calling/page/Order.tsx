// The grown-up's form, as a North Pole call slip: one thing to fill in, on paper.
import { useRef, useState, type FormEvent } from 'react';
import { BackToApps } from '../../../src/kit/nav.tsx';
import { checkOrder, LIMITS, type OrderField } from '../engine/order.ts';
import { CALLS, MINUTES, type Hours } from '../engine/limits.ts';
import { LANGUAGES } from '../engine/types.ts';
import santa from '../host/portrait.jpg';
import { ApiError, post } from './api.ts';

const WHEN: Record<Hours, string> = { day: '8 am to 8 pm', afternoon: '3 pm to 8 pm', any: 'Any time' };

const MISSING: Record<OrderField, string> = {
  name: 'Santa needs to know who is ringing.',
  age: 'Enter an age between 1 and 120, or leave it empty.',
  proudOf: 'Tell Santa one thing they did well this year.',
  grownUp: 'Please confirm this before we make the number.',
};

export function Order({ onSent }: { onSent: (made: { token: string; parentToken: string; name: string }) => void }) {
  const form = useRef<HTMLFormElement>(null);
  const [problem, setProblem] = useState<{ field: OrderField | null; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const data = new FormData(form.current!);
    const raw = { ...Object.fromEntries(data), grownUp: data.get('grownUp') === 'on', zone: Intl.DateTimeFormat().resolvedOptions().timeZone };
    const checked = checkOrder(raw);
    const fail = (field: OrderField) => {
      setProblem({ field, text: MISSING[field] });
      (form.current!.elements.namedItem(field) as HTMLElement | null)?.focus();
    };
    if (!checked.ok) return fail(checked.field);
    setBusy(true);
    setProblem(null);
    try {
      const made = await post<{ token: string; parentToken: string }>('/orders', raw);
      onSent({ ...made, name: checked.order.name });
    } catch (err) {
      if (err instanceof ApiError && err.field) fail(err.field as OrderField);
      else setProblem({ field: null, text: 'We could not make the number. Check your connection and try again.' });
    } finally {
      setBusy(false);
    }
  }

  const error = (field: OrderField) => (problem?.field === field ? <span className="sc-error" id={`${field}-error`} role="alert">{problem.text}</span> : null);
  const marks = (field: OrderField) => ({ 'aria-invalid': problem?.field === field, 'aria-describedby': problem?.field === field ? `${field}-error` : undefined });

  return (
    <div className="sc-order">
      <header className="sc-top"><BackToApps /></header>
      <main className="sc-order-main">
        <section className="sc-pitch">
          <img src={santa} alt="Santa Claus by the fire in his workshop" width={448} height={576} />
          <div>
            <h1>Call Santa</h1>
            <p>You fill this in once. Your child gets Santa's number and rings him themselves. Afterwards you can read what they wished for and what they talked about.</p>
          </div>
        </section>

        <form ref={form} className="sc-slip" onSubmit={(e) => void submit(e)} noValidate>
          <h2>For the grown-up</h2>
          <div className="sc-row">
            <label className="sc-field is-wide">Who will ring Santa?
              <input name="name" maxLength={LIMITS.name} autoComplete="off" placeholder="First name only" {...marks('name')} />{error('name')}
            </label>
            <label className="sc-field">Age, if you like
              <input name="age" inputMode="numeric" maxLength={3} autoComplete="off" {...marks('age')} />{error('age')}
            </label>
          </div>
          <label className="sc-field">What did they do well this year?
            <textarea name="proudOf" rows={2} maxLength={LIMITS.proudOf} placeholder="Taught her little brother to ride a bike" {...marks('proudOf')} />{error('proudOf')}
          </label>
          <label className="sc-field">What did their letter ask for? <small>Optional</small>
            <input name="wish" maxLength={LIMITS.wish} autoComplete="off" placeholder="A telescope" />
          </label>
          <label className="sc-field">Anything Santa should steer clear of? <small>Optional</small>
            <input name="avoid" maxLength={LIMITS.avoid} autoComplete="off" placeholder="Don't mention the puppy" />
          </label>
          <div className="sc-row">
            <label className="sc-field is-wide">Who gives them the number? <small>Optional</small>
              <input name="from" maxLength={LIMITS.from} autoComplete="off" placeholder="Mum and Dad" />
            </label>
            <label className="sc-field">Language
              <select name="language" defaultValue="en">
                {Object.entries(LANGUAGES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
              </select>
            </label>
          </div>
          <fieldset className="sc-limits">
            <legend>Your limits</legend>
            <label className="sc-field">Calls
              <select name="calls" defaultValue={3}>{CALLS.map((n) => <option key={n} value={n}>{n}</option>)}</select>
            </label>
            <label className="sc-field">Longest call
              <select name="minutes" defaultValue={3}>{MINUTES.map((n) => <option key={n} value={n}>{n} minutes</option>)}</select>
            </label>
            <label className="sc-field">Santa answers
              <select name="hours" defaultValue="day">{Object.entries(WHEN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </label>
          </fieldset>
          <label className="sc-check">
            <input type="checkbox" name="grownUp" {...marks('grownUp')} />
            <span>I'm an adult. If this is for a child, I'm their parent or guardian, or have their permission, and a grown-up will be with them when they call.</span>
          </label>
          {error('grownUp')}
          {problem && !problem.field && <p className="sc-error" role="alert">{problem.text}</p>}
          <button type="submit" className="sc-button" disabled={busy}>{busy ? 'Making the number…' : 'Get Santa\'s number'}</button>
          <p className="sc-fine">Santa is an AI character. What you write here is sealed inside the number. The wishes and the words of each call are kept for you for up to 30 days, or until you delete them; the sound and picture are not recorded by this app.</p>
        </form>
      </main>
    </div>
  );
}
