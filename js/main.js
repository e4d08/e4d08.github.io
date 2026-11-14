(function () {
  "use strict";

  const root = document.documentElement;
  const storageKey = "bio-theme";
  const systemQuery = window.matchMedia("(prefers-color-scheme: dark)");

  const themes = {
    system: { label: "Системная", icon: "bi-circle-half" },
    light: { label: "Светлая", icon: "bi-sun" },
    dark: { label: "Тёмная", icon: "bi-moon-stars" }
  };

  const themeToggle = document.getElementById("themeToggle");
  const themeLabel = themeToggle ? themeToggle.querySelector(".theme-label") : null;
  const themeIcon = themeToggle ? themeToggle.querySelector(".theme-icon") : null;
  const themeOptions = document.querySelectorAll(".theme-option");
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');

  function getStoredTheme() {
    try {
      const stored = localStorage.getItem(storageKey);
      return stored && themes[stored] ? stored : "system";
    } catch (error) {
      return "system";
    }
  }

  let currentTheme = getStoredTheme();

  function effectiveTheme(theme) {
    if (theme === "system") {
      return systemQuery.matches ? "dark" : "light";
    }
    return theme;
  }

  function updateThemeUI() {
    const theme = themes[currentTheme];

    if (themeLabel) {
      themeLabel.textContent = theme.label;
    }

    if (themeIcon) {
      themeIcon.className = "bi " + theme.icon + " theme-icon";
    }

    if (themeToggle) {
      themeToggle.setAttribute("aria-label", "Тема: " + theme.label.toLowerCase() + ". Выбрать тему");
    }

    themeOptions.forEach(function (option) {
      const isActive = option.dataset.themeValue === currentTheme;
      option.classList.toggle("active", isActive);
      option.setAttribute("aria-checked", String(isActive));
    });

    if (themeColorMeta) {
      themeColorMeta.setAttribute(
        "content",
        effectiveTheme(currentTheme) === "dark" ? "#0c0c10" : "#f6f4ef"
      );
    }
  }

  function applyTheme(theme, persist) {
    currentTheme = themes[theme] ? theme : "system";
    root.setAttribute("data-theme", currentTheme);
    root.setAttribute("data-bs-theme", effectiveTheme(currentTheme));

    if (persist) {
      try {
        localStorage.setItem(storageKey, currentTheme);
      } catch (error) {
        // Приватный режим может блокировать localStorage — тема всё равно применится.
      }
    }

    updateThemeUI();
  }

  themeOptions.forEach(function (option) {
    option.addEventListener("click", function () {
      applyTheme(option.dataset.themeValue, true);

      if (window.bootstrap && window.bootstrap.Dropdown) {
        window.bootstrap.Dropdown.getOrCreateInstance(themeToggle).hide();
      }
    });
  });

  const onSystemThemeChange = function () {
    if (currentTheme === "system") {
      applyTheme("system", false);
    }
  };

  if (typeof systemQuery.addEventListener === "function") {
    systemQuery.addEventListener("change", onSystemThemeChange);
  } else if (typeof systemQuery.addListener === "function") {
    systemQuery.addListener(onSystemThemeChange);
  }

  applyTheme(currentTheme, false);

  // Мягкое появление секций при прокрутке.
  const revealItems = document.querySelectorAll(".reveal");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reducedMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach(function (item) {
      item.classList.add("is-visible");
    });
  } else {
    const revealObserver = new IntersectionObserver(
      function (entries, observer) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );

    revealItems.forEach(function (item) {
      revealObserver.observe(item);
    });
  }

  // Подсветка активного пункта меню.
  const navLinks = Array.from(document.querySelectorAll(".site-nav .nav-link[href^='#']"));
  const navSections = navLinks
    .map(function (link) {
      return {
        link: link,
        section: document.querySelector(link.getAttribute("href"))
      };
    })
    .filter(function (item) {
      return item.section;
    });

  let spyTicking = false;

  function updateActiveLink() {
    const marker = window.scrollY + window.innerHeight * 0.35;
    let activeSection = null;

    navSections.forEach(function (item) {
      if (item.section.offsetTop <= marker) {
        activeSection = item.section.id;
      }
    });

    navLinks.forEach(function (link) {
      const isActive = activeSection !== null && link.getAttribute("href") === "#" + activeSection;
      link.classList.toggle("active", isActive);

      if (isActive) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  function requestActiveLinkUpdate() {
    if (spyTicking) {
      return;
    }

    spyTicking = true;
    window.requestAnimationFrame(function () {
      updateActiveLink();
      spyTicking = false;
    });
  }

  window.addEventListener("scroll", requestActiveLinkUpdate, { passive: true });
  window.addEventListener("resize", requestActiveLinkUpdate);
  updateActiveLink();

  // Тень у шапки после начала прокрутки.
  const siteNav = document.querySelector(".site-nav");
  const headerScrollOffset = 12;

  function updateHeader() {
    if (siteNav) {
      siteNav.classList.toggle("is-scrolled", window.scrollY > headerScrollOffset);
    }
  }

  window.addEventListener("scroll", updateHeader, { passive: true });
  updateHeader();

  // Закрываем мобильное меню после перехода по ссылке.
  const navCollapse = document.getElementById("siteNav");

  navLinks.forEach(function (link) {
    link.addEventListener("click", function () {
      if (
        navCollapse &&
        navCollapse.classList.contains("show") &&
        window.bootstrap &&
        window.bootstrap.Collapse
      ) {
        window.bootstrap.Collapse.getOrCreateInstance(navCollapse, { toggle: false }).hide();
      }
    });
  });

  // Актуальный год в подвале.
  const year = document.getElementById("year");
  if (year) {
    year.textContent = String(new Date().getFullYear());
  }
})();
