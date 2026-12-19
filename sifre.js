const form = document.querySelector("#sifre-form");
const lead = document.querySelector("#sifre-lead");
const errorBox = document.querySelector("#sifre-error");
const notice = document.querySelector("#sifre-notice");
const blocked = document.querySelector("#sifre-blocked");
const submit = document.querySelector("#sifre-submit");

function setMessage(element, text) {
  if (!element) return;
  element.hidden = !text;
  element.textContent = text || "";
}

function getClient() {
  const config = window.RXTAG_CONFIG || {};
  const url = String(config.supabaseUrl || "").trim();
  const anonKey = String(config.supabaseAnonKey || "").trim();
  if (!url || !anonKey || !window.supabase?.createClient) return null;
  return window.supabase.createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "implicit",
    },
  });
}

function mapAuthError(message) {
  const text = String(message || "").toLowerCase();
  if (text.includes("password")) return "Şifre en az 6 karakter olmalı.";
  if (text.includes("expired") || text.includes("invalid")) return "Bağlantı geçersiz veya süresi dolmuş. Yeniden sıfırlama isteyin.";
  return message || "İşlem tamamlanamadı.";
}

function showForm() {
  if (lead) lead.textContent = "Yeni şifre en az 6 karakter olmalı.";
  if (form) form.hidden = false;
  setMessage(blocked, "");
}

function showBlocked(text) {
  if (lead) lead.textContent = "Şifre bu sayfadan yenilenemedi.";
  if (form) form.hidden = true;
  setMessage(blocked, text);
}

async function boot() {
  const client = getClient();
  if (!client) {
    showBlocked("Şifre sıfırlama şu an açılamadı. Daha sonra tekrar deneyin.");
    return;
  }

  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const query = new URLSearchParams(window.location.search);
  const linkError = hash.get("error_description") || query.get("error_description") || hash.get("error") || query.get("error");
  if (linkError) {
    showBlocked(mapAuthError(linkError));
    return;
  }

  const ready = await new Promise((resolve) => {
    let settled = false;
    const finish = (session) => {
      if (settled) return;
      settled = true;
      resolve(session);
    };
    client.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (session && (event === "SIGNED_IN" || event === "INITIAL_SESSION"))) {
        finish(session);
      }
    });
    client.auth.getSession().then(({ data }) => {
      if (data.session) finish(data.session);
    });
    window.setTimeout(() => finish(null), 4000);
  });

  if (!ready) {
    showBlocked("Sıfırlama bağlantısı bulunamadı. Giriş sayfasından yeniden mail isteyin.");
    return;
  }
  showForm();

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    setMessage(errorBox, "");
    setMessage(notice, "");
    const next = document.querySelector("#sifre-next").value;
    const confirm = document.querySelector("#sifre-confirm").value;
    if (next.length < 6) {
      setMessage(errorBox, "Şifre en az 6 karakter olmalı.");
      return;
    }
    if (next !== confirm) {
      setMessage(errorBox, "Yeni şifreler eşleşmiyor.");
      return;
    }
    submit.disabled = true;
    submit.textContent = "Bekleyin";
    try {
      const { error } = await client.auth.updateUser({ password: next });
      if (error) throw new Error(mapAuthError(error.message));
      await client.auth.signOut();
      form.hidden = true;
      if (lead) lead.textContent = "Şifre güncellendi.";
      setMessage(notice, "Yeni şifreyle giriş yapabilirsiniz. Aynı şifre rxTAG uygulamasında da geçerlidir.");
      notice.hidden = false;
    } catch (caught) {
      setMessage(errorBox, caught instanceof Error ? caught.message : "Şifre kaydedilemedi.");
    } finally {
      submit.disabled = false;
      submit.textContent = "Şifreyi kaydet";
    }
  });
}

boot();
