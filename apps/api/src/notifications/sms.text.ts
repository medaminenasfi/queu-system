const GSM = /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà]*$/;

/** One SMS holds 160 simple characters, or 70 as soon as one of them is Arabic or unusual. */
export const smsFits = (text: string) => text.length <= (GSM.test(text) ? 160 : 70);

/** Always one SMS, so always one credit: a long business name is cut, never the number. */
export function fitSms(business: string, write: (business: string) => string): string {
  for (let length = business.length; length > 0; length--) {
    const text = write(business.slice(0, length).trim());
    if (smsFits(text)) return text;
  }
  const text = write('');
  return smsFits(text) ? text : text.slice(0, 70);
}
