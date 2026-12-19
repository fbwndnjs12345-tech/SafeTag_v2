const PHONE_PATTERN = /(?:01[016789][- ]?\d{3,4}[- ]?\d{4}|\d{2,3}-\d{3,4}-\d{4})/;
const CARD_PATTERN = /(?<!\d)(?:\d[ -]?){13,19}(?!\d)/;
const ACCOUNT_LABEL_PATTERN = /(?:계좌|계좌번호|account\s*(?:number|no\.?))/i;
const ACCOUNT_NUMBER_PATTERN = /(?<!\d)(?:\d[ -]?){9,16}(?!\d)/;

/** Warn only for likely payment credentials; ordinary phone, price and date strings are excluded. */
export function containsSensitivePaymentInfo(value: string): boolean {
  const text = value.trim();
  if (!text) return false;
  const withoutPhones = text.replace(new RegExp(PHONE_PATTERN.source, "g"), " ");
  if (CARD_PATTERN.test(withoutPhones.replace(/[₩$€£,]/g, " "))) return true;
  return ACCOUNT_LABEL_PATTERN.test(text) && ACCOUNT_NUMBER_PATTERN.test(withoutPhones);
}
