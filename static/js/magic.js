(function () {
  "use strict";

  const authView = document.getElementById("authView");
  const authGrid = document.getElementById("authGrid");
  const loadingView = document.getElementById("loadingView");
  const reportView = document.getElementById("reportView");
  const authError = document.getElementById("authError");
  const authContainer = document.getElementById("vkAuthContainer");
  const loadingStatus = document.getElementById("loadingStatus");
  const reportTitle = document.getElementById("reportTitle");
  const reportSubject = document.getElementById("reportSubject");
  const reportMeta = document.getElementById("reportMeta");
  const reportSummary = document.getElementById("reportSummary");
  const reportSections = document.getElementById("reportSections");
  const reportNotes = document.getElementById("reportNotes");
  const restartButton = document.getElementById("restartButton");

  if (!authView || !authGrid || !loadingView || !reportView || !authError || !restartButton) {
    return;
  }

  let busy = false;

  function setView(view) {
    const showAuth = view === authView;
    authGrid.hidden = !showAuth;
    authView.hidden = !showAuth;
    loadingView.hidden = view !== loadingView;
    reportView.hidden = view !== reportView;
  }

  function setAuthError(message) {
    authError.textContent = message;
    authError.hidden = !message;
  }

  function fail(message) {
    busy = false;
    setView(authView);
    setAuthError(message);
  }

  function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) {
      element.className = className;
    }
    if (text) {
      element.textContent = text;
    }
    return element;
  }

  function confidenceLabel(value) {
    if (value === "high") {
      return "Высокая уверенность";
    }
    if (value === "low") {
      return "Низкая уверенность";
    }
    return "Средняя уверенность";
  }

  function formatDate(value) {
    if (!value) {
      return "";
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    return new Intl.DateTimeFormat("ru-RU", {
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit"
    }).format(date);
  }

  function renderClaims(items) {
    const fragment = document.createDocumentFragment();

    items.forEach(function (item) {
      const claim = makeElement("div", "magic-claim");
      const top = makeElement("div", "magic-claim-top");
      top.append(
        makeElement("span", "magic-claim-text", item.claim),
        makeElement(
          "span",
          "magic-confidence magic-confidence--" + item.confidence,
          confidenceLabel(item.confidence)
        )
      );
      claim.append(top);

      if (item.evidence) {
        claim.append(makeElement("p", "magic-evidence", item.evidence));
      }

      fragment.append(claim);
    });

    return fragment;
  }

  function renderSection(title, items) {
    const section = makeElement("section", "magic-report-section");
    section.append(makeElement("h3", "", title));

    if (!items || !items.length) {
      section.append(makeElement("p", "magic-report-muted", "Недостаточно данных для этого раздела."));
      return section;
    }

    section.append(renderClaims(items));
    return section;
  }

  function renderQuestions(items) {
    const section = makeElement("section", "magic-report-section");
    section.append(makeElement("h3", "", "Что осталось неясным"));

    if (!items || !items.length) {
      section.append(makeElement("p", "magic-report-muted", "Явных открытых вопросов нет."));
      return section;
    }

    const list = makeElement("ul", "magic-questions");
    items.forEach(function (question) {
      list.append(makeElement("li", "", question));
    });
    section.append(list);
    return section;
  }

  function renderMeta(profile, meta) {
    reportMeta.replaceChildren();

    const pills = [];
    const model = meta && meta.model ? String(meta.model) : "DeepSeek";
    pills.push(model);
    if (meta && Number.isFinite(meta.wall_posts)) {
      pills.push(meta.wall_posts + " постов");
    }
    if (meta && Number.isFinite(meta.subscriptions)) {
      pills.push(meta.subscriptions + " подписок");
    }
    const date = formatDate(meta && meta.generated_at);
    if (date) {
      pills.push(date);
    }
    if (meta && meta.truncated) {
      pills.push("данные усечены");
    }

    pills.forEach(function (text) {
      reportMeta.append(makeElement("span", "magic-meta-pill", text));
    });

    reportSubject.textContent = profile && profile.display_name
      ? profile.display_name + " · открытые данные VK"
      : "Отчёт по открытым данным VK";
  }

  function renderNotes(meta) {
    reportNotes.replaceChildren();

    if (meta && Array.isArray(meta.warnings)) {
      meta.warnings.forEach(function (warning) {
        if (typeof warning === "string" && warning.trim()) {
          reportNotes.append(makeElement("p", "", warning));
        }
      });
    }

    reportNotes.append(
      makeElement(
        "p",
        "",
        "Отчёт сгенерирован языковой моделью на основе ограниченного набора открытых данных. " +
          "Это предположения, а не установленные факты: перед использованием проверяйте выводы."
      )
    );

    reportNotes.hidden = false;
  }

  function renderReport(payload) {
    const report = payload.report || {};
    const profile = payload.profile || {};
    const meta = payload.meta || {};

    reportTitle.textContent = report.headline || "Магический разбор";
    renderMeta(profile, meta);
    reportSummary.textContent = report.summary || "";
    reportSummary.hidden = !report.summary;

    reportSections.replaceChildren();
    reportSections.append(
      renderSection("Возможное образование и работа", report.likely_education_work),
      renderSection("Интересы", report.interests),
      renderSection("Музыка и медиа", report.music),
      renderSection("Неочевидные наблюдения", report.unobvious_facts),
      renderQuestions(report.open_questions)
    );

    renderNotes(meta);
    setView(reportView);
    busy = false;
    reportView.focus({ preventScroll: true });
  }

  async function requestReport(accessToken) {
    const controller = new AbortController();
    const timeout = window.setTimeout(function () {
      controller.abort();
    }, 300000);

    try {
      const response = await fetch("/magic/report", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({ access_token: accessToken }),
        signal: controller.signal
      });

      let payload = null;
      try {
        payload = await response.json();
      } catch (error) {
        payload = null;
      }

      if (!response.ok) {
        throw new Error(
          payload && payload.error
            ? payload.error
            : "Не удалось собрать отчёт. Попробуйте ещё раз."
        );
      }

      if (!payload || !payload.report) {
        throw new Error("Сервер вернул пустой отчёт. Попробуйте ещё раз.");
      }

      renderReport(payload);
    } catch (error) {
      if (error.name === "AbortError") {
        fail("Анализ занял слишком много времени. Попробуйте ещё раз.");
      } else {
        fail(error.message || "Не удалось связаться с сервером. Попробуйте ещё раз.");
      }
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function handleLoginSuccess(payload) {
    if (busy) {
      return;
    }

    busy = true;
    setAuthError("");
    setView(loadingView);
    loadingStatus.textContent =
      "Получаем данные из VK и анализируем профиль. Обычно это занимает меньше минуты.";

    const VKID = window.VKIDSDK;
    if (!VKID || !payload || !payload.code) {
      fail("VK ID не вернул код авторизации. Попробуйте ещё раз.");
      return;
    }

    try {
      VKID.Auth.exchangeCode(payload.code, payload.device_id)
        .then(function (data) {
          if (!data || !data.access_token) {
            throw new Error("VK ID не выдал токен доступа. Попробуйте ещё раз.");
          }
          return requestReport(data.access_token);
        })
        .catch(function (error) {
          fail(error && error.message ? error.message : "Не удалось завершить вход. Попробуйте ещё раз.");
        });
    } catch (error) {
      fail("Не удалось завершить вход. Попробуйте ещё раз.");
    }
  }

  function handleVKError(error) {
    const description =
      error && (error.error_description || error.message)
        ? String(error.error_description || error.message)
        : "VK ID не смог выполнить вход. Попробуйте ещё раз.";
    fail(description);
  }

  function initVKID() {
    if (!authContainer) {
      return;
    }

    const VKID = window.VKIDSDK;
    if (!VKID) {
      fail("Не удалось загрузить VK ID SDK. Обновите страницу.");
      return;
    }

    const appId = Number(authContainer.dataset.appId);
    const redirectUrl = authContainer.dataset.redirectUrl;
    const scope = authContainer.dataset.scope || "";

    if (!appId || !redirectUrl) {
      fail("Не настроены параметры приложения VK ID.");
      return;
    }

    try {
      VKID.Config.init({
        app: appId,
        redirectUrl: redirectUrl,
        responseMode: VKID.ConfigResponseMode.Callback,
        source: VKID.ConfigSource.LOWCODE,
        scope: scope
      });

      const oneTap = new VKID.OneTap();
      oneTap
        .render({
          container: authContainer,
          showAlternativeLogin: true
        })
        .on(VKID.WidgetEvents.ERROR, handleVKError)
        .on(VKID.OneTapInternalEvents.LOGIN_SUCCESS, handleLoginSuccess);
    } catch (error) {
      fail("Не удалось инициализировать VK ID. Обновите страницу.");
    }
  }

  restartButton.addEventListener("click", function () {
    window.location.reload();
  });

  initVKID();
})();
