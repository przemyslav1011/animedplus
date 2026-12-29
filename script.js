// AniMed+ — interakcje strony

(function () {
  'use strict';

  // ---------- Hamburger / mobilne menu ----------
  var navToggle = document.getElementById('navToggle');
  var mainNav = document.getElementById('mainNav');

  function setNav(open) {
    mainNav.classList.toggle('open', open);
    navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    navToggle.setAttribute('aria-label', open ? 'Zamknij menu' : 'Otwórz menu');
  }

  if (navToggle && mainNav) {
    navToggle.addEventListener('click', function () {
      setNav(!mainNav.classList.contains('open'));
    });

    // Zmiana klawiatury: Escape zamyka menu
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && mainNav.classList.contains('open')) {
        setNav(false);
        navToggle.focus();
      }
    });

    // Kliknięcie w link nav zamyka menu (mobile)
    mainNav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        setNav(false);
      });
    });

    // Kliknięcie poza headerem zamyka menu
    document.addEventListener('click', function (e) {
      if (mainNav.classList.contains('open') && !e.target.closest('.site-header')) {
        setNav(false);
      }
    });

    // Zmiana rozmiaru okna: przy powrocie do desktop zamykaj menu
    window.addEventListener('resize', function () {
      if (window.innerWidth > 768 && mainNav.classList.contains('open')) {
        setNav(false);
      }
    });
  }

  // ---------- Logo w nagłówku — powrót do góry strony ----------
  // Header ma pozycję fixed, więc scroll do #top robiemy przez JS
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('a[href="#top"]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      if (mainNav) setNav(false);
    });
  });

  // ---------- Animacje pojawiania (IntersectionObserver) ----------
  var revealEls = document.querySelectorAll('.reveal');

  if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    revealEls.forEach(function (el) {
      observer.observe(el);
    });
  } else {
    // Fallback dla starszych przeglądarzek: wszystko widoczne od razu
    revealEls.forEach(function (el) {
      el.classList.add('visible');
    });
  }

  // ---------- Kalendarz terminów ----------
  // Sloty: 45 min zabieg + 15 min przerwa = cykl 60 min (start co godzinę)
  // pn, wt, czw, pt 18:00–20:00, śr — zamknięty (bez slotów), sob 8:00–14:00, ndz — zamknięte
  var DAYS = [
    { name: 'Poniedziałek', short: 'Pon', start: 18, end: 20 },
    { name: 'Wtorek', short: 'Wt', start: 18, end: 20 },
    { name: 'Środa', short: 'Śr', start: null, end: null },
    { name: 'Czwartek', short: 'Czw', start: 18, end: 20 },
    { name: 'Piątek', short: 'Pt', start: 18, end: 20 },
    { name: 'Sobota', short: 'Sob', start: 8, end: 14 },
    { name: 'Niedziela', short: 'Nd', start: null, end: null }
  ];

  function slotEndTime(t) {
    return t + ':45';
  }

  // ---------- Kontakt: odsłanianie telefonu/adresu (Proof-of-Work) ----------
  // Dane kontaktowe NIE znajdują się w źródłach strony — pobieramy je z backendu
  // (/api/contact/*) po rozwiązaniu lokalnego zadania obliczeniowego:
  // szukamy heksowego nonce, takie że SHA-256(prefix + nonce) ma `difficulty`
  // zer wiodących, oraz po pustym honeypocie. Token (TTL ~30 s) keschujemy
  // w sessionStorage — jedno rozwiązanie odblokowuje obie wartości.
  var API_BASE = window.ANIMED_API_BASE || 'http://127.0.0.1:8000';
  var TOKEN_KEY = 'animed-contact-token';
  var MAX_POW_ATTEMPTS = 4000000; // safety valve dla zbyt trudnego zadania
  var TOKEN_EXPIRED = { powExpired: true }; // sygnał 401 -> odśwież token

  // ----- SHA-256 -----
  // crypto.subtle działa tylko w kontekstach bezpiecznych (https/localhost);
  // dla file:// i starszych przeglądarek używamy fallbacku w czystym JS.
  var SHA_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
    0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
    0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
    0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
    0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function sha256Js(ascii) {
    // Wiadomości solution to wyłącznie hex ASCII, więc konwersja bajtów trywialna.
    var bytes = [];
    var i;
    for (i = 0; i < ascii.length; i++) bytes.push(ascii.charCodeAt(i) & 0xff);
    var bitLen = ascii.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    bytes.push(0, 0, 0, 0); // górne 32 bity długości (zawsze 0 dla naszych komunikatów)
    bytes.push((bitLen >>> 24) & 255, (bitLen >>> 16) & 255, (bitLen >>> 8) & 255, bitLen & 255);

    var h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    var h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    var w = new Array(64);
    var t;

    function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

    for (var off = 0; off < bytes.length; off += 64) {
      for (t = 0; t < 16; t++) {
        w[t] = (bytes[off + t * 4] << 24) | (bytes[off + t * 4 + 1] << 16) |
               (bytes[off + t * 4 + 2] << 8) | bytes[off + t * 4 + 3];
      }
      for (t = 16; t < 64; t++) {
        var w15 = w[t - 15];
        var w2 = w[t - 2];
        var s0 = rotr(w15, 7) ^ rotr(w15, 18) ^ (w15 >>> 3);
        var s1 = rotr(w2, 17) ^ rotr(w2, 19) ^ (w2 >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      var a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, hh = h7;
      for (t = 0; t < 64; t++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var temp1 = (hh + S1 + ch + SHA_K[t] + w[t]) | 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var temp2 = (S0 + maj) | 0;
        hh = g; g = f; f = e; e = (d + temp1) | 0;
        d = c; c = b; b = a; a = (temp1 + temp2) | 0;
      }
      h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
      h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + hh) | 0;
    }

    function hex8(x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }
    return hex8(h0) + hex8(h1) + hex8(h2) + hex8(h3) +
           hex8(h4) + hex8(h5) + hex8(h6) + hex8(h7);
  }

  function bytesToHex(bytes) {
    var out = [];
    for (var i = 0; i < bytes.length; i++) {
      out.push(('0' + (bytes[i] & 0xff).toString(16)).slice(-2));
    }
    return out.join('');
  }

  // Zwraca Promise<string> — hex z digestu SHA-256 wiadomości (ASCII hex).
  function sha256Hex(message) {
    var subtle = window.crypto && window.crypto.subtle;
    if (subtle && typeof TextEncoder !== 'undefined') {
      return subtle.digest('SHA-256', new TextEncoder().encode(message)).then(function (buf) {
        return bytesToHex(new Uint8Array(buf));
      });
    }
    return Promise.resolve(sha256Js(message));
  }

  // Brutalsearch: szukamy heksowego nonce, dla którego SHA-256(prefix + nonce)
  // zaczyna się od `difficulty` zer. Przesyłamy partiami po 256, żeby nie
  // blokować wątku UI na dłużej niż milisekundy.
  function solvePoW(prefix, difficulty) {
    var target = new Array(difficulty + 1).join('0');
    var CHUNK = 256;
    var attempts = 0;

    return new Promise(function (resolve, reject) {
      function step() {
        var candidates = [];
        var digests = [];
        for (var i = 0; i < CHUNK; i++) {
          if (attempts >= MAX_POW_ATTEMPTS) {
            reject(new Error('Zbyt trudne zadanie obliczeniowe — odśwież stronę.'));
            return;
          }
          candidates.push(prefix + attempts.toString(16));
          attempts++;
          digests.push(sha256Hex(candidates[candidates.length - 1]));
        }
        Promise.all(digests).then(function (results) {
          for (var j = 0; j < results.length; j++) {
            if (results[j].slice(0, difficulty) === target) {
              resolve(candidates[j]);
              return;
            }
          }
          step();
        }, function () {
          reject(new Error('Obliczenia SHA-256 nie powiodły się w tej przeglądarce.'));
        });
      }
      step();
    });
  }
  // ----- Token: cache w sessionStorage (TTL serwera ~30 s) -----
  function readCachedToken() {
    try {
      var raw = window.sessionStorage.getItem(TOKEN_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (data && data.token && data.expiresAt > Date.now()) return data.token;
      window.sessionStorage.removeItem(TOKEN_KEY);
    } catch (e) { /* sessionStorage niedostępny (tryb prywatny) — pomijamy */ }
    return null;
  }

  function cacheToken(token, expiresIn) {
    try {
      window.sessionStorage.setItem(TOKEN_KEY, JSON.stringify({
        token: token,
        expiresAt: Date.now() + Math.max(0, expiresIn - 5) * 1000
      }));
    } catch (e) { /* ignore */ }
  }

  function clearCachedToken() {
    try { window.sessionStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ }
  }

  function extraFieldValue() {
    var el = document.getElementById('contactExtra');
    return el ? el.value : '';
  }

  function friendlyMessage(err) {
    if (err && err.powExpired) return 'Sesja wygasła — spróbuj ponownie.';
    if (err instanceof TypeError) return 'Nie można połączyć się z serwerem. Sprawdź, czy backend działa.';
    return (err && err.message) ? err.message : 'Nie udało się pobrać danych kontaktowych.';
  }

  function parseError(res) {
    if (res.status === 429) return new Error('Zbyt wiele żądań — odczekaj chwilę i spróbuj ponownie.');
    if (res.status === 403) return new Error('Weryfikacja nie powiodła się — odśwież stronę i spróbuj ponownie.');
    if (res.status === 404) return new Error('Ten kontakt nie jest już dostępny.');
    return new Error('Błąd serwera (HTTP ' + res.status + ').');
  }
  // Pełny sekwens: challenge -> solving PoW -> verify -> token (cache'owany).
  function obtainToken() {
    var challenge = null;
    return fetch(API_BASE + '/api/contact/challenge', { method: 'POST' })
      .then(function (res) {
        if (!res.ok) throw parseError(res);
        return res.json();
      })
      .then(function (data) {
        challenge = data;
        setStatus('Trwa rozwiązywanie zadania obliczeniowego…');
        return solvePoW(challenge.prefix, challenge.difficulty);
      })
      .then(function (solution) {
        setStatus('Weryfikacja rozwiązania…');
        return fetch(API_BASE + '/api/contact/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pow: {
              prefix: challenge.prefix,
              solution: solution,
              challenge_id: challenge.challenge_id
            },
            honeypot: extraFieldValue()
          })
        });
      })
      .then(function (res) {
        if (!res.ok) throw parseError(res);
        return res.json();
      })
      .then(function (data) {
        cacheToken(data.access_token, data.expires_in);
        return data.access_token;
      });
  }

  function fetchContactValue(label, token) {
    return fetch(API_BASE + '/api/contact/' + encodeURIComponent(label), {
      headers: { Authorization: 'Bearer ' + token }
    }).then(function (res) {
      if (res.status === 401) throw TOKEN_EXPIRED;
      if (!res.ok) throw parseError(res);
      return res.json();
    }).then(function (data) {
      return data.value;
    });
  }

  // Zwraca Promise<string> — wartość kontaktu o danym label ('phone'/'address').
  // Token z cache obsługuje 401 (wygaśnięty TTL) przez jedną ponowną weryfikację.
  function revealContact(label) {
    var token = readCachedToken();
    if (token) {
      return fetchContactValue(label, token).catch(function (err) {
        if (err === TOKEN_EXPIRED) {
          clearCachedToken();
          return obtainToken().then(function (fresh) {
            return fetchContactValue(label, fresh);
          });
        }
        throw err;
      });
    }
    return obtainToken().then(function (fresh) {
      return fetchContactValue(label, fresh);
    });
  }

  // ----- UI: odsłanianie -----
  var powStatus = document.getElementById('powStatus');
  var revealed = { phone: null };

  function setStatus(text) {
    if (!powStatus) return;
    powStatus.textContent = text || '';
    powStatus.hidden = !text;
  }

  // Buduje treść domyślnej wiadomości SMS. Jeśli klient wybrał już termin
  // (i ewentualnie zabieg) w polu #bookingSlot, wiadomość podpowiada te
  // wartości; gdy pole jest puste, zawiera wyłącznie uprzejmą prośbę o
  // kontakt — bez pustych etykiet.
  function buildSmsBody() {
    var slot = document.getElementById('bookingSlot');
    var detail = slot ? slot.textContent.trim() : '';
    if (detail) {
      return 'Dzień dobry, proszę o kontakt. Dane z formularza: ' + detail;
    }
    return 'Dzień dobry, proszę o kontakt.';
  }

  // Składa href="sms:<numer>?body=<treść>" dla odsłoniętego numeru.
  function buildSmsHref() {
    var number = revealed.phone ? revealed.phone.replace(/[^+\d]/g, '') : '';
    var href = 'sms:' + number;
    var body = buildSmsBody();
    if (body) href += '?body=' + encodeURIComponent(body);
    return href;
  }

  function renderPhone(value) {
    revealed.phone = value;
    var smsHref = buildSmsHref();
    var callBtn = document.getElementById('callBtn');
    if (callBtn) {
      callBtn.href = smsHref;
      // Ujednolicenie z paskiem mobilnym (#mobileCallBtn): po odsłonięciu
      // numeru etykieta brzmi „Wyślij wiadomość SMS” na każdej szerokości.
      callBtn.textContent = 'Wyślij wiadomość SMS';
    }
    var mobileCallBtn = document.getElementById('mobileCallBtn');
    if (mobileCallBtn) {
      mobileCallBtn.href = smsHref;
      // Pasek mobilny: przed weryfikacją etykieta to „Pokaż numer telefonu”,
      // po potwierdzeniu „nie jestem robotem” — „Wyślij wiadomość SMS”.
      mobileCallBtn.textContent = 'Wyślij wiadomość SMS';
    }
  }

  // Odslonięcie numeru telefonu uruchamia weryfikację Proof-of-Work.
  // Flaga phoneRevealPending chroni przed równoległymi żądaniami.
  // Wcześniej wyzwanie PoW uruchamiał osobny przycisk #revealPhoneBtn,
  // usunięty razem z blokiem TELEFON; teraz wyzwanie odsłaniające numer
  // startuje przycisk „Wyślij wiadomość SMS” (#callBtn / #mobileCallBtn).
  var phoneRevealPending = false;
  function requestPhoneReveal() {
    if (revealed.phone || phoneRevealPending) return;
    phoneRevealPending = true;
    setStatus('Łączenie z serwerem…');
    revealContact('phone').then(function (value) {
      renderPhone(value);
      setStatus('');
    }).catch(function (err) {
      setStatus(friendlyMessage(err));
    }).then(function () {
      phoneRevealPending = false;
    });
  }

  // Przycisk „Wyślij wiadomość SMS” (#callBtn na desktopie, #mobileCallBtn
  // na mobile): dopóki numer nie jest odsłonięty, klik uruchamia weryfikację
  // Proof-of-Work (requestPhoneReveal) — przed weryfikacją etykieta brzmi
  // „Pokaż numer telefonu”. Po odsłonięciu numeru klik ustawia świeży
  // href="sms:<numer>?body=…" (treść zależna od wybranego terminu/zabiegu
  // w #bookingSlot) i pozwala przeglądarce na przejście do aplikacji SMS.
  function interceptSms(buttonId) {
    var btn = document.getElementById(buttonId);
    if (!btn) return;
    btn.addEventListener('click', function (e) {
      if (revealed.phone) {
        // Świeża treść wiadomości: klient mógł wybrać termin po odsłonięciu.
        btn.href = buildSmsHref();
        return;
      }
      e.preventDefault();
      requestPhoneReveal();
    });
  }

  interceptSms('callBtn');
  interceptSms('mobileCallBtn');

  // ---------- Modal szczegółów zabiegu ----------
  // Karty zabiegów (.service-card) stają się klikalne (mysz + Enter/Spacja)
  // i otwierają modal ze szczegółami. Przycisk w modalu zapisuje nazwę
  // zabiegu (do pola terminu #bookingSlot) i przewija do grafiku (#terminy).
  var selectedTreatment = '';
  var treatmentModal = document.getElementById('treatmentModal');
  var treatmentModalTitle = document.getElementById('treatmentModalTitle');
  var treatmentModalDesc = document.getElementById('treatmentModalDesc');
  var treatmentModalClose = document.getElementById('treatmentModalClose');
  var treatmentModalPick = document.getElementById('treatmentModalPick');
  var lastFocusedCard = null;

  // Wybrany zabieg jest doklejany do pola z terminem (#bookingSlot),
  // w jednym wierszu, bez przedrostka i kropki na końcu.
  // Tekst terminu trzymamy w data-termin, żeby funkcja była idempotentna
  // (można ją wołać wielokrotnie bez dublowania treści).
  function updateBookingTreatment() {
    var slot = document.getElementById('bookingSlot');
    if (!slot) return;
    var termin = slot.dataset.termin || '';
    var parts = [];
    if (termin) parts.push(termin);
    if (selectedTreatment) parts.push(selectedTreatment);
    slot.textContent = parts.join(' · ');
  }

  function openTreatmentModal(card) {
    if (!treatmentModal) return;
    lastFocusedCard = card;
    var titleEl = card.querySelector('h3');
    var descEl = card.querySelector('p');
    if (treatmentModalTitle) treatmentModalTitle.textContent = titleEl ? titleEl.textContent : '';
    if (treatmentModalDesc) treatmentModalDesc.textContent = descEl ? descEl.textContent : '';
    treatmentModal.hidden = false;
    document.body.classList.add('modal-open');
    if (treatmentModalClose) treatmentModalClose.focus();
  }

  function closeTreatmentModal() {
    if (!treatmentModal || treatmentModal.hidden) return;
    treatmentModal.hidden = true;
    document.body.classList.remove('modal-open');
    // Przywrócenie fokusu na kartę, z której otwarto modal
    if (lastFocusedCard && typeof lastFocusedCard.focus === 'function') {
      lastFocusedCard.focus();
    }
    lastFocusedCard = null;
  }

  if (treatmentModal) {
    // Zamknięcie: przycisk ×, klik w tło (delegacja po atrybucie) oraz Escape
    if (treatmentModalClose) treatmentModalClose.addEventListener('click', closeTreatmentModal);
    treatmentModal.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.getAttribute && t.getAttribute('data-treatment-close') !== null) {
        closeTreatmentModal();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (treatmentModal.hidden) return;
      if (e.key === 'Escape' || e.key === 'Esc') {
        closeTreatmentModal();
        return;
      }
      // Pułapka fokusu: Tab krąży tylko między przyciskami w oknie modalnym
      if (e.key === 'Tab') {
        var focusables = Array.prototype.filter.call(
          treatmentModal.querySelectorAll('button'),
          function (el) { return !el.disabled && el.offsetParent !== null; }
        );
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    // Przycisk „Wybierz ten zabieg”: zapisuje nazwę, zamyka modal,
    // aktualizuje potwierdzenie rezerwacji i przewija do grafiku.
    // Na mobile (≤768px) przewijamy wprost do karty dnia „(dziś)” w pionowej
    // liście dni (#calendarMobile), żeby użytkownik od razu widział sloty
    // z dzisiaj; desktop bez zmian — przewija do całej sekcji #terminy.
    // Odstęp pod przyklejonym nagłówkiem zapewnia globalny
    // scroll-padding-top ustawiony na html (style.css).
    if (treatmentModalPick) {
      treatmentModalPick.addEventListener('click', function () {
        selectedTreatment = treatmentModalTitle ? treatmentModalTitle.textContent : '';
        closeTreatmentModal();
        updateBookingTreatment();
        var scrollTarget = null;
        if (mobileMQ.matches) {
          scrollTarget = document.querySelector('#calendarMobile .calendar-day-card.today');
        }
        if (!scrollTarget) {
          scrollTarget = document.getElementById('terminy');
        }
        if (scrollTarget) {
          scrollTarget.scrollIntoView({
            behavior: reduceMotion ? 'auto' : 'smooth',
            block: 'start'
          });
        }
      });
    }
  }

  // Kartom zabiegów nadajemy semantykę przycisku (jak komórkom kalendarza:
  // role/tabindex ustawiane z JS, bez rozmywania statycznego HTML-a).
  (function wireTreatmentCards() {
    var cards = document.querySelectorAll('.service-card');
    Array.prototype.forEach.call(cards, function (card) {
      var titleEl = card.querySelector('h3');
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-haspopup', 'dialog');
      if (titleEl) {
        card.setAttribute('aria-label', 'Szczegóły zabiegu: ' + titleEl.textContent);
      }
      card.addEventListener('click', function () {
        openTreatmentModal(card);
      });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault();
          openTreatmentModal(card);
        }
      });
    });
  })();

  // ---------- Rezerwacja telefoniczna ----------
  var bookingFormCard = document.getElementById('bookingFormCard');
  var bookingSlot = document.getElementById('bookingSlot');
  var mobileCta = document.getElementById('mobileCta');
  var mobileMQ = window.matchMedia('(max-width: 768px)');

  // Docelowe miejsce karty na desktopie: sekcja Kontakt — pozycja początkowa
  // z HTML (zapisujemy parent/nextSibling, żeby przy powrocie z mobile
  // wstawić kartę dokładnie w to samo miejsce).
  var bookingHome = bookingFormCard ? {
    parent: bookingFormCard.parentNode,
    next: bookingFormCard.nextSibling
  } : null;

  // Na mobile treść karty wskakuje do dolnego paseka CTA (nad przyciskiem
  // „Wyślij wiadomość SMS”) i pozostaje ukryta do momentu wyboru skotu;
  // na desktopie karta wraca do sekcji Kontakt i jest zawsze widoczna —
  // notatka „Wyślij wiadomość SMS z prośbą o kontakt” niezależna od wyboru.
  function placeBookingCard() {
    if (!bookingFormCard || !bookingHome) return;
    if (mobileMQ.matches) {
      if (mobileCta && bookingFormCard.parentNode !== mobileCta) {
        mobileCta.insertBefore(bookingFormCard, mobileCta.firstChild);
      }
    } else {
      bookingFormCard.hidden = false; // desktop: notatka zawsze widoczna
      if (bookingFormCard.parentNode !== bookingHome.parent) {
        bookingHome.parent.insertBefore(bookingFormCard, bookingHome.next);
      }
    }
  }

  // Mierzy wysokość dolnego paseka CTA i przekazuje ją do CSS jako
  // --mobile-cta-h. Dzięki temu stopka ma wystarczający dolny odstęp i jest
  // w pełni widoczna po przewinięciu strony na sam dół — szczególnie w trybie
  // mobilnym, gdy karta rezerwacji (wybrany termin + zabieg) jest dokowana
  // w pasek i przez to pasek staje się wyższy.
  function syncMobileCtaSpacing() {
    if (!mobileCta) return;
    if (mobileMQ.matches && mobileCta.offsetHeight > 0) {
      document.documentElement.style.setProperty('--mobile-cta-h', mobileCta.offsetHeight + 'px');
    } else {
      document.documentElement.style.removeProperty('--mobile-cta-h');
    }
  }

  placeBookingCard();
  syncMobileCtaSpacing();
  if (typeof mobileMQ.addEventListener === 'function') {
    mobileMQ.addEventListener('change', function () {
      placeBookingCard();
      syncMobileCtaSpacing();
    });
  } else if (typeof mobileMQ.addListener === 'function') {
    mobileMQ.addListener(function () { // starsze przeglądarki
      placeBookingCard();
      syncMobileCtaSpacing();
    });
  }
  window.addEventListener('resize', syncMobileCtaSpacing);
  window.addEventListener('orientationchange', syncMobileCtaSpacing);

  function selectSlot(cell) {
    document.querySelectorAll('.slot.selected').forEach(function (s) {
      s.classList.remove('selected');
      s.setAttribute('aria-selected', 'false');
    });

    cell.classList.add('selected');
    cell.setAttribute('aria-selected', 'true');

    // Pokaż kartę rezerwacji telefonicznej z wybranym terminem. Na desktopie
    // przewiń do niej; na mobile pasek CTA jest zawsze widoczny na dole
    // ekranu, więc scrolling nie jest potrzebny.
    if (bookingFormCard && bookingSlot) {
      bookingSlot.dataset.termin = cell.dataset.day + ', ' + cell.dataset.time + '–' + cell.dataset.end;
      // Wpoluj treść pola: termin + ewentualnie wybrany zabieg (z modalu szczegółów)
      updateBookingTreatment();
      bookingFormCard.hidden = false;
      syncMobileCtaSpacing(); // karta poszerza pasek CTA — odśwież odstęp stopki
      if (!mobileMQ.matches) {
        bookingFormCard.scrollIntoView({
          behavior: reduceMotion ? 'auto' : 'smooth',
          block: 'start'
        });
      }
    }
  }

  (function renderCalendar() {
    var grid = document.getElementById('calendarGrid');
    if (!grid) return;

    var mobileWrap = document.getElementById('calendarMobile');

    var frag = document.createDocumentFragment();
    var todayIndex = (new Date().getDay() + 6) % 7; // pon = 0

    // Wiersz nagłówków
    var corner = document.createElement('div');
    corner.className = 'calendar-corner';
    frag.appendChild(corner);

    DAYS.forEach(function (day, i) {
      var head = document.createElement('div');
      head.className = 'calendar-head' + (i === todayIndex ? ' today' : '');
      head.textContent = day.short + (i === todayIndex ? ' (dziś)' : '');
      head.title = day.name;
      frag.appendChild(head);
    });

    // Wiersze godzinowe: 8:00–20:00
    for (var t = 8; t <= 20; t++) {
      var time = document.createElement('div');
      time.className = 'calendar-time';
      time.textContent = t + ':00';
      frag.appendChild(time);

      DAYS.forEach(function (day) {
        var cell = document.createElement('div');
        var inRange = day.start !== null && t >= day.start && t <= day.end;

        if (!inRange) {
          cell.className = 'slot slot-closed';
          cell.textContent = '—';
        } else {
          cell.className = 'slot';
          cell.innerHTML = '<span class="slot-time">' + t + ':00</span>';
          cell.setAttribute('role', 'button');
          cell.setAttribute('tabindex', '0');
          cell.setAttribute('aria-selected', 'false');
          cell.setAttribute('aria-label', day.name + ' ' + t + ':00–' + slotEndTime(t) + ' — slot 45 min');
          cell.dataset.day = day.name;
          cell.dataset.time = t + ':00';
          cell.dataset.end = slotEndTime(t);

          cell.addEventListener('click', function () { selectSlot(this); });
          cell.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              selectSlot(this);
            }
          });
        }

        frag.appendChild(cell);
      });
    }

    grid.appendChild(frag);

    // ---------- Widok mobilny: pionowa lista dni (bez przewijania w poziomie) ----------
    // Te same sloty co w siatce — prezentacja „jeden dzień = jedna karta”.
    if (mobileWrap) {
      var mfrag = document.createDocumentFragment();

      DAYS.forEach(function (day, i) {
        var card = document.createElement('div');
        card.className = 'calendar-day-card' + (i === todayIndex ? ' today' : '');

        var name = document.createElement('p');
        name.className = 'calendar-day-name';
        name.textContent = day.name + (i === todayIndex ? ' (dziś)' : '');
        card.appendChild(name);

        var slotsWrap = document.createElement('div');
        slotsWrap.className = 'calendar-day-slots';

        var hasSlot = false;
        for (var t = 8; t <= 20; t++) {
          var inRange = day.start !== null && t >= day.start && t <= day.end;
          if (!inRange) continue;
          hasSlot = true;

          var cell = document.createElement('div');
          cell.className = 'slot';
          cell.innerHTML = '<span class="slot-time">' + t + ':00–' + slotEndTime(t) + '</span>';
          cell.setAttribute('role', 'button');
          cell.setAttribute('tabindex', '0');
          cell.setAttribute('aria-selected', 'false');
          cell.setAttribute('aria-label', day.name + ' ' + t + ':00–' + slotEndTime(t) + ' — slot 45 min');
          cell.dataset.day = day.name;
          cell.dataset.time = t + ':00';
          cell.dataset.end = slotEndTime(t);

          cell.addEventListener('click', function () { selectSlot(this); });
          cell.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              selectSlot(this);
            }
          });

          slotsWrap.appendChild(cell);
        }

        if (!hasSlot) {
          var closed = document.createElement('span');
          closed.className = 'calendar-day-closed';
          closed.textContent = 'Zamknięte';
          slotsWrap.appendChild(closed);
        }

        card.appendChild(slotsWrap);
        mfrag.appendChild(card);
      });

      mobileWrap.appendChild(mfrag);
    }
  })();

  // ---------- Rok w stopce ----------
  var yearEl = document.getElementById('year');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  // ---------- Zgoda na cookies / skrypty podmiotów trzecich (RODO, ePrivacy) ----------
  // Do czasu wyrażenia zgody skrypty Google (Maps) NIE są ładowane.
  // Wybór użytkownika zapisujemy w localStorage; można go wycofać przyciskiem w stopce.
  var CONSENT_KEY = 'animed-cookie-consent-v1';
  // Pinezka we wsi Chlewice (gmina Moskorzew, powiat włoszczowski, woj. świętokrzyskie).
  // Celowo podajemy WYŁĄCZNIE współrzędne (50.6541N, 20.0020E), bez nazwy miejscowości —
  // dzięki temu Google nie geokoduje nazwy (w Polsce są DWSIE wsie o nazwie Chlewice;
  // druga leży ~500 km dalej, w woj. zachodniopomorskim).
  // Przy z=10 kadr obejmuje całą gminę Moskorzew (ma ~16–18 km pd.-pn.,
  // więc mieści się w polu widzenia iframe: ~29 km na mobile, ~41 km na desktopie).
  var MAP_SRC = 'https://www.google.com/maps?q=50.6541,20.0020&z=10&output=embed';

  function getConsent() {
    try { return localStorage.getItem(CONSENT_KEY); } catch (e) { return null; }
  }

  function setConsent(value) {
    try { localStorage.setItem(CONSENT_KEY, value); } catch (e) { /* tryb prywatny */ }
  }

  function clearConsent() {
    try { localStorage.removeItem(CONSENT_KEY); } catch (e) { /* tryb prywatny */ }
  }

  // Ładowanie mapy Google — wywoływane WYŁĄCZNIE po zgodzie ("accepted")
  function loadMaps() {
    var wrap = document.getElementById('contactMap');
    if (!wrap || wrap.querySelector('iframe')) return;
    var iframe = document.createElement('iframe');
    iframe.src = MAP_SRC;
    iframe.title = 'Mapa: gmina Moskorzew, powiat włoszczowski';
    iframe.loading = 'lazy';
    iframe.referrerPolicy = 'no-referrer-when-downgrade';
    wrap.innerHTML = '';
    wrap.appendChild(iframe);
  }

  // Archiwum oryginalnej zaślepki mapy — potrzebne, gdy użytkownik wycofa zgodę
  // („Odrzucam” po wcześniejszej akceptacji): wtedy realnie usuwamy iframe z DOM.
  var mapWrap = document.getElementById('contactMap');
  var mapPlaceholderHTML = mapWrap ? mapWrap.innerHTML : '';

  function restoreMapPlaceholder() {
    if (mapWrap && mapWrap.querySelector('iframe')) {
      mapWrap.innerHTML = mapPlaceholderHTML;
    }
  }

  var cookieBanner = document.getElementById('cookieBanner');

  function showCookieBanner(show) {
    if (cookieBanner) cookieBanner.hidden = !show;
    // Sekcja z informacją o cookies w stopce jest widoczna tylko, gdy baner jest ukryty
    document.body.classList.toggle('cookie-banner-visible', !!show);
  }

  // Publiczne API dla przyszłych skryptów THIRD-PARTY (np. Google Maps w formularzu):
  // przed osadzeniem widgetu należy wywołać window.AniMedConsent.requireConsent(callback).
  window.AniMedConsent = {
    granted: function () { return getConsent() === 'accepted'; },
    requireConsent: function (onGranted) {
      if (getConsent() === 'accepted') {
        onGranted();
        return;
      }
      showCookieBanner(true);
    }
  };

  if (cookieBanner) {
    var cookieAccept = document.getElementById('cookieAccept');
    var cookieReject = document.getElementById('cookieReject');
    var cookieSettings = document.getElementById('cookieSettings');

    var storedConsent = getConsent();
    if (storedConsent === 'accepted') {
      loadMaps(); // zgoda już dane — ładujemy mapę od razu, baner pozostaje ukryty
    } else if (storedConsent !== 'rejected') {
      showCookieBanner(true); // brak wyboru — pokazujemy baner
    }
    // przy "rejected" baner pozostaje ukryty, a mapa zostaje placeholdere

    if (cookieAccept) {
      cookieAccept.addEventListener('click', function () {
        setConsent('accepted');
        showCookieBanner(false);
        loadMaps();
      });
    }

    if (cookieReject) {
      cookieReject.addEventListener('click', function () {
        setConsent('rejected');
        showCookieBanner(false);
        restoreMapPlaceholder(); // realne usunięcie iframe, jeśli wcześniej zaakceptowano
      });
    }

    // Wycofanie zgody: przycisk w stopce czyta wybór i ponownie pokazuje baner
    if (cookieSettings) {
      cookieSettings.addEventListener('click', function () {
        clearConsent();
        showCookieBanner(true);
      });
    }

    // Wycofanie zgody: link inline w sekcji .section-note (dokładnie to samo zachowanie
    // co przycisk #cookieSettings — czyści zgodę i ponownie pokazuje baner)
    var cookieSettingsInline = document.getElementById('cookieSettingsInline');
    if (cookieSettingsInline) {
      cookieSettingsInline.addEventListener('click', function (e) {
        e.preventDefault();
        clearConsent();
        showCookieBanner(true);
      });
    }

    // Placeholder mapy: klik -> ładowanie, jeśli jest zgoda; w przeciwnym razie baner.
    // Delegacja zdarzeń (nasłuch na kontenerze #contactMap), dzięki czemu przycisk
    // „Wyświetl mapę” działa też po przywróceniu placeholdery (innerHTML tworzy nowy element).
    if (mapWrap) {
      mapWrap.addEventListener('click', function (e) {
        var target = e.target;
        if (!target || target.id !== 'mapLoadBtn') return;
        if (getConsent() === 'accepted') {
          loadMaps();
        } else {
          showCookieBanner(true);
          if (cookieAccept) cookieAccept.focus();
        }
      });
    }
  }
})();