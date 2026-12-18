// الحسابات الحقيقية يديرها Firebase Authentication فقط.
const authForm = document.getElementById("auth-form");
authForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!authForm.reportValidity()) return;
  if (AOUN_CONFIG.demoMode) return Aoun.message("التسجيل غير مفعل في المعاينة. يمكنك فتح لوحة المتطوع لتجربتها دون حساب.");
  if (!Aoun.auth) return Aoun.message(Aoun.error || "Firebase غير جاهز.", true);
  const button = event.submitter;
  button.disabled = true;
  try {
    const email = authForm.elements.email.value.trim();
    const password = authForm.elements.password.value;
    if (button.value === "register") {
      await Aoun.auth.createUserWithEmailAndPassword(email, password);
    } else {
      await Aoun.auth.signInWithEmailAndPassword(email, password);
    }
    location.href = "dashboard.html";
  } catch (error) { Aoun.message(Aoun.errorText(error), true); }
  finally { button.disabled = false; }
});
document.getElementById("reset-password").addEventListener("click", async () => {
  const email = authForm.elements.email;
  if (!email.reportValidity()) return;
  if (!Aoun.auth) return Aoun.message("استعادة كلمة المرور تتطلب تفعيل Firebase.", true);
  try {
    await Aoun.auth.sendPasswordResetEmail(email.value.trim());
    Aoun.message("إذا كان البريد مؤهلًا للاستعادة، فستصلك رسالة لإعادة تعيين كلمة المرور.");
  } catch (error) { Aoun.message(Aoun.errorText(error), true); }
});
