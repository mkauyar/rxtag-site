const toggle = document.querySelector(".nav-toggle");
const menu = document.querySelector("#menu");

toggle?.addEventListener("click", () => {
  const open = menu.classList.toggle("open");
  toggle.setAttribute("aria-expanded", String(open));
});

menu?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    menu.classList.remove("open");
    toggle?.setAttribute("aria-expanded", "false");
  });
});

document.querySelector("#iletisim-form")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const ad = String(data.get("ad") || "").trim();
  const eposta = String(data.get("eposta") || "").trim();
  const mesaj = String(data.get("mesaj") || "").trim();
  const subject = encodeURIComponent(`rxTAG iletişim: ${ad}`);
  const body = encodeURIComponent(`${mesaj}\n\nGönderen: ${ad}\nE-posta: ${eposta}`);
  window.location.href = `mailto:iletisim@rxtag.app?subject=${subject}&body=${body}`;
});
