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
    { name: 'Poniedziałek', short: 'Pon', start: 18, end: 20, booked: [19] },
    { name: 'Wtorek', short: 'Wt', start: 18, end: 20, booked: [18] },
    { name: 'Środa', short: 'Śr', start: null, end: null, booked: [] },
    { name: 'Czwartek', short: 'Czw', start: 18, end: 20, booked: [18] },
    { name: 'Piątek', short: 'Pt', start: 18, end: 20, booked: [19] },
    { name: 'Sobota', short: 'Sob', start: 8, end: 14, booked: [9, 12] },
    { name: 'Niedziela', short: 'Nd', start: null, end: null, booked: [] }
  ];

  function slotEndTime(t) {
    return t + ':45';
  }

  function selectSlot(cell) {
    document.querySelectorAll('.slot.selected').forEach(function (s) {
      s.classList.remove('selected');
      s.setAttribute('aria-selected', 'false');
    });

    cell.classList.add('selected');
    cell.setAttribute('aria-selected', 'true');
  }

  (function renderCalendar() {
    var grid = document.getElementById('calendarGrid');
    if (!grid) return;

    var frag = document.createDocumentFragment();
    var todayIndex = (new Date().getDay() + 6) % 7; // pon = 0

    // Wiersz nagłówków
    var corner = document.createElement('div');
    corner.className = 'calendar-corner';
    frag.appendChild(corner);

    DAYS.forEach(function (day, i) {
      var head = document.createElement('div');
      head.className = 'calendar-head' + (i === todayIndex ? ' today' : '');
      head.textContent = day.short;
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
        } else if (day.booked.indexOf(t) !== -1) {
          cell.className = 'slot slot-occupied';
          cell.innerHTML =
            '<span class="slot-time">' + t + ':00</span>' +
            '<span class="slot-badge">zajęty</span>';
          cell.setAttribute('aria-label', day.name + ' ' + t + ':00 — zajęty');
        } else {
          cell.className = 'slot slot-free';
          cell.innerHTML = '<span class="slot-time">' + t + ':00</span>';
          cell.setAttribute('role', 'button');
          cell.setAttribute('tabindex', '0');
          cell.setAttribute('aria-selected', 'false');
          cell.setAttribute('aria-label', day.name + ' ' + t + ':00–' + slotEndTime(t) + ' — wolno');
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
  })();

  // ---------- Rok w stopce ----------
  var yearEl = document.getElementById('year');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }
})();