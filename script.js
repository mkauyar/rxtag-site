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

document.querySelector("#iletisim-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const ad = String(data.get("ad") || "").trim();
  const eposta = String(data.get("eposta") || "").trim();
  const mesaj = String(data.get("mesaj") || "").trim();
  const button = form.querySelector("button[type='submit']");
  const note = document.querySelector("#iletisim-note");
  const error = document.querySelector("#iletisim-error");
  if (note) {
    note.hidden = true;
    note.textContent = "";
  }
  if (error) {
    error.hidden = true;
    error.textContent = "";
  }
  if (!ad || !eposta || !mesaj) {
    if (error) {
      error.hidden = false;
      error.textContent = "Ad, e-posta ve mesaj zorunludur.";
    }
    return;
  }

  const config = window.RXTAG_CONFIG || {};
  const url = String(config.supabaseUrl || "").replace(/\/$/, "");
  const key = String(config.supabaseAnonKey || "").trim();
  if (!url || !key) {
    if (error) {
      error.hidden = false;
      error.textContent = "İleti şu an gönderilemedi.";
    }
    return;
  }

  if (button) {
    button.disabled = true;
    button.textContent = "Gönderiliyor";
  }
  try {
    const response = await fetch(`${url}/functions/v1/contact-message`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({ ad, eposta, mesaj }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || body.message || "İleti gönderilemedi.");
    form.reset();
    if (note) {
      note.hidden = false;
      note.textContent = "İletiniz alındı. En kısa sürede dönüş yapacağız.";
    }
  } catch (caught) {
    if (error) {
      error.hidden = false;
      const raw = caught instanceof Error ? caught.message : "";
      error.textContent = !raw || raw === "Failed to fetch" ? "İleti gönderilemedi. Daha sonra tekrar deneyin." : raw;
    }
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = "Gönder";
    }
  }
});
