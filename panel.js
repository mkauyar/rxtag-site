const loginView = document.querySelector("#login-view");
const panelView = document.querySelector("#panel-view");
const loginForm = document.querySelector("#login-form");
const loginError = document.querySelector("#login-error");
const loginSubmit = document.querySelector("#login-submit");
const passwordForm = document.querySelector("#password-form");
const passwordError = document.querySelector("#password-error");
const passwordNotice = document.querySelector("#password-notice");
const passwordSubmit = document.querySelector("#password-submit");
const logoutButton = document.querySelector("#logout-button");
const infoList = document.querySelector("#panel-info");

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
  if (text.includes("invalid login") || text.includes("invalid credentials")) {
    return "E-posta veya şifre hatalı.";
  }
  if (text.includes("email not confirmed")) return "E-posta onayı tamamlanmamış.";
  if (text.includes("rate limit") || text.includes("too many")) {
    return "Çok fazla deneme yapıldı. Biraz sonra tekrar deneyin.";
  }
  if (text.includes("password")) return "Şifre en az 6 karakter olmalı.";
  return message || "İşlem tamamlanamadı.";
}

function statusLabel(status) {
  if (status === "active") return "Aktif";
  if (status === "trial") return "Deneme";
  if (status === "expired") return "Süresi dolmuş";
  return "Tanımsız";
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("tr-TR");
}

function addInfo(label, value) {
  const wrap = document.createElement("div");
  const dt = document.createElement("dt");
  const dd = document.createElement("dd");
  dt.textContent = label;
  dd.textContent = value || "—";
  wrap.append(dt, dd);
  infoList?.append(wrap);
}

function showLogin() {
  if (loginView) loginView.hidden = false;
  if (panelView) panelView.hidden = true;
}

function showPanel() {
  if (loginView) loginView.hidden = true;
  if (panelView) panelView.hidden = false;
}

async function loadPanel(client, session) {
  const userId = session.user.id;
  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("email, pharmacy_name, gln, phone, pharmacist_name, city, static_ip, created_at")
    .eq("id", userId)
    .maybeSingle();
  if (profileError) throw new Error(profileError.message);
  if (!profile) throw new Error("Hesap bilgisi bulunamadı.");

  const { data: entitlements } = await client
    .from("entitlements")
    .select("module_code, status, valid_until")
    .eq("user_id", userId);
  const rxtag = (entitlements || []).find((item) => item.module_code === "rxtag");

  document.querySelector("#panel-pharmacy").textContent = profile.pharmacy_name || "Eczane";
  document.querySelector("#panel-email").textContent = profile.email || session.user.email || "";
  document.querySelector("#panel-status").textContent = `rxTAG: ${statusLabel(rxtag?.status)}`;

  if (infoList) infoList.replaceChildren();
  addInfo("E-posta", profile.email || session.user.email);
  addInfo("Eczane adı", profile.pharmacy_name);
  addInfo("Eczacı adı", profile.pharmacist_name);
  addInfo("Telefon", profile.phone);
  addInfo("Şehir", profile.city);
  addInfo("GLN", profile.gln);
  addInfo("Statik IP", profile.static_ip || "Henüz bağlanmadı");
  addInfo("Hesap tarihi", formatDate(profile.created_at));
  addInfo("Modül durumu", statusLabel(rxtag?.status));
  showPanel();
}

async function boot() {
  const client = getClient();
  if (!client) {
    showLogin();
    setMessage(loginError, "Giriş şu an açılamadı. Daha sonra tekrar deneyin.");
    return;
  }
  const { data } = await client.auth.getSession();
  if (!data.session) {
    showLogin();
    return;
  }
  try {
    await loadPanel(client, data.session);
  } catch (caught) {
    await client.auth.signOut();
    showLogin();
    setMessage(loginError, caught instanceof Error ? caught.message : "Hesap bilgisi alınamadı.");
  }
}

loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  setMessage(loginError, "");
  const client = getClient();
  if (!client) {
    setMessage(loginError, "Giriş şu an açılamadı. Daha sonra tekrar deneyin.");
    return;
  }
  const email = document.querySelector("#login-email").value.trim();
  const password = document.querySelector("#login-password").value;
  loginSubmit.disabled = true;
  loginSubmit.textContent = "Bekleyin";
  try {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw new Error(mapAuthError(error.message));
    if (!data.session) throw new Error("Oturum açılamadı.");
    await loadPanel(client, data.session);
    loginForm.reset();
  } catch (caught) {
    setMessage(loginError, caught instanceof Error ? caught.message : "Giriş tamamlanamadı.");
  } finally {
    loginSubmit.disabled = false;
    loginSubmit.textContent = "Giriş yap";
  }
});

passwordForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  setMessage(passwordError, "");
  setMessage(passwordNotice, "");
  const client = getClient();
  if (!client) {
    setMessage(passwordError, "Şifre şu an değiştirilemedi.");
    return;
  }
  const current = document.querySelector("#current-password").value;
  const next = document.querySelector("#new-password").value;
  const confirm = document.querySelector("#confirm-password").value;
  if (next.length < 6) {
    setMessage(passwordError, "Şifre en az 6 karakter olmalı.");
    return;
  }
  if (next !== confirm) {
    setMessage(passwordError, "Yeni şifreler eşleşmiyor.");
    return;
  }
  if (next === current) {
    setMessage(passwordError, "Yeni şifre mevcut şifreden farklı olmalı.");
    return;
  }

  passwordSubmit.disabled = true;
  passwordSubmit.textContent = "Bekleyin";
  try {
    const { data } = await client.auth.getSession();
    const email = data.session?.user?.email;
    if (!email) throw new Error("Oturum bulunamadı. Yeniden giriş yapın.");
    const { error: reauthError } = await client.auth.signInWithPassword({ email, password: current });
    if (reauthError) throw new Error("Mevcut şifre hatalı.");
    const { error } = await client.auth.updateUser({ password: next });
    if (error) throw new Error(mapAuthError(error.message));
    passwordForm.reset();
    setMessage(passwordNotice, "Şifre güncellendi. Uygulamada da yeni şifreyi kullanın.");
  } catch (caught) {
    setMessage(passwordError, caught instanceof Error ? caught.message : "Şifre değiştirilemedi.");
  } finally {
    passwordSubmit.disabled = false;
    passwordSubmit.textContent = "Şifreyi güncelle";
  }
});

logoutButton?.addEventListener("click", async () => {
  const client = getClient();
  if (client) await client.auth.signOut();
  passwordForm?.reset();
  setMessage(passwordError, "");
  setMessage(passwordNotice, "");
  showLogin();
});

const forgotForm = document.querySelector("#forgot-form");
const forgotError = document.querySelector("#forgot-error");
const forgotNotice = document.querySelector("#forgot-notice");
const forgotSubmit = document.querySelector("#forgot-submit");
const loginSwitch = document.querySelector("#login-switch");

function showForgot(open) {
  if (loginForm) loginForm.hidden = open;
  if (loginSwitch) loginSwitch.hidden = open;
  if (forgotForm) forgotForm.hidden = !open;
  setMessage(loginError, "");
  setMessage(forgotError, "");
  setMessage(forgotNotice, "");
}

document.querySelector("#forgot-open")?.addEventListener("click", () => {
  const email = document.querySelector("#login-email")?.value || "";
  const forgotEmail = document.querySelector("#forgot-email");
  if (forgotEmail && email) forgotEmail.value = email;
  showForgot(true);
});

document.querySelector("#forgot-back")?.addEventListener("click", () => showForgot(false));

forgotForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  setMessage(forgotError, "");
  setMessage(forgotNotice, "");
  const client = getClient();
  if (!client) {
    setMessage(forgotError, "Sıfırlama maili şu an gönderilemedi. Daha sonra tekrar deneyin.");
    return;
  }
  const email = document.querySelector("#forgot-email").value.trim();
  forgotSubmit.disabled = true;
  forgotSubmit.textContent = "Bekleyin";
  try {
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: "https://rxtag.app/sifre.html",
    });
    if (error) throw new Error(mapAuthError(error.message));
    setMessage(forgotNotice, "Kayıtlıysa sıfırlama bağlantısı e-postanıza gönderildi. Bağlantıyı açıp yeni şifrenizi belirleyin.");
  } catch (caught) {
    setMessage(forgotError, caught instanceof Error ? caught.message : "Sıfırlama maili gönderilemedi.");
  } finally {
    forgotSubmit.disabled = false;
    forgotSubmit.textContent = "Sıfırlama maili gönder";
  }
});

boot();
