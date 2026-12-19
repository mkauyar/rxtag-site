const TURKEY_CITIES = [
  "Adana",
  "Adıyaman",
  "Afyonkarahisar",
  "Ağrı",
  "Aksaray",
  "Amasya",
  "Ankara",
  "Antalya",
  "Ardahan",
  "Artvin",
  "Aydın",
  "Balıkesir",
  "Bartın",
  "Batman",
  "Bayburt",
  "Bilecik",
  "Bingöl",
  "Bitlis",
  "Bolu",
  "Burdur",
  "Bursa",
  "Çanakkale",
  "Çankırı",
  "Çorum",
  "Denizli",
  "Diyarbakır",
  "Düzce",
  "Edirne",
  "Elazığ",
  "Erzincan",
  "Erzurum",
  "Eskişehir",
  "Gaziantep",
  "Giresun",
  "Gümüşhane",
  "Hakkari",
  "Hatay",
  "Iğdır",
  "Isparta",
  "İstanbul",
  "İzmir",
  "Kahramanmaraş",
  "Karabük",
  "Karaman",
  "Kars",
  "Kastamonu",
  "Kayseri",
  "Kırıkkale",
  "Kırklareli",
  "Kırşehir",
  "Kilis",
  "Kocaeli",
  "Konya",
  "Kütahya",
  "Malatya",
  "Manisa",
  "Mardin",
  "Mersin",
  "Muğla",
  "Muş",
  "Nevşehir",
  "Niğde",
  "Ordu",
  "Osmaniye",
  "Rize",
  "Sakarya",
  "Samsun",
  "Siirt",
  "Sinop",
  "Sivas",
  "Şanlıurfa",
  "Şırnak",
  "Tekirdağ",
  "Tokat",
  "Trabzon",
  "Tunceli",
  "Uşak",
  "Van",
  "Yalova",
  "Yozgat",
  "Zonguldak",
];

const form = document.querySelector("#kayit-form");
const citySelect = document.querySelector("#auth-city");
const phoneInput = document.querySelector("#auth-phone");
const glnInput = document.querySelector("#auth-gln");
const glnError = document.querySelector("#gln-error");
const glnWarning = document.querySelector("#gln-warning");
const formError = document.querySelector("#form-error");
const formNotice = document.querySelector("#form-notice");
const submitButton = document.querySelector("#kayit-submit");

TURKEY_CITIES.forEach((city) => {
  const option = document.createElement("option");
  option.value = city;
  option.textContent = city;
  citySelect?.append(option);
});

function normalizePhone(value) {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.startsWith("90")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
}

function isValidPhone(value) {
  return /^5\d{9}$/.test(normalizePhone(value));
}

function gs1CheckDigit(body) {
  if (!/^\d{12}$/.test(body)) return null;
  let sum = 0;
  for (let index = body.length - 1, position = 0; index >= 0; index -= 1, position += 1) {
    const digit = Number(body[index]);
    sum += position % 2 === 0 ? digit * 3 : digit;
  }
  return (10 - (sum % 10)) % 10;
}

function validateGln(value) {
  const digits = String(value || "").replace(/\s+/g, "");
  if (!/^\d{13}$/.test(digits)) return false;
  const expected = gs1CheckDigit(digits.slice(0, 12));
  return expected !== null && expected === Number(digits[12]);
}

function glnPrefixWarning(value) {
  const digits = String(value || "").replace(/\s+/g, "");
  if (!/^\d{13}$/.test(digits) || digits.startsWith("868")) return null;
  return "Lütfen kontrol edin.";
}

function setMessage(element, text) {
  if (!element) return;
  element.hidden = !text;
  element.textContent = text || "";
}

function checkGln(value) {
  if (value.length < 13) {
    setMessage(glnError, "");
    setMessage(glnWarning, "");
    return false;
  }
  if (!validateGln(value)) {
    setMessage(glnError, "GLN geçersiz; numarayı kontrol edin.");
    setMessage(glnWarning, "");
    return false;
  }
  setMessage(glnError, "");
  setMessage(glnWarning, glnPrefixWarning(value));
  return true;
}

function mapAuthError(message) {
  const text = String(message || "").toLowerCase();
  if (text.includes("already registered") || text.includes("already been registered")) {
    return "Bu e-posta zaten kayıtlı.";
  }
  if (text.includes("profiles_phone") || text.includes("telefon numarası zaten")) {
    return "Bu telefon numarası zaten kayıtlı.";
  }
  if (text.includes("profiles_gln") || text.includes("gln zaten") || (text.includes("duplicate key") && text.includes("gln"))) {
    return "Bu GLN zaten kayıtlı.";
  }
  if (text.includes("password")) return "Şifre en az 6 karakter olmalı.";
  if (text.includes("eczacı adı")) return "Eczacı adı zorunludur.";
  if (text.includes("şehir zorunlu")) return "Şehir zorunludur.";
  if (text.includes("telefon")) return "Telefon numarası 5 ile başlayan 10 haneli olmalıdır.";
  if (text.includes("gln 13")) return "GLN 13 haneli olmalıdır.";
  return message || "İşlem tamamlanamadı.";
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

phoneInput?.addEventListener("input", () => {
  phoneInput.value = normalizePhone(phoneInput.value);
});

glnInput?.addEventListener("input", () => {
  const next = glnInput.value.replace(/\D/g, "").slice(0, 13);
  glnInput.value = next;
  checkGln(next);
});

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  setMessage(formError, "");
  setMessage(formNotice, "");

  const email = document.querySelector("#auth-email").value.trim();
  const password = document.querySelector("#auth-password").value;
  const pharmacyName = document.querySelector("#auth-pharmacy").value.trim();
  const pharmacistName = document.querySelector("#auth-pharmacist").value.trim();
  const phone = normalizePhone(phoneInput.value);
  const city = citySelect.value.trim();
  const gln = glnInput.value.replace(/\s+/g, "");

  if (!checkGln(gln)) return;
  if (!isValidPhone(phone)) {
    setMessage(formError, "Telefon numarası 5 ile başlayan 10 haneli olmalıdır.");
    return;
  }
  if (password.length < 6) {
    setMessage(formError, "Şifre en az 6 karakter olmalı.");
    return;
  }

  const client = getClient();
  if (!client) {
    setMessage(formError, "Kayıt şu an açılamadı. Daha sonra tekrar deneyin.");
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = "Bekleyin";
  try {
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: {
        data: {
          pharmacy_name: pharmacyName,
          gln,
          phone,
          pharmacist_name: pharmacistName,
          city,
        },
      },
    });
    if (error) throw new Error(mapAuthError(error.message));
    if (!data.session) {
      setMessage(formNotice, "Hesap açıldı. E-posta onayı açıksa gelen kutunu kontrol et, sonra giriş yap.");
      form.reset();
      citySelect.value = "";
      return;
    }
    const { error: profileError } = await client
      .from("profiles")
      .update({ phone, pharmacist_name: pharmacistName, city })
      .eq("id", data.session.user.id);
    if (profileError) throw new Error(mapAuthError(profileError.message));
    setMessage(formNotice, "Kayıt başarılı, giriş yapılıyor.");
    await new Promise((resolve) => window.setTimeout(resolve, 1500));
    window.location.href = "panel.html";
  } catch (caught) {
    setMessage(formError, caught instanceof Error ? caught.message : "İşlem tamamlanamadı.");
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Kayıt ol";
  }
});
