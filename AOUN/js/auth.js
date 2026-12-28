// إدارة المصادقة السريعة: تحقق فوري تحت كل خانة باللون الأحمر بجميع اللغات + اختيار مفتاح الدولة.
const ACTIVE_SESSION_KEY = "aoun-active-session-v1";

const authForm = document.getElementById("auth-form");
const roleInput = document.getElementById("account-role");
const modeInput = document.getElementById("auth-mode");
const volFieldsBox = document.getElementById("volunteer-register-fields");
const reqFieldsBox = document.getElementById("requester-register-fields");
const authHeading = document.getElementById("auth-heading");
const submitBtn = document.getElementById("btn-auth-submit");
const tabLogin = document.getElementById("tab-login");
const tabRegister = document.getElementById("tab-register");
const loginBoxes = document.getElementById("login-role-boxes");
const registerBoxes = document.getElementById("register-role-boxes");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const pwHintBox = document.getElementById("pw-rules-hint");
const regFullNameInput = document.getElementById("reg-fullName");
const regPhoneInput = document.getElementById("reg-phone");
const reqPhoneInput = document.getElementById("req-phone");
const regUniversityInput = document.getElementById("reg-university");
const regMajorInput = document.getElementById("reg-major");

const SAVED_ACCOUNTS_KEY = "aoun-saved-login-vault-v1";
function checkVolunteerEligibility(eduLevel, studyStatus, skills) {
  const hasOtherSkill = Array.isArray(skills) && skills.includes("other") && skills.length === 1;
  if (eduLevel === "primary" || eduLevel === "other" || studyStatus === "no_high_school" || hasOtherSkill) {
    return false;
  }
  return true;
}
function removeAccountFromVault(email) {
  try {
    const vault = JSON.parse(localStorage.getItem(SAVED_ACCOUNTS_KEY) || "[]")
      .filter(x => (x.email || "").toLowerCase() !== (email || "").toLowerCase());
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(vault));
    if (emailInput && emailInput.value.trim().toLowerCase() === (email || "").toLowerCase()) {
      emailInput.value = "";
      passwordInput.value = "";
    }
    renderSavedAccountsVault();
  } catch (_) {}
}
function renderSavedAccountsVault() {
  const box = document.getElementById("saved-accounts-box");
  const list = document.getElementById("saved-accounts-list");
  if (!box || !list) return;
  let vault = [];
  try { vault = JSON.parse(localStorage.getItem(SAVED_ACCOUNTS_KEY) || "[]"); } catch (_) {}
  list.replaceChildren();
  if (!vault.length) { box.hidden = true; return; }
  box.hidden = false;
  vault.forEach(acc => {
    const chip = document.createElement("div");
    chip.className = "saved-acc-chip";

    const fillBtn = document.createElement("button");
    fillBtn.type = "button";
    fillBtn.className = "saved-acc-fill-btn";
    fillBtn.textContent = `${acc.email} (${acc.role === "requester" ? I18n.t("متضرر") : I18n.t("متطوع")})`;
    fillBtn.addEventListener("click", () => {
      emailInput.value = acc.email;
      if (acc.password) passwordInput.value = acc.password;
      selectModeAndRole("login", acc.role || "volunteer");
    });

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "saved-acc-remove-btn";
    removeBtn.textContent = "×";
    const delLabel = I18n.t("حذف الحساب المحفوظ");
    removeBtn.setAttribute("aria-label", delLabel);
    removeBtn.title = delLabel;
    removeBtn.addEventListener("click", event => {
      event.stopPropagation();
      removeAccountFromVault(acc.email);
    });

    chip.append(fillBtn, removeBtn);
    list.append(chip);
  });
}
function saveAccountToVault(email, password, role) {
  const opt = document.getElementById("save-credentials-opt");
  if (!opt || !opt.checked) return;
  try {
    const vault = JSON.parse(localStorage.getItem(SAVED_ACCOUNTS_KEY) || "[]").filter(x => x.email.toLowerCase() !== email.toLowerCase());
    vault.unshift({ email, password, role });
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(vault.slice(0, 6)));
    renderSavedAccountsVault();
  } catch (_) {}
}
document.addEventListener("DOMContentLoaded", renderSavedAccountsVault);
document.addEventListener("languagechange", renderSavedAccountsVault);


function calculateAgeFromBirthDate(birthDateStr) {
  if (!birthDateStr) return NaN;
  const parts = birthDateStr.split("-");
  if (parts.length !== 3) return NaN;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dob = new Date(year, month, day);
  if (Number.isNaN(dob.getTime())) return NaN;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const mDiff = now.getMonth() - dob.getMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getDate() < dob.getDate())) {
    age--;
  }
  return age;
}

function syncAuthStudyAndAgeWarnings() {
  const studyEl = authForm.elements.studyStatus;
  const birthEl = authForm.elements.birthDate;
  const uniLabel = document.getElementById("reg-university-label");
  const uniInput = document.getElementById("reg-university");
  const studyNotice = document.getElementById("reg-study-status-notice");
  const ageWarn = document.getElementById("reg-age-warning");
  if (!studyEl || !uniLabel || !uniInput || !studyNotice || !ageWarn) return;

  const stVal = studyEl.value;
  const workWrap = document.getElementById("reg-workplace-wrap");
  const workInput = document.getElementById("reg-workplace");
  const gradNotice = document.getElementById("reg-grad-work-notice");
  if (workWrap) workWrap.hidden = (stVal !== "graduated");
  if (stVal === "graduated") {
    if (workInput) workInput.setAttribute("placeholder", I18n.t("مثال: مهندس في شركة / لا أعمل حالياً"));
    if (gradNotice) {
      gradNotice.hidden = false;
      I18n.setText(gradNotice, "في أي مجال تعمل؟ إذا كنت لا تعمل اكتب أنك لا تعمل.");
    }
    I18n.setText(uniLabel, "الجامعة");
    uniInput.setAttribute("placeholder", I18n.t("مثال: جامعة سيفاس جمهوريات"));
    studyNotice.hidden = true;
  } else if (stVal === "no_university") {
    I18n.setText(uniLabel, "المدرسة الثانوية");
    uniInput.setAttribute("placeholder", I18n.t("مثال: ثانوية سيفاس"));
    studyNotice.hidden = false;
    I18n.setText(studyNotice, "إذا لم تكن طالب جامعي قم بكتابة اسم الثانوية الخاص بك.");
  } else if (stVal === "no_high_school") {
    I18n.setText(uniLabel, "الجامعة");
    uniInput.setAttribute("placeholder", I18n.t("مثال: جامعة سيفاس جمهوريات"));
    studyNotice.hidden = false;
    I18n.setText(studyNotice, "أنت لست مؤهل لتكون متطوع لأنك لم تدرس الثانوية.");
  } else {
    I18n.setText(uniLabel, "الجامعة");
    uniInput.setAttribute("placeholder", I18n.t("مثال: جامعة سيفاس جمهوريات"));
    studyNotice.hidden = true;
  }

  const birthVal = (birthEl?.value || "").trim();
  const ageVal = calculateAgeFromBirthDate(birthVal);
  if (birthVal && !Number.isNaN(ageVal) && ageVal <= 18) {
    ageWarn.hidden = false;
    I18n.setText(ageWarn, "أنت لست مؤهل لتكون متطوع لأن العمر 18 سنة أو أقل.");
  } else {
    ageWarn.hidden = true;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  syncAuthStudyAndAgeWarnings();
  authForm.elements.studyStatus?.addEventListener("change", syncAuthStudyAndAgeWarnings);
  authForm.elements.birthDate?.addEventListener("change", syncAuthStudyAndAgeWarnings);
});
document.addEventListener("languagechange", syncAuthStudyAndAgeWarnings);


function syncSkillsSelectionControls(changedCheckbox) {
  const allChecks = Array.from(document.querySelectorAll('input[name="skills"]'));
  const checked = allChecks.filter(el => el.checked);
  const limitMsg = document.getElementById("reg-skills-limit-msg");
  const otherWrap = document.getElementById("reg-other-skill-wrap");
  const otherCb = document.getElementById("reg-skill-other-cb");

  if (checked.length > 3 && changedCheckbox) {
    changedCheckbox.checked = false;
    if (limitMsg) {
      limitMsg.hidden = false;
      I18n.setText(limitMsg, "يمكنك اختيار 3 مهارات كحد أقصى.");
    }
  } else if (limitMsg) {
    limitMsg.hidden = true;
  }

  if (otherWrap && otherCb) {
    otherWrap.hidden = !otherCb.checked;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll('input[name="skills"]').forEach(cb => {
    cb.addEventListener("change", () => syncSkillsSelectionControls(cb));
  });
  syncSkillsSelectionControls(null);
});


const VOLUNTEER_TERMS_KEYS = [
  "الأهلية وصحة البيانات: أقرّ بأن عمري يتجاوز 18 عاماً، وأن جميع بياناتي الشخصية والتعليمية ومهاراتي المختارة (بحد أقصى 3 مهارات) صحيحة ودقيقة تماماً.",
  "الطابع التطوعي الخالص: أدرك أن مشاركتي في منصة عون (AOUN) طوعية بالكامل دون أي مقابل مادي أو علاقة عمل قانونية.",
  "الالتزام بالمهمة وإثبات التنفيذ: أتعهد بالالتزام بالمهمة الواحدة التي أقبلها حتى إتمامها، ورفع صورة إثبات حقيقية من الموقع لاعتمادها من الإدارة، وأقرّ بأن التقصير يعرّض حسابي للتقييم العكسي أو الإيقاف.",
  "سرية البيانات والخصوصية: أتعهد بالحفاظ التام على سرية بيانات المتضررين ومواقعهم وصورهم وعدم مشاركتها خارج نطاق المهمة الإغاثية.",
  "السلامة والحدود الميدانية: ألتزم بحدود مهاراتي المسجّلة وإرشادات السلامة الميدانية، مع الالتزام الكامل بتوجيهات الجهات الرسمية (AFAD و 112).",
  "حماية البيانات الشخصية (KVKK – القانون رقم 6698): أوافق على معالجة بياناتي الأساسية لأغراض تنسيق الجهود التطوعية فقط، مع حقي في طلب تعديلها أو حذفها في أي وقت."
];

const REQUESTER_TERMS_KEYS = [
  "مصداقية البلاغ والصور: أتعهد بأن جميع المعلومات والموقع الجغرافي والصور المرفقة في طلب المساعدة حقيقية ودقيقة، وأقرّ بالمسؤولية القانونية والأمنية بموجب القوانين التركية تجاه أي بلاغ وهمي أو صورة مفبركة.",
  "مشاركة البيانات لغرض الإغاثة: أوافق على مشاركة موقعي الجغرافي ورقم التواصل وتفاصيل الاحتياج مع إدارة المنصة والمتطوعين المكلّفين فقط بهدف إيصال المساعدة.",
  "إخلاء مسؤولية الطوارئ الرسمية (112): أدرك أن منصة عون (AOUN) أداة تنسيق تطوعي مساندة ولا تغني عن الاتصال الفوري برقم الطوارئ الرسمي الموحد 112 في الحالات الحرجة.",
  "حماية البيانات الشخصية (KVKK – القانون رقم 6698): أوافق على معالجة بياناتي وتخزينها حصراً لأغراض إدارة طلب المساعدة وتنسيق الإغاثة، مع حقي في طلب حذف بياناتي في أي وقت."
];

function syncEducationLockState() {
  const eduEl = authForm.elements.educationLevel;
  const belowBox = document.getElementById("vol-below-edu-fields");
  const blockedMsg = document.getElementById("reg-edu-blocked-msg");
  const isVolRegister = modeInput.value === "register" && roleInput.value === "volunteer";
  if (!eduEl || !belowBox || !blockedMsg) return;

  const isBlocked = isVolRegister && (eduEl.value === "primary" || eduEl.value === "other");
  blockedMsg.hidden = !isBlocked;
  if (isBlocked) {
    I18n.setText(blockedMsg, "أنت غير مؤهل للتطوع بسبب المستوى التعليمي المختار.");
  }
  belowBox.classList.toggle("edu-locked-block", isBlocked);
  belowBox.querySelectorAll("input, select, textarea, button").forEach(el => {
    el.disabled = isBlocked;
  });
  submitBtn.disabled = isBlocked;
}

function openTermsModal() {
  const modal = document.getElementById("terms-modal");
  const titleEl = document.getElementById("terms-modal-title");
  const listEl = document.getElementById("terms-modal-list");
  if (!modal || !titleEl || !listEl) return;
  const isReq = roleInput.value === "requester";
  I18n.setText(titleEl, isReq ? "الشروط والأحكام الخاصة بالمتضرر" : "الشروط والأحكام الخاصة بالمتطوع");
  listEl.replaceChildren();
  const keys = isReq ? REQUESTER_TERMS_KEYS : VOLUNTEER_TERMS_KEYS;
  keys.forEach(k => {
    const li = document.createElement("li");
    li.textContent = I18n.t(k);
    listEl.append(li);
  });
  modal.hidden = false;
}

function closeTermsModal() {
  const modal = document.getElementById("terms-modal");
  if (modal) modal.hidden = true;
}

document.addEventListener("DOMContentLoaded", () => {
  authForm.elements.educationLevel?.addEventListener("change", syncEducationLockState);
  document.getElementById("open-terms-modal-btn")?.addEventListener("click", openTermsModal);
  document.getElementById("close-terms-modal-x")?.addEventListener("click", closeTermsModal);
  document.getElementById("close-terms-modal-btn")?.addEventListener("click", closeTermsModal);
  document.getElementById("accept-terms-modal-btn")?.addEventListener("click", () => {
    const cb = document.getElementById("terms-agree-cb");
    if (cb) { cb.checked = true; AounValidate.clearError(cb); }
    closeTermsModal();
  });
  document.getElementById("terms-modal")?.addEventListener("click", e => {
    if (e.target.id === "terms-modal") closeTermsModal();
  });
  syncEducationLockState();
});
document.addEventListener("languagechange", () => {
  syncEducationLockState();
  const modal = document.getElementById("terms-modal");
  if (modal && !modal.hidden) openTermsModal();
});

const regSkillsGroup = document.getElementById("reg-skills-group");

const regPhonePicker = window.AounPhonePicker ? AounPhonePicker.attach(document.getElementById("reg-phone-picker")) : null;
const reqPhonePicker = window.AounPhonePicker ? AounPhonePicker.attach(document.getElementById("req-phone-picker")) : null;

const FAKE_EMAIL_DOMAINS = new Set([
  "example.com", "example.org", "example.net", "test.com", "test.org", "test.net",
  "fake.com", "invalid.com", "none.com", "mailinator.com", "tempmail.com",
  "10minutemail.com", "guerrillamail.com", "yopmail.com", "throwawaymail.com",
  "trashmail.com", "getnada.com", "dispostable.com", "maildrop.cc", "sharklasers.com",
  "temp-mail.org", "mohmal.com", "emailondeck.com", "abc.com", "xyz.com", "asdf.com"
]);

function isOfficialRealEmail(email) {
  const lower = email.trim().toLowerCase();
  const basicRegex = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
  if (!basicRegex.test(lower)) return false;
  const [localPart, domain] = lower.split("@");
  if (!localPart || !domain) return false;
  if (FAKE_EMAIL_DOMAINS.has(domain)) return false;
  if (domain.endsWith(".test") || domain.endsWith(".invalid") || domain.endsWith(".example") || domain.endsWith(".localhost")) return false;
  const domainName = domain.split(".")[0];
  if (localPart === domainName && localPart.length <= 4) return false;
  return true;
}

function validatePasswordStrength(pw) {
  const hasMinLen = pw.length >= 8;
  const hasUpper = /[A-Z]/.test(pw);
  const hasLower = /[a-z]/.test(pw);
  const hasSymbol = /[^A-Za-z0-9\s]/.test(pw);
  return {
    valid: hasMinLen && hasUpper && hasLower && hasSymbol,
    hasMinLen,
    hasUpper,
    hasLower,
    hasSymbol
  };
}

if (regFullNameInput) {
  regFullNameInput.addEventListener("input", () => {
    const start = regFullNameInput.selectionStart;
    const end = regFullNameInput.selectionEnd;
    regFullNameInput.value = regFullNameInput.value.toLocaleUpperCase("tr-TR");
    regFullNameInput.setSelectionRange(start, end);
  });
}

passwordInput.addEventListener("input", () => {
  const val = passwordInput.value;
  if (!val) {
    pwHintBox.className = "pw-hint-box";
    I18n.setText(pwHintBox, "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل، وتحتوي على حرف كبير (A-Z)، وحرف صغير (a-z)، ورمز خاص مثل ($#).");
    return;
  }
  const check = validatePasswordStrength(val);
  pwHintBox.className = check.valid ? "pw-hint-box valid" : "pw-hint-box invalid";
  I18n.setText(pwHintBox, "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل، وتحتوي على حرف كبير (A-Z)، وحرف صغير (a-z)، ورمز خاص مثل ($#).");
});

passwordInput.addEventListener("blur", () => {
  const val = passwordInput.value;
  if (!val) return;
  const check = validatePasswordStrength(val);
  if (!check.valid) {
    pwHintBox.className = "pw-hint-box invalid";
    AounValidate.showError(passwordInput, "كلمة المرور غير مكتملة: يجب أن تحتوي على 8 أحرف على الأقل، وحرف كبير، وحرف صغير، ورمز خاص مثل ($#).");
  }
});

function updateAuthUI() {
  AounValidate.clearForm(authForm);
  Aoun.message("");
  const isRegister = modeInput.value === "register";
  const role = roleInput.value === "requester" ? "requester" : "volunteer";

  tabLogin.classList.toggle("active", !isRegister);
  tabRegister.classList.toggle("active", isRegister);

  loginBoxes.hidden = isRegister;
  registerBoxes.hidden = !isRegister;

  document.querySelectorAll(".mini-role-card").forEach(card => {
    const match = card.dataset.mode === (isRegister ? "register" : "login") && card.dataset.role === role;
    card.classList.toggle("active", match);
  });

  volFieldsBox.hidden = !(isRegister && role === "volunteer");
  if (reqFieldsBox) reqFieldsBox.hidden = !(isRegister && role === "requester");
  const termsWrap = document.getElementById("terms-consent-wrap");
  if (termsWrap) termsWrap.hidden = !isRegister;
  syncEducationLockState();

  emailInput.placeholder = "";
  if (isRegister) {
    I18n.setText(submitBtn, "إنشاء حساب جديد");
    I18n.setText(
      authHeading,
      role === "volunteer" ? "إنشاء حساب كمتطوع" : "إنشاء حساب كمتضرر"
    );
  } else {
    I18n.setText(submitBtn, "تسجيل الدخول");
    I18n.setText(
      authHeading,
      role === "volunteer" ? "تسجيل الدخول كمتطوع" : "تسجيل الدخول كمتضرر"
    );
  }
}

function selectModeAndRole(mode, role = null) {
  modeInput.value = mode === "register" ? "register" : "login";
  if (role) {
    roleInput.value = role === "requester" ? "requester" : "volunteer";
  }
  updateAuthUI();
}

const params = new URLSearchParams(location.search);
const initMode = params.get("mode") === "register" ? "register" : "login";
const initRole = params.get("role") === "requester" ? "requester" : "volunteer";
selectModeAndRole(initMode, initRole);

tabLogin.addEventListener("click", () => selectModeAndRole("login"));
tabRegister.addEventListener("click", () => selectModeAndRole("register"));

document.querySelectorAll(".mini-role-card").forEach(card => {
  card.addEventListener("click", () => {
    selectModeAndRole(card.dataset.mode, card.dataset.role);
  });
});

function saveProfileAndSession(sessionObj) {
  try {
    const store = JSON.parse(localStorage.getItem("aoun-demo-profiles") || "{}");
    store[sessionObj.email.toLowerCase()] = sessionObj;
    localStorage.setItem("aoun-demo-profiles", JSON.stringify(store));
    localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(sessionObj));
  } catch (_) {}
  try {
    sessionStorage.setItem("aoun-demo-logged", "true");
    sessionStorage.setItem("aoun-demo-role", sessionObj.role);
    sessionStorage.setItem("aoun-demo-email", sessionObj.email);
    sessionStorage.setItem("aoun-demo-name", sessionObj.fullName || "");
    sessionStorage.setItem("aoun-demo-phone", sessionObj.phone || "");
    sessionStorage.setItem("aoun-demo-edu", sessionObj.educationLevel || "bachelor");
    sessionStorage.setItem("aoun-demo-uni", sessionObj.university || "");
    sessionStorage.setItem("aoun-demo-major", sessionObj.major || "");
    sessionStorage.setItem("aoun-demo-skills", JSON.stringify(sessionObj.skills || ["food_aid"]));
  } catch (_) {}
}

function getLocalVolunteerProfile(email) {
  try {
    const store = JSON.parse(localStorage.getItem("aoun-demo-profiles") || "{}");
    return store[email.toLowerCase()] || null;
  } catch (_) {
    return null;
  }
}

authForm.addEventListener("submit", async event => {
  event.preventDefault();
  AounValidate.clearForm(authForm);
  Aoun.message("");

  const role = roleInput.value;
  const authMode = modeInput.value;
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  let firstInvalid = null;

  // 1. التحقق من خانة البريد الإلكتروني
  if (!email) {
    AounValidate.showError(emailInput, "يرجى إدخال البريد الإلكتروني.");
    firstInvalid = firstInvalid || emailInput;
  } else if (!isOfficialRealEmail(email)) {
    AounValidate.showError(emailInput, "هذا البريد الإلكتروني غير رسمي أو وهمي. يرجى استخدام بريد إلكتروني حقيقي وصالح.");
    firstInvalid = firstInvalid || emailInput;
  }

  // 2. التحقق من خانة كلمة المرور
  if (!password) {
    AounValidate.showError(passwordInput, "يرجى إدخال كلمة المرور.");
    firstInvalid = firstInvalid || passwordInput;
  } else {
    const pwCheck = validatePasswordStrength(password);
    if (!pwCheck.valid) {
      pwHintBox.className = "pw-hint-box invalid";
      AounValidate.showError(passwordInput, "كلمة المرور غير مكتملة: يجب أن تحتوي على 8 أحرف على الأقل، وحرف كبير، وحرف صغير، ورمز خاص مثل ($#).");
      firstInvalid = firstInvalid || passwordInput;
    }
  }

  // 3. التحقق من جميع خانات المتطوع عند إنشاء حساب جديد (تظهر رسالة حمراء تحت كل خانة منسية!)
  let sessionPayload = null;
  if (authMode === "register" && role === "volunteer") {
    const rawName = regFullNameInput.value.trim();
    if (!rawName) {
      AounValidate.showError(regFullNameInput, "يرجى إدخال الاسم الكامل.");
      firstInvalid = firstInvalid || regFullNameInput;
    }

    if (!regPhonePicker || regPhonePicker.isEmpty()) {
      AounValidate.showError(regPhoneInput, "يجب عليك تسجيل رقم هاتفك.");
      firstInvalid = firstInvalid || regPhoneInput;
    } else if (!regPhonePicker.isValid()) {
      AounValidate.showError(regPhoneInput, "يرجى إدخال رقم هاتف صحيح بعد اختيار مفتاح الدولة.");
      firstInvalid = firstInvalid || regPhoneInput;
    }

    const uniVal = regUniversityInput.value.trim();
    if (!uniVal) {
      AounValidate.showError(regUniversityInput, "يرجى إدخال اسم الجامعة.");
      firstInvalid = firstInvalid || regUniversityInput;
    }

    const majorVal = regMajorInput.value.trim();
    if (!majorVal) {
      AounValidate.showError(regMajorInput, "يرجى إدخال التخصص الدراسي.");
      firstInvalid = firstInvalid || regMajorInput;
    }

    syncAuthStudyAndAgeWarnings();
    const birthInputEl = authForm.elements.birthDate;
    const birthRaw = (birthInputEl?.value || "").trim();
    const ageNum = calculateAgeFromBirthDate(birthRaw);
    if (!birthRaw || Number.isNaN(ageNum)) {
      AounValidate.showError(birthInputEl, "يرجى إدخال تاريخ الميلاد.");
      firstInvalid = firstInvalid || birthInputEl;
    } else if (ageNum <= 18) {
      AounValidate.showError(birthInputEl, "أنت لست مؤهل لتكون متطوع لأن العمر 18 سنة أو أقل.");
      firstInvalid = firstInvalid || birthInputEl;
    }

    const studyStatusCheck = authForm.elements.studyStatus?.value || "enrolled";
    if (studyStatusCheck === "no_high_school") {
      AounValidate.showError(authForm.elements.studyStatus, "أنت لست مؤهل لتكون متطوع لأنك لم تدرس الثانوية.");
      firstInvalid = firstInvalid || authForm.elements.studyStatus;
    }

    const selectedSkills = Array.from(document.querySelectorAll('input[name="skills"]:checked')).map(el => el.value);
    if (!selectedSkills.length) {
      AounValidate.showError(regSkillsGroup, "يرجى اختيار مهارة واحدة على الأقل.");
      firstInvalid = firstInvalid || regSkillsGroup;
    }

    if (!firstInvalid) {
      const fullName = rawName.toLocaleUpperCase("tr-TR");
      const fullPhone = regPhonePicker.getFullNumber();
      const eduVal = authForm.elements.educationLevel.value;
      const studyStatusVal = authForm.elements.studyStatus ? authForm.elements.studyStatus.value : "enrolled";
      const otherSkillNoteVal = authForm.elements.otherSkillNote ? authForm.elements.otherSkillNote.value.trim() : "";
      const workplaceVal = authForm.elements.workplace ? authForm.elements.workplace.value.trim() : "";
      const eligible = checkVolunteerEligibility(eduVal, studyStatusVal, selectedSkills);
      const primarySkill = selectedSkills[0] || "food_aid";
      sessionPayload = {
        loggedIn: true,
        role: "volunteer",
        email,
        fullName,
        phone: fullPhone,
        educationLevel: eduVal,
        birthDate: birthRaw,
        age: ageNum,
        studyStatus: studyStatusVal,
        workplace: workplaceVal,
        otherSkillNote: otherSkillNoteVal,
        eligibilityStatus: eligible ? "eligible" : "ineligible",
        university: uniVal,
        major: majorVal,
        skill: primarySkill,
        skills: selectedSkills,
        available: eligible
      };
    }
  }

  if (authMode === "register" && role === "requester") {
    if (!reqPhonePicker || reqPhonePicker.isEmpty()) {
      AounValidate.showError(reqPhoneInput, "يجب عليك تسجيل رقم هاتفك.");
      firstInvalid = firstInvalid || reqPhoneInput;
    } else if (!reqPhonePicker.isValid()) {
      AounValidate.showError(reqPhoneInput, "يرجى إدخال رقم هاتف صحيح بعد اختيار مفتاح الدولة.");
      firstInvalid = firstInvalid || reqPhoneInput;
    }
    if (!firstInvalid) {
      sessionPayload = {
        loggedIn: true,
        role: "requester",
        email,
        fullName: email.split("@")[0].toLocaleUpperCase("tr-TR"),
        phone: reqPhonePicker.getFullNumber()
      };
    }
  }

  if (authMode === "register") {
    const termsCb = document.getElementById("terms-agree-cb");
    if (termsCb && !termsCb.checked) {
      AounValidate.showError(termsCb, "يجب الموافقة على الشروط والأحكام لإتمام إنشاء الحساب.");
      firstInvalid = firstInvalid || termsCb;
    }
  }

  if (firstInvalid) {
    if (firstInvalid.focus) firstInvalid.focus();
    return;
  }

  if (!sessionPayload) {
    if (role === "volunteer") {
      const saved = getLocalVolunteerProfile(email);
      sessionPayload = saved ? { ...saved, loggedIn: true, role: "volunteer", email } : {
        loggedIn: true,
        role: "volunteer",
        email,
        fullName: email.split("@")[0].toLocaleUpperCase("tr-TR"),
        phone: "",
        educationLevel: "bachelor",
        university: "",
        major: "",
        skill: "food_aid",
        skills: ["food_aid"],
        available: true
      };
    } else {
      const saved = getLocalVolunteerProfile(email);
      sessionPayload = {
        loggedIn: true,
        role: "requester",
        email,
        fullName: (saved?.fullName || email.split("@")[0]).toLocaleUpperCase("tr-TR")
      };
    }
  }

  // وضع المعاينة المحلية -> انتقال فوري
  if (AOUN_CONFIG.demoMode) {
    saveAccountToVault(email, password, role);
    saveProfileAndSession(sessionPayload);
    location.href = "dashboard.html";
    return;
  }

  // وضع الاتصال الفعلي مع Firebase
  if (!Aoun.auth) return Aoun.message(Aoun.error || "Firebase غير جاهز.", true);

  submitBtn.disabled = true;
  try {
    if (authMode === "register") {
      const cred = await Aoun.auth.createUserWithEmailAndPassword(email, password);
      saveProfileAndSession(sessionPayload);
      if (Aoun.db) {
        const dbDoc = { ...sessionPayload, updatedAt: firebase.firestore.FieldValue.serverTimestamp() };
        delete dbDoc.loggedIn;
        await Aoun.db.collection("volunteers").doc(cred.user.uid).set(dbDoc);
      }
      try {
        Aoun.auth.languageCode = I18n.language;
        cred.user.sendEmailVerification().catch(() => {});
      } catch (_) {}
    } else {
      const cred = await Aoun.auth.signInWithEmailAndPassword(email, password);
      saveProfileAndSession(sessionPayload);
      if (Aoun.db) {
        try {
          const snap = await Aoun.db.collection("volunteers").doc(cred.user.uid).get();
          if (snap.exists) {
            saveProfileAndSession({ ...sessionPayload, ...snap.data(), loggedIn: true, email });
          }
        } catch (_) {}
      }
    }

    sessionStorage.removeItem("aoun-admin-logged");
    localStorage.removeItem("aoun-admin-logged");
    location.href = "dashboard.html";
  } catch (error) {
    Aoun.message(Aoun.errorText(error), true);
  } finally {
    submitBtn.disabled = false;
  }
});

const resetBtn = document.getElementById("reset-password");
resetBtn.addEventListener("click", async () => {
  AounValidate.clearError(emailInput);
  const email = emailInput.value.trim();
  if (!email) {
    AounValidate.showError(emailInput, "يرجى إدخال البريد الإلكتروني.");
    emailInput.focus();
    return;
  }
  if (!isOfficialRealEmail(email)) {
    AounValidate.showError(emailInput, "هذا البريد الإلكتروني غير رسمي أو وهمي. يرجى استخدام بريد إلكتروني حقيقي وصالح.");
    emailInput.focus();
    return;
  }
  if (!Aoun.auth) return Aoun.message("استعادة كلمة المرور تتطلب تفعيل Firebase.", true);
  resetBtn.disabled = true;
  try {
    Aoun.auth.languageCode = I18n.language;
    await Aoun.auth.sendPasswordResetEmail(email);
    Aoun.message("إذا كان البريد مؤهلًا للاستعادة، فستصلك رسالة لإعادة تعيين كلمة المرور.");
  } catch (error) {
    Aoun.message(Aoun.errorText(error), true);
  } finally {
    resetBtn.disabled = false;
  }
});
