/** Turns what someone typed into +13125550142. Ten digits are taken as a US or Canada number. */
export function cleanPhone(typed: string): string | null {
  const digits = typed.replace(/\D/g, '')
  if (typed.trim().startsWith('+')) return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null
  const local = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(local) ? `+1${local}` : null
}
export const showPhone = (p: string): string => (p.startsWith('+1') ? `(${p.slice(2, 5)}) ${p.slice(5, 8)}-${p.slice(8)}` : p)
