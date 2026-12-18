// أمثلة للعرض فقط. لا تُنسخ إلى قاعدة البيانات عند تشغيل Firebase.
let requests = AOUN_CONFIG.demoMode ? [
  {demo: true, title: "توزيع سلال غذائية — مثال", skill: "توزيع مساعدات", latitude: 39.750, longitude: 37.013},
  {demo: true, title: "مساعدة في الترجمة — مثال", skill: "ترجمة", latitude: 39.743, longitude: 37.025},
  {demo: true, title: "تنظيم مستودع — مثال", skill: "دعم لوجستي", latitude: 39.759, longitude: 37.020}
] : [];
let currentUser = null;
let unsubscribe = null;
let sessionVersion = 0;
const profileForm = document.getElementById("profile-form");
const requestForm = document.getElementById("request-form");
const filter = document.getElementById("filter");

function renderRequests() {
  const visible = requests.filter(item => !filter.value || item.skill === filter.value);
  const list = document.getElementById("request-list");
  list.replaceChildren();
  if (!visible.length) {
    const empty = document.createElement("p");
    empty.className = "muted mt-3";
    I18n.setText(empty, "لا توجد طلبات في هذا العرض.");
    list.append(empty);
  }
  visible.forEach(item => {
    const article = document.createElement("article");
    article.className = "task";
    const title = document.createElement("h3");
    const detail = document.createElement("p");
    // textContent يمنع تفسير مدخلات المستخدم كأكواد HTML.
    title.textContent = item.demo ? I18n.t(item.title) : item.title;
    detail.textContent = I18n.t(item.skill) + " · " + I18n.t(AOUN_CONFIG.demoMode ? "طلب تجريبي" : "قيد الانتظار");
    detail.className = "muted mb-0";
    article.append(title, detail);
    list.append(article);
  });
  AounMap.render(visible);
}

function enableForms(enabled) {
  document.getElementById("profile-fields").disabled = !enabled;
  document.getElementById("request-fields").disabled = !enabled;
}

AounMap.start();
filter.addEventListener("change", renderRequests);
renderRequests();

if (AOUN_CONFIG.demoMode) {
  enableForms(true);
  I18n.setText(document.getElementById("user-label"), "أهلًا بك في المعاينة التجريبية");
} else if (Aoun.auth) {
  I18n.setText(document.getElementById("data-label"), "طلبات حسابك");
  I18n.setText(document.getElementById("list-heading"), "طلباتي");
  Aoun.auth.onAuthStateChanged(async user => {
    const version = ++sessionVersion;
    currentUser = user;
    if (unsubscribe) { unsubscribe(); unsubscribe = null; }
    requests = [];
    renderRequests();
    profileForm.reset();
    enableForms(false);
    document.getElementById("logout").hidden = !user;
    I18n.setText(document.getElementById("user-label"), user ? user.email : "سجّل الدخول من صفحة الحساب لحفظ بياناتك وعرض طلباتك.");
    if (!user) return;
    unsubscribe = Aoun.db.collection("requests").where("ownerId", "==", user.uid)
      .onSnapshot(snapshot => {
        if (version !== sessionVersion) return;
        requests = snapshot.docs.map(doc => doc.data());
        renderRequests();
      }, error => {
        if (version !== sessionVersion) return;
        requests = [];
        renderRequests();
        Aoun.message(Aoun.errorText(error), true);
      });
    try {
      const profile = await Aoun.db.collection("volunteers").doc(user.uid).get();
      if (version !== sessionVersion) return;
      if (profile.exists) {
        const data = profile.data();
        profileForm.elements.fullName.value = data.fullName || "";
        profileForm.elements.phone.value = data.phone || "";
        profileForm.elements.skill.value = data.skill;
        profileForm.elements.available.checked = data.available;
      }
      enableForms(true);
    } catch (error) { if (version === sessionVersion) Aoun.message(Aoun.errorText(error), true); }
  });
} else {
  I18n.setText(document.getElementById("user-label"), "تعذر الاتصال. راجع إعدادات Firebase.");
  I18n.setText(document.getElementById("data-label"), "غير متصل");
}

profileForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!profileForm.reportValidity()) return;
  const fullName = profileForm.elements.fullName.value.trim();
  const phone = profileForm.elements.phone.value.trim();
  if (!fullName || phone.length < 6) return Aoun.message("أدخل الاسم ورقم تواصل صحيح.", true);
  const data = {
    fullName,
    phone,
    email: currentUser ? currentUser.email : "",
    skill: profileForm.elements.skill.value,
    available: profileForm.elements.available.checked
  };
  const button = event.submitter;
  button.disabled = true;
  try {
    if (!AOUN_CONFIG.demoMode) {
      if (!currentUser) return Aoun.message("سجّل الدخول أولًا.", true);
      await Aoun.db.collection("volunteers").doc(currentUser.uid).set({
        ...data, updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }
    Aoun.message(AOUN_CONFIG.demoMode ? "تم تحديث الملف في المعاينة فقط؛ لا يوجد حفظ دائم." : "تم حفظ ملفك التطوعي.");
  } catch (error) { Aoun.message(Aoun.errorText(error), true); }
  finally { button.disabled = false; }
});

requestForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!requestForm.reportValidity()) return;
  const data = {
    title: requestForm.elements.title.value.trim(),
    phone: requestForm.elements.phone.value.trim(),
    email: currentUser ? currentUser.email : "",
    skill: requestForm.elements.skill.value,
    latitude: Number(requestForm.elements.latitude.value),
    longitude: Number(requestForm.elements.longitude.value)
  };
  if (!data.title || data.phone.length < 6 || !Number.isFinite(data.latitude) || !Number.isFinite(data.longitude)
    || Math.abs(data.latitude) > 90 || Math.abs(data.longitude) > 180) {
    return Aoun.message("تحقق من العنوان ورقم التواصل والإحداثيات.", true);
  }
  const button = event.submitter;
  button.disabled = true;
  try {
    if (AOUN_CONFIG.demoMode) { requests.push(data); }
    else {
      if (!currentUser) return Aoun.message("سجّل الدخول أولًا.", true);
      await Aoun.db.collection("requests").add({
        ...data, ownerId: currentUser.uid, status: "pending", createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }
    filter.value = "";
    renderRequests();
    requestForm.reset();
    if (AounMap.selected) { AounMap.selected.remove(); AounMap.selected = null; }
    Aoun.message(AOUN_CONFIG.demoMode ? "أُضيف الطلب التجريبي إلى الخريطة. لم يُرسل لأي جهة ولن يُحفظ بعد تحديث الصفحة." : "تم حفظ طلبك في حسابك. لم يُرسل إلى خدمات الطوارئ.");
  } catch (error) { Aoun.message(Aoun.errorText(error), true); }
  finally { button.disabled = false; }
});

document.getElementById("logout").addEventListener("click", async () => {
  try { await Aoun.auth.signOut(); Aoun.message("تم تسجيل الخروج."); }
  catch (error) { Aoun.message(Aoun.errorText(error), true); }
});

// تبديل اللغة يعيد عرض القائمة فقط ولا يغيّر بيانات النماذج.
document.addEventListener("languagechange", renderRequests);
