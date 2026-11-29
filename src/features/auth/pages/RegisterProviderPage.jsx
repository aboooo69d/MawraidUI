import { useCallback, useEffect, useRef, useState } from 'react'
import { authApi } from '../../../services/api'
import { PHONE_RE } from '../../../shared/constants/regex'
import { ErrorBanner, InfoBanner, Label, PhoneInput, TextInput, PrimaryBtn, SecondaryBtn } from '../../../shared/components/ui'
import TurnstileWidget from '../components/TurnstileWidget'
import { FieldMessage, PasswordField, RegistrationLayout, RegistrationProgress, VerificationNotice } from '../components/RegistrationUI'
import { useFormFeedback } from '../hooks/useFormFeedback'

const STEPS = ['الحساب', 'بيانات النشاط']

export default function RegisterProvider({ go }) {
  const [step, setStep] = useState(0)
  const [phone, setPhone] = useState('')
  const [pass, setPass] = useState('')
  const [name, setName] = useState('')
  const [providerTypeId, setProviderTypeId] = useState('')
  const [providerTypes, setProviderTypes] = useState({ status: 'loading', list: [], err: null })
  const [desc, setDesc] = useState('')
  const [startAt, setStartAt] = useState('08:00')
  const [endAt, setEndAt] = useState('18:00')
  const [err, setErr] = useState(null)
  const [loading, setLoading] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState(null)
  const { errors, clearError, reportErrors, clearErrors } = useFormFeedback()
  const turnstileRef = useRef(null)
  const typesSeq = useRef(0)
  const mountedRef = useRef(true)
  const stepHeadingRef = useRef(null)
  const previousStep = useRef(step)
  const errorRef = useRef(null)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (previousStep.current === step) return
    previousStep.current = step
    if (Object.keys(errors).length === 0) {
      stepHeadingRef.current?.focus({ preventScroll: true })
      stepHeadingRef.current?.scrollIntoView?.({ block: 'start' })
    }
  }, [step, errors])

  useEffect(() => {
    if (err) errorRef.current?.focus()
  }, [err])

  const loadProviderTypes = useCallback(async () => {
    const seq = ++typesSeq.current
    setProviderTypes({ status: 'loading', list: [], err: null })
    try {
      const list = await authApi.getProviderTypes()
      if (!mountedRef.current || seq !== typesSeq.current) return
      setProviderTypes({ status: 'ready', list: Array.isArray(list) ? list : [], err: null })
    } catch (e) {
      if (!mountedRef.current || seq !== typesSeq.current) return
      setProviderTypes({ status: 'error', list: [], err: e })
    }
  }, [])

  useEffect(() => {
    loadProviderTypes()
  }, [loadProviderTypes])

  function updateField(id, setter) {
    return (value) => {
      setter(value)
      clearError(id)
    }
  }

  function accountErrors() {
    const next = {}
    if (!PHONE_RE.test(phone)) next.pPhone = 'أدخل رقم جوال يمني صحيحاً من 9 أرقام، بدون رمز الدولة.'
    if (pass.length < 8) next.pPass = 'استخدم كلمة مرور من 8 أحرف على الأقل.'
    return next
  }

  function businessErrors() {
    const next = {}
    if (!providerTypeId || Number(providerTypeId) <= 0) next.providerType = 'اختر نوع الخدمة التي تقدّمها.'
    const trimmedName = name.trim()
    if (trimmedName.length < 10 || trimmedName.length > 50) next.bizTitle = 'أدخل اسم النشاط أو المحطة من 10 إلى 50 حرفاً.'
    if (!startAt) next.startAt = 'حدّد وقت بدء العمل.'
    if (!endAt) next.endAt = 'حدّد وقت الإغلاق.'
    else if (startAt && endAt <= startAt) next.endAt = 'اختر وقت إغلاق بعد وقت بدء العمل.'
    if (!turnstileToken) next.providerVerification = 'أكمل التحقق الأمني قبل إنشاء الحساب.'
    return next
  }

  function back() {
    if (loading) return
    clearErrors()
    setErr(null)
    setTurnstileToken(null)
    setStep(0)
  }

  async function submit(e) {
    e.preventDefault()
    if (loading) return
    setErr(null)

    const firstStepErrors = accountErrors()
    if (Object.keys(firstStepErrors).length) {
      setStep(0)
      reportErrors(firstStepErrors)
      return
    }
    if (step === 0) {
      clearErrors()
      setStep(1)
      return
    }
    if (!reportErrors(businessErrors())) return

    setLoading(true)
    try {
      await authApi.registerProvider({
        phone,
        password: pass,
        name: name.trim(),
        description: desc.trim(),
        start_at: `2026-01-01T${startAt}:00Z`,
        end_at: `2026-01-01T${endAt}:00Z`,
        provider_type_id: Number(providerTypeId),
      }, turnstileToken)
      go('otp', { phone })
    } catch (e) {
      setErr(e)
      if (e?.code === 1003) {
        setProviderTypeId('')
        loadProviderTypes()
      }
      setTurnstileToken(null)
      turnstileRef.current?.reset()
    } finally {
      setLoading(false)
    }
  }

  return (
    <RegistrationLayout
      go={go}
      account="provider"
      title="إنشاء حساب مقدم خدمة"
      description="لإدارة مخزونك واستقبال طلبات المستفيدين في تعز."
    >
      <RegistrationProgress steps={STEPS} current={step} />

      {err && <div ref={errorRef} tabIndex={-1}><ErrorBanner err={err} /></div>}

      <form onSubmit={submit} noValidate className="space-y-5 text-right">
        <div>
          <h2 ref={stepHeadingRef} tabIndex={-1} className="text-lg font-bold text-slate-900 scroll-mt-6">
            {step === 0 ? 'بيانات الدخول' : 'بيانات النشاط'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {step === 0 ? 'أدخل رقم جوالك واختر كلمة مرور. الحقول المعلّمة بـ * مطلوبة.' : 'أكمل بيانات مركزك، ثم سنرسل رمزاً لتأكيد رقم جوالك.'}
          </p>
        </div>

        {step === 0 ? (
          <>
            <div>
              <Label req htmlFor="pPhone">رقم الجوال</Label>
              <PhoneInput id="pPhone" value={phone} onChange={updateField('pPhone', setPhone)} error={errors.pPhone} autoComplete="tel-national" required aria-describedby="pPhone-help" />
              <FieldMessage id="pPhone-help" error={errors.pPhone}>9 أرقام بدون +967، مثل 770000000.</FieldMessage>
            </div>
            <div>
              <Label req htmlFor="pPass">كلمة المرور</Label>
              <PasswordField id="pPass" value={pass} onChange={updateField('pPass', setPass)} error={errors.pPass} hintId="pPass-help" />
              <FieldMessage id="pPass-help" error={errors.pPass}>8 أحرف على الأقل.</FieldMessage>
            </div>
            <PrimaryBtn type="submit" className="mt-0">التالي: بيانات النشاط</PrimaryBtn>
          </>
        ) : (
          <>
            <fieldset disabled={loading} className="min-w-0 space-y-5">
              <legend className="sr-only">تفاصيل مقدم الخدمة</legend>
              <div>
                <Label req htmlFor="providerType">نوع الخدمة</Label>
                <select
                  id="providerType"
                  value={providerTypeId}
                  onChange={(e) => updateField('providerType', setProviderTypeId)(e.target.value)}
                  disabled={providerTypes.status !== 'ready'}
                  required
                  aria-invalid={!!errors.providerType || undefined}
                  aria-describedby={errors.providerType ? 'providerType-help' : undefined}
                  className="mw-input disabled:opacity-60"
                >
                  <option value="">{providerTypes.status === 'loading' ? 'جارٍ تحميل أنواع الخدمات…' : 'اختر نوع الخدمة'}</option>
                  {providerTypes.list.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
                </select>
                <FieldMessage id="providerType-help" error={errors.providerType} />

                {providerTypes.status === 'error' && (
                  <div className="mt-3">
                    <ErrorBanner err={providerTypes.err} />
                    <SecondaryBtn onClick={loadProviderTypes} className="w-full">إعادة تحميل أنواع الخدمات</SecondaryBtn>
                  </div>
                )}
                {providerTypes.status === 'ready' && providerTypes.list.length === 0 && (
                  <div className="mt-3">
                    <InfoBanner>لا توجد أنواع خدمات متاحة حالياً. أعد المحاولة لاحقاً.</InfoBanner>
                    <SecondaryBtn onClick={loadProviderTypes} className="w-full">إعادة المحاولة</SecondaryBtn>
                  </div>
                )}
              </div>

              <div>
                <Label req htmlFor="bizTitle">اسم النشاط أو المحطة</Label>
                <TextInput id="bizTitle" value={name} onChange={updateField('bizTitle', setName)} error={errors.bizTitle} placeholder="مثال: وكالة الأمل لتوزيع الغاز" autoComplete="organization" required minLength={10} maxLength={50} aria-describedby="bizTitle-help" />
                <FieldMessage id="bizTitle-help" error={errors.bizTitle}>من 10 إلى 50 حرفاً.</FieldMessage>
              </div>

              <div>
                <Label htmlFor="bizDesc">وصف النشاط والحي (اختياري)</Label>
                <textarea id="bizDesc" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="أضف موقع المركز وطبيعة الخدمة." rows={3} className="mw-input resize-y" />
              </div>

              <fieldset className="min-w-0">
                <legend className="mb-2 text-sm font-bold text-slate-700">ساعات العمل</legend>
                <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
                  <div className="min-w-0">
                    <Label req htmlFor="startAt">وقت البدء</Label>
                    <TextInput id="startAt" type="time" value={startAt} onChange={(value) => { setStartAt(value); clearError('startAt'); clearError('endAt') }} error={errors.startAt} required dir="ltr" aria-describedby={errors.startAt ? 'startAt-help' : undefined} />
                    <FieldMessage id="startAt-help" error={errors.startAt} />
                  </div>
                  <div className="min-w-0">
                    <Label req htmlFor="endAt">وقت الإغلاق</Label>
                    <TextInput id="endAt" type="time" value={endAt} onChange={updateField('endAt', setEndAt)} error={errors.endAt} required dir="ltr" aria-describedby={errors.endAt ? 'endAt-help' : undefined} />
                    <FieldMessage id="endAt-help" error={errors.endAt} />
                  </div>
                </div>
              </fieldset>
            </fieldset>

            <div className="space-y-3">
              <VerificationNotice id="providerVerification" token={turnstileToken} error={errors.providerVerification} />
              <TurnstileWidget
                ref={turnstileRef}
                action="register_provider"
                size="compact"
                onVerify={(token) => { setTurnstileToken(token); clearError('providerVerification') }}
                onExpire={() => setTurnstileToken(null)}
                onError={() => setTurnstileToken(null)}
              />
            </div>

            <div className="grid grid-cols-1 min-[360px]:grid-cols-[auto_1fr] items-center gap-3">
              <SecondaryBtn onClick={back} disabled={loading}>السابق</SecondaryBtn>
              <PrimaryBtn type="submit" loading={loading} disabled={!turnstileToken || loading} className="mt-0">إنشاء حساب مقدم خدمة</PrimaryBtn>
            </div>
          </>
        )}
      </form>
    </RegistrationLayout>
  )
}
