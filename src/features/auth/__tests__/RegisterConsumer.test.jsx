// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RegisterConsumer } from '../pages/RegisterPage'
import { authApi } from '../../../services/api'

const { resetChallenge } = vi.hoisted(() => ({ resetChallenge: vi.fn() }))

// The real challenge and registration service are never called by these tests.
vi.mock('../components/TurnstileWidget', async () => {
  const { forwardRef, useImperativeHandle } = await import('react')
  return {
    default: forwardRef(function TestChallenge({ onVerify, onExpire }, ref) {
      useImperativeHandle(ref, () => ({ reset: resetChallenge }))
      return (
        <div>
          <button type="button" onClick={() => onVerify('registration-test-token')}>Verify test challenge</button>
          <button type="button" onClick={onExpire}>Expire test challenge</button>
        </div>
      )
    }),
  }
})

const PHONE = '770000000'
const PASSWORD = 'test-password-123'
const NAME = 'أحمد عبد الله صالح العبسي'
const ID_NUMBER = '123456789'
const originalScrollIntoView = HTMLElement.prototype.scrollIntoView

function change(label, value) {
  const field = screen.getByLabelText(label, { selector: 'input' })
  fireEvent.change(field, { target: { value } })
  return field
}

function nextIdentity() {
  fireEvent.click(screen.getByRole('button', { name: 'التالي: بيانات الهوية' }))
}

function nextBenefit() {
  fireEvent.click(screen.getByRole('button', { name: 'التالي: صفة الاستفادة' }))
}

function enterAccount() {
  change(/رقم الجوال/, PHONE)
  change(/كلمة المرور/, PASSWORD)
  nextIdentity()
}

function upload(file) {
  fireEvent.change(screen.getByLabelText(/صورة الهوية/, { selector: 'input' }), {
    target: { files: [file] },
  })
}

function enterIdentity() {
  change(/الاسم الكامل/, NAME)
  change(/رقم (البطاقة|الهوية)/, ID_NUMBER)
  const image = new File(['test-image'], 'identity.png', { type: 'image/png' })
  upload(image)
  nextBenefit()
  return image
}

function enterValidFamily() {
  change(/عدد أفراد الأسرة/, '5')
}

function verify() {
  fireEvent.click(screen.getByRole('button', { name: 'Verify test challenge' }))
}

function submit() {
  fireEvent.click(screen.getByRole('button', { name: 'إنشاء الحساب', exact: true }))
}

function fieldMessage(field) {
  return (field.getAttribute('aria-describedby') || '').split(/\s+/)
    .map((id) => document.getElementById(id)?.textContent || '')
    .join(' ')
}

describe('Consumer registration journey', () => {
  let register

  beforeEach(() => {
    register = vi.spyOn(authApi, 'registerConsumer').mockResolvedValue({})
    resetChallenge.mockClear()
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    HTMLElement.prototype.scrollIntoView = vi.fn()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    if (originalScrollIntoView) HTMLElement.prototype.scrollIntoView = originalScrollIntoView
    else delete HTMLElement.prototype.scrollIntoView
    localStorage.clear()
    delete document.documentElement.dataset.theme
  })

  it('explains the invalid password at its field without marking a valid phone or submitting', async () => {
    render(<RegisterConsumer go={vi.fn()} />)
    const phone = change(/رقم الجوال/, PHONE)
    const password = change(/كلمة المرور/, 'short')

    nextIdentity()

    expect(phone.getAttribute('aria-invalid')).not.toBe('true')
    expect(password.getAttribute('aria-invalid')).toBe('true')
    expect(fieldMessage(password)).toMatch(/8|ثمانية/)
    await waitFor(() => expect(document.activeElement).toBe(password))
    expect(screen.queryByLabelText(/الاسم الكامل/)).toBeNull()
    expect(register).not.toHaveBeenCalled()

    change(/كلمة المرور/, PASSWORD)
    fireEvent.click(screen.getByRole('button', { name: 'إظهار كلمة المرور' }))
    expect(password.type).toBe('text')
    nextIdentity()
    expect(screen.getByLabelText(/الاسم الكامل/)).toBeTruthy()
  })

  it('retains the account and identity when going back and sends the existing multipart contract once', async () => {
    const go = vi.fn()
    render(<RegisterConsumer go={go} />)
    enterAccount()
    const image = enterIdentity()
    enterValidFamily()
    expect(register).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'السابق' }))
    expect(screen.getByLabelText(/الاسم الكامل/).value).toBe(NAME)
    expect(screen.getByText(/identity\.png/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'السابق' }))
    expect(screen.getByLabelText(/رقم الجوال/).value).toBe(PHONE)
    expect(screen.getByLabelText(/كلمة المرور/, { selector: 'input' }).value).toBe(PASSWORD)

    nextIdentity()
    nextBenefit()
    expect(screen.getByLabelText(/عدد أفراد الأسرة/).value).toBe('5')
    verify()
    submit()

    await waitFor(() => expect(go).toHaveBeenCalledWith('otp', { phone: PHONE }))
    expect(register).toHaveBeenCalledTimes(1)
    const [payload, token] = register.mock.calls[0]
    expect(payload).toBeInstanceOf(FormData)
    expect(Object.fromEntries(payload.entries())).toEqual({
      phone: PHONE,
      password: PASSWORD,
      name: NAME,
      id_number: ID_NUMBER,
      id_image: image,
      is_driver: 'false',
      is_home: 'true',
      is_business: 'false',
      family_count: '5',
    })
    expect(token).toBe('registration-test-token')
  })

  it('requires details only for selected benefit roles and preserves their existing API fields', async () => {
    render(<RegisterConsumer go={vi.fn()} />)
    enterAccount()
    enterIdentity()

    fireEvent.click(screen.getByRole('button', { name: /^أسرة/ }))
    expect(screen.queryByLabelText(/عدد أفراد الأسرة/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^سائق/ }))
    fireEvent.click(screen.getByRole('button', { name: /^نشاط تجاري/ }))
    expect(screen.getByRole('button', { name: /^سائق/ }).getAttribute('aria-pressed')).toBe('true')
    change(/رقم لوحة المركبة/, '12345 / تعز')
    change(/نوع المركبة/, 'تاكسي')
    change(/اسم (المحل|النشاط)/, 'مخبز النصر')
    verify()
    submit()

    await waitFor(() => expect(register).toHaveBeenCalledTimes(1))
    const [payload] = register.mock.calls[0]
    expect(payload.get('is_home')).toBe('false')
    expect(payload.has('family_count')).toBe(false)
    expect(payload.get('is_driver')).toBe('true')
    expect(payload.get('vehicle_number')).toBe('12345 / تعز')
    expect(payload.get('vehicle_type')).toBe('تاكسي')
    expect(payload.get('is_business')).toBe('true')
    expect(payload.get('business_name')).toBe('مخبز النصر')
  })

  it('rejects unsupported, oversized and empty files while keeping a previously accepted image', () => {
    render(<RegisterConsumer go={vi.fn()} />)
    enterAccount()
    upload(new File(['valid-image'], 'accepted.png', { type: 'image/png' }))

    const invalidImages = [
      new File(['pdf'], 'unsupported.pdf', { type: 'application/pdf' }),
      new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'oversized.png', { type: 'image/png' }),
      new File([], 'empty.png', { type: 'image/png' }),
    ]
    for (const rejected of invalidImages) {
      upload(rejected)
      expect(screen.getByText(/accepted\.png/)).toBeTruthy()
      expect(screen.getAllByRole('alert').some((alert) => alert.textContent.trim().length > 0)).toBe(true)
      expect(screen.queryByText(rejected.name)).toBeNull()
    }
    expect(register).not.toHaveBeenCalled()
  })

  it('keeps the identity step open and identifies missing information before continuing', async () => {
    render(<RegisterConsumer go={vi.fn()} />)
    enterAccount()
    change(/الاسم الكامل/, 'أحمد')
    change(/رقم (البطاقة|الهوية)/, '123')
    nextBenefit()

    const name = screen.getByLabelText(/الاسم الكامل/)
    const identity = screen.getByLabelText(/رقم (البطاقة|الهوية)/)
    expect(name.getAttribute('aria-invalid')).toBe('true')
    expect(identity.getAttribute('aria-invalid')).toBe('true')
    expect(fieldMessage(name)).toMatch(/10|الاسم/)
    expect(fieldMessage(identity)).toMatch(/9|الهوية|البطاقة/)
    await waitFor(() => expect(document.activeElement).toBe(name))
    expect(screen.queryByLabelText(/عدد أفراد الأسرة/)).toBeNull()
    expect(register).not.toHaveBeenCalled()
  })

  it('blocks invalid family sizes and focuses their own field without losing prior steps', async () => {
    render(<RegisterConsumer go={vi.fn()} />)
    enterAccount()
    enterIdentity()
    verify()

    for (const count of ['0', '51', '2.5']) {
      const family = change(/عدد أفراد الأسرة/, count)
      submit()
      expect(family.getAttribute('aria-invalid')).toBe('true')
      expect(fieldMessage(family)).toMatch(/1|50|صحيح/)
      await waitFor(() => expect(document.activeElement).toBe(family))
      expect(register).not.toHaveBeenCalled()
    }
  })

  it('waits for verification, respects token expiry, and blocks a duplicate in-flight submission', async () => {
    let resolveRegistration
    register.mockImplementation(() => new Promise((resolve) => { resolveRegistration = resolve }))
    const go = vi.fn()
    render(<RegisterConsumer go={go} />)
    enterAccount()
    enterIdentity()
    enterValidFamily()

    const create = screen.getByRole('button', { name: 'إنشاء الحساب', exact: true })
    expect(create.disabled).toBe(true)
    fireEvent.click(create)
    expect(register).not.toHaveBeenCalled()
    verify()
    fireEvent.click(screen.getByRole('button', { name: 'Expire test challenge' }))
    expect(create.disabled).toBe(true)
    verify()
    fireEvent.click(create)
    expect(create.disabled).toBe(true)
    fireEvent.click(create)
    expect(register).toHaveBeenCalledTimes(1)
    expect(go).not.toHaveBeenCalled()

    await act(async () => { resolveRegistration({}) })
    expect(go).toHaveBeenCalledWith('otp', { phone: PHONE })
  })

  it('preserves entered values after a server failure and requires a fresh verification before retry', async () => {
    register.mockRejectedValueOnce({ code: 5000, message: 'Server unavailable' })
    const go = vi.fn()
    render(<RegisterConsumer go={go} />)
    enterAccount()
    enterIdentity()
    enterValidFamily()
    verify()
    submit()

    expect((await screen.findByRole('alert')).textContent).toContain('خطأ في الخادم')
    expect(resetChallenge).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText(/عدد أفراد الأسرة/).value).toBe('5')
    expect(screen.getByLabelText(/عدد أفراد الأسرة/).getAttribute('aria-invalid')).not.toBe('true')
    expect(screen.getByRole('button', { name: 'إنشاء الحساب', exact: true }).disabled).toBe(true)
    expect(go).not.toHaveBeenCalled()

    verify()
    submit()
    await waitFor(() => expect(go).toHaveBeenCalledWith('otp', { phone: PHONE }))
    expect(register).toHaveBeenCalledTimes(2)
    expect(register.mock.calls[1][0].get('phone')).toBe(PHONE)
    expect(register.mock.calls[1][0].get('id_image').name).toBe('identity.png')
  })
})
