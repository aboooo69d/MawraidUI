import { useState } from 'react'
import { BackBtn, BrandLogo, Icons, TextInput, ThemeToggle } from '../../../shared/components/ui'

export function RegistrationLayout({ go, title, description, account = 'consumer', children }) {
  const consumer = account === 'consumer'
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto w-full max-w-xl">
        <header className="mb-5 flex items-center justify-between gap-2">
          <button type="button" className="min-h-11 rounded-lg" aria-label="موارد — الرئيسية" onClick={() => go('home')}>
            <BrandLogo size="sm" />
          </button>
          <div className="flex shrink-0 items-center gap-1.5">
            <ThemeToggle />
            <BackBtn onClick={() => go('home')} label="الرئيسية" />
          </div>
        </header>

        <main className="mw-auth-card rounded-3xl border border-slate-200 bg-canvas shadow-card fade-in">
          <div className="mb-6 text-right">
            <h1 className="mw-h1 text-slate-900">{title}</h1>
            <p className="mt-2 text-sm text-slate-600">{description}</p>
          </div>
          {children}
          <footer className="mt-6 border-t border-slate-200 pt-4 text-center text-sm text-slate-600">
            <p>
              لديك حساب؟{' '}
              <button type="button" onClick={() => go('login')} className="inline-flex min-h-11 items-center rounded-lg px-1 font-bold text-mawarid-700 hover:underline">
                تسجيل الدخول
              </button>
            </p>
            <button type="button" onClick={() => go(consumer ? 'register-provider' : 'register-consumer')} className="min-h-11 rounded-lg px-2 text-sm text-slate-600 hover:underline">
              {consumer ? 'أقدّم الخدمة — إنشاء حساب مقدم خدمة' : 'أبحث عن خدمة — إنشاء حساب مستفيد'}
            </button>
          </footer>
        </main>
      </div>
    </div>
  )
}

export function RegistrationProgress({ steps, current }) {
  return (
    <ol aria-label="خطوات إنشاء الحساب" className="mw-registration-progress mb-6" style={{ '--registration-steps': steps.length }}>
      {steps.map((label, index) => (
        <li key={label} aria-current={index === current ? 'step' : undefined} data-complete={index < current || undefined}>
          <span className="mw-registration-step-number" aria-hidden="true">
            {index < current ? <Icons.Check className="h-4 w-4" /> : index + 1}
          </span>
          <span>{label}</span>
          <span className="sr-only">{index < current ? '، مكتملة' : `، الخطوة ${index + 1} من ${steps.length}`}</span>
        </li>
      ))}
    </ol>
  )
}

export function FieldMessage({ id, error, children }) {
  return (
    <p id={id} role={error ? 'alert' : undefined} className={`mt-1.5 text-sm leading-relaxed ${error ? 'text-rose-700' : 'text-slate-500'}`}>
      {error || children}
    </p>
  )
}

export function PasswordField({ id, value, onChange, error, hintId, autoComplete = 'new-password' }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <TextInput
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        required
        minLength={8}
        error={error}
        aria-describedby={hintId}
        className="pl-12"
      />
      <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'} aria-pressed={visible} aria-controls={id} className="absolute left-0 top-0 grid min-h-12 min-w-12 place-items-center rounded-xl text-slate-500 hover:text-mawarid-700">
        {visible ? <Icons.EyeOff className="h-5 w-5" aria-hidden="true" /> : <Icons.Eye className="h-5 w-5" aria-hidden="true" />}
      </button>
    </div>
  )
}

export function VerificationNotice({ id = 'verification', token, error }) {
  return (
    <p id={id} tabIndex={-1} role={error ? 'alert' : 'status'} className={`rounded-lg text-center text-sm ${error ? 'text-rose-700' : 'text-slate-500'}`}>
      {error || (token ? 'اكتمل التحقق الأمني. يمكنك المتابعة.' : 'أكمل التحقق الأمني أدناه لتفعيل زر المتابعة.')}
    </p>
  )
}
