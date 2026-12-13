import {
  ButtonHTMLAttributes,
  CSSProperties,
  ReactNode,
} from 'react';
import { colors, font, radius, shadow, space } from '@/lib/theme';

// Page title, description and optional actions (right side).
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: space.md,
        marginBottom: space.lg,
      }}
    >
      <div>
        <h1
          style={{
            margin: 0,
            fontSize: 28,
            lineHeight: 1.25,
            fontWeight: 700,
            color: colors.text,
          }}
        >
          {title}
        </h1>
        {description && (
          <p
            style={{
              margin: `${space.xs}px 0 0`,
              color: colors.textMuted,
              maxWidth: 640,
            }}
          >
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div style={{ display: 'flex', gap: space.sm, flexWrap: 'wrap' }}>
          {actions}
        </div>
      )}
    </header>
  );
}

export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <section
      style={{
        background: colors.surface,
        border: `1px solid ${colors.border}`,
        borderRadius: radius.md,
        padding: space.lg,
        boxShadow: shadow,
        ...style,
      }}
    >
      {children}
    </section>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

const variantStyles: Record<ButtonVariant, CSSProperties> = {
  primary: {
    background: colors.primary,
    color: colors.onPrimary,
    border: '1px solid transparent',
  },
  secondary: {
    background: colors.surface,
    color: colors.primary,
    border: `1px solid ${colors.primary}`,
  },
  danger: {
    background: colors.danger,
    color: '#FFFFFF',
    border: '1px solid transparent',
  },
  ghost: {
    background: 'transparent',
    color: colors.text,
    border: `1px solid ${colors.inputBorder}`,
  },
};

// Keeps the browser's focus outline (no outline:none), so keyboard users can see focus.
export function Button({
  variant = 'primary',
  disabled,
  style,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled}
      style={{
        minHeight: 40,
        padding: '8px 16px',
        borderRadius: radius.sm,
        fontSize: 15,
        fontWeight: 600,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        whiteSpace: 'nowrap',
        ...variantStyles[variant],
        ...style,
      }}
    >
      {children}
    </button>
  );
}

// Status colours always come with text, never colour alone.
const tones = {
  neutral: { background: '#F1F5F9', color: '#334155' },
  info: { background: '#DBEAFE', color: '#1E40AF' },
  success: { background: '#DCFCE7', color: '#166534' },
  warning: { background: '#FEF3C7', color: '#92400E' },
  danger: { background: '#FEE2E2', color: '#991B1B' },
} as const;

export type Tone = keyof typeof tones;

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: Tone;
  children: ReactNode;
}) {
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '2px 10px',
        borderRadius: 999,
        fontSize: 13,
        fontWeight: 600,
        ...tones[tone],
      }}
    >
      {children}
    </span>
  );
}

// Label and input wrapper. Pass the same id to the input; the error or hint
// is linked through aria-describedby (set it to `${id}-error` or `${id}-hint`).
export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div style={{ marginBottom: space.md }}>
      <label
        htmlFor={id}
        style={{
          display: 'block',
          fontSize: 14,
          fontWeight: 600,
          color: colors.text,
          marginBottom: 4,
        }}
      >
        {label}
      </label>
      {children}
      {hint && !error && (
        <p
          id={`${id}-hint`}
          style={{ margin: '4px 0 0', fontSize: 13, color: colors.textMuted }}
        >
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          style={{ margin: '4px 0 0', fontSize: 13, color: colors.danger }}
        >
          {error}
        </p>
      )}
    </div>
  );
}

// 16px text stops mobile browsers from zooming in on focus.
export const inputStyle: CSSProperties = {
  display: 'block',
  width: '100%',
  minHeight: 40,
  padding: '8px 12px',
  borderRadius: radius.sm,
  border: `1px solid ${colors.inputBorder}`,
  background: colors.surface,
  color: colors.text,
  fontSize: font.body,
  fontFamily: font.family,
};

export function Notice({
  tone = 'info',
  children,
}: {
  tone?: Tone;
  children: ReactNode;
}) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      style={{
        padding: space.md,
        borderRadius: radius.sm,
        marginBottom: space.md,
        ...tones[tone],
      }}
    >
      {children}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div
      style={{
        textAlign: 'center',
        padding: `${space.xl}px ${space.md}px`,
        color: colors.textMuted,
      }}
    >
      <p style={{ margin: 0, fontSize: 18, fontWeight: 600, color: colors.text }}>
        {title}
      </p>
      {description && (
        <p style={{ margin: `${space.xs}px 0 0` }}>{description}</p>
      )}
      {action && <div style={{ marginTop: space.md }}>{action}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
}: {
  label: string;
  value: number | string;
}) {
  return (
    <Card style={{ padding: space.md }}>
      <p style={{ margin: 0, fontSize: 14, color: colors.textMuted }}>{label}</p>
      <p
        style={{
          margin: `${space.xs}px 0 0`,
          fontSize: 28,
          fontWeight: 700,
          color: colors.text,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {value}
      </p>
    </Card>
  );
}

// Table styles for <table>, <th> and <td>.
export const tableStyles = {
  table: {
    width: '100%',
    borderCollapse: 'separate',
    borderSpacing: 0,
    fontSize: 15,
  } as CSSProperties,
  th: {
    textAlign: 'left',
    padding: '12px 16px',
    fontSize: 13,
    fontWeight: 600,
    color: colors.textMuted,
    background: colors.background,
    borderBottom: `1px solid ${colors.border}`,
  } as CSSProperties,
  td: {
    padding: '12px 16px',
    borderBottom: `1px solid ${colors.border}`,
    verticalAlign: 'middle',
    color: colors.text,
  } as CSSProperties,
};