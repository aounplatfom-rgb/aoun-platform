// طبقة صغيرة تفصل الاتصال بـ Firebase عن الواجهة.
window.Aoun = { auth: null, db: null, error: "" };
if (!AOUN_CONFIG.demoMode) {
  try {
    if (!window.firebase) throw new Error("تعذر تحميل Firebase. تحقق من الإنترنت ثم أعد تحميل الصفحة.");
    if (Object.values(AOUN_CONFIG.firebase).some(value => !value)) {
      throw new Error("أكمل إعدادات Firebase في js/firebase-config.js أولًا.");
    }
    firebase.initializeApp(AOUN_CONFIG.firebase);
    Aoun.auth = firebase.auth();
    Aoun.auth.languageCode = I18n.language;
    Aoun.db = firebase.firestore();
  } catch (error) { Aoun.error = error.message; }
}
Aoun.message = function (text, isError = false, translate = true) {
  const box = document.getElementById("message");
  if (box) { I18n.setText(box, text, translate); box.classList.toggle("error", isError); }
};
Aoun.errorText = function (error) {
  const messages = {
    "auth/invalid-credential": "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    "auth/wrong-password": "تعذر الدخول. تحقق من بياناتك.",
    "auth/user-not-found": "تعذر الدخول. تحقق من بياناتك.",
    "auth/email-already-in-use": "البريد مسجل سابقًا. استخدم تسجيل الدخول.",
    "auth/weak-password": "اختر كلمة مرور أقوى وفق إعدادات Firebase.",
    "auth/invalid-email": "أدخل بريدًا إلكترونيًا صحيحًا.",
    "auth/too-many-requests": "محاولات كثيرة. حاول لاحقًا.",
    "auth/network-request-failed": "تعذر الاتصال. تحقق من الإنترنت.",
    "permission-denied": "لم يُسمح بالعملية. راجع قواعد Firestore والحساب الحالي.",
    "unavailable": "الخدمة غير متاحة حاليًا. حاول مجددًا."
  };
  return messages[error.code] || "تعذر إتمام العملية. راجع إعدادات Firebase والاتصال ثم حاول مجددًا.";
};
document.addEventListener("DOMContentLoaded", () => {
  const mode = document.getElementById("mode");
  if (mode) I18n.setText(mode, AOUN_CONFIG.demoMode
    ? "وضع تجريبي: بيانات توضيحية فقط، ولا تُرسل أي طلبات إلى جهات الإغاثة. التغييرات تزول عند إعادة تحميل الصفحة."
    : "نسخة طلابية متصلة بـ Firebase. لا ترسل هذه المنصة بلاغات إلى خدمات الطوارئ.");
  if (Aoun.error) Aoun.message(Aoun.error, true);
});
