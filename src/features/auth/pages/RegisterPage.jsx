import { useEffect, useRef, useState } from 'react'
import { authApi } from '../../../services/api'
import { PHONE_RE } from '../../../shared/constants/regex'
import { Icons, ErrorBanner, Label, PhoneInput, TextInput, PrimaryBtn, SecondaryBtn } from '../../../shared/components/ui'
import TurnstileWidget from '../components/TurnstileWidget'
import { FieldMessage, PasswordField, RegistrationLayout, RegistrationProgress, VerificationNotice } from '../components/RegistrationUI'
import { useFormFeedback } from '../hooks/useFormFeedback'

export { default as RegisterProvider } from './RegisterProviderPage'

const STEPS = ['الحساب', 'الهوية', 'الاستفادة']
const TITLES = ['بيانات الدخول', 'إثبات الهوية', 'صفة الاستفادة']

function CategoryCard({ id, selected, onToggle, icon: Icon, title, description, children }) {
  return (
    <div className={'rounded-xl border p-3 sm:p-4 ' + (selected ? 'border-mawarid-600 bg-mawarid-50/40' : 'border-slate-200 bg-canvas')}>
      <button type="button" aria-pressed={selected} aria-expanded={selected} aria-controls={id} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg text-right" onClick={onToggle}>
        <span className="flex min-w-0 items-center gap-3">
          <Icon className="h-5 w-5 shrink-0 text-mawarid-700" aria-hidden="true" />
          <span>
            <span className="block text-sm font-bold text-slate-900">{title}</span>
            <span className="block text-sm text-slate-500">{description}</span>
          </span>
        </span>
        <span aria-hidden="true" className={'grid h-5 w-5 shrink-0 place-items-center rounded-md border ' + (selected ? 'border-mawarid-700 bg-mawarid-700 text-on-accent' : 'border-slate-300')}>
          {selected && <Icons.Check className="h-3.5 w-3.5" />}
        </span>
      </button>
      <div id={id} hidden={!selected} className="mt-3 space-y-3 border-t border-slate-200 pt-3">
        {selected && children}
      </div>
    </div>
  )
}

export function RegisterConsumer({ go }) {
  const [step, setStep] = useState(0)
  const [form, setForm] = useState({ phone: '', pass: '', name: '', idNumber: '', familyCount: '', vehicleNumber: '', vehicleType: '', bizName: '' })
  const [file, setFile] = useState(null)
  const [isHome, setIsHome] = useState(true)
  const [isDriver, setIsDriver] = useState(false)
  const [isBiz, setIsBiz] = useState(false)
  const [err, setErr] = useState(null)
  const [loading, setLoading] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState(null)
  const { errors, clearError, reportErrors, clearErrors } = useFormFeedback()
  const fileRef = useRef(null)
  const turnstileRef = useRef(null)
  const headingRef = useRef(null)
  const errorRef = useRef(null)
  const focusHeading = useRef(false)
  const submitting = useRef(false)

  useEffect(() => {
    if (focusHeading.current) {
      headingRef.current?.focus()
      headingRef.current?.scrollIntoView?.({ block: 'start' })
      focusHeading.current = false
    }
  }, [step])

  useEffect(() => {
    if (err) errorRef.current?.focus()
  }, [err])

  function update(key, id = key) {
    return (value) => {
      setForm((current) => ({ ...current, [key]: value }))
      clearError(id)
    }
  }

  function changeStep(next) {
    setErr(null)
    clearErrors()
    setTurnstileToken(null)
    focusHeading.current = true
    setStep(next)
  }

  function onPickFile(event) {
    const picked = event.target.files?.[0]
    // Allow choosing the same file again after a rejected upload.
    event.target.value = ''
    if (!picked) return
    let message = ''
    if (!picked.size) message = 'الصورة فارغة. اختر صورة أخرى.'
    else if (picked.size > 5 * 1024 * 1024) message = 'حجم الصورة أكبر من 5 ميجابايت. اختر صورة أصغر.'
    else if (!['image/jpeg', 'image/png', 'image/webp'].includes(picked.type)) message = 'اختر صورة بصيغة JPG أو PNG أو WEBP.'
    if (message) {
      reportErrors({ ...errors, idUpload: message + (file ? ' الصورة السابقة ما زالت مختارة.' : '') })
      return
    }
    setFile(picked)
    clearError('idUpload')
  }

  function validate(index) {
    const next = {}
    if (index === 0) {
      if (!PHONE_RE.test(form.phone)) next.phone = 'أدخل رقم جوال يمني صحيحًا من 9 أرقام، مثل 770000000.'
      if (form.pass.length < 8) next.pass = 'اكتب كلمة مرور من 8 أحرف على الأقل.'
    }
    if (index === 1) {
      if (form.name.trim().length < 10) next.fullname = 'اكتب اسمك الكامل كما في الهوية، 10 أحرف على الأقل.'
      if (form.idNumber.trim().length < 9) next.idNum = 'أدخل رقم البطاقة كاملًا، 9 خانات على الأقل.'
      if (!file) next.idUpload = 'أرفق صورة البطاقة الشخصية أو العائلية للمتابعة.'
    }
    if (index === 2) {
      if (!isHome && !isDriver && !isBiz) next['beneficiary-options'] = 'اختر صفة استفادة واحدة على الأقل.'
      if (isHome && (!Number.isInteger(Number(form.familyCount)) || Number(form.familyCount) < 1 || Number(form.familyCount) > 50)) next.familyCount = 'أدخل عددًا صحيحًا من 1 إلى 50 فردًا.'
      if (isDriver && form.vehicleNumber.trim().length < 2) next.vNum = 'أدخل رقم لوحة المركبة.'
      if (isDriver && form.vehicleType.trim().length < 2) next.vType = 'أدخل نوع المركبة.'
      if (isBiz && form.bizName.trim().length < 2) next.bizName = 'أدخل اسم النشاط التجاري.'
    }
    return next
  }

  async function submit(event) {
    event.preventDefault()
    if (submitting.current) return
    setErr(null)
    if (step < 2) {
      if (reportErrors(validate(step))) changeStep(step + 1)
      return
    }

    // Recheck every step before submitting the original multipart contract.
    for (let index = 0; index < STEPS.length; index += 1) {
      const next = validate(index)
      if (Object.keys(next).length) {
        focusHeading.current = false
        setStep(index)
        reportErrors(next)
        return
      }
    }
    if (!reportErrors(turnstileToken ? {} : { verification: 'أكمل التحقق الأمني قبل إنشاء الحساب.' })) return

    const fd = new FormData()
    fd.append('phone', form.phone)
    fd.append('password', form.pass)
    fd.append('name', form.name.trim())
    fd.append('id_number', form.idNumber.trim())
    fd.append('id_image', file)
    fd.append('is_driver', isDriver)
    fd.append('is_home', isHome)
    fd.append('is_business', isBiz)
    if (isHome) fd.append('family_count', form.familyCount)
    if (isDriver) {
      fd.append('vehicle_number', form.vehicleNumber.trim())
      fd.append('vehicle_type', form.vehicleType.trim())
    }
    if (isBiz) fd.append('business_name', form.bizName.trim())

    submitting.current = true
    setLoading(true)
    try {
      await authApi.registerConsumer(fd, turnstileToken)
      go('otp', { phone: form.phone })
    } catch (error) {
      setErr(error)
      setTurnstileToken(null)
      turnstileRef.current?.reset()
    } finally {
      submitting.current = false
      setLoading(false)
    }
  }

  return (
    <RegistrationLayout go={go} title="إنشاء حساب مستفيد" description="لطلب الخدمات لك أو لأسرتك. أكمل بياناتك في 3 خطوات، ثم أكّد رقم جوالك.">
      <RegistrationProgress steps={STEPS} current={step} />
      <h2 ref={headingRef} tabIndex={-1} className="mb-1 rounded-lg text-lg font-bold text-slate-900">{TITLES[step]}</h2>
      <p className="mb-5 text-sm text-slate-500">الحقول المعلّمة بـ * مطلوبة.</p>
      <div ref={errorRef} tabIndex={-1} className="rounded-xl"><ErrorBanner err={err} /></div>

      <form onSubmit={submit} noValidate>
        <fieldset disabled={loading} className="min-w-0 space-y-5">
          {step === 0 && <>
            <div>
              <Label req htmlFor="phone">رقم الجوال</Label>
              <PhoneInput id="phone" value={form.phone} onChange={update('phone')} error={errors.phone} required autoComplete="tel-national" aria-describedby="phone-help" />
              <FieldMessage id="phone-help" error={errors.phone}>رقمك اليمني من 9 أرقام، دون رمز الدولة. سنرسل إليه رمز التحقق.</FieldMessage>
            </div>
            <div>
              <Label req htmlFor="pass">كلمة المرور</Label>
              <PasswordField id="pass" value={form.pass} onChange={update('pass')} error={errors.pass} hintId="pass-help" />
              <FieldMessage id="pass-help" error={errors.pass}>8 أحرف على الأقل. يمكنك إظهارها للتأكد منها.</FieldMessage>
            </div>
            <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">في الخطوة التالية ستحتاج بيانات الهوية وصورة البطاقة الشخصية أو العائلية.</p>
          </>}

          {step === 1 && <>
            <div>
              <Label req htmlFor="fullname">الاسم الكامل</Label>
              <TextInput id="fullname" value={form.name} onChange={update('name', 'fullname')} error={errors.fullname} required autoComplete="name" aria-describedby="fullname-help" />
              <FieldMessage id="fullname-help" error={errors.fullname}>اكتب الاسم الرباعي كما يظهر في الهوية.</FieldMessage>
            </div>
            <div>
              <Label req htmlFor="idNum">رقم البطاقة الشخصية أو العائلية</Label>
              <TextInput id="idNum" value={form.idNumber} onChange={update('idNumber', 'idNum')} error={errors.idNum} required inputMode="numeric" dir="ltr" aria-describedby="idNum-help" />
              <FieldMessage id="idNum-help" error={errors.idNum}>رقم البطاقة كاملًا، 9 خانات على الأقل.</FieldMessage>
            </div>
            <div>
              <Label req htmlFor="idImage">صورة الهوية</Label>
              <input ref={fileRef} id="idImage" type="file" accept="image/jpeg,image/png,image/webp" onChange={onPickFile} className="sr-only" tabIndex={-1} aria-describedby="idImage-help" aria-invalid={errors.idUpload ? true : undefined} />
              <button id="idUpload" type="button" onClick={() => fileRef.current?.click()} aria-describedby="idImage-help" aria-invalid={errors.idUpload ? true : undefined} className={'flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-3 text-sm font-bold ' + (errors.idUpload ? 'border-rose-700 text-rose-700' : 'border-slate-300 bg-slate-50 text-mawarid-700')}>
                <Icons.Upload className="h-5 w-5 shrink-0" aria-hidden="true" />
                {file ? 'تغيير صورة الهوية' : 'اختيار صورة الهوية'}
              </button>
              {file && <p className="mt-2 break-all text-sm text-slate-700" role="status">الصورة المختارة: <bdi>{file.name}</bdi></p>}
              <FieldMessage id="idImage-help" error={errors.idUpload}>صورة واضحة للتحقق من الهوية ومنع تكرار التسجيل. JPG أو PNG أو WEBP، حتى 5 ميجابايت.</FieldMessage>
            </div>
          </>}

          {step === 2 && <>
            <div id="beneficiary-options" tabIndex={-1} role="group" aria-labelledby="beneficiary-label" aria-describedby="beneficiary-help" className="rounded-xl">
              <p id="beneficiary-label" className="text-sm font-bold text-slate-700">اختر ما ينطبق عليك</p>
              <FieldMessage id="beneficiary-help" error={errors['beneficiary-options']}>يمكنك اختيار أكثر من صفة. أظهرنا لك حقول الصفات المختارة فقط.</FieldMessage>
              <div className="mt-3 space-y-3">
                <CategoryCard id="home-details" title="أسرة" description="للاستفادة من الخدمات المنزلية" icon={Icons.Home} selected={isHome} onToggle={() => { setIsHome(!isHome); clearError('beneficiary-options'); clearError('familyCount') }}>
                  <Label req htmlFor="familyCount">عدد أفراد الأسرة المقيمين في تعز</Label>
                  <TextInput id="familyCount" type="number" inputMode="numeric" value={form.familyCount} onChange={update('familyCount')} error={errors.familyCount} required min="1" max="50" step="1" placeholder="مثال: 5" aria-describedby="familyCount-help" />
                  <FieldMessage id="familyCount-help" error={errors.familyCount}>من 1 إلى 50 فردًا.</FieldMessage>
                </CategoryCard>
                <CategoryCard id="driver-details" title="سائق" description="لمركبات النقل والأجرة" icon={Icons.Driver} selected={isDriver} onToggle={() => { setIsDriver(!isDriver); clearError('beneficiary-options'); clearError('vNum'); clearError('vType') }}>
                  <div>
                    <Label req htmlFor="vNum">رقم لوحة المركبة</Label>
                    <TextInput id="vNum" value={form.vehicleNumber} onChange={update('vehicleNumber', 'vNum')} error={errors.vNum} required placeholder="مثال: 12345 / تعز" aria-describedby={errors.vNum ? 'vNum-help' : undefined} />
                    {errors.vNum && <FieldMessage id="vNum-help" error={errors.vNum} />}
                  </div>
                  <div>
                    <Label req htmlFor="vType">نوع المركبة</Label>
                    <TextInput id="vType" value={form.vehicleType} onChange={update('vehicleType', 'vType')} error={errors.vType} required placeholder="مثال: باص أو تاكسي" aria-describedby={errors.vType ? 'vType-help' : undefined} />
                    {errors.vType && <FieldMessage id="vType-help" error={errors.vType} />}
                  </div>
                </CategoryCard>
                <CategoryCard id="business-details" title="نشاط تجاري" description="للمحال والمنشآت" icon={Icons.Business} selected={isBiz} onToggle={() => { setIsBiz(!isBiz); clearError('beneficiary-options'); clearError('bizName') }}>
                  <Label req htmlFor="bizName">اسم النشاط التجاري</Label>
                  <TextInput id="bizName" value={form.bizName} onChange={update('bizName')} error={errors.bizName} required placeholder="مثال: مخبز النصر" aria-describedby={errors.bizName ? 'bizName-help' : undefined} />
                  {errors.bizName && <FieldMessage id="bizName-help" error={errors.bizName} />}
                </CategoryCard>
              </div>
            </div>
            <div className="space-y-3 border-t border-slate-200 pt-5">
              <p className="text-sm text-slate-600">بعد إنشاء الحساب سنرسل رمز التحقق إلى <bdi dir="ltr" className="font-bold">+967 {form.phone}</bdi>.</p>
              <VerificationNotice token={turnstileToken} error={errors.verification} />
              <TurnstileWidget ref={turnstileRef} action="register_consumer" size="compact" onVerify={(token) => { setTurnstileToken(token); clearError('verification') }} onExpire={() => setTurnstileToken(null)} onError={() => setTurnstileToken(null)} />
            </div>
          </>}
          <div className="space-y-2 pt-1">
            <PrimaryBtn type="submit" loading={loading} disabled={step === 2 && !turnstileToken} className="mt-0">
              {step === 0 ? 'التالي: بيانات الهوية' : step === 1 ? 'التالي: صفة الاستفادة' : 'إنشاء الحساب'}
            </PrimaryBtn>
            {step > 0 && <SecondaryBtn onClick={() => changeStep(step - 1)} disabled={loading} className="w-full">السابق</SecondaryBtn>}
          </div>
        </fieldset>
      </form>
    </RegistrationLayout>
  )
}
