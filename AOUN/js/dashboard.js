// صفحة حسابي: إدارة قبول/رفض المهام، قفل المهمة الواحدة، إثبات التنفيذ بالصورة، وعرض سجل المهام المكتملة.
const DEMO_STORE_KEY = "aoun-demo-requests-v3";
const ACTIVE_SESSION_KEY = "aoun-active-session-v1";
const ADMIN_FEED_KEY = "aoun-admin-feed-v1";

const BASE_DEMO_VOLUNTEERS = [
  { uid: "v1", fullName: "AHMED YILMAZ", skill: "logistics", skills: ["logistics", "food_aid"], available: true },
  { uid: "v2", fullName: "MEHMET KAYA", skill: "logistics", skills: ["logistics"], available: true },
  { uid: "v3", fullName: "SARA ALI", skill: "translation", skills: ["translation", "food_aid"], available: true },
  { uid: "v4", fullName: "OMAR HASSAN", skill: "food_aid", skills: ["food_aid", "shelter"], available: true },
  { uid: "v5", fullName: "FATMA DEMIR", skill: "first_aid", skills: ["first_aid", "vulnerable_care"], available: true },
  { uid: "v6", fullName: "KHALID MANSOUR", skill: "search_rescue", skills: ["search_rescue", "technical_debris"], available: true }
];

const defaultDemoRequests = [
  {
    id: "d1",
    title: "توزيع سلال غذائية",
    details: "توفير سلال غذائية لـ 4 عائلات في حي Cumhuriyet",
    skill: "food_aid",
    latitude: 39.750,
    longitude: 37.013,
    status: "dispatched",
    assignedVolunteerIds: ["v1", "v3", "v4"],
    assignedVolunteerNames: ["AHMED YILMAZ", "SARA ALI", "OMAR HASSAN"],
    rejectedByIds: [],
    rejectedByNames: [],
    acceptedById: "",
    acceptedByName: "",
    proofPhotoDataUrl: "",
    completionNote: ""
  },
  {
    id: "d2",
    title: "مساعدة في الترجمة",
    details: "مترجم عربي-تركي في مستشفى الجامعة",
    skill: "translation",
    latitude: 39.743,
    longitude: 37.025,
    status: "dispatched",
    assignedVolunteerIds: ["v3"],
    assignedVolunteerNames: ["SARA ALI"],
    rejectedByIds: [],
    rejectedByNames: [],
    acceptedById: "",
    acceptedByName: "",
    proofPhotoDataUrl: "",
    completionNote: ""
  },
  {
    id: "d3",
    title: "نقل خيام وبطانيات",
    details: "شاحنة نقل صغيرة مطلوبة في سيفاس",
    skill: "logistics",
    latitude: 39.759,
    longitude: 37.020,
    status: "dispatched",
    assignedVolunteerIds: ["v1", "v2"],
    assignedVolunteerNames: ["AHMED YILMAZ", "MEHMET KAYA"],
    rejectedByIds: [],
    rejectedByNames: [],
    acceptedById: "",
    acceptedByName: "",
    proofPhotoDataUrl: "",
    completionNote: ""
  }
];

function loadDemoRequests() {
  try {
    const saved = JSON.parse(localStorage.getItem(DEMO_STORE_KEY));
    if (Array.isArray(saved) && saved.length) return saved;
  } catch (_) {}
  return JSON.parse(JSON.stringify(defaultDemoRequests));
}
function saveDemoRequests(list) {
  try { localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(list)); } catch (_) {}
}

function pushAdminNotification(type, textKey, params = {}) {
  try {
    const feed = JSON.parse(localStorage.getItem(ADMIN_FEED_KEY) || "[]");
    feed.unshift({
      id: "ev_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      type,
      textKey,
      params,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    });
    localStorage.setItem(ADMIN_FEED_KEY, JSON.stringify(feed.slice(0, 30)));
  } catch (_) {}
}

function getAllDemoVolunteersPool() {
  const pool = [...BASE_DEMO_VOLUNTEERS];
  try {
    const store = JSON.parse(localStorage.getItem("aoun-demo-profiles") || "{}");
    Object.values(store).forEach(p => {
      if (p && p.role === "volunteer" && p.email) {
        const uid = "demo_" + p.email.toLowerCase();
        if (!pool.some(v => v.uid === uid)) {
          pool.push({
            uid,
            fullName: (p.fullName || p.email.split("@")[0]).toLocaleUpperCase("tr-TR"),
            skill: p.skill || "food_aid",
            skills: Array.isArray(p.skills) && p.skills.length ? p.skills : [p.skill || "food_aid"],
            available: p.available !== false
          });
        }
      }
    });
  } catch (_) {}
  return pool;
}

const dashPhonePicker = window.AounPhonePicker ? AounPhonePicker.attach(document.getElementById("dash-phone-picker")) : null;

function compressImageFile(file, callback) {
  const reader = new FileReader();
  reader.onload = e => {
    const tempImg = new Image();
    tempImg.onload = () => {
      const canvas = document.createElement("canvas");
      const maxW = 640;
      const scale = Math.min(1, maxW / tempImg.width);
      canvas.width = tempImg.width * scale;
      canvas.height = tempImg.height * scale;
      canvas.getContext("2d").drawImage(tempImg, 0, 0, canvas.width, canvas.height);
      callback(canvas.toDataURL("image/jpeg", 0.72));
    };
    tempImg.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

let requests = AOUN_CONFIG.demoMode ? loadDemoRequests() : [];
let currentUser = null;
let currentVolunteerUid = "";
let currentRole = sessionStorage.getItem("aoun-demo-role") || "volunteer";
let currentDisplayName = sessionStorage.getItem("aoun-demo-name") || "";
let currentPhone = sessionStorage.getItem("aoun-demo-phone") || "";
let currentUniversity = sessionStorage.getItem("aoun-demo-uni") || "";
let currentMajor = sessionStorage.getItem("aoun-demo-major") || "";
let currentSkillsList = ["food_aid"];
let unsubscribe = null;
let sessionVersion = 0;
let attachedPhotoDataUrl = "";
const proofDrafts = {}; // { [requestId]: { photoDataUrl, note } }

const profileForm = document.getElementById("profile-form");
const requestForm = document.getElementById("request-form");
const filter = document.getElementById("filter");
const guestLockCard = document.getElementById("guest-lock-card");
const dashboardContent = document.getElementById("dashboard-content");
const welcomeBanner = document.getElementById("welcome-banner");
const logoutBtn = document.getElementById("logout");
const lockNoticeBanner = document.getElementById("single-task-lock-notice");

profileForm.elements.fullName.addEventListener("input", () => {
  const el = profileForm.elements.fullName;
  const start = el.selectionStart;
  const end = el.selectionEnd;
  el.value = el.value.toLocaleUpperCase("tr-TR");
  el.setSelectionRange(start, end);
});



document.getElementById("request-photo").addEventListener("change", event => {
  const file = event.target.files?.[0];
  const box = document.getElementById("photo-preview-box");
  const img = document.getElementById("photo-preview-img");
  if (!file) { attachedPhotoDataUrl = ""; box.hidden = true; return; }
  const authStatus = document.getElementById("photo-authenticity-status");
  if (file.size < 2048) {
    if (authStatus) { authStatus.className = "small mt-1 text-danger fw-bold"; I18n.setText(authStatus, "تحذير: حجم الصورة صغير جداً وقد تكون وهمية أو غير حقيقية."); }
  }
  compressImageFile(file, dataUrl => {
    attachedPhotoDataUrl = dataUrl;
    img.src = dataUrl;
    box.hidden = false;
    if (authStatus && file.size >= 2048) {
      authStatus.className = "small mt-1 text-success fw-bold";
      I18n.setText(authStatus, "تم فحص الصورة مبدئياً وسيتم التحقق من واقعيتها من قبل الإدارة.");
    }
  });
});

function showGuestBlocked() {
  welcomeBanner.hidden = true;
  dashboardContent.hidden = true;
  guestLockCard.hidden = false;
  logoutBtn.hidden = true;
  I18n.setText(document.getElementById("user-label"), "سجّل الدخول من صفحة الحساب لحفظ بياناتك وعرض طلباتك.");
  Aoun.message("يرجى تسجيل الدخول أولاً للوصول إلى حسابك.", true);
}



function calculateAgeFromBirthDate(birthDateStr) {
  if (!birthDateStr) return NaN;
  const parts = birthDateStr.split("-");
  if (parts.length !== 3) return NaN;
  const dob = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(dob.getTime())) return NaN;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const mDiff = now.getMonth() - dob.getMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getDate() < dob.getDate())) age--;
  return age;
}

function syncDashStudyAndAgeWarnings() {
  const studyEl = profileForm.elements.studyStatus;
  const birthEl = profileForm.elements.birthDate;
  const uniLabel = document.getElementById("dash-university-label");
  const studyNotice = document.getElementById("dash-study-status-notice");
  const ageWarn = document.getElementById("dash-age-warning");
  if (!studyEl || !uniLabel || !studyNotice || !ageWarn) return;

  const stVal = studyEl.value;
  const workWrap = document.getElementById("dash-workplace-wrap");
  const gradNotice = document.getElementById("dash-grad-work-notice");
  if (workWrap) workWrap.hidden = (stVal !== "graduated");
  if (stVal === "graduated") {
    if (gradNotice) {
      gradNotice.hidden = false;
      I18n.setText(gradNotice, "في أي مجال تعمل؟ إذا كنت لا تعمل اكتب أنك لا تعمل.");
    }
    I18n.setText(uniLabel, "الجامعة");
    studyNotice.hidden = true;
  } else if (stVal === "no_university") {
    I18n.setText(uniLabel, "المدرسة الثانوية");
    studyNotice.hidden = false;
    I18n.setText(studyNotice, "إذا لم تكن طالب جامعي قم بكتابة اسم الثانوية الخاص بك.");
  } else if (stVal === "no_high_school") {
    I18n.setText(uniLabel, "الجامعة");
    studyNotice.hidden = false;
    I18n.setText(studyNotice, "أنت لست مؤهل لتكون متطوع لأنك لم تدرس الثانوية.");
  } else {
    I18n.setText(uniLabel, "الجامعة");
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
profileForm.elements.studyStatus?.addEventListener("change", syncDashStudyAndAgeWarnings);
profileForm.elements.birthDate?.addEventListener("change", syncDashStudyAndAgeWarnings);
document.addEventListener("languagechange", syncDashStudyAndAgeWarnings);

function renderVolunteerSkillsAndEligibility() {
  const badgesBox = document.getElementById("volunteer-skills-badges");
  const warnBox = document.getElementById("dash-eligibility-warning");
  if (badgesBox) {
    badgesBox.replaceChildren();
    const list = Array.isArray(currentSkillsList) && currentSkillsList.length ? currentSkillsList : [profileForm.elements.skill.value || "food_aid"];
    list.forEach(sk => {
      const pill = document.createElement("span");
      pill.className = "skill-tag-pill";
      pill.textContent = I18n.t(sk);
      badgesBox.append(pill);
    });
  }
  if (warnBox) {
    const eduVal = profileForm.elements.educationLevel.value;
    const studyVal = profileForm.elements.studyStatus ? profileForm.elements.studyStatus.value : "enrolled";
    const skillsArr = Array.isArray(currentSkillsList) ? currentSkillsList : [];
    const ineligible = (eduVal === "primary" || eduVal === "other" || studyVal === "no_high_school" || (skillsArr.length === 1 && skillsArr[0] === "other"));
    warnBox.hidden = !ineligible;
    if (ineligible) {
      I18n.setText(warnBox, "تنبيه الأهلية: هذا الملف غير مؤهل ليصبح من ضمن المتطوعين الميدانيين بسبب المستوى التعليمي أو اختيار مهارات غير معتمدة.");
    }
  }
}

function updateWelcomeBanner() {
  const badge = document.getElementById("welcome-role-badge");
  const title = document.getElementById("welcome-title");
  const sub = document.getElementById("welcome-subtitle");
  welcomeBanner.hidden = false;

  if (currentRole === "volunteer") {
    I18n.setText(badge, "متطوع");
    I18n.setText(title, "مرحباً بك يا {name}! ملفك التطوعي ومهامك الميدانية جاهزة.", true, { name: currentDisplayName });
    const parts = [];
    const uniMajor = [currentUniversity, currentMajor].filter(Boolean).join(" — ");
    if (uniMajor) parts.push(uniMajor);
    if (currentPhone) parts.push(currentPhone);
    const translatedSkills = currentSkillsList.map(s => I18n.t(s)).join(" · ");
    if (translatedSkills) parts.push(translatedSkills);
    sub.textContent = parts.join("  |  ");
  } else {
    I18n.setText(badge, "متضرر / محتاج مساعدة");
    I18n.setText(title, "مرحباً بك يا {name}! يمكنك إرسال طلب المساعدة ومتابعة حالته من هنا.", true, { name: currentDisplayName });
    I18n.setText(sub, "طلباتي ومتابعة الحالة");
  }
}

function applyRoleLayout(role) {
  currentRole = role;
  const volCol = document.getElementById("volunteer-profile-col");
  const mapCol = document.getElementById("map-col");
  const reqFormCol = document.getElementById("request-form-col");
  const reqListCol = document.getElementById("request-list-col");
  const listHeading = document.getElementById("list-heading");

  guestLockCard.hidden = true;
  dashboardContent.hidden = false;
  logoutBtn.hidden = false;

  if (role === "requester") {
    volCol.hidden = true;
    mapCol.className = "col-12";
    reqFormCol.hidden = false;
    reqListCol.className = "col-lg-6";
    lockNoticeBanner.hidden = true;
    I18n.setText(listHeading, "طلباتي ومتابعة الحالة");
  } else {
    volCol.hidden = false;
    mapCol.className = "col-lg-8";
    reqFormCol.hidden = true;
    reqListCol.className = "col-12";
    I18n.setText(listHeading, "المهام الميدانية الموجهة إليّ");
  }

  if (AounMap.map) setTimeout(() => AounMap.map.invalidateSize(), 100);
}

function statusMeta(status) {
  if (status === "dispatched" || status === "active") {
    return { label: "بانتظار قبول المتطوع", cls: "status-dispatched" };
  }
  if (status === "in_progress") {
    return { label: "قيد التنفيذ", cls: "status-active" };
  }
  if (status === "verification_pending") {
    return { label: "بانتظار تأكيد الإدارة", cls: "status-verify" };
  }
  if (status === "completed") {
    return { label: "مكتملة ومعتمدة", cls: "status-completed" };
  }
  return { label: "قيد الانتظار", cls: "status-pending" };
}

// 1. قبول المهمة الميدانية من قِبل المتطوع (مع منع قبول أكثر من مهمة واحدة)
async function handleAcceptTask(item, ongoingTask) {
  if (ongoingTask) {
    Aoun.message("لا يمكنك قبول مهمة جديدة قبل إتمام مهمتك الحالية وإرسال صورة الإثبات واعتمادها من الإدارة.", true);
    return;
  }

  if (AOUN_CONFIG.demoMode) {
    item.status = "in_progress";
    item.acceptedById = currentVolunteerUid;
    item.acceptedByName = currentDisplayName;
    saveDemoRequests(requests);
    pushAdminNotification("accept", "إشعار قبول مهمة: قبل المتطوع ({volunteer}) مهمة \"{title}\".", {
      volunteer: currentDisplayName,
      title: (window.AOUN_TRANSLATIONS && window.AOUN_TRANSLATIONS[item.title]) ? item.title : (item.titleTr || item.title)
    });
    renderRequests();
    Aoun.message("تم قبول المهمة بنجاح! نفّذ المهمة ثم أرسل صورة الإثبات لاعتمادها من الإدارة.");
    return;
  }

  if (Aoun.db && item.id && currentUser) {
    try {
      await Aoun.db.collection("requests").doc(item.id).update({
        status: "in_progress",
        acceptedById: currentUser.uid,
        acceptedByName: currentDisplayName,
        lastEventType: "accepted",
        lastEventNote: `${currentDisplayName} accepted task`,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      Aoun.message("تم قبول المهمة بنجاح! نفّذ المهمة ثم أرسل صورة الإثبات لاعتمادها من الإدارة.");
    } catch (err) {
      Aoun.message(Aoun.errorText(err), true);
    }
  }
}

// 2. رفض المهمة الميدانية من قِبل المتطوع -> إشعار الأدمن + تحويل تلقائي لمتطوعين آخرين بنفس التخصص
async function handleRejectTask(item) {
  if (AOUN_CONFIG.demoMode) {
    const rejIds = Array.isArray(item.rejectedByIds) ? [...item.rejectedByIds] : [];
    const rejNames = Array.isArray(item.rejectedByNames) ? [...item.rejectedByNames] : [];
    if (!rejIds.includes(currentVolunteerUid)) rejIds.push(currentVolunteerUid);
    if (!rejNames.includes(currentDisplayName)) rejNames.push(currentDisplayName);
    item.rejectedByIds = rejIds;
    item.rejectedByNames = rejNames;

    // البحث التلقائي عن متطوعين آخرين لديهم نفس التخصص ولم يرفضوا المهمة
    const pool = getAllDemoVolunteersPool();
    const nextVols = pool.filter(v =>
      v.available !== false &&
      (v.skill === item.skill || (Array.isArray(v.skills) && v.skills.includes(item.skill))) &&
      !rejIds.includes(v.uid)
    );
    item.assignedVolunteerIds = nextVols.map(v => v.uid);
    item.assignedVolunteerNames = nextVols.map(v => v.fullName);
    item.status = "dispatched";
    saveDemoRequests(requests);

    if (nextVols.length) {
      pushAdminNotification("reject", "إشعار رفض وتحويل تلقائي: اعتذر المتطوع ({volunteer}) عن مهمة \"{title}\"، وتم تحويلها تلقائياً إلى ({count}) متطوعين آخرين في نفس التخصص.", {
        volunteer: currentDisplayName,
        title: (window.AOUN_TRANSLATIONS && window.AOUN_TRANSLATIONS[item.title]) ? item.title : (item.titleTr || item.title),
        count: nextVols.length
      });
    } else {
      pushAdminNotification("reject", "إشعار رفض: اعتذر المتطوع ({volunteer}) عن مهمة \"{title}\" ولا يوجد متطوعون آخرون متاحون حالياً في هذا التخصص.", {
        volunteer: currentDisplayName,
        title: (window.AOUN_TRANSLATIONS && window.AOUN_TRANSLATIONS[item.title]) ? item.title : (item.titleTr || item.title)
      });
    }

    renderRequests();
    Aoun.message("تم تسجيل اعتذارك عن المهمة وإبلاغ الإدارة وتحويلها تلقائياً لمتطوعين آخرين في نفس التخصص.");
    return;
  }

  if (Aoun.db && item.id && currentUser) {
    try {
      const rejIds = Array.isArray(item.rejectedByIds) ? [...item.rejectedByIds] : [];
      const rejNames = Array.isArray(item.rejectedByNames) ? [...item.rejectedByNames] : [];
      if (!rejIds.includes(currentUser.uid)) rejIds.push(currentUser.uid);
      if (!rejNames.includes(currentDisplayName)) rejNames.push(currentDisplayName);

      // محاولة إيجاد متطوعين آخرين في نفس التخصص
      let nextIds = (item.assignedVolunteerIds || []).filter(id => !rejIds.includes(id));
      let nextNames = (item.assignedVolunteerNames || []).filter(n => !rejNames.includes(n));
      try {
        const snap = await Aoun.db.collection("volunteers").where("role", "==", "volunteer").get();
        const candidates = snap.docs
          .map(d => ({ uid: d.id, ...d.data() }))
          .filter(v =>
            v.available !== false &&
            (v.skill === item.skill || (Array.isArray(v.skills) && v.skills.includes(item.skill))) &&
            !rejIds.includes(v.uid)
          );
        if (candidates.length) {
          nextIds = candidates.map(c => c.uid);
          nextNames = candidates.map(c => c.fullName);
        }
      } catch (_) {}

      await Aoun.db.collection("requests").doc(item.id).update({
        status: "dispatched",
        rejectedByIds: rejIds,
        rejectedByNames: rejNames,
        assignedVolunteerIds: nextIds,
        assignedVolunteerNames: nextNames,
        lastEventType: "rejected",
        lastEventNote: `${currentDisplayName} rejected task; auto-rerouted to ${nextIds.length} volunteers`,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      Aoun.message("تم تسجيل اعتذارك عن المهمة وإبلاغ الإدارة وتحويلها تلقائياً لمتطوعين آخرين في نفس التخصص.");
    } catch (err) {
      Aoun.message(Aoun.errorText(err), true);
    }
  }
}

// 3. إرسال صورة إثبات تنفيذ المهمة إلى الإدارة للتأكيد والاعتماد
async function handleSubmitProof(item) {
  const draft = proofDrafts[item.id] || {};
  if (!draft.photoDataUrl) {
    Aoun.message("يرجى إرفاق صورة تثبت تنفيذ المهمة قبل الإرسال إلى الإدارة.", true);
    return;
  }

  if (AOUN_CONFIG.demoMode) {
    item.status = "verification_pending";
    item.proofPhotoDataUrl = draft.photoDataUrl;
    item.completionNote = (draft.note || "").trim();
    saveDemoRequests(requests);
    pushAdminNotification("proof", "إثبات تنفيذ مهمة: أرسل المتطوع ({volunteer}) صورة إثبات لإتمام مهمة \"{title}\" بانتظار تأكيد الإدارة.", {
      volunteer: currentDisplayName,
      title: (window.AOUN_TRANSLATIONS && window.AOUN_TRANSLATIONS[item.title]) ? item.title : (item.titleTr || item.title)
    });
    renderRequests();
    Aoun.message("تم إرسال صورة إثبات التنفيذ إلى الإدارة! ستنتقل المهمة إلى سجل المهام المكتملة فور اعتمادها.");
    return;
  }

  if (Aoun.db && item.id) {
    try {
      await Aoun.db.collection("requests").doc(item.id).update({
        status: "verification_pending",
        proofPhotoDataUrl: draft.photoDataUrl,
        completionNote: (draft.note || "").trim(),
        lastEventType: "proof_submitted",
        lastEventNote: `${currentDisplayName} uploaded proof photo`,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      Aoun.message("تم إرسال صورة إثبات التنفيذ إلى الإدارة! ستنتقل المهمة إلى سجل المهام المكتملة فور اعتمادها.");
    } catch (err) {
      Aoun.message(Aoun.errorText(err), true);
    }
  }
}

function renderVolunteerTaskCard(item, mode, ongoingTask) {
  const card = document.createElement("article");
  card.className = "task-card-box" +
    (mode === "ongoing" ? " ongoing-highlight" : mode === "completed" ? " completed-highlight" : "");

  const headerRow = document.createElement("div");
  headerRow.className = "d-flex justify-content-between align-items-center flex-wrap gap-2";

  const title = document.createElement("h3");
  title.className = "h6 fw-bold mb-0";
  const hasDictTitle = Boolean(window.AOUN_TRANSLATIONS && window.AOUN_TRANSLATIONS[item.title]);
  title.textContent = hasDictTitle ? I18n.t(item.title) : (I18n.language === "tr" ? (item.titleTr || item.title) : (item.sourceLang === I18n.language ? item.title : (item.titleTr || item.title)));
  if (!hasDictTitle && window.AounAutoTranslate && I18n.language !== "tr" && item.sourceLang !== I18n.language) {
    AounAutoTranslate.translate(item.titleTr || item.title, I18n.language, "tr").then(trText => {
      if (trText) title.textContent = trText;
    });
  }

  const st = statusMeta(item.status);
  const badge = document.createElement("span");
  badge.className = `status-pill ${st.cls}`;
  badge.textContent = I18n.t(st.label);

  headerRow.append(title, badge);

  const detail = document.createElement("p");
  detail.className = "muted small mb-1 mt-1";
  const hasDictDet = Boolean(item.details && window.AOUN_TRANSLATIONS && window.AOUN_TRANSLATIONS[item.details]);
  const initialDet = !item.details ? "" : (hasDictDet ? I18n.t(item.details) : (I18n.language === "tr" ? (item.detailsTr || item.details) : (item.sourceLang === I18n.language ? item.details : (item.detailsTr || item.details))));
  detail.textContent = I18n.t(item.skill) + (initialDet ? " — " + initialDet : "");
  if (item.details && !hasDictDet && window.AounAutoTranslate && I18n.language !== "tr" && item.sourceLang !== I18n.language) {
    AounAutoTranslate.translate(item.detailsTr || item.details, I18n.language, "tr").then(trDet => {
      if (trDet) detail.textContent = I18n.t(item.skill) + " — " + trDet;
    });
  }

  card.append(headerRow, detail);

  if (item.photoDataUrl) {
    const reqImg = document.createElement("img");
    reqImg.src = item.photoDataUrl;
    reqImg.alt = item.title;
    reqImg.className = "task-thumb";
    card.append(reqImg);
  }

  // الحالة أ: مهمة جديدة موجهة للمتطوع -> أزرار قبول أو رفض
  if (mode === "incoming") {
    const actionsDiv = document.createElement("div");
    actionsDiv.className = "d-flex gap-2 flex-wrap mt-3";

    const acceptBtn = document.createElement("button");
    acceptBtn.type = "button";
    acceptBtn.className = "btn btn-sm btn-primary";
    acceptBtn.textContent = I18n.t("قبول المهمة");
    if (ongoingTask) {
      acceptBtn.disabled = true;
      acceptBtn.title = I18n.t("أتمم مهمتك الحالية أولاً");
    }
    acceptBtn.addEventListener("click", () => handleAcceptTask(item, ongoingTask));

    const rejectBtn = document.createElement("button");
    rejectBtn.type = "button";
    rejectBtn.className = "btn btn-sm btn-outline-danger";
    rejectBtn.textContent = I18n.t("رفض المهمة");
    rejectBtn.addEventListener("click", () => handleRejectTask(item));

    actionsDiv.append(acceptBtn, rejectBtn);
    card.append(actionsDiv);
  }

  // الحالة ب: المهمة الحالية التي قبلها المتطوع -> إرسال صورة إثبات أو انتظار تأكيد الإدارة
  if (mode === "ongoing") {
    if (item.status === "in_progress") {
      const proofPanel = document.createElement("div");
      proofPanel.className = "proof-upload-panel";

      const pLabel = document.createElement("label");
      pLabel.className = "form-label mt-0";
      pLabel.textContent = I18n.t("إثبات تنفيذ المهمة (أرفق صورة من الموقع)");

      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = "image/*";
      fileInput.className = "form-control form-control-sm mt-1";

      const previewImg = document.createElement("img");
      previewImg.className = "task-thumb mt-2";
      previewImg.alt = "Proof";
      if (proofDrafts[item.id]?.photoDataUrl) {
        previewImg.src = proofDrafts[item.id].photoDataUrl;
        previewImg.hidden = false;
      } else {
        previewImg.hidden = true;
      }

      fileInput.addEventListener("change", e => {
        const file = e.target.files?.[0];
        if (!file) return;
        compressImageFile(file, dataUrl => {
          proofDrafts[item.id] = { ...(proofDrafts[item.id] || {}), photoDataUrl: dataUrl };
          previewImg.src = dataUrl;
          previewImg.hidden = false;
        });
      });

      const noteInput = document.createElement("input");
      noteInput.type = "text";
      noteInput.className = "form-control form-control-sm mt-2";
      noteInput.placeholder = I18n.t("ملاحظة مختصرة حول التنفيذ (اختياري)");
      noteInput.value = proofDrafts[item.id]?.note || "";
      noteInput.addEventListener("input", () => {
        proofDrafts[item.id] = { ...(proofDrafts[item.id] || {}), note: noteInput.value };
      });

      const submitProofBtn = document.createElement("button");
      submitProofBtn.type = "button";
      submitProofBtn.className = "btn btn-sm btn-success mt-3";
      submitProofBtn.textContent = I18n.t("إرسال صورة الإثبات للإدارة");
      submitProofBtn.addEventListener("click", () => handleSubmitProof(item));

      proofPanel.append(pLabel, fileInput, previewImg, noteInput, submitProofBtn);
      card.append(proofPanel);
    } else if (item.status === "verification_pending") {
      const waitNote = document.createElement("p");
      waitNote.className = "small fw-bold mt-2 mb-1";
      waitNote.style.color = "#86198f";
      waitNote.textContent = I18n.t("تم إرسال صورة الإثبات، وبانتظار مراجعة وتأكيد الإدارة قبل الانتقال لمهمة أخرى.");
      card.append(waitNote);

      if (item.proofPhotoDataUrl) {
        const proofThumb = document.createElement("img");
        proofThumb.src = item.proofPhotoDataUrl;
        proofThumb.alt = "Proof";
        proofThumb.className = "task-thumb";
        card.append(proofThumb);
      }
    }
  }

  // الحالة ج: سجل المهام المكتملة والمعتمدة أو ذات التقييم العكسي
  if (mode === "completed") {
    if (item.reverseRating) {
      const rr = document.createElement('span');
      rr.className = 'reverse-rating-pill mb-1 d-inline-block';
      rr.textContent = I18n.t('تقييم عكسي للمتطوع: العملية غير مكتملة');
      card.append(rr);
    }
    if (item.completionNote) {
      const cNote = document.createElement("p");
      cNote.className = "small text-success mb-1 mt-1";
      cNote.textContent = item.completionNote;
      card.append(cNote);
    }
    if (item.proofPhotoDataUrl) {
      const proofThumb = document.createElement("img");
      proofThumb.src = item.proofPhotoDataUrl;
      proofThumb.alt = item.title;
      proofThumb.className = "task-thumb";
      card.append(proofThumb);
    }
  }

  return card;
}

function renderRequests() {
  const list = document.getElementById("request-list");
  list.replaceChildren();

  if (currentRole === "requester") {
    lockNoticeBanner.hidden = true;
    const visible = requests.filter(item => !filter.value || item.skill === filter.value);
    if (!visible.length) {
      const empty = document.createElement("p");
      empty.className = "muted mt-3";
      I18n.setText(empty, "لا توجد طلبات في هذا العرض.");
      list.append(empty);
    }
    visible.forEach(item => {
      const article = document.createElement("article");
      article.className = "task";

      const headerRow = document.createElement("div");
      headerRow.className = "d-flex justify-content-between align-items-center flex-wrap gap-2";

      const title = document.createElement("h3");
      title.className = "mb-0";
      title.textContent = I18n.t(item.title);

      const st = statusMeta(item.status);
      const badge = document.createElement("span");
      badge.className = `status-pill ${st.cls}`;
      badge.textContent = I18n.t(st.label);

      headerRow.append(title, badge);

      const detail = document.createElement("p");
      detail.className = "muted mb-1 mt-1";
      detail.textContent = I18n.t(item.skill) + (item.details ? " — " + I18n.t(item.details) : "");

      article.append(headerRow, detail);
      if (item.reverseRating) {
        const rr = document.createElement('span');
        rr.className = 'reverse-rating-pill mt-1';
        rr.textContent = I18n.t('تقييم عكسي للمتطوع: العملية غير مكتملة');
        article.append(rr);
      }

      if (item.photoDataUrl) {
        const thumb = document.createElement("img");
        thumb.src = item.photoDataUrl;
        thumb.alt = item.title;
        thumb.className = "task-thumb";
        article.append(thumb);
      }
      list.append(article);
    });
    try { AounMap.render(visible); } catch (_) {}
    return;
  }

  // === عرض المتطوع: تقسيم واضح إلى 3 أقسام ===
  // 1. المهام الخاصة بهذا المتطوع في demoMode أو Firebase
  let volVisible = requests.filter(item => {
    if (filter.value && item.skill !== filter.value) return false;
    const rejectedByMe = Array.isArray(item.rejectedByIds) && item.rejectedByIds.includes(currentVolunteerUid);
    if (rejectedByMe) return false;

    if (AOUN_CONFIG.demoMode) {
      // في وضع المعاينة: تظهر المهام التي قبلها أو أنجزها هذا المتطوع، أو المهام الموجهة لتخصصه ولم يقبلها متطوع آخر بعد
      if (item.acceptedById === currentVolunteerUid) return true;
      if ((item.status === "dispatched" || item.status === "active") && !item.acceptedById) {
        return currentSkillsList.includes(item.skill);
      }
      return false;
    } else {
      return (Array.isArray(item.assignedVolunteerIds) && item.assignedVolunteerIds.includes(currentVolunteerUid)) ||
             item.acceptedById === currentVolunteerUid;
    }
  });

  // المهمة الواحدة قيد التنفيذ أو بانتظار تأكيد الإدارة
  const ongoingTask = volVisible.find(
    item => item.acceptedById === currentVolunteerUid && (item.status === "in_progress" || item.status === "verification_pending")
  ) || null;

  // إظهار أو إخفاء تنبيه قفل المهمة الواحدة
  lockNoticeBanner.hidden = !ongoingTask;
  if (ongoingTask) {
    I18n.setText(lockNoticeBanner, "لديك مهمة قيد التنفيذ حالياً. لا يمكنك قبول مهمة أخرى إلا بعد إتمامها وإرسال صورة الإثبات واعتمادها من الإدارة.");
  }

  // المهام الجديدة الموجهة للمتطوع (بانتظار القبول أو الرفض)
  const incomingTasks = volVisible.filter(
    item => (item.status === "dispatched" || item.status === "active") && !item.acceptedById
  );

  // سجل المهام المكتملة والمعتمدة من الإدارة لهذا المتطوع
  const completedTasks = volVisible.filter(
    item => (item.status === "completed" || item.reverseRating) && (item.acceptedById === currentVolunteerUid || AOUN_CONFIG.demoMode)
  );

  // القسم 1: المهمة الحالية قيد التنفيذ
  if (ongoingTask) {
    const sec1 = document.createElement("div");
    sec1.className = "task-section-block";
    const h1 = document.createElement("div");
    h1.className = "task-section-title";
    h1.textContent = I18n.t("المهمة الحالية قيد التنفيذ (مهمة واحدة نشطة)");
    sec1.append(h1, renderVolunteerTaskCard(ongoingTask, "ongoing", ongoingTask));
    list.append(sec1);
  }

  // القسم 2: المهام الميدانية الجديدة الموجهة إليك
  const sec2 = document.createElement("div");
  sec2.className = "task-section-block";
  const h2 = document.createElement("div");
  h2.className = "task-section-title";
  h2.textContent = `${I18n.t("المهام الميدانية الموجهة إليك (اختر قبول أو رفض)")} (${incomingTasks.length})`;
  sec2.append(h2);

  if (!incomingTasks.length) {
    const empty2 = document.createElement("p");
    empty2.className = "muted small";
    I18n.setText(empty2, "لا توجد مهام جديدة بانتظار القبول حالياً.");
    sec2.append(empty2);
  } else {
    incomingTasks.forEach(t => sec2.append(renderVolunteerTaskCard(t, "incoming", ongoingTask)));
  }
  list.append(sec2);

  // القسم 3: سجل المهام المكتملة والمعتمدة من الإدارة
  const sec3 = document.createElement("div");
  sec3.className = "task-section-block";
  const h3 = document.createElement("div");
  h3.className = "task-section-title";
  h3.textContent = `${I18n.t("سجل المهام المكتملة والمعتمدة")} (${completedTasks.length})`;
  sec3.append(h3);

  if (!completedTasks.length) {
    const empty3 = document.createElement("p");
    empty3.className = "muted small";
    I18n.setText(empty3, "لم يتم اعتماد أي مهمة مكتملة في سجلك بعد.");
    sec3.append(empty3);
  } else {
    completedTasks.forEach(t => sec3.append(renderVolunteerTaskCard(t, "completed", ongoingTask)));
  }
  list.append(sec3);

  try { AounMap.render(volVisible); } catch (_) {}
}

function enableForms(enabled) {
  document.getElementById("profile-fields").disabled = !enabled;
  document.getElementById("request-fields").disabled = !enabled;
}

try { AounMap.start(); } catch (_) {}
filter.addEventListener("change", renderRequests);

function hydrateUserDashboard(pData, emailAddr) {
  currentRole = pData.role === "requester" ? "requester" : "volunteer";
  currentDisplayName = (pData.fullName || emailAddr.split("@")[0]).toLocaleUpperCase("tr-TR");
  currentPhone = pData.phone || "";
  currentUniversity = pData.university || "";
  currentMajor = pData.major || "";
  currentSkillsList = (Array.isArray(pData.skills) && pData.skills.length ? pData.skills : [pData.skill || "food_aid"]).filter(Boolean);

  if (currentRole === "volunteer") {
    profileForm.elements.fullName.value = currentDisplayName;
    if (dashPhonePicker) dashPhonePicker.setValue(currentPhone); else profileForm.elements.phone.value = currentPhone;
    profileForm.elements.educationLevel.value = pData.educationLevel || "bachelor";
    profileForm.elements.university.value = currentUniversity;
    profileForm.elements.major.value = currentMajor;
    profileForm.elements.skill.value = currentSkillsList[0] || "food_aid";
    if (profileForm.elements.studyStatus) profileForm.elements.studyStatus.value = pData.studyStatus || 'enrolled';
    if (profileForm.elements.birthDate && pData.birthDate) profileForm.elements.birthDate.value = pData.birthDate;
    if (profileForm.elements.workplace && pData.workplace) profileForm.elements.workplace.value = pData.workplace;
    profileForm.elements.available.checked = pData.available !== false;
    syncDashStudyAndAgeWarnings();
    renderVolunteerSkillsAndEligibility();
  }

  applyRoleLayout(currentRole);
  enableForms(true);
  updateWelcomeBanner();
  I18n.setText(document.getElementById("user-label"), emailAddr, false);
  renderRequests();
}

function getCachedSessionData() {
  try {
    const active = JSON.parse(localStorage.getItem(ACTIVE_SESSION_KEY) || "null");
    if (active && active.loggedIn && active.email) return active;
  } catch (_) {}
  if (sessionStorage.getItem("aoun-demo-logged") === "true") {
    const email = sessionStorage.getItem("aoun-demo-email") || "user@aoun.org";
    let savedLocal = null;
    try {
      const store = JSON.parse(localStorage.getItem("aoun-demo-profiles") || "{}");
      savedLocal = store[email.toLowerCase()] || null;
    } catch (_) {}
    let skills = ["food_aid"];
    try {
      const s = JSON.parse(sessionStorage.getItem("aoun-demo-skills") || "null") || savedLocal?.skills;
      if (Array.isArray(s) && s.length) skills = s;
    } catch (_) {}
    return {
      loggedIn: true,
      role: sessionStorage.getItem("aoun-demo-role") || savedLocal?.role || "volunteer",
      email,
      fullName: sessionStorage.getItem("aoun-demo-name") || savedLocal?.fullName || email.split("@")[0],
      phone: sessionStorage.getItem("aoun-demo-phone") || savedLocal?.phone || "",
      educationLevel: sessionStorage.getItem("aoun-demo-edu") || savedLocal?.educationLevel || "bachelor",
      university: sessionStorage.getItem("aoun-demo-uni") || savedLocal?.university || "",
      major: sessionStorage.getItem("aoun-demo-major") || savedLocal?.major || "",
      skills
    };
  }
  return null;
}

if (AOUN_CONFIG.demoMode) {
  const cached = getCachedSessionData();
  if (!cached) {
    showGuestBlocked();
  } else {
    currentVolunteerUid = "demo_" + cached.email.toLowerCase();
    hydrateUserDashboard(cached, cached.email);
  }
} else if (Aoun.auth) {
  // عرض فوري من الجلسة المحفوظة إن وجدت حتى لا تعلق الصفحة أثناء انتظار الشبكة
  const preCached = getCachedSessionData();
  if (preCached) {
    currentVolunteerUid = "demo_" + preCached.email.toLowerCase();
    hydrateUserDashboard(preCached, preCached.email);
  }

  Aoun.auth.onAuthStateChanged(async user => {
    const version = ++sessionVersion;
    currentUser = user;
    if (unsubscribe) { unsubscribe(); unsubscribe = null; }

    if (!user) {
      const fallback = getCachedSessionData();
      if (!fallback) {
        requests = [];
        renderRequests();
        profileForm.reset();
        enableForms(false);
        showGuestBlocked();
      }
      return;
    }

    currentVolunteerUid = user.uid;
    let localFallback = null;
    try {
      const store = JSON.parse(localStorage.getItem("aoun-demo-profiles") || "{}");
      localFallback = store[(user.email || "").toLowerCase()] || null;
    } catch (_) {}

    // تهيئة فورية بالبيانات المحلية ريثما يصل رد Firestore
    hydrateUserDashboard(localFallback || { role: "volunteer", fullName: user.email.split("@")[0] }, user.email);

    try {
      const profileSnap = await Aoun.db.collection("volunteers").doc(user.uid).get();
      if (version !== sessionVersion) return;

      const pData = profileSnap.exists ? { ...(localFallback || {}), ...profileSnap.data() } : (localFallback || { role: "volunteer", fullName: user.email.split("@")[0] });
      hydrateUserDashboard(pData, user.email);

      if (currentRole === "volunteer") {
        unsubscribe = Aoun.db.collection("requests")
          .where("assignedVolunteerIds", "array-contains", user.uid)
          .onSnapshot(snap => {
            if (version !== sessionVersion) return;
            requests = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            renderRequests();
          });
      } else {
        unsubscribe = Aoun.db.collection("requests")
          .where("ownerId", "==", user.uid)
          .onSnapshot(snap => {
            if (version !== sessionVersion) return;
            requests = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            renderRequests();
          });
      }
    } catch (error) {
      if (version === sessionVersion) Aoun.message(Aoun.errorText(error), true);
    }
  });
}

profileForm.addEventListener("submit", async event => {
  event.preventDefault();
  AounValidate.clearForm(profileForm);
  Aoun.message("");

  let firstInvalid = null;
  const rawName = profileForm.elements.fullName.value.trim();
  if (!rawName) {
    AounValidate.showError(profileForm.elements.fullName, "يرجى إدخال الاسم الكامل.");
    firstInvalid = firstInvalid || profileForm.elements.fullName;
  }

  if (!dashPhonePicker || dashPhonePicker.isEmpty()) {
    AounValidate.showError(profileForm.elements.phone, "يجب عليك تسجيل رقم هاتفك.");
    firstInvalid = firstInvalid || profileForm.elements.phone;
  } else if (!dashPhonePicker.isValid()) {
    AounValidate.showError(profileForm.elements.phone, "يرجى إدخال رقم هاتف صحيح بعد اختيار مفتاح الدولة.");
    firstInvalid = firstInvalid || profileForm.elements.phone;
  }

  const uniVal = profileForm.elements.university.value.trim();
  if (!uniVal) {
    AounValidate.showError(profileForm.elements.university, "يرجى إدخال اسم الجامعة.");
    firstInvalid = firstInvalid || profileForm.elements.university;
  }

  const majorVal = profileForm.elements.major.value.trim();
  if (!majorVal) {
    AounValidate.showError(profileForm.elements.major, "يرجى إدخال التخصص الدراسي.");
    firstInvalid = firstInvalid || profileForm.elements.major;
  }

  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }

  const fullName = rawName.toLocaleUpperCase("tr-TR");
  const formattedPhone = dashPhonePicker.getFullNumber();

  const emailAddr = currentUser ? currentUser.email : (sessionStorage.getItem("aoun-demo-email") || "demo@aoun.org");
  const data = {
    role: "volunteer",
    email: emailAddr,
    fullName,
    phone: formattedPhone,
    educationLevel: profileForm.elements.educationLevel.value,
    university: profileForm.elements.university.value.trim(),
    major: profileForm.elements.major.value.trim(),
    skill: profileForm.elements.skill.value,
    skills: [profileForm.elements.skill.value],
    available: profileForm.elements.available.checked
  };
  const button = event.submitter;
  button.disabled = true;
  try {
    if (!AOUN_CONFIG.demoMode && currentUser) {
      await Aoun.db.collection("volunteers").doc(currentUser.uid).set({
        ...data, updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }
    try {
      const store = JSON.parse(localStorage.getItem("aoun-demo-profiles") || "{}");
      store[emailAddr.toLowerCase()] = data;
      localStorage.setItem("aoun-demo-profiles", JSON.stringify(store));
    } catch (_) {}
    sessionStorage.setItem("aoun-demo-name", fullName);
    sessionStorage.setItem("aoun-demo-phone", data.phone);
    sessionStorage.setItem("aoun-demo-edu", data.educationLevel);
    sessionStorage.setItem("aoun-demo-uni", data.university);
    sessionStorage.setItem("aoun-demo-major", data.major);
    sessionStorage.setItem("aoun-demo-skills", JSON.stringify(data.skills));
    try {
      localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify({ ...data, loggedIn: true }));
    } catch (_) {}

    currentDisplayName = fullName;
    currentPhone = formattedPhone;
    currentUniversity = data.university;
    currentMajor = data.major;
    currentSkillsList = data.skills;
    renderVolunteerSkillsAndEligibility();
    updateWelcomeBanner();
    renderRequests();
    Aoun.message("تم حفظ ملفك التطوعي.");
  } catch (error) {
    Aoun.message(Aoun.errorText(error), true);
  } finally {
    button.disabled = false;
  }
});

requestForm.addEventListener("submit", async event => {
  event.preventDefault();
  AounValidate.clearForm(requestForm);
  Aoun.message("");

  let firstInvalid = null;
  if (!requestForm.elements.title.value.trim()) {
    AounValidate.showError(requestForm.elements.title, "يرجى إدخال عنوان الطلب.");
    firstInvalid = firstInvalid || requestForm.elements.title;
  }
  if (!requestForm.elements.details.value.trim()) {
    AounValidate.showError(requestForm.elements.details, "يرجى إدخال تفاصيل الاحتياج.");
    firstInvalid = firstInvalid || requestForm.elements.details;
  }
  const latStr = requestForm.elements.latitude.value.trim();
  const latNum = Number(latStr);
  if (!latStr || Number.isNaN(latNum) || latNum < -90 || latNum > 90) {
    AounValidate.showError(requestForm.elements.latitude, "يرجى إدخال خط العرض أو تحديد الموقع على الخريطة.");
    firstInvalid = firstInvalid || requestForm.elements.latitude;
  }
  const lngStr = requestForm.elements.longitude.value.trim();
  const lngNum = Number(lngStr);
  if (!lngStr || Number.isNaN(lngNum) || lngNum < -180 || lngNum > 180) {
    AounValidate.showError(requestForm.elements.longitude, "يرجى إدخال خط الطول أو تحديد الموقع على الخريطة.");
    firstInvalid = firstInvalid || requestForm.elements.longitude;
  }

  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }
  const rawTitle = requestForm.elements.title.value.trim();
  const rawDetails = requestForm.elements.details.value.trim();
  const srcLang = I18n.language || "tr";
  let titleTr = rawTitle;
  let detailsTr = rawDetails;
  if (window.AounAutoTranslate) {
    [titleTr, detailsTr] = await Promise.all([
      AounAutoTranslate.translate(rawTitle, "tr", "auto"),
      rawDetails ? AounAutoTranslate.translate(rawDetails, "tr", "auto") : Promise.resolve("")
    ]);
  }
  const data = {
    title: rawTitle,
    sourceLang: srcLang,
    titleTr,
    skill: requestForm.elements.skill.value,
    details: rawDetails,
    detailsTr,
    latitude: Number(requestForm.elements.latitude.value),
    longitude: Number(requestForm.elements.longitude.value),
    photoDataUrl: attachedPhotoDataUrl || "",
    status: "pending",
    assignedVolunteerIds: [],
    assignedVolunteerNames: [],
    rejectedByIds: [],
    rejectedByNames: [],
    acceptedById: "",
    acceptedByName: ""
  };

  const button = event.submitter;
  button.disabled = true;
  try {
    if (AOUN_CONFIG.demoMode) {
      requests.unshift({ id: "d_" + Date.now(), ...data });
      saveDemoRequests(requests);
    } else if (currentUser) {
      await Aoun.db.collection("requests").add({
        ...data,
        ownerId: currentUser.uid,
        ownerEmail: currentUser.email,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }
    filter.value = "";
    renderRequests();
    requestForm.reset();
    attachedPhotoDataUrl = "";
    document.getElementById("photo-preview-box").hidden = true;
    if (AounMap.selected) { AounMap.selected.remove(); AounMap.selected = null; }
    Aoun.message("تم إرسال طلبك بنجاح وهو الآن قيد الانتظار لدى الإدارة.");
  } catch (error) {
    Aoun.message(Aoun.errorText(error), true);
  } finally {
    button.disabled = false;
  }
});

logoutBtn.addEventListener("click", async () => {
  sessionStorage.removeItem("aoun-demo-logged");
  sessionStorage.removeItem("aoun-demo-role");
  sessionStorage.removeItem("aoun-demo-email");
  sessionStorage.removeItem("aoun-demo-name");
  sessionStorage.removeItem("aoun-demo-phone");
  sessionStorage.removeItem("aoun-demo-edu");
  sessionStorage.removeItem("aoun-demo-uni");
  sessionStorage.removeItem("aoun-demo-major");
  try { localStorage.removeItem(ACTIVE_SESSION_KEY); } catch (_) {}
  sessionStorage.removeItem("aoun-demo-skills");

  if (Aoun.auth) {
    try { await Aoun.auth.signOut(); } catch (_) {}
  }
  showGuestBlocked();
  Aoun.message("تم تسجيل الخروج.");
});

document.addEventListener("languagechange", () => {
  renderRequests();
  renderVolunteerSkillsAndEligibility();
  if (!welcomeBanner.hidden) updateWelcomeBanner();
});


// ضمان نهائي لعدم تعليق اللوحة أبداً في حال تأخر الخرائط أو Firebase
(function ensureDashboardHydrated() {
  try {
    const cached = typeof getCachedSessionData === "function" ? getCachedSessionData() : null;
    if (cached && dashboardContent && dashboardContent.hidden) {
      currentVolunteerUid = currentVolunteerUid || ("demo_" + (cached.email || "user@aoun.org").toLowerCase());
      hydrateUserDashboard(cached, cached.email || "user@aoun.org");
    }
  } catch (err) {
    if (dashboardContent) dashboardContent.hidden = false;
    if (guestLockCard) guestLockCard.hidden = true;
    const ul = document.getElementById("user-label");
    if (ul && ul.textContent.includes("جارٍ")) ul.textContent = sessionStorage.getItem("aoun-demo-email") || "";
  }
})();
