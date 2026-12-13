'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import { colors, space } from '@/lib/theme';
import { Button, Card, Field, Notice, Tone, inputStyle } from '@/components/ui';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';
const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');
const MAX_LOGO_BYTES = 5 * 1024 * 1024;

const ACCENT = '#2563eb';
const ACCENT_TEXT = '#1d4ed8';

type SettingsSection = 'profile' | 'logo' | 'baggage' | 'tiers';

const TABS: { key: SettingsSection; label: string }[] = [
  { key: 'profile', label: 'Airline profile' },
  { key: 'logo', label: 'Logo' },
  { key: 'baggage', label: 'Extra baggage' },
  { key: 'tiers', label: 'Cancellation tiers' },
];

export type AirlineSettings = {
  _id: string;
  name: string;
  code: string;
  logoUrl?: string;
  pricePerExtraBag?: number;
  maxExtraBagsPerPassenger?: number;
  cancellationTiers?: {
    daysBeforeDeparture: number;
    refundPercentage: number;
  }[];
};

type Feedback = { text: string; tone: Tone } | null;
type TierRow = { days: string; refund: string };

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const isFormData = options.body instanceof FormData;

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    cache: 'no-store',
    headers: isFormData
      ? options.headers
      : { 'Content-Type': 'application/json', ...options.headers },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message = Array.isArray(data?.message)
      ? data.message.join(', ')
      : data?.message;

    throw new Error(
      message ||
        (response.status === 401 ? 'Please sign in again.' : 'Request failed.'),
    );
  }

  return data as T;
}

function errorText(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback;
}

function toText(value?: number) {
  return value === undefined ? '' : String(value);
}

const FIELD_LABEL_STYLE = {
  fontSize: 14,
  fontWeight: 600,
  color: colors.text,
} as const;

const TIER_INPUT_BASE = {
  ...inputStyle,
  height: 44,
  boxSizing: 'border-box' as const,
  marginBottom: 0,
};

function SectionHeader({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div style={{ marginBottom: space.lg }}>
      <h3 style={{ margin: 0, fontSize: 18 }}>{title}</h3>
      <p style={{ margin: '4px 0 0', color: colors.textMuted }}>{description}</p>
    </div>
  );
}

export default function AirlineSettingsPanel({
  airline,
  onSaved,
}: {
  airline: AirlineSettings;
  onSaved: (updated: AirlineSettings) => void;
}) {
  const [activeSection, setActiveSection] = useState<SettingsSection>('profile');

  // Profile
  const [name, setName] = useState(airline.name);
  const [code, setCode] = useState(airline.code);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<Feedback>(null);

  // Logo
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoFeedback, setLogoFeedback] = useState<Feedback>(null);

  // Baggage
  const [pricePerBag, setPricePerBag] = useState(
    toText(airline.pricePerExtraBag),
  );
  const [maxBags, setMaxBags] = useState(
    toText(airline.maxExtraBagsPerPassenger),
  );
  const [savingBaggage, setSavingBaggage] = useState(false);
  const [baggageFeedback, setBaggageFeedback] = useState<Feedback>(null);

  // Cancellation tiers
  const [tiers, setTiers] = useState<TierRow[]>(
    (airline.cancellationTiers ?? []).map((tier) => ({
      days: String(tier.daysBeforeDeparture),
      refund: String(tier.refundPercentage),
    })),
  );
  const [savingTiers, setSavingTiers] = useState(false);
  const [tierFeedback, setTierFeedback] = useState<Feedback>(null);

  const baggageMissing =
    airline.pricePerExtraBag === undefined ||
    airline.maxExtraBagsPerPassenger === undefined;

  const logoSrc = airline.logoUrl
    ? airline.logoUrl.startsWith('/')
      ? `${API_ORIGIN}${airline.logoUrl}`
      : airline.logoUrl
    : '';

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = name.trim();
    const upperCode = code.trim().toUpperCase();

    if (trimmedName.length < 2) {
      setProfileFeedback({
        text: 'Airline name must be at least 2 characters.',
        tone: 'danger',
      });
      return;
    }

    if (!/^[A-Z0-9]{2,10}$/.test(upperCode)) {
      setProfileFeedback({
        text: 'Airline code must be 2 to 10 letters or digits.',
        tone: 'danger',
      });
      return;
    }

    setSavingProfile(true);
    setProfileFeedback(null);

    try {
      const updated = await request<AirlineSettings>(
        `/airlines/${airline._id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ name: trimmedName, code: upperCode }),
        },
      );

      setName(updated.name);
      setCode(updated.code);
      onSaved(updated);
      setProfileFeedback({ text: 'Airline profile saved.', tone: 'success' });
    } catch (err) {
      setProfileFeedback({
        text: errorText(err, 'Could not save the airline profile.'),
        tone: 'danger',
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function uploadLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) return;

    if (file.type !== 'image/png' && file.type !== 'image/jpeg') {
      setLogoFeedback({
        text: 'The logo must be a JPG or PNG image.',
        tone: 'danger',
      });
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      setLogoFeedback({
        text: 'The logo must be 5 MB or smaller.',
        tone: 'danger',
      });
      return;
    }

    const form = new FormData();
    form.append('file', file);

    setUploadingLogo(true);
    setLogoFeedback(null);

    try {
      const updated = await request<AirlineSettings>(
        `/airlines/${airline._id}/logo`,
        { method: 'POST', body: form },
      );

      onSaved(updated);
      setLogoFeedback({ text: 'Logo updated.', tone: 'success' });
    } catch (err) {
      setLogoFeedback({
        text: errorText(err, 'Could not upload the logo.'),
        tone: 'danger',
      });
    } finally {
      setUploadingLogo(false);
    }
  }

  async function saveBaggage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const price = Number(pricePerBag);
    const maxCount = Number(maxBags);

    if (pricePerBag.trim() === '' || !(price > 0)) {
      setBaggageFeedback({
        text: 'Price per extra bag must be more than 0.',
        tone: 'danger',
      });
      return;
    }

    if (maxBags.trim() === '' || !Number.isInteger(maxCount) || maxCount < 0) {
      setBaggageFeedback({
        text: 'Max extra bags per passenger must be a whole number, 0 or more.',
        tone: 'danger',
      });
      return;
    }

    setSavingBaggage(true);
    setBaggageFeedback(null);

    try {
      const updated = await request<AirlineSettings>(
        `/airlines/${airline._id}/baggage-policy`,
        {
          method: 'PUT',
          body: JSON.stringify({
            pricePerExtraBag: price,
            maxExtraBagsPerPassenger: maxCount,
          }),
        },
      );

      onSaved(updated);
      setBaggageFeedback({
        text: 'Baggage policy saved. Flights created from now on will use it; existing flights keep their current prices.',
        tone: 'success',
      });
    } catch (err) {
      setBaggageFeedback({
        text: errorText(err, 'Could not save the baggage policy.'),
        tone: 'danger',
      });
    } finally {
      setSavingBaggage(false);
    }
  }

  function updateTier(index: number, field: keyof TierRow, value: string) {
    setTiers((rows) =>
      rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
    );
  }

  function addTier() {
    setTiers((rows) => [...rows, { days: '', refund: '' }]);
  }

  function removeTier(index: number) {
    setTiers((rows) => rows.filter((_, i) => i !== index));
  }

  async function saveTiers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed: { daysBeforeDeparture: number; refundPercentage: number }[] =
      [];

    for (let i = 0; i < tiers.length; i++) {
      const row = tiers[i];
      const days = Number(row.days);
      const refund = Number(row.refund);

      if (row.days.trim() === '' || !Number.isInteger(days) || days < 0) {
        setTierFeedback({
          text: `Tier ${i + 1}: days before departure must be a whole number, 0 or more.`,
          tone: 'danger',
        });
        return;
      }

      if (
        row.refund.trim() === '' ||
        Number.isNaN(refund) ||
        refund < 0 ||
        refund > 100
      ) {
        setTierFeedback({
          text: `Tier ${i + 1}: refund must be between 0 and 100.`,
          tone: 'danger',
        });
        return;
      }

      parsed.push({ daysBeforeDeparture: days, refundPercentage: refund });
    }

    const dayValues = parsed.map((tier) => tier.daysBeforeDeparture);

    if (new Set(dayValues).size !== dayValues.length) {
      setTierFeedback({
        text: 'Each tier needs a different number of days before departure.',
        tone: 'danger',
      });
      return;
    }

    setSavingTiers(true);
    setTierFeedback(null);

    try {
      const updated = await request<AirlineSettings>(
        `/airlines/${airline._id}/cancellation-policy`,
        {
          method: 'PUT',
          body: JSON.stringify({ tiers: parsed }),
        },
      );

      onSaved(updated);
      setTierFeedback({
        text: 'Cancellation tiers saved. Flights created from now on will use them.',
        tone: 'success',
      });
    } catch (err) {
      setTierFeedback({
        text: errorText(err, 'Could not save the cancellation tiers.'),
        tone: 'danger',
      });
    } finally {
      setSavingTiers(false);
    }
  }

  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <div
        role="tablist"
        aria-label="Airline settings sections"
        style={{
          display: 'flex',
          gap: 4,
          padding: `0 ${space.lg}px`,
          borderBottom: `1px solid ${colors.border}`,
          overflowX: 'auto',
        }}
      >
        {TABS.map((item) => {
          const active = activeSection === item.key;

          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveSection(item.key)}
              style={{
                padding: '12px 14px',
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                fontSize: 14,
                fontWeight: active ? 600 : 500,
                color: active ? ACCENT_TEXT : colors.textMuted,
                borderBottom: `2px solid ${active ? ACCENT : 'transparent'}`,
                marginBottom: -1,
                whiteSpace: 'nowrap',
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div style={{ padding: `${space.xl}px` }}>
        {activeSection === 'profile' && (
          <>
            <SectionHeader
              title="Airline profile"
              description="The name and code shown to passengers on flights and bookings."
            />

            <form
              onSubmit={saveProfile}
              style={{ display: 'grid', gap: space.sm, maxWidth: 420 }}
            >
              <Field id="airline-name" label="Airline name">
                <input
                  id="airline-name"
                  required
                  style={inputStyle}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>

              <Field
                id="airline-code"
                label="Airline code"
                hint="2 to 10 letters or digits, e.g. S2"
              >
                <input
                  id="airline-code"
                  required
                  style={inputStyle}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                />
              </Field>

              {profileFeedback && (
                <Notice tone={profileFeedback.tone}>{profileFeedback.text}</Notice>
              )}

              <div>
                <Button type="submit" disabled={savingProfile}>
                  {savingProfile ? 'Saving...' : 'Save profile'}
                </Button>
              </div>
            </form>
          </>
        )}

        {activeSection === 'logo' && (
          <>
            <SectionHeader
              title="Logo"
              description="JPG or PNG, up to 5 MB. The logo appears next to your airline name."
            />

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: space.lg,
                flexWrap: 'wrap',
              }}
            >
              {logoSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoSrc}
                  alt={`${airline.name} logo`}
                  width={96}
                  height={96}
                  style={{
                    objectFit: 'contain',
                    border: `1px solid ${colors.border}`,
                    borderRadius: 8,
                    background: '#fff',
                  }}
                />
              ) : (
                <span style={{ color: colors.textMuted }}>No logo uploaded</span>
              )}

              <Field id="airline-logo" label="Upload a new logo">
                <input
                  id="airline-logo"
                  type="file"
                  accept="image/png,image/jpeg"
                  disabled={uploadingLogo}
                  onChange={uploadLogo}
                />
              </Field>
            </div>

            {uploadingLogo && <p style={{ color: colors.textMuted }}>Uploading...</p>}
            {logoFeedback && (
              <Notice tone={logoFeedback.tone}>{logoFeedback.text}</Notice>
            )}
          </>
        )}

        {activeSection === 'baggage' && (
          <>
            <SectionHeader
              title="Extra baggage"
              description="Price per extra bag and how many a passenger can add. Flights need this set before they can be created."
            />

            {baggageMissing && (
              <Notice tone="warning">
                The baggage policy is not set yet. Set it before creating flights.
              </Notice>
            )}

            <form
              onSubmit={saveBaggage}
              style={{ display: 'grid', gap: space.sm, maxWidth: 420 }}
            >
              <Field id="bag-price" label="Price per extra bag (EGP)">
                <input
                  id="bag-price"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  style={inputStyle}
                  value={pricePerBag}
                  onChange={(e) => setPricePerBag(e.target.value)}
                />
              </Field>

              <Field id="bag-max" label="Max extra bags per passenger">
                <input
                  id="bag-max"
                  type="number"
                  min="0"
                  step="1"
                  required
                  style={inputStyle}
                  value={maxBags}
                  onChange={(e) => setMaxBags(e.target.value)}
                />
              </Field>

              {baggageFeedback && (
                <Notice tone={baggageFeedback.tone}>{baggageFeedback.text}</Notice>
              )}

              <div>
                <Button type="submit" disabled={savingBaggage}>
                  {savingBaggage ? 'Saving...' : 'Save baggage policy'}
                </Button>
              </div>
            </form>
          </>
        )}

        {activeSection === 'tiers' && (
          <>
            <SectionHeader
              title="Cancellation tiers"
              description="Refund by days left before departure. The largest threshold that the days left reach applies; if none applies, the refund is 0%."
            />

            {tiers.length === 0 && (
              <p style={{ color: colors.textMuted, marginTop: 0 }}>
                No tiers yet, so every cancellation is refunded 0%.
              </p>
            )}

            <form onSubmit={saveTiers} style={{ display: 'grid', gap: space.md }}>
              {tiers.map((row, index) => (
                <div
                  key={index}
                  style={{
                    display: 'flex',
                    gap: space.sm,
                    alignItems: 'flex-end',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'grid', gap: 6 }}>
                    <label
                      htmlFor={`tier-days-${index}`}
                      style={FIELD_LABEL_STYLE}
                    >
                      Days before departure
                    </label>
                    <input
                      id={`tier-days-${index}`}
                      type="number"
                      min="0"
                      step="1"
                      required
                      style={{ ...TIER_INPUT_BASE, width: 170 }}
                      value={row.days}
                      onChange={(e) => updateTier(index, 'days', e.target.value)}
                    />
                  </div>

                  <div style={{ display: 'grid', gap: 6 }}>
                    <label
                      htmlFor={`tier-refund-${index}`}
                      style={FIELD_LABEL_STYLE}
                    >
                      Refund (%)
                    </label>
                    <input
                      id={`tier-refund-${index}`}
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      required
                      style={{ ...TIER_INPUT_BASE, width: 130 }}
                      value={row.refund}
                      onChange={(e) => updateTier(index, 'refund', e.target.value)}
                    />
                  </div>

                  <div
                    style={{
                      height: 44,
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => removeTier(index)}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ))}

              {tierFeedback && (
                <Notice tone={tierFeedback.tone}>{tierFeedback.text}</Notice>
              )}

              <div style={{ display: 'flex', gap: space.sm, flexWrap: 'wrap' }}>
                <Button type="button" variant="ghost" onClick={addTier}>
                  + Add tier
                </Button>
                <Button type="submit" disabled={savingTiers}>
                  {savingTiers ? 'Saving...' : 'Save tiers'}
                </Button>
              </div>
            </form>
          </>
        )}
      </div>
    </Card>
  );
}