import { useRef, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useFormFeedback } from '../hooks/useFormFeedback'
import { PHONE_RE } from '../../../shared/constants/regex'
import { BrandLogo, ErrorBanner, Label, PhoneInput, PrimaryBtn, BackBtn, ThemeToggle } from '../../../shared/components/ui'
import { FieldMessage, PasswordField, VerificationNotice } from '../components/RegistrationUI'
import TurnstileWidget from '../components/TurnstileWidget'

export default function Login({ go, onSuccess, onBack, orderSignIn }) {
  const { login } = useAuth()
  const [phone, setPhone] = useState('')
  const [pass, setPass] = useState('')
  const [err, setErr] = useState(null)
  const [loading, setLoading] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState(null)
  const turnstileRef = useRef(null)
  const { errors, clearError, reportErrors } = useFormFeedback()

  async function submit(e) {
    if (e) e.preventDefault()
    if (loading) return
    setErr(null)
    const nextErrors = {}
    if (!PHONE_RE.test(phone)) nextErrors.phone = 'أدخل رقم جوال يمني صحيحًا من 9 أرقام.'
    if (pass.length < 8) nextErrors.password = 'أدخل كلمة مرور من 8 أحرف على الأقل.'
    if (!turnstileToken) nextErrors.verification = 'أكمل التحقق الأمني للمتابعة.'
    if (!reportErrors(nextErrors)) return
    setLoading(true)
    try {
      const account = await login(phone, pass, turnstileToken)
      if (onSuccess) onSuccess(account)
      else go('dashboard')
    } catch (e) {
      setErr(e)
      setTurnstileToken(null)
      turnstileRef.current?.reset()
      if (e.code === 1102) setTimeout(() => go('otp', { phone }), 900) // تحويل تلقائي للتحقق إذا كان الحساب غير موثق
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between p-4 sm:p-6 lg:p-8">
      {/* شريط علوي مع زر العودة للرئيسية */}
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between gap-2 pb-6">
        <button type="button" className="min-h-11 rounded-lg" aria-label="موارد — الرئيسية" onClick={() => go('home')}>
          <BrandLogo size="sm" />
        </button>
        <div className="flex shrink-0 items-center gap-1.5">
          <ThemeToggle />
          <BackBtn onClick={onBack || (() => go('home'))} label={onBack ? 'العودة إلى المخزون' : 'العودة للرئيسية'} />
        </div>
      </div>

      <main aria-labelledby="login-title" className="max-w-md w-full mx-auto bg-canvas rounded-3xl border border-slate-200/80 mw-auth-card shadow-card fade-in">
        <div className="mb-6 text-right">
          <h1 id="login-title" className="mw-h1 text-slate-900">تسجيل الدخول</h1>
          <p className="mt-2 text-sm text-slate-600">{orderSignIn
            ? 'سجّل الدخول بحساب مستفيد لمتابعة إنشاء طلبك.'
            : 'أدخل رقم جوالك وكلمة المرور للوصول إلى حسابك.'}</p>
        </div>

        <ErrorBanner err={err} />

        <form onSubmit={submit} noValidate className="space-y-5 text-right">
          <div>
            <Label req htmlFor="phone">رقم الجوال المسجل</Label>
            <PhoneInput
              value={phone}
              onChange={(value) => { setPhone(value); clearError('phone') }}
              error={!!errors.phone}
              id="phone"
              autoComplete="username"
              aria-describedby="login-phone-hint"
              required
            />
            <FieldMessage id="login-phone-hint" error={errors.phone}>
              9 أرقام بدون رمز الدولة، مثل 770000000.
            </FieldMessage>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <Label req htmlFor="password">كلمة المرور</Label>
              <button
                type="button"
                onClick={() => go('forgot')}
                className="min-h-11 text-xs font-bold text-mawarid-700 hover:text-mawarid-900 cursor-pointer"
              >
                نسيت كلمة المرور؟
              </button>
            </div>
            <PasswordField
              id="password"
              value={pass}
              onChange={(value) => { setPass(value); clearError('password') }}
              error={errors.password}
              hintId="login-password-hint"
              autoComplete="current-password"
            />
            <FieldMessage id="login-password-hint" error={errors.password}>
              كلمة المرور التي اخترتها عند إنشاء الحساب.
            </FieldMessage>
          </div>

          <VerificationNotice token={turnstileToken} error={errors.verification} />
          <TurnstileWidget
            ref={turnstileRef}
            action="login"
            size="compact"
            onVerify={(token) => { setTurnstileToken(token); clearError('verification') }}
            onExpire={() => setTurnstileToken(null)}
            onError={() => setTurnstileToken(null)}
          />

          <PrimaryBtn type="submit" loading={loading} disabled={!turnstileToken || loading}>
            تسجيل الدخول
          </PrimaryBtn>
        </form>

        <section aria-labelledby="new-account-title" className="mt-6 border-t border-slate-200 pt-5 text-center">
          <h2 id="new-account-title" className="text-sm font-bold text-slate-800">جديد في موارد؟</h2>
          <p className="mt-1 mb-3 text-sm text-slate-600">أنشئ حساب مستفيد لطلب الموارد الأساسية.</p>
          <button type="button" onClick={() => go('register-consumer')} className="mw-button mw-button-secondary w-full">
            إنشاء حساب مستفيد
          </button>
          <div className="mt-4">
            <p className="text-xs text-slate-500">تقدم خدمات التوزيع وتريد إدارة المخزون والطلبات؟</p>
            <button type="button" onClick={() => go('register-provider')} className="min-h-11 rounded-lg px-2 text-sm font-bold text-mawarid-700 hover:underline">
              إنشاء حساب مقدم خدمة
            </button>
          </div>
        </section>
      </main>

      <div className="text-center text-[11px] text-slate-400 py-4">
        موارد — مدينة تعز
      </div>
    </div>
  )
}
