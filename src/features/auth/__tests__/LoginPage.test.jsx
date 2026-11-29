// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Login from '../pages/LoginPage'

const { login, resetChallenge } = vi.hoisted(() => ({
  login: vi.fn(),
  resetChallenge: vi.fn(),
}))

vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ login }) }))
vi.mock('../components/TurnstileWidget', async () => {
  const { forwardRef, useImperativeHandle } = await import('react')
  return {
    default: forwardRef(function TestChallenge({ onVerify }, ref) {
      useImperativeHandle(ref, () => ({ reset: resetChallenge }))
      return <button type="button" onClick={() => onVerify('test-token')}>Verify test challenge</button>
    }),
  }
})

beforeEach(() => {
  vi.resetAllMocks()
})

afterEach(() => {
  vi.useRealTimers()
})

function fillCredentials({ phone = '770000000', password = 'test-password' } = {}) {
  fireEvent.change(screen.getByLabelText(/رقم الجوال المسجل/), { target: { value: phone } })
  fireEvent.change(screen.getByLabelText(/كلمة المرور/, { selector: 'input' }), { target: { value: password } })
  fireEvent.click(screen.getByRole('button', { name: 'Verify test challenge' }))
}

function submit() {
  fireEvent.click(screen.getByRole('button', { name: 'تسجيل الدخول', exact: true }))
}

describe('Clear login feedback and existing authentication flow', () => {
  it('puts password guidance beside the password, focuses it, and leaves a valid phone unmarked', () => {
    render(<Login go={vi.fn()} />)
    fillCredentials({ password: 'short' })
    submit()

    const phone = screen.getByLabelText(/رقم الجوال المسجل/)
    const password = screen.getByLabelText(/كلمة المرور/, { selector: 'input' })
    expect(screen.getByRole('alert').textContent).toBe('أدخل كلمة مرور من 8 أحرف على الأقل.')
    expect(password.getAttribute('aria-describedby')).toBe('login-password-hint')
    expect(password.getAttribute('aria-invalid')).toBe('true')
    expect(phone.hasAttribute('aria-invalid')).toBe(false)
    expect(document.activeElement).toBe(password)
    expect(login).not.toHaveBeenCalled()
  })

  it('identifies an invalid phone and clears its feedback when corrected', () => {
    render(<Login go={vi.fn()} />)
    fillCredentials({ phone: '720000000' })
    submit()

    const phone = screen.getByLabelText(/رقم الجوال المسجل/)
    expect(screen.getByRole('alert').textContent).toBe('أدخل رقم جوال يمني صحيحًا من 9 أرقام.')
    expect(document.activeElement).toBe(phone)
    expect(login).not.toHaveBeenCalled()

    fireEvent.change(phone, { target: { value: '770000000' } })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(phone.hasAttribute('aria-invalid')).toBe(false)
  })

  it('preserves server feedback and asks for a fresh challenge without marking either credential invalid', async () => {
    login.mockRejectedValue({ code: 1100 })
    render(<Login go={vi.fn()} />)
    fillCredentials()
    submit()

    expect((await screen.findByRole('alert')).textContent).toContain('رقم الجوال أو كلمة المرور غير صحيحة')
    expect(resetChallenge).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText(/رقم الجوال المسجل/).hasAttribute('aria-invalid')).toBe(false)
    expect(screen.getByLabelText(/كلمة المرور/, { selector: 'input' }).hasAttribute('aria-invalid')).toBe(false)
    expect(screen.getByRole('button', { name: 'تسجيل الدخول', exact: true }).disabled).toBe(true)
  })

  it('passes the authenticated account to the order continuation callback and preserves its return action', async () => {
    const account = { role_name: 'consumer', name: 'مستفيد' }
    login.mockResolvedValue(account)
    const go = vi.fn()
    const onSuccess = vi.fn()
    const onBack = vi.fn()
    render(<Login go={go} onSuccess={onSuccess} onBack={onBack} orderSignIn />)
    expect(screen.getByText('سجّل الدخول بحساب مستفيد لمتابعة إنشاء طلبك.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'العودة إلى المخزون' }))
    expect(onBack).toHaveBeenCalledTimes(1)

    fillCredentials()
    submit()
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(account))
    expect(login).toHaveBeenCalledWith('770000000', 'test-password', 'test-token')
    expect(go).not.toHaveBeenCalled()
  })

  it('still routes an unverified account to phone verification', async () => {
    vi.useFakeTimers()
    login.mockRejectedValue({ code: 1102 })
    const go = vi.fn()
    render(<Login go={go} />)
    fillCredentials()
    submit()

    await vi.advanceTimersByTimeAsync(900)
    expect(go).toHaveBeenCalledWith('otp', { phone: '770000000' })
  })

  it('explains both account choices and preserves their registration routes', () => {
    const go = vi.fn()
    render(<Login go={go} />)
    expect(screen.getByText('أنشئ حساب مستفيد لطلب الموارد الأساسية.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء حساب مستفيد' }))
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء حساب مقدم خدمة' }))
    expect(go.mock.calls).toEqual([['register-consumer'], ['register-provider']])
  })
})
