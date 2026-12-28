// لوحة الإدارة: محمية بحساب الإدارة المعتمد فقط، تعرض إشعارات القبول والرفض، وتعتمد صور إثبات التنفيذ.
const ADMIN_EMAIL = "aounplatfom@gmail.com";
const ADMIN_EMAILS = ["aounplatfom@gmail.com", "aounplatform@gmail.com"];
function isAuthorizedAdminEmail(em) {
  return ADMIN_EMAILS.includes((em || "").trim().toLowerCase());
}
function pushAdminNotification(type, textKey, params = {}) {
  try {
    const feed = JSON.parse(localStorage.getItem(ADMIN_FEED_KEY) || "[]");
    feed.unshift({ id: "ev_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6), type, textKey, params, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
    localStorage.setItem(ADMIN_FEED_KEY, JSON.stringify(feed.slice(0, 30)));
  } catch (_) {}
}
const DEMO_STORE_KEY = "aoun-demo-requests-v3";
const ADMIN_FEED_KEY = "aoun-admin-feed-v1";

const CATEGORIES = [
  "food_aid", "logistics", "translation", "first_aid", "search_rescue",
  "shelter", "water_hygiene", "psychosocial", "technical_debris", "vulnerable_care"
];

const DEMO_VOLUNTEERS = [
  { uid: "v1", fullName: "AHMED YILMAZ", skill: "logistics", skills: ["logistics", "food_aid"], available: true },
  { uid: "v2", fullName: "MEHMET KAYA", skill: "logistics", skills: ["logistics"], available: true },
  { uid: "v3", fullName: "SARA ALI", skill: "translation", skills: ["translation", "food_aid"], available: true },
  { uid: "v4", fullName: "OMAR HASSAN", skill: "food_aid", skills: ["food_aid", "shelter"], available: true },
  { uid: "v5", fullName: "FATMA DEMIR", skill: "first_aid", skills: ["first_aid", "vulnerable_care"], available: true },
  { uid: "v6", fullName: "KHALID MANSOUR", skill: "search_rescue", skills: ["search_rescue", "technical_debris"], available: true }
];

function getCombinedDemoVolunteers() {
  const pool = [...DEMO_VOLUNTEERS];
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

let allVolunteers = AOUN_CONFIG.demoMode ? getCombinedDemoVolunteers() : [];
let allRequests = [];
let lastDispatchNotice = null;
let selectedCategory = CATEGORIES[0];

const lockScreen = document.getElementById("admin-lock-screen");
const lockTitle = document.getElementById("admin-lock-title");
const lockDesc = document.getElementById("admin-lock-desc");
const feedPanel = document.getElementById("admin-notifications-panel");
const feedList = document.getElementById("admin-feed-list");
const rowsContainer = document.getElementById("admin-category-rows");
const logoutBtn = document.getElementById("admin-logout");

function getDemoReqs() {
  try {
    const saved = JSON.parse(localStorage.getItem(DEMO_STORE_KEY));
    if (Array.isArray(saved) && saved.length) return saved;
  } catch (_) {}
  return [
    { id: "d1", title: "توزيع سلال غذائية", details: "توفير سلال غذائية لـ 4 عائلات في حي Cumhuriyet", skill: "food_aid", status: "dispatched", assignedVolunteerIds: ["v1", "v3", "v4"], assignedVolunteerNames: ["AHMED YILMAZ", "SARA ALI", "OMAR HASSAN"], rejectedByIds: [], rejectedByNames: [] },
    { id: "d2", title: "مساعدة في الترجمة", details: "مترجم عربي-تركي في مستشفى الجامعة", skill: "translation", status: "dispatched", assignedVolunteerIds: ["v3"], assignedVolunteerNames: ["SARA ALI"], rejectedByIds: [], rejectedByNames: [] },
    { id: "d3", title: "نقل خيام وبطانيات", details: "شاحنة نقل صغيرة مطلوبة في سيفاس", skill: "logistics", status: "dispatched", assignedVolunteerIds: ["v1", "v2"], assignedVolunteerNames: ["AHMED YILMAZ", "MEHMET KAYA"], rejectedByIds: [], rejectedByNames: [] }
  ];
}

function renderAdminFeed() {
  if (feedPanel.hidden) return;
  feedList.replaceChildren();
  let items = [];
  if (AOUN_CONFIG.demoMode) {
    try { items = JSON.parse(localStorage.getItem(ADMIN_FEED_KEY) || "[]"); } catch (_) {}
  } else {
    allRequests.forEach(r => {
      if (r.lastEventNote) {
        items.push({
          type: r.lastEventType === "rejected" ? "reject" : r.lastEventType === "proof_submitted" ? "proof" : "accept",
          rawText: `${I18n.t(r.title)}: ${r.lastEventNote}`,
          time: ""
        });
      }
    });
  }

  if (!items.length) {
    const p = document.createElement("p");
    p.className = "muted small mb-0";
    p.textContent = I18n.t("لا توجد إشعارات جديدة من المتطوعين حالياً.");
    feedList.append(p);
    return;
  }

  items.forEach(ev => {
    const div = document.createElement("div");
    div.className = `admin-feed-item ${ev.type === "reject" ? "feed-reject" : ev.type === "proof" ? "feed-proof" : "feed-accept"}`;
    const resolvedParams = { ...(ev.params || {}) };
    if (resolvedParams.title) {
      resolvedParams.title = I18n.t(resolvedParams.title);
    }
    const msg = ev.textKey ? I18n.format(ev.textKey, resolvedParams) : ev.rawText;
    div.textContent = (ev.time ? `[${ev.time}] ` : "") + msg;
    feedList.append(div);
  });
}

document.getElementById("clear-admin-feed").addEventListener("click", () => {
  localStorage.removeItem(ADMIN_FEED_KEY);
  renderAdminFeed();
});

function showAdminLocked(isWrongEmail = false, wrongEmailText = "") {
  rowsContainer.hidden = true;
  feedPanel.hidden = true;
  lockScreen.hidden = false;
  logoutBtn.hidden = !isWrongEmail;

  if (isWrongEmail) {
    I18n.setText(lockTitle, "غير مصرح لك بالدخول إلى لوحة الإدارة");
    I18n.setText(lockDesc, "البريد المستخدم لا يملك صلاحية الإدارة. يجب تسجيل الدخول ببريد الإدارة المعتمد فقط.");
    Aoun.message(I18n.format("{email} — غير مصرح له بصلاحيات الإدارة.", { email: wrongEmailText }), true, false);
  } else {
    I18n.setText(lockTitle, "يجب تسجيل الدخول بحساب الإدارة المعتمد");
    I18n.setText(lockDesc, "لا يُسمح بالدخول إلى لوحة الإدارة إلا عبر البريد الإلكتروني الرسمي المعتمد للإدارة.");
    Aoun.message("يجب تسجيل الدخول ببريد الإدارة المعتمد للوصول إلى لوحة الإدارة.", true);
  }
}

function unlockAdminDashboard() {
  lockScreen.hidden = true;
  feedPanel.hidden = false;
  rowsContainer.hidden = false;
  logoutBtn.hidden = false;
  Aoun.message("");
  if (AOUN_CONFIG.demoMode) {
    allVolunteers = getCombinedDemoVolunteers();
    allRequests = getDemoReqs();
    renderAdminFeed();
    renderAdminRows();
  }
}

async function dispatchRequestToSkillVolunteers(req) {
  const rejectedIds = Array.isArray(req.rejectedByIds) ? req.rejectedByIds : [];
  const matched = allVolunteers.filter(v =>
    v.available !== false &&
    (v.skill === req.skill || (Array.isArray(v.skills) && v.skills.includes(req.skill))) &&
    !rejectedIds.includes(v.uid)
  );
  const ids = matched.map(v => v.uid);
  const names = matched.map(v => v.fullName);

  if (AOUN_CONFIG.demoMode) {
    req.status = "dispatched";
    req.acceptedById = "";
    req.acceptedByName = "";
    req.assignedVolunteerIds = ids;
    req.assignedVolunteerNames = names;
    localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(allRequests));
  } else if (Aoun.db) {
    await Aoun.db.collection("requests").doc(req.id).update({
      status: "dispatched",
      acceptedById: "",
      acceptedByName: "",
      assignedVolunteerIds: ids,
      assignedVolunteerNames: names,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  }
  renderAdminRows();
  lastDispatchNotice = { count: names.length, skill: req.skill };
  Aoun.message(
    I18n.format("تم التحقق من الطلب وإرساله إلى ({count}) متطوعين في تخصص: {skill}", {
      count: lastDispatchNotice.count,
      skill: I18n.t(lastDispatchNotice.skill)
    }),
    false,
    false
  );
}


async function markTaskIncompleteReverseRating(req) {
  if (AOUN_CONFIG.demoMode) {
    req.status = "completed";
    req.reverseRating = true;
    localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(allRequests));
    pushAdminNotification("reject", "تم تسجيل أن العملية غير مكتملة وإضافة تقييم عكسي للمتطوع ({volunteer}) في المهمة \"{title}\".", {
      volunteer: req.acceptedByName || "-",
      title: req.titleTr || I18n.t(req.title)
    });
  } else if (Aoun.db) {
    await Aoun.db.collection("requests").doc(req.id).update({
      status: "completed",
      reverseRating: true,
      lastEventType: "incomplete_reverse_rating",
      lastEventNote: "Admin marked incomplete with reverse rating",
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  }
  renderAdminFeed();
  renderAdminRows();
  Aoun.message("تم تسجيل العملية كغير مكتملة وإظهار التقييم العكسي للمتطوع في جميع الشاشات.", true);
}

async function approveTaskCompletion(req) {
  if (AOUN_CONFIG.demoMode) {
    req.status = "completed";
    localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(allRequests));
  } else if (Aoun.db) {
    await Aoun.db.collection("requests").doc(req.id).update({
      status: "completed",
      lastEventType: "completed",
      lastEventNote: "Admin confirmed completion",
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  }
  renderAdminRows();
  Aoun.message("تم تأكيد واعتماد تنفيذ المهمة وإضافتها إلى سجل المتطوع بنجاح.");
}

async function rejectTaskProof(req) {
  if (AOUN_CONFIG.demoMode) {
    req.status = "in_progress";
    req.proofPhotoDataUrl = "";
    localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(allRequests));
  } else if (Aoun.db) {
    await Aoun.db.collection("requests").doc(req.id).update({
      status: "in_progress",
      proofPhotoDataUrl: "",
      lastEventType: "proof_rejected",
      lastEventNote: "Admin requested new proof photo",
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  }
  renderAdminRows();
  Aoun.message("تم رفض صورة الإثبات وإعادة المهمة للمتطوع لرفع صورة أوضح.", true);
}

function getReqTurkishTitle(req) {
  return req.titleTr || I18n.tForLang(req.title, "tr");
}

function getVolunteerStatusesForSkill(vol, skillReqs) {
  const badges = [];

  skillReqs.forEach(req => {
    const tTitle = getReqTurkishTitle(req);
    if (req.acceptedById === vol.uid) {
      if (req.status === "in_progress") {
        badges.push({ cls: "status-active", text: `${I18n.t("يقوم بتنفيذ المهمة حالياً")}: ${tTitle}` });
      } else if (req.status === "verification_pending") {
        badges.push({ cls: "status-verify", text: `${I18n.t("أرسل إثبات التنفيذ وبانتظار تأكيد الإدارة")}: ${tTitle}` });
      } else if (req.reverseRating) {
        badges.push({ cls: "status-rejected-work", text: `${I18n.t("عملية غير مكتملة (تقييم عكسي)")}: ${tTitle}` });
      } else if (req.status === "completed") {
        badges.push({ cls: "status-completed", text: `${I18n.t("تم تنفيذ المهمة واعتمادها")}: ${tTitle}` });
      }
    } else if (
      (req.status === "dispatched" || req.status === "active") &&
      !req.acceptedById &&
      Array.isArray(req.assignedVolunteerIds) &&
      req.assignedVolunteerIds.includes(vol.uid)
    ) {
      badges.push({ cls: "status-dispatched", text: `${I18n.t("بانتظار قبول المهمة")}: ${tTitle}` });
    } else if (Array.isArray(req.rejectedByIds) && req.rejectedByIds.includes(vol.uid)) {
      badges.push({ cls: "status-rejected-work", text: `${I18n.t("رفض / اعتذر عن المهمة")}: ${tTitle}` });
    }
  });

  if (!badges.length) {
    const otherActive = allRequests.find(
      r => r.skill !== selectedCategory &&
      r.acceptedById === vol.uid &&
      (r.status === "in_progress" || r.status === "verification_pending")
    );
    if (otherActive) {
      badges.push({
        cls: "status-pending",
        text: `${I18n.t("مشغول بمهمة في تخصص آخر")}: ${I18n.t(otherActive.skill)}`
      });
    } else if (vol.available === false) {
      badges.push({ cls: "status-rejected-work", text: I18n.t("غير متاح حالياً") });
    } else {
      badges.push({ cls: "status-completed", text: I18n.t("متاح حالياً") });
    }
  }

  return badges;
}

function renderAdminRows() {
  if (rowsContainer.hidden) return;
  rowsContainer.replaceChildren();

  if (!CATEGORIES.includes(selectedCategory)) {
    selectedCategory = CATEGORIES[0];
  }

  // 1. الشريط العلوي لاختيار المهارة (جميع المهارات الـ 10)
  const selectorBar = document.createElement("section");
  selectorBar.className = "admin-skills-bar";

  const barLabel = document.createElement("p");
  barLabel.className = "subpanel-hint mb-2";
  barLabel.textContent = I18n.t("اختر المهارة لعرض المتطوعين المسجّلين وحالاتهم والطلبات:");

  const tabsGrid = document.createElement("div");
  tabsGrid.className = "admin-skills-grid";

  CATEGORIES.forEach(cat => {
    const catVols = allVolunteers.filter(v =>
      v.role !== "requester" && (v.skill === cat || (Array.isArray(v.skills) && v.skills.includes(cat)))
    );
    const catReqs = allRequests.filter(r => r.skill === cat);

    const tabBtn = document.createElement("button");
    tabBtn.type = "button";
    tabBtn.className = "admin-skill-tab" + (cat === selectedCategory ? " active" : "");

    const nameSpan = document.createElement("span");
    nameSpan.textContent = I18n.t(cat);

    const countSpan = document.createElement("span");
    countSpan.className = "skill-tab-count";
    countSpan.textContent = `${catVols.length} / ${catReqs.length}`;

    tabBtn.append(nameSpan, countSpan);
    tabBtn.addEventListener("click", () => {
      selectedCategory = cat;
      renderAdminRows();
    });
    tabsGrid.append(tabBtn);
  });

  selectorBar.append(barLabel, tabsGrid);
  rowsContainer.append(selectorBar);

  // 2. تفاصيل المهارة المختارة: المتطوعون المسجّلون وحالة كل متطوع + الطلبات
  const rowVols = allVolunteers.filter(v =>
    v.role !== "requester" && (v.skill === selectedCategory || (Array.isArray(v.skills) && v.skills.includes(selectedCategory)))
  );
  const rowReqs = allRequests.filter(r => r.skill === selectedCategory);

  const card = document.createElement("section");
  card.className = "admin-row-card";

  const top = document.createElement("div");
  top.className = "d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3";
  const h2 = document.createElement("h2");
  h2.className = "h4 mb-0";
  h2.textContent = I18n.t(selectedCategory);

  const countBadge = document.createElement("span");
  countBadge.className = "tag";
  countBadge.textContent = `${I18n.t("المتطوعون")}: ${rowVols.length} | ${I18n.t("الطلبات")}: ${rowReqs.length}`;
  top.append(h2, countBadge);
  card.append(top);

  // قسم المتطوعين المسجّلين في هذه المهارة مع وصف حالة كل متطوع
  const volHeading = document.createElement("h3");
  volHeading.className = "h6 fw-bold mb-2";
  volHeading.textContent = `${I18n.t("المتطوعون المسجّلون في هذا التخصص")} (${rowVols.length})`;
  card.append(volHeading);

  if (rowVols.length) {
    const volList = document.createElement("div");
    volList.className = "admin-vol-status-list mb-4";

    rowVols.forEach(v => {
      const vItem = document.createElement("div");
      vItem.className = "admin-vol-status-item";

      const vLeft = document.createElement("div");
      const vName = document.createElement("strong");
      vName.className = "d-block";
      vName.textContent = v.fullName;
      vLeft.append(vName);

      const metaParts = [v.phone, v.university, v.major].filter(Boolean);
      if (metaParts.length) {
        const vMeta = document.createElement("span");
        vMeta.className = "muted small";
        vMeta.textContent = metaParts.join(" · ");
        vLeft.append(vMeta);
      }

      const vRight = document.createElement("div");
      vRight.className = "admin-vol-badges";
      const statuses = getVolunteerStatusesForSkill(v, rowReqs);
      statuses.forEach(stObj => {
        const pill = document.createElement("span");
        pill.className = `status-pill ${stObj.cls}`;
        pill.textContent = stObj.text;
        vRight.append(pill);
      });

      vItem.append(vLeft, vRight);
      volList.append(vItem);
    });

    card.append(volList);
  } else {
    const none = document.createElement("p");
    none.className = "muted small mb-4";
    none.textContent = I18n.t("لا يوجد متطوعون في هذا التخصص حالياً.");
    card.append(none);
  }

  // قسم الطلبات الواردة في هذه المهارة
  const reqHeading = document.createElement("h3");
  reqHeading.className = "h6 fw-bold mb-2 pt-2 border-top";
  reqHeading.textContent = `${I18n.t("الطلبات الواردة في هذا التخصص")} (${rowReqs.length})`;
  card.append(reqHeading);

  if (!rowReqs.length) {
    const emptyReq = document.createElement("p");
    emptyReq.className = "muted small mb-0";
    emptyReq.textContent = I18n.t("لا توجد طلبات في هذا التخصص حالياً.");
    card.append(emptyReq);
  }

  rowReqs.forEach(req => {
    const reqBox = document.createElement("div");
    reqBox.className = "border-top pt-3 mt-2 d-flex justify-content-between align-items-start flex-wrap gap-3";

    const info = document.createElement("div");
    const rTitle = document.createElement("strong");
    rTitle.textContent = (req.titleTr || I18n.tForLang(req.title, "tr")) + " ";

    const st = document.createElement("span");
    let stCls = "status-pending";
    let stText = "قيد الانتظار";
    if (req.status === "dispatched" || req.status === "active") {
      stCls = "status-dispatched";
      stText = "بانتظار قبول المتطوع";
    } else if (req.status === "in_progress") {
      stCls = "status-active";
      stText = "قيد التنفيذ";
    } else if (req.status === "verification_pending") {
      stCls = "status-verify";
      stText = "بانتظار تأكيد الإدارة";
    } else if (req.status === "completed") {
      stCls = "status-completed";
      stText = "مكتملة ومعتمدة";
    }
    st.className = `status-pill ${stCls}`;
    st.textContent = I18n.t(stText);

    const rDesc = document.createElement("p");
    rDesc.className = "muted small mb-0 mt-1";
    rDesc.textContent = req.detailsTr || (req.details ? I18n.tForLang(req.details, "tr") : "");
    if (window.AounAutoTranslate) {
      const hasDictT = Boolean(window.AOUN_TRANSLATIONS && window.AOUN_TRANSLATIONS[req.title]);
      if (!hasDictT && (!req.titleTr || req.titleTr === req.title)) {
        AounAutoTranslate.translate(req.title, "tr", "auto").then(trT => {
          if (trT && trT !== req.title) {
            req.titleTr = trT;
            rTitle.textContent = trT + " ";
            if (AOUN_CONFIG.demoMode) localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(allRequests));
          }
        });
      }
      const hasDictD = Boolean(req.details && window.AOUN_TRANSLATIONS && window.AOUN_TRANSLATIONS[req.details]);
      if (req.details && !hasDictD && (!req.detailsTr || req.detailsTr === req.details)) {
        AounAutoTranslate.translate(req.details, "tr", "auto").then(trD => {
          if (trD && trD !== req.details) {
            req.detailsTr = trD;
            rDesc.textContent = trD;
            if (AOUN_CONFIG.demoMode) localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(allRequests));
          }
        });
      }
    }

    info.append(rTitle, st);
    if (req.sourceLang && req.sourceLang !== "tr") {
      const langTag = document.createElement("span");
      langTag.className = "tag ms-2";
      langTag.textContent = `TR ← ${req.sourceLang.toUpperCase()}`;
      info.append(langTag);
    }
    info.append(rDesc);
    if (req.reverseRating) {
      const rr = document.createElement("span");
      rr.className = "reverse-rating-pill mt-1 d-inline-block";
      rr.textContent = I18n.t("تقييم عكسي للمتطوع: العملية غير مكتملة");
      info.append(rr);
    }

    if (req.acceptedByName) {
      const accLine = document.createElement("p");
      accLine.className = "small text-primary fw-bold mb-0 mt-1";
      accLine.textContent = `${I18n.t("المتطوع المنفّذ")}: ${req.acceptedByName}`;
      info.append(accLine);
    } else if (Array.isArray(req.assignedVolunteerNames) && req.assignedVolunteerNames.length) {
      const sentTo = document.createElement("p");
      sentTo.className = "small text-success mb-0 mt-1";
      sentTo.textContent = I18n.t("أُرسل إلى") + ": " + req.assignedVolunteerNames.join("، ");
      info.append(sentTo);
    }

    if (Array.isArray(req.rejectedByNames) && req.rejectedByNames.length) {
      const rejLine = document.createElement("p");
      rejLine.className = "small text-danger mb-0 mt-1";
      rejLine.textContent = `${I18n.t("اعتذر عن المهمة")}: ${req.rejectedByNames.join("، ")}`;
      info.append(rejLine);
    }

    if (req.proofPhotoDataUrl) {
      const proofLabel = document.createElement("p");
      proofLabel.className = "small fw-bold mb-1 mt-2";
      proofLabel.textContent = I18n.t("صورة إثبات التنفيذ المرفقة") + (req.completionNote ? ` (${req.completionNote})` : "");
      const proofImg = document.createElement("img");
      proofImg.src = req.proofPhotoDataUrl;
      proofImg.alt = "Proof";
      proofImg.className = "task-thumb";
      info.append(proofLabel, proofImg);
    }

    const actionsCol = document.createElement("div");
    actionsCol.className = "d-flex flex-column gap-2";

    if (req.status === "verification_pending") {
      const approveBtn = document.createElement("button");
      approveBtn.type = "button";
      approveBtn.className = "btn btn-success btn-sm";
      approveBtn.textContent = I18n.t("تأكيد واعتماد التنفيذ");
      approveBtn.addEventListener("click", () => approveTaskCompletion(req));

      const rejectProofBtn = document.createElement("button");
      rejectProofBtn.type = "button";
      rejectProofBtn.className = "btn btn-outline-danger btn-sm";
      rejectProofBtn.textContent = I18n.t("رفض الإثبات");
      rejectProofBtn.addEventListener("click", () => rejectTaskProof(req));

      const incBtn = document.createElement("button");
      incBtn.type = "button";
      incBtn.className = "btn btn-dark btn-sm";
      incBtn.textContent = I18n.t("عملية غير مكتملة (تقييم عكسي)");
      incBtn.addEventListener("click", () => markTaskIncompleteReverseRating(req));
      actionsCol.append(approveBtn, rejectProofBtn, incBtn);
    } else if (req.status !== "completed") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = req.status === "pending" ? "btn btn-primary btn-sm" : "btn btn-outline-primary btn-sm";
      btn.textContent = req.status === "pending" ? I18n.t("تحقق وإرسال للمتطوعين") : I18n.t("إعادة الإرسال");
      btn.addEventListener("click", () => dispatchRequestToSkillVolunteers(req));
      actionsCol.append(btn);
    }

    reqBox.append(info, actionsCol);
    card.append(reqBox);
  });

  rowsContainer.append(card);
}

document.getElementById("admin-login-form").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.target;
  AounValidate.clearForm(form);
  const email = form.elements.email.value.trim().toLowerCase();
  const password = form.elements.password.value;

  let firstInvalid = null;
  if (!email) {
    AounValidate.showError(form.elements.email, "يرجى إدخال البريد الإلكتروني.");
    firstInvalid = firstInvalid || form.elements.email;
  }
  if (!password) {
    AounValidate.showError(form.elements.password, "يرجى إدخال كلمة المرور.");
    firstInvalid = firstInvalid || form.elements.password;
  }
  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }

  if (AOUN_CONFIG.demoMode) {
    if (isAuthorizedAdminEmail(email)) {
      sessionStorage.setItem("aoun-admin-logged", "true");
      unlockAdminDashboard();
    } else {
      showAdminLocked(true, email);
    }
    return;
  }

  if (!Aoun.auth) return Aoun.message(Aoun.error || "Firebase غير جاهز.", true);
  try {
    const cred = await Aoun.auth.signInWithEmailAndPassword(email, password);
    if (!isAuthorizedAdminEmail(cred.user.email)) {
      showAdminLocked(true, cred.user.email);
    }
  } catch (err) {
    if (isAuthorizedAdminEmail(email) && (err.code === "auth/user-not-found" || err.code === "auth/invalid-credential")) {
      Aoun.message("تعذر الدخول بحساب الإدارة. تأكد من صحة البريد الإلكتروني المعتمد وكلمة المرور.", true);
    } else {
      Aoun.message(Aoun.errorText(err), true);
    }
  }
});

logoutBtn.addEventListener("click", async () => {
  if (AOUN_CONFIG.demoMode) {
    sessionStorage.removeItem("aoun-admin-logged");
    localStorage.removeItem("aoun-admin-logged");
    showAdminLocked(false);
    return;
  }
  if (Aoun.auth) await Aoun.auth.signOut();
  showAdminLocked(false);
});

if (AOUN_CONFIG.demoMode) {
  if (sessionStorage.getItem("aoun-admin-logged") === "true" || localStorage.getItem("aoun-admin-logged") === "true") {
    unlockAdminDashboard();
  } else {
    showAdminLocked(false);
  }
} else if (Aoun.auth) {
  Aoun.auth.onAuthStateChanged(async user => {
    if (!user) {
      showAdminLocked(false);
      return;
    }
    if (!isAuthorizedAdminEmail(user.email)) {
      showAdminLocked(true, user.email);
      return;
    }
    unlockAdminDashboard();
    try {
      const volSnap = await Aoun.db.collection("volunteers").where("role", "==", "volunteer").get();
      allVolunteers = volSnap.docs.map(d => ({ uid: d.id, ...d.data() }));

      Aoun.db.collection("requests").onSnapshot(snap => {
        allRequests = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        renderAdminFeed();
        renderAdminRows();
      }, err => Aoun.message(Aoun.errorText(err), true));
    } catch (err) {
      Aoun.message(Aoun.errorText(err), true);
    }
  });
}

document.addEventListener("languagechange", () => {
  if (!lockScreen.hidden) {
    showAdminLocked(false);
  } else {
    renderAdminFeed();
    renderAdminRows();
    if (lastDispatchNotice) {
      Aoun.message(
        I18n.format("تم التحقق من الطلب وإرساله إلى ({count}) متطوعين في تخصص: {skill}", {
          count: lastDispatchNotice.count,
          skill: I18n.t(lastDispatchNotice.skill)
        }),
        false,
        false
      );
    }
  }
});
