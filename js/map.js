// لا نطلب الموقع إلا بعد ضغط المستخدم على زر تحديد موقعي.
window.AounMap = { map: null, layer: null, selected: null };
AounMap.start = function () {
  if (!window.L) {
    I18n.setText(document.getElementById("map"), "تعذر تحميل الخريطة. تحقق من الإنترنت؛ يمكنك إدخال الإحداثيات يدويًا.");
    return;
  }
  this.map = L.map("map").setView(AOUN_CONFIG.mapCenter, AOUN_CONFIG.mapZoom);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(this.map).on("tileerror", () => {
    I18n.setText(document.getElementById("map-status"), "تعذر تحميل بعض أجزاء الخريطة. تحقق من الإنترنت.");
  });
  this.layer = L.layerGroup().addTo(this.map);
  this.map.on("click", event => this.select(event.latlng.lat, event.latlng.lng));
};
AounMap.select = function (lat, lng) {
  document.getElementById("latitude").value = lat.toFixed(6);
  document.getElementById("longitude").value = lng.toFixed(6);
  if (!this.map) return;
  if (this.selected) this.selected.remove();
  this.selected = L.marker([lat, lng]).addTo(this.map).bindPopup(I18n.t("الموقع المختار للطلب"));
  this.map.panTo([lat, lng]);
};
AounMap.render = function (requests) {
  if (!this.layer) return;
  this.layer.clearLayers();
  requests.forEach(item => {
    const popup = document.createElement("span");
    popup.textContent = (item.demo ? I18n.t(item.title) : item.title) + " — " + I18n.t(item.skill);
    L.circleMarker([item.latitude, item.longitude], {radius: 9, color: "#df3546", fillOpacity: 0.8})
      .addTo(this.layer).bindPopup(popup);
  });
};
const locateBtn = document.getElementById("locate");
if (locateBtn) locateBtn.addEventListener("click", () => {
  if (!navigator.geolocation) return Aoun.message("المتصفح لا يدعم تحديد الموقع. أدخل الإحداثيات يدويًا.", true);
  navigator.geolocation.getCurrentPosition(
    position => { AounMap.select(position.coords.latitude, position.coords.longitude); Aoun.message("تم اختيار موقعك. لن يُحفظ حتى تضغط إرسال الطلب."); },
    () => Aoun.message("تعذر تحديد موقعك. اسمح بالوصول أو اختر نقطة على الخريطة أو أدخل الإحداثيات.", true),
    {timeout: 10000, maximumAge: 60000}
  );
});

document.addEventListener("languagechange", () => {
  if (AounMap.selected) AounMap.selected.setPopupContent(I18n.t("الموقع المختار للطلب"));
});
