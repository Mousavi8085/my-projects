type Lang = "en" | "fa" | "ar"
const M = {
  en: { required: "Please fill out this field.", select: "Please select an option.", email: "Please enter a valid email address.", short: "Please use at least {n} characters.", bad: "Please enter a valid value." },
  fa: { required: "لطفاً این قسمت را پر کنید.", select: "لطفاً یک گزینه را انتخاب کنید.", email: "لطفاً یک ایمیل معتبر وارد کنید.", short: "لطفاً حداقل {n} کاراکتر وارد کنید.", bad: "لطفاً مقدار معتبر وارد کنید." },
  ar: { required: "يرجى ملء هذا الحقل.", select: "يرجى اختيار أحد الخيارات.", email: "يرجى إدخال بريد إلكتروني صحيح.", short: "يرجى استخدام {n} أحرف على الأقل.", bad: "يرجى إدخال قيمة صحيحة." },
}

type El = HTMLInputElement | HTMLSelectElement
type Hooks = { i: (e: Event) => void; c: (e: Event) => void }
/** Use as <form ref={validityRef(lang)}>: browser validation messages follow the application language, not the phone language.
 *  (The `invalid` event does not bubble, so it has to be caught natively in the capture phase.) */
export function validityRef(lang: Lang) {
  const m = M[lang]
  return (form: (HTMLFormElement & { _vh?: Hooks }) | null) => {
    if (!form) return
    if (form._vh) {
      form.removeEventListener("invalid", form._vh.i, true)
      form.removeEventListener("input", form._vh.c, true)
      form.removeEventListener("change", form._vh.c, true)
    }
    const i = (e: Event) => {
      const t = e.target as El
      const v = t.validity
      let msg = m.bad
      if (v.valueMissing) msg = t.tagName === "SELECT" ? m.select : m.required
      else if (v.typeMismatch) msg = (t as HTMLInputElement).type === "email" ? m.email : m.bad
      else if (v.tooShort) msg = m.short.replace("{n}", String((t as HTMLInputElement).minLength))
      t.setCustomValidity(msg)
    }
    const c = (e: Event) => (e.target as El).setCustomValidity?.("")
    form.addEventListener("invalid", i, true)
    form.addEventListener("input", c, true)
    form.addEventListener("change", c, true)
    form._vh = { i, c }
  }
}
