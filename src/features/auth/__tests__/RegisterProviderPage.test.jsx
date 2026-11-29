// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import RegisterProvider from '../pages/RegisterProviderPage'
import { authApi } from '../../../services/api'

const { resetChallenge } = vi.hoisted(() => ({ resetChallenge: vi.fn() }))

vi.mock('../../../services/api', async (importOriginal) => ({
  ...await importOriginal(),
  authApi: {
    getProviderTypes: vi.fn(),
    registerProvider: vi.fn(),
  },
}))

vi.mock('../components/TurnstileWidget', async () => {
  const { forwardRef, useImperativeHandle } = await import('react')
  return {
    default: forwardRef(function Challenge({ onVerify }, ref) {
      useImperativeHandle(ref, () => ({ reset: resetChallenge }), [])
      return <button type="button" onClick={() => onVerify('provider-test-token')}>تحقق تجريبي</button>
    }),
  }
})

beforeEach(() => {
  vi.clearAllMocks()
  authApi.getProviderTypes.mockResolvedValue([{ id: 2, name: 'وكالة غاز' }])
  authApi.registerProvider.mockResolvedValue({})
})

function enterAccount() {
  fireEvent.change(screen.getByLabelText('رقم الجوال', { exact: false }), { target: { value: '770000000' } })
  fireEvent.change(screen.getByLabelText('كلمة المرور', { exact: false, selector: 'input' }), { target: { value: 'provider-pass' } })
  fireEvent.click(screen.getByRole('button', { name: 'التالي: بيانات النشاط' }))
}

async function enterBusiness() {
  await screen.findByRole('option', { name: 'وكالة غاز' })
  fireEvent.change(screen.getByLabelText('نوع الخدمة', { exact: false }), { target: { value: '2' } })
  fireEvent.change(screen.getByLabelText('اسم النشاط أو المحطة', { exact: false }), { target: { value: '  وكالة الأمل لتوزيع الغاز  ' } })
  fireEvent.change(screen.getByLabelText('وصف النشاط والحي (اختياري)'), { target: { value: '  تعز، المسبح  ' } })
  fireEvent.click(screen.getByRole('button', { name: 'تحقق تجريبي' }))
}

describe('Provider registration journey', () => {
  it('shows field-specific feedback and keeps account details when going back', async () => {
    render(<RegisterProvider go={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'التالي: بيانات النشاط' }))
    const phone = screen.getByLabelText('رقم الجوال', { exact: false })
    expect(screen.getByText('أدخل رقم جوال يمني صحيحاً من 9 أرقام، بدون رمز الدولة.')).toBeTruthy()
    expect(phone.getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(phone)
    expect(authApi.registerProvider).not.toHaveBeenCalled()

    enterAccount()
    expect(screen.getByRole('heading', { name: 'بيانات النشاط' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'السابق' }))
    expect(screen.getByLabelText('رقم الجوال', { exact: false }).value).toBe('770000000')
    const password = screen.getByLabelText('كلمة المرور', { exact: false, selector: 'input' })
    expect(password.value).toBe('provider-pass')
    fireEvent.click(screen.getByRole('button', { name: 'إظهار كلمة المرور' }))
    expect(password.type).toBe('text')
    expect(screen.getByLabelText('رقم الجوال', { exact: false }).hasAttribute('aria-invalid')).toBe(false)
  })

  it('submits the existing provider API payload and continues to phone verification', async () => {
    const go = vi.fn()
    render(<RegisterProvider go={go} />)
    enterAccount()
    expect(screen.getByRole('button', { name: 'إنشاء حساب مقدم خدمة' }).disabled).toBe(true)
    await enterBusiness()
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء حساب مقدم خدمة' }))

    await waitFor(() => expect(go).toHaveBeenCalledWith('otp', { phone: '770000000' }))
    expect(authApi.registerProvider).toHaveBeenCalledExactlyOnceWith({
      phone: '770000000',
      password: 'provider-pass',
      name: 'وكالة الأمل لتوزيع الغاز',
      description: 'تعز، المسبح',
      start_at: '2026-01-01T08:00:00Z',
      end_at: '2026-01-01T18:00:00Z',
      provider_type_id: 2,
    }, 'provider-test-token')
  })

  it('keeps invalid business hours on the details step and focuses the closing time', async () => {
    render(<RegisterProvider go={vi.fn()} />)
    enterAccount()
    await enterBusiness()
    fireEvent.change(screen.getByLabelText('وقت الإغلاق', { exact: false }), { target: { value: '07:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء حساب مقدم خدمة' }))
    expect(screen.getByText('اختر وقت إغلاق بعد وقت بدء العمل.')).toBeTruthy()
    const closingTime = screen.getByLabelText('وقت الإغلاق', { exact: false })
    expect(closingTime.getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(closingTime)
    expect(authApi.registerProvider).not.toHaveBeenCalled()
    expect(screen.getByLabelText('اسم النشاط أو المحطة', { exact: false }).hasAttribute('aria-invalid')).toBe(false)
  })

  it('refreshes unavailable provider types after a server rejection and retains the form for retry', async () => {
    authApi.registerProvider.mockRejectedValueOnce({ code: 1003 })
    authApi.getProviderTypes
      .mockResolvedValueOnce([{ id: 2, name: 'وكالة غاز' }])
      .mockResolvedValueOnce([{ id: 4, name: 'موزع غاز' }])
    const go = vi.fn()
    render(<RegisterProvider go={go} />)
    enterAccount()
    await enterBusiness()
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء حساب مقدم خدمة' }))

    await screen.findByText('نوع مزود الخدمة غير متاح — يرجى تحديث القائمة والاختيار مجدداً')
    await screen.findByRole('option', { name: 'موزع غاز' })
    expect(authApi.getProviderTypes).toHaveBeenCalledTimes(2)
    expect(screen.getByLabelText('نوع الخدمة', { exact: false }).value).toBe('')
    expect(screen.getByLabelText('اسم النشاط أو المحطة', { exact: false }).value).toBe('  وكالة الأمل لتوزيع الغاز  ')
    expect(screen.getByRole('button', { name: 'إنشاء حساب مقدم خدمة' }).disabled).toBe(true)
    expect(resetChallenge).toHaveBeenCalledTimes(1)
    expect(go).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('نوع الخدمة', { exact: false }), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'تحقق تجريبي' }))
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء حساب مقدم خدمة' }))
    await waitFor(() => expect(go).toHaveBeenCalledWith('otp', { phone: '770000000' }))
    expect(authApi.registerProvider.mock.calls[1][0].provider_type_id).toBe(4)
  })
})
