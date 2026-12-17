import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

const VARIANT_STYLES: Record<Variant, string> = {
  primary: 'bg-primary text-white hover:bg-primary-dark shadow',
  secondary: 'bg-primary-soft text-primary hover:bg-indigo-100',
  ghost: 'text-slate-600 hover:bg-slate-100',
  danger: 'bg-danger text-white hover:bg-red-700 shadow',
  success: 'bg-success text-white hover:bg-green-700 shadow',
};

export function Button({ variant = 'primary', className = '', type, ...props }: ButtonProps) {
  const base =
    'inline-flex select-none items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-bold transition active:scale-95 disabled:pointer-events-none disabled:opacity-50';
  return <button type={type ?? 'button'} className={`${base} ${VARIANT_STYLES[variant]} ${className}`} {...props} />;
}
