/**
 * Paracelsus Wegweiser: einbettbares Chat-Fenster
 * Version 6.0.0
 *
 * Antworten kommen ausschließlich aus der Website-Wissensbasis (data/website-wissen.js),
 * die scripts/website-abgleich.js aus paracelsus-kliniken.de erzeugt.
 *
 * Einbindung (Squarespace: Einstellungen > Erweitert > Code-Injection > Footer):
 *   <script src="https://<eigener-speicherort>/paracelsus-widget.js" defer></script>
 *
 * Optionen als data-Attribute am Skript:
 *   data-clinic="bremen"            Standort vorbelegen (sonst aus der Adresse der Seite erkannt)
 *   data-auto-open="true"           Fenster sofort öffnen
 *   data-voice="true"               Spracheingabe einschalten (läuft in Chrome über Google-Server, deshalb aus)
 *   data-ki-endpoint="https://…/frage"  KI-Schicht zuschalten (siehe server/ki-server.js). Ohne Angabe antwortet der Wegweiser ohne KI.
 */

(function () {
  "use strict";

  if (window.ParacelsusWidgetLoaded) return;
  window.ParacelsusWidgetLoaded = true;

  const currentScript = document.currentScript;
  const baseUrl = (() => {
    if (!currentScript || !currentScript.src) return "";
    try {
      return new URL(".", currentScript.src).href.replace(/\/$/, "");
    } catch (_) {
      return currentScript.src.split(/[?#]/)[0].replace(/\/[^/]*$/, "");
    }
  })();

  function ensureBrandFonts() {
    if (!baseUrl || document.getElementById("paracelsusBrandFonts")) return;
    const style = document.createElement("style");
    style.id = "paracelsusBrandFonts";
    style.textContent = [
      ["300", "RBRationalNeue-Light.ttf", "truetype"],
      ["400", "RBRationalNeue-Regular.otf", "opentype"],
      ["500", "RBRationalNeue-Medium.otf", "opentype"],
      ["600", "RBRationalNeue-SemiBold.otf", "opentype"],
      ["700", "RBRationalNeue-Bold.otf", "opentype"],
      ["800", "RBRationalNeue-ExtraBold.otf", "opentype"]
    ].map(([weight, file, fmt]) =>
      `@font-face{font-family:"RB Rational Neue";font-weight:${weight};font-style:normal;font-display:swap;src:url("${baseUrl}/assets/fonts/${file}") format("${fmt}");}`
    ).join("\n");
    document.head.appendChild(style);
  }

  const widgetHtml = `
  <div id="paracelsusWidgetRoot">
    <!-- Floating Launcher Button -->
    <button type="button" class="paracelsus-chat-launcher" id="pcLauncherBtn" aria-label="Klinik-Wegweiser öffnen" aria-expanded="false" aria-controls="pcChatDrawer">
      <span class="launcher-icon-wrap">
        <img src="${baseUrl}/assets/bildmarke_p.png" alt="">
      </span>
      <span class="launcher-text-wrap">
        <span class="launcher-label">Wegweiser</span>
        <span class="launcher-sublabel">Klinik und Fachbereich finden</span>
      </span>
    </button>

    <!-- Chat Drawer Window -->
    <div class="paracelsus-chat-window closed" id="pcChatDrawer" role="dialog" aria-modal="false" aria-labelledby="pcHeaderTitle" aria-hidden="true">
      <div class="pc-header">
        <div class="pc-header-brand">
          <div class="pc-brand-p">
            <img src="${baseUrl}/assets/bildmarke_p.png" alt="">
          </div>
          <div class="pc-header-info">
            <h4 id="pcHeaderTitle">Paracelsus Wegweiser</h4>
            <span id="pcHeaderSub">Automatischer Assistent</span>
          </div>
        </div>
        <div class="pc-header-controls">
          <button type="button" class="pc-font-btn" id="pcFontBtn" title="Schrift vergrößern" aria-label="Schriftgröße ändern">A+</button>
          <button type="button" class="pc-close-btn" id="pcCloseBtn" aria-label="Schließen">
            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
      </div>

      <div class="pc-safety-banner">
        <div class="pc-safety-left">
          <span class="pc-legal-badge" title="Der Wegweiser zeigt Dir Klinik, Fachbereich und Kontakt. Er berät nicht medizinisch. Bitte gib keine Namen oder Gesundheitsdaten ein.">
            Wegweiser &bull; keine medizinische Beratung
          </span>
        </div>
        <a href="tel:112" class="pc-emergency-badge">🚨 Notruf 112</a>
      </div>

      <div class="pc-messages-area" id="pcDrawerMessages" role="log" aria-live="polite">
        <div class="pc-msg bot">
          Hallo! Ich bin der Wegweiser der Paracelsus Kliniken, ein automatischer Assistent. Ich zeige Dir die passende Klinik, den Fachbereich und den Kontakt.
          <br><br>
          <strong>Worum geht es?</strong>
          <div class="pc-chips">
            <button type="button" class="pc-chip" data-query="Ich habe Beschwerden">Ich habe Beschwerden</button>
            <button type="button" class="pc-chip" data-query="Termin vereinbaren">Termin vereinbaren</button>
            <button type="button" class="pc-chip" data-query="Mein Aufenthalt">Mein Aufenthalt</button>
            <button type="button" class="pc-chip" data-query="Alle Standorte">Alle Standorte</button>
          </div>
          <div class="pc-datenhinweis">Bitte gib keine Namen, Geburtsdaten oder Befunde ein.</div>
        </div>
      </div>

      <form class="pc-input-bar" id="pcDrawerForm">
        <label for="pcDrawerInput" class="visually-hidden">Deine Frage an den Paracelsus Wegweiser</label>
        <input 
          type="text" 
          id="pcDrawerInput" 
          placeholder="Anliegen, Fachbereich oder Ort" 
          autocomplete="off"
          autocorrect="off"
          autocapitalize="sentences"
          enterkeyhint="send"
        >
        <button type="button" class="pc-dock-btn pc-voice-btn" id="pcVoiceBtn" title="Spracheingabe starten" aria-label="Spracheingabe starten">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
            <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/>
            <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
          </svg>
        </button>
        <button type="submit" class="pc-send-btn" aria-label="Senden">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
            <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
          </svg>
        </button>
      </form>
    </div>
  </div>
  `;

  // optional: Lädt die Datei nicht, löst das Promise trotzdem auf (die Engine startet dann ohne Themenliste/Geografie)
  function loadScript(url, globalCheck, optional) {
    if (window[globalCheck]) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = url;
      script.onload = () => {
        if (!optional && !window[globalCheck]) {
          script.remove();
          reject(new Error("Skript ohne erwartetes Ziel geladen: " + url));
          return;
        }
        resolve();
      };
      script.onerror = () => {
        script.remove();
        if (optional) resolve();
        else reject(new Error("Skript nicht geladen: " + url));
      };
      document.head.appendChild(script);
    });
  }

  function autoDetectClinicFromUrl() {
    try {
      const path = (window.location && window.location.pathname ? window.location.pathname : "").toLowerCase();
      if (/bremen-mvz|mvz-bremen/.test(path)) return "mvz-bremen";
      if (/adorf/.test(path)) return "mvz-adorf";
      if (/kassel-mvz/.test(path)) return "mvz-kassel";
      if (/golzheim|duesseldorf/.test(path)) return "golzheim";
      if (/kassel/.test(path)) return "kassel";
      if (/bremen/.test(path)) return "bremen";
      if (/henstedt|ulzburg/.test(path)) return "henstedt-ulzburg";
      if (/langenhagen/.test(path)) return "langenhagen";
      if (/muenchen/.test(path)) return "muenchen";
      if (/schoeneck|schoneck/.test(path)) return "schoeneck";
    } catch (e) {}
    return null;
  }

  function getInitialWidgetConfig() {
    const globalCfg = (typeof window.ParacelsusConfig === "object" && window.ParacelsusConfig) ? window.ParacelsusConfig : {};
    const ds = (currentScript && currentScript.dataset) ? currentScript.dataset : {};
    return {
      clinic: ds.clinic || globalCfg.clinic || autoDetectClinicFromUrl() || null,
      autoOpen: ds.autoOpen === "true" || globalCfg.autoOpen === true,
      voice: ds.voice === "true" || globalCfg.voice === true,
      voiceAutoSpeak: (ds.voiceAutoSpeak !== "false" && globalCfg.voiceAutoSpeak !== false),
      kiEndpoint: ds.kiEndpoint || globalCfg.kiEndpoint || null
    };
  }

  function byId(root, id) {
    return root ? root.querySelector("#" + id) : null;
  }

  // Die Wissensbasis (rund 1,2 MB) wird erst geladen, wenn jemand den Wegweiser wirklich benutzt.
  // Das Widget läuft in einem Shadow DOM, damit kein CSS in die Host-Website (Squarespace) durchschlägt.
  function init() {
    ensureBrandFonts();
    const host = document.createElement("div");
    host.id = "paracelsusWidgetHost";
    const root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;

    if (baseUrl) {
      // Kurz unsichtbar halten, bis widget.css geladen ist (verhindert kurzes Aufblitzen ohne Styling)
      host.hidden = true;
      const zeigen = () => { host.hidden = false; };
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `${baseUrl}/src/widget.css`;
      link.onload = zeigen;
      link.onerror = zeigen;
      setTimeout(zeigen, 1500);
      root.appendChild(link);
    }

    const wrapper = document.createElement("div");
    wrapper.innerHTML = widgetHtml;
    root.appendChild(wrapper.firstElementChild);
    document.body.appendChild(host);

    const cfg = getInitialWidgetConfig();
    const launcher = byId(root, "pcLauncherBtn");
    let zustand = "neu";
    const wartend = [];

    function starte(danach) {
      if (zustand === "bereit") { if (danach) danach(); return; }
      if (danach) wartend.push(danach);
      if (zustand === "laedt") return;
      zustand = "laedt";
      const prefix = baseUrl ? baseUrl + "/" : "";
      // Wissensbasis, Themen und Geografie parallel laden, danach die Engine
      Promise.all([
        loadScript(`${prefix}data/website-wissen.js`, "PARACELSUS_WEBSITE_WISSEN", false),
        loadScript(`${prefix}data/themen.js`, "PARACELSUS_THEMEN", true),
        loadScript(`${prefix}src/themen.js`, "ParacelsusThemen", true),
        loadScript(`${prefix}src/geografie.js`, "ParacelsusGeografie", true)
      ])
        .then(() => loadScript(`${prefix}src/bot-engine.js`, "ParacelsusBotEngine", false))
        .then(() => {
          const engine = new window.ParacelsusBotEngine(window.PARACELSUS_WEBSITE_WISSEN);
          if (cfg.clinic) engine.setClinicContext(cfg.clinic);
          launcher.removeEventListener("click", ersterKlick);
          attachListeners(root, engine, cfg);
          zustand = "bereit";
          wartend.splice(0).forEach((f) => {
            try { f(); } catch (_) {}
          });
        })
        .catch(() => {
          if (zustand !== "bereit") {
            zustand = "neu";
            wartend.length = 0;
          }
        });
    }

    const ersterKlick = () => starte(() => window.ParacelsusWidget.open());
    launcher.addEventListener("click", ersterKlick);
    launcher.addEventListener("pointerenter", () => starte(), { once: true });
    launcher.addEventListener("focus", () => starte(), { once: true });

    const vorab = {
      open: () => starte(() => window.ParacelsusWidget.open()),
      close: () => starte(() => window.ParacelsusWidget.close()),
      toggle: () => starte(() => window.ParacelsusWidget.toggle()),
      ask: (q, isVoice = false) => starte(() => window.ParacelsusWidget.ask(q, isVoice)),
      search: (q, isVoice = false) => starte(() => window.ParacelsusWidget.ask(q, isVoice)),
      setClinicContext: (id) => starte(() => window.ParacelsusWidget.setClinicContext(id)),
      setLanguage: (lang) => starte(() => window.ParacelsusWidget.setLanguage(lang)),
      resetConversation: () => starte(() => window.ParacelsusWidget.resetConversation())
    };
    window.ParacelsusWidget = vorab;
    window.ParacelsusNavigator = vorab;

    if (cfg.autoOpen) vorab.open();
  }

  let activeTtsBtn = null;
  let activeUtterance = null;
  let ttsRunId = 0;

  function resetTtsBtn(btn) {
    if (!btn) return;
    btn.textContent = "🔊 Vorlesen";
    btn.setAttribute("aria-pressed", "false");
  }

  function stopSpeaking() {
    ttsRunId += 1;
    resetTtsBtn(activeTtsBtn);
    activeTtsBtn = null;
    activeUtterance = null;
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }

  function cleanSpeechText(text) {
    return String(text || "").replace(/<\/?[a-zA-Z][^>]*>/g, "").replace(/[•*#🔒🧠]/g, "").trim();
  }

  function speakText(text, btn = null) {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance !== "function" || !text) {
      stopSpeaking();
      return;
    }
    const clean = cleanSpeechText(text);
    if (!clean) {
      stopSpeaking();
      return;
    }
    stopSpeaking();
    const runId = ++ttsRunId;
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = "de-DE";
    utterance.rate = 0.96;

    const finish = () => {
      if (runId !== ttsRunId) return;
      resetTtsBtn(activeTtsBtn);
      activeTtsBtn = null;
      activeUtterance = null;
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    activeUtterance = utterance;

    if (btn) {
      activeTtsBtn = btn;
      btn.textContent = "⏹ Stoppen";
      btn.setAttribute("aria-pressed", "true");
    }

    try {
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      finish();
    }
  }

  // Läuft schon ein Vorlesen ohne Knopf (automatisch nach Spracheingabe), bekommt der Knopf der Antwort den Stopp-Zustand.
  function bindTtsBtn(btn) {
    if (!btn || !activeUtterance || activeTtsBtn) return;
    activeTtsBtn = btn;
    btn.textContent = "⏹ Stoppen";
    btn.setAttribute("aria-pressed", "true");
  }

  // Scroll-Isolation im Shadow DOM: ergänzt CSS overscroll-behavior für Safari/iOS und Firefox
  // (kurzer Chat ohne Überlauf, Header/Banner/Eingabeleiste, oberer/unterer Anschlag).
  // Greift nie in html/body der Host-Seite ein und lässt 2-Finger-Zoom sowie Strg/Trackpad-Zoom intakt.
  function attachScrollIsolation(drawer, messages, input) {
    if (!drawer || !messages) return;

    function isInside(event, el) {
      if (!el) return false;
      if (typeof event.composedPath === "function") {
        return event.composedPath().includes(el);
      }
      return event.target === el || (typeof el.contains === "function" && el.contains(event.target));
    }

    drawer.addEventListener("wheel", (e) => {
      if (drawer.classList.contains("closed") || e.ctrlKey) return;
      if (!isInside(e, messages)) {
        if (e.cancelable) e.preventDefault();
        return;
      }
      const maxScroll = messages.scrollHeight - messages.clientHeight;
      if (maxScroll <= 1) {
        if (e.cancelable) e.preventDefault();
        return;
      }
      const atTop = messages.scrollTop <= 0 && e.deltaY < 0;
      const atBottom = messages.scrollTop >= maxScroll - 1 && e.deltaY > 0;
      if ((atTop || atBottom) && e.cancelable) {
        e.preventDefault();
      }
    }, { passive: false });

    let lastTouchY = null;
    let lastTouchX = null;

    drawer.addEventListener("touchstart", (e) => {
      if (drawer.classList.contains("closed") || !e.touches || e.touches.length !== 1) {
        lastTouchY = null;
        lastTouchX = null;
        return;
      }
      lastTouchY = e.touches[0].clientY;
      lastTouchX = e.touches[0].clientX;
    }, { passive: true });

    drawer.addEventListener("touchmove", (e) => {
      if (drawer.classList.contains("closed") || !e.touches || e.touches.length !== 1 || lastTouchY === null) return;
      const y = e.touches[0].clientY;
      const x = e.touches[0].clientX;
      const dy = y - lastTouchY;
      const dx = x - lastTouchX;
      lastTouchY = y;
      lastTouchX = x;
      if (dy === 0 && dx === 0) return;

      // Horizontales Verschieben langen Texts im Eingabefeld zulassen
      if (isInside(e, input) && Math.abs(dx) > Math.abs(dy)) return;

      if (!isInside(e, messages)) {
        if (e.cancelable) e.preventDefault();
        return;
      }
      const maxScroll = messages.scrollHeight - messages.clientHeight;
      if (maxScroll <= 1) {
        if (e.cancelable) e.preventDefault();
        return;
      }
      const pullingDownAtTop = messages.scrollTop <= 0 && dy > 0;
      const pullingUpAtBottom = messages.scrollTop >= maxScroll - 1 && dy < 0;
      if ((pullingDownAtTop || pullingUpAtBottom) && e.cancelable) {
        e.preventDefault();
      }
    }, { passive: false });

    const resetTouch = () => {
      lastTouchY = null;
      lastTouchX = null;
    };
    drawer.addEventListener("touchend", resetTouch, { passive: true });
    drawer.addEventListener("touchcancel", resetTouch, { passive: true });
  }

  function attachListeners(root, engine, cfg = {}) {
    const drawer = byId(root, "pcChatDrawer");
    const launcher = byId(root, "pcLauncherBtn");
    const closeBtn = byId(root, "pcCloseBtn");
    const form = byId(root, "pcDrawerForm");
    const input = byId(root, "pcDrawerInput");
    const messages = byId(root, "pcDrawerMessages");
    const voiceBtn = byId(root, "pcVoiceBtn");
    const fontBtn = byId(root, "pcFontBtn");

    attachScrollIsolation(drawer, messages, input);
    window.addEventListener("pagehide", stopSpeaking);

    let fontCycleIndex = 0;
    fontBtn.addEventListener("click", () => {
      fontCycleIndex = (fontCycleIndex + 1) % 3;
      drawer.classList.remove("font-size-large", "font-size-xlarge");
      if (fontCycleIndex === 1) {
        drawer.classList.add("font-size-large");
        fontBtn.textContent = "A++";
        fontBtn.title = "Schrift noch größer";
      } else if (fontCycleIndex === 2) {
        drawer.classList.add("font-size-xlarge");
        fontBtn.textContent = "A";
        fontBtn.title = "Normale Schriftgröße";
      } else {
        fontBtn.textContent = "A+";
        fontBtn.title = "Schrift vergrößern";
      }
    });

    if (cfg.kiEndpoint) {
      const sub = byId(root, "pcHeaderSub");
      if (sub) sub.textContent = "Automatischer Assistent mit KI";
    }

    let recognition = null;
    let isListening = false;
    function stopListening() {
      if (recognition && isListening) {
        try { recognition.stop(); } catch (_) {}
      }
      isListening = false;
    }

    let focusTimer = null;
    function toggleChat(force) {
      const wasClosed = drawer.classList.contains("closed");
      if (typeof force === "boolean") {
        if (force) drawer.classList.remove("closed");
        else drawer.classList.add("closed");
      } else {
        drawer.classList.toggle("closed");
      }
      const isOpen = !drawer.classList.contains("closed");
      launcher.classList.toggle("chat-open", isOpen);
      launcher.setAttribute("aria-expanded", isOpen ? "true" : "false");
      if (!isOpen) {
        if (focusTimer) {
          clearTimeout(focusTimer);
          focusTimer = null;
        }
        const aktiv = root.activeElement || document.activeElement;
        if (aktiv && drawer.contains(aktiv)) {
          try { launcher.focus({ preventScroll: true }); } catch (_) { launcher.focus(); }
        }
        drawer.setAttribute("aria-hidden", "true");
        stopSpeaking();
        stopListening();
        return;
      }
      drawer.setAttribute("aria-hidden", "false");
      if (wasClosed) {
        if (focusTimer) {
          clearTimeout(focusTimer);
          focusTimer = null;
        }
        const isCoarsePointer = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
        if (!isCoarsePointer) {
          focusTimer = setTimeout(() => {
            focusTimer = null;
            if (!drawer.classList.contains("closed")) {
              try {
                input.focus({ preventScroll: true });
              } catch (_) {
                input.focus();
              }
            }
          }, 340);
        }
      }
    }

    launcher.addEventListener("click", () => toggleChat());
    closeBtn.addEventListener("click", () => toggleChat(false));

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !drawer.classList.contains("closed")) {
        toggleChat(false);
      }
    });

    messages.addEventListener("click", (e) => {
      const moreBtn = e.target.closest(".pc-chip-more");
      if (moreBtn) {
        const box = moreBtn.closest(".pc-chips");
        if (box) {
          box.querySelectorAll(".pc-chip-hidden").forEach((el) => el.classList.remove("pc-chip-hidden"));
        }
        moreBtn.remove();
        messages.scrollTop = messages.scrollHeight;
        return;
      }

      const chip = e.target.closest(".pc-chip");
      if (chip && chip.dataset.query) {
        input.value = chip.dataset.query;
        handleSend();
        return;
      }

      const ttsBtn = e.target.closest(".pc-tts-btn");
      if (ttsBtn && ttsBtn.dataset.tts) {
        if (ttsBtn === activeTtsBtn) {
          stopSpeaking();
        } else {
          speakText(ttsBtn.dataset.tts, ttsBtn);
        }
        return;
      }

      const fbBtn = e.target.closest(".pc-feedback-btn");
      if (fbBtn && fbBtn.dataset.rating) {
        if (engine.analytics && engine.analytics.recordFeedback) {
          engine.analytics.recordFeedback(fbBtn.dataset.rating);
        }
        const bar = fbBtn.closest(".pc-feedback-bar");
        if (bar) {
          bar.innerHTML = '<span class="pc-feedback-thanks">Danke für Deine Rückmeldung!</span>';
        }
      }
    });

    function getFeedbackBarHtml() {
      return `
        <div class="pc-feedback-bar">
          <span>War das hilfreich?</span>
          <button type="button" class="pc-feedback-btn" data-rating="ja">Ja</button>
          <span>&bull;</span>
          <button type="button" class="pc-feedback-btn" data-rating="maessig">Mäßig</button>
          <span>&bull;</span>
          <button type="button" class="pc-feedback-btn" data-rating="nein">Nein</button>
        </div>
      `;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition && cfg.voice) {
      recognition = new SpeechRecognition();
      recognition.lang = "de-DE";
      recognition.interimResults = false;
      recognition.onstart = () => {
        isListening = true;
        voiceBtn.classList.add("recording");
        input.placeholder = "Ich höre zu …";
      };
      recognition.onresult = (event) => {
        isListening = false;
        if (drawer.classList.contains("closed")) return;
        const transcript = event.results[0][0].transcript;
        input.value = transcript;
        handleSend(true);
      };
      recognition.onerror = () => {
        isListening = false;
        voiceBtn.classList.remove("recording");
        input.placeholder = "Anliegen, Fachbereich oder Ort";
      };
      recognition.onend = () => {
        isListening = false;
        voiceBtn.classList.remove("recording");
        input.placeholder = "Anliegen, Fachbereich oder Ort";
      };

      voiceBtn.addEventListener("click", () => {
        stopSpeaking();
        if (isListening) {
          stopListening();
          return;
        }
        try {
          recognition.start();
        } catch (err) {
          stopListening();
        }
      });
    } else {
      voiceBtn.style.display = "none";
    }

    function escapeHtml(str) {
      return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function safeUrl(url) {
      const s = String(url || "").trim();
      return /^https?:\/\//i.test(s) && !/\.squarespace\.com(?:\/|$)/i.test(s) ? s : "";
    }

    function formatPhoneDisplay(str) {
      return String(str || "").replace(/\+49(89|211|421|511|561|4193|3741|37423|37464) ?(\d{2,})/g, "+49 $1 $2");
    }

    function formatBotMarkdown(str) {
      return formatPhoneDisplay(str)
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*\s](?:[^*]*[^*\s])?)\*/g, "<em>$1</em>");
    }

    function renderGroundedMetaHtml(res) {
      if (!res || res.closedWorldBoundary || res.type === "fallback" || res.clinic || !Array.isArray(res.sources) || res.sources.length === 0) return "";
      const pills = [];
      res.sources.forEach((s) => {
        const href = s ? safeUrl(s.url) : "";
        if (href && s.label) {
          pills.push(`<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" class="pc-source-pill">🔗 ${escapeHtml(s.label)} &nearr;</a>`);
        }
      });
      if (pills.length === 0) return "";
      return `<div class="pc-grounded-meta"><div class="pc-sources-list">${pills.join("")}</div></div>`;
    }

    function appendMsg(content, type = "bot", extraClass = "") {
      const div = document.createElement("div");
      div.className = `pc-msg ${type} ${extraClass}`.trim();
      if (type === "user") {
        div.textContent = content;
      } else {
        div.innerHTML = content;
      }
      messages.appendChild(div);
      messages.scrollTop = messages.scrollHeight;
      // Wird die Antwort gerade automatisch vorgelesen, zeigt ihr Knopf sofort „Stoppen“
      if (type !== "user") bindTtsBtn(div.querySelector(".pc-tts-btn"));
    }

    const verlauf = [];
    const antwortTitel = [];
    let activeRequestId = 0;
    let activeAbortCtrl = null;
    let pendingLocalTimer = null;

    function cancelPendingRequests() {
      activeRequestId += 1;
      if (pendingLocalTimer) {
        clearTimeout(pendingLocalTimer);
        pendingLocalTimer = null;
      }
      if (activeAbortCtrl) {
        try { activeAbortCtrl.abort(); } catch (_) {}
        activeAbortCtrl = null;
      }
      messages.querySelectorAll(".pc-typing").forEach((el) => el.remove());
    }

    function scrubForClient(text) {
      if (typeof window.scrubPII !== "function") return String(text || "");
      const erlaubterArzt = typeof engine._erlaubterArzt === "function"
        ? (w) => engine._erlaubterArzt(w)
        : undefined;
      return window.scrubPII(text, erlaubterArzt ? { erlaubterArzt } : undefined);
    }

    // KI-Schicht: nur wenn ein Endpunkt eingetragen ist. Notfall, leere Eingaben und Grenzfälle
    // (medizinische Beratung, fremde Themen) beantwortet immer der lokale Wegweiser, ohne dass etwas gesendet wird.
    function frageKi(text, lokal, reqId) {
      const ctrl = (typeof AbortController === "function") ? new AbortController() : null;
      activeAbortCtrl = ctrl;
      const timer = setTimeout(() => { if (ctrl) ctrl.abort(); }, 22000);
      return fetch(cfg.kiEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          frage: scrubForClient(text).slice(0, 600),
          standort: engine.context.lastClinicId || null,
          thema: engine.context.lastThema || (antwortTitel[antwortTitel.length - 1] || null),
          verlauf: verlauf.slice(-4)
        }),
        signal: ctrl ? ctrl.signal : undefined
      })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error("status " + r.status))))
        .then((d) => {
          clearTimeout(timer);
          if (activeAbortCtrl === ctrl) activeAbortCtrl = null;
          if (reqId !== activeRequestId) return null;
          if (!d || typeof d.antwort !== "string" || !d.antwort.trim() || d.nichtGefunden) return lokal;
          const st = d.standortId ? engine.standorte.find((s) => s.id === d.standortId) : null;
          if (st) engine.setClinicContext(st.id);
          return {
            type: st ? "match" : "info",
            ki: true,
            title: typeof d.titel === "string" && d.titel ? d.titel : "Paracelsus Wegweiser",
            message: escapeHtml(d.antwort).replace(/\n/g, "<br>"),
            clinic: st || undefined,
            links: Array.isArray(d.links) ? d.links.filter((l) => l && /^https:\/\//.test(l.url || "")).slice(0, 6) : [],
            sources: Array.isArray(d.quellen) ? d.quellen.filter((q) => q && /^https:\/\//.test(q.url || "")).slice(0, 4) : [],
            chips: Array.isArray(d.chips) ? d.chips.slice(0, 5).map(String) : (lokal.chips || []),
            secondaryNotice: (lokal && lokal.secondaryNotice) || "Ich bin ein Wegweiser und ersetze kein ärztliches Gespräch. Im Notfall wähle 112.",
            spokenSummary: d.antwort
          };
        })
        .catch(() => {
          clearTimeout(timer);
          if (activeAbortCtrl === ctrl) activeAbortCtrl = null;
          return reqId === activeRequestId ? lokal : null;
        });
    }

    function handleSend(isVoice = false) {
      const text = input.value.trim();
      if (!text) return;

      cancelPendingRequests();
      const reqId = activeRequestId;

      appendMsg(text, "user");
      input.value = "";

      const merkeVerlauf = (res) => {
        if (!res || res.type === "emergency" || /^neue\s+frage/i.test(text)) {
          verlauf.length = 0;
          antwortTitel.length = 0;
          return;
        }
        const sauber = scrubForClient(text).slice(0, 300);
        verlauf.push(sauber);
        if (verlauf.length > 4) verlauf.shift();
        if (res.title && res.type !== "fallback" && !res.closedWorldBoundary) {
          antwortTitel.push(String(res.title).slice(0, 80));
          if (antwortTitel.length > 4) antwortTitel.shift();
        }
      };

      const lokal = engine.processQuery(text, isVoice);
      const woerter = text.trim().split(/\s+/).filter(Boolean).length;
      const direktLokal = Boolean(
        lokal && (
          lokal.type === "emergency" || lokal.type === "empty" || lokal.closedWorldBoundary
          || lokal.kontextPerson
          || /^(?:Hallo!|Gern geschehen|Was ich kann|Unsere Standorte|Wo hast Du Beschwerden\?|Wobei kann ich Dir helfen\?|Fachbereiche |Kontakt )/.test(lokal.title || "")
          || (lokal.art === "themenkarte" && woerter <= 3 && !text.includes("?"))
        )
      );
      const nurLokal = !cfg.kiEndpoint || !lokal || direktLokal;
      if (nurLokal) {
        merkeVerlauf(lokal);
        pendingLocalTimer = setTimeout(() => {
          pendingLocalTimer = null;
          if (reqId !== activeRequestId) return;
          renderResponse(lokal, isVoice);
        }, 250);
      } else {
        appendMsg("…", "bot", "pc-typing");
        frageKi(text, lokal, reqId).then((res) => {
          if (reqId !== activeRequestId || !res) return;
          messages.querySelectorAll(".pc-typing").forEach((el) => el.remove());
          merkeVerlauf(res);
          renderResponse(res, isVoice);
        });
      }
    }

    function renderResponse(res, isVoice = false) {
      const spokenText = (res && res.spokenSummary)
        ? res.spokenSummary
        : `${res.title || ""} ${(res.message || "").replace(/[*_]/g, "")}`;

      if (isVoice && cfg.voiceAutoSpeak !== false) {
        speakText(spokenText);
      }

      if (res.type === "emergency") {
        const ttsText = res.spokenSummary || `${res.message}. ${res.guidance}`;
        // tel:-Links ohne Leerzeichen („0800 111 0 111“ → 08001110111)
        const telLink = (nr) => escapeHtml(String(nr || "").replace(/[^0-9+]/g, ""));
        const zweiterAnruf = res.altCall
          ? `<a href="tel:${telLink(res.altCall)}" class="pc-emergency-call-btn pc-emergency-call-alt">${escapeHtml(res.altActionText || "Notruf " + res.altCall + " anrufen")}</a>`
          : "";
        const html = `
          <div class="pc-emergency-head">${escapeHtml(res.alertTitle)}</div>
          <p class="pc-emergency-lead">${escapeHtml(res.message)}</p>
          <p class="pc-emergency-guidance">${escapeHtml(res.guidance)}</p>
          <a href="tel:${telLink(res.emergencyCall)}" class="pc-emergency-call-btn">${escapeHtml(res.actionText)}</a>${zweiterAnruf}
          <button type="button" class="pc-tts-btn" aria-pressed="false" data-tts="${escapeHtml(ttsText)}">🔊 Vorlesen</button>
          <p class="pc-emergency-notice">${escapeHtml(res.secondaryNotice)}</p>
        `;
        appendMsg(html, "bot", "emergency-box");
        return;
      }

      let html = `<strong>${escapeHtml(res.title || "Paracelsus Wegweiser")}</strong><br>${formatBotMarkdown(res.message || "")}`;

      if (res.clinic) {
        const tel = String(res.clinic.phone || "");
        const clinicHref = safeUrl(res.clinic.url);
        const mapsHref = safeUrl(res.clinic.mapsUrl);
        html += `
          <div class="pc-clinic-card">
            <div class="pc-clinic-header">
              <span class="pc-clinic-badge">Standort</span>
              <span class="pc-clinic-name">${escapeHtml(res.clinic.name)}</span>
              <span class="pc-clinic-location">${escapeHtml(res.clinic.address || res.clinic.city)}</span>
            </div>
            <div class="pc-clinic-actions">
              ${clinicHref ? `<a href="${escapeHtml(clinicHref)}" target="_blank" rel="noopener noreferrer" class="pc-btn-primary">Kontakt &rarr;</a>` : ""}
              ${tel ? `<a href="tel:${escapeHtml(tel.replace(/[^+\d]/g, ""))}" class="pc-phone-label">${escapeHtml(formatPhoneDisplay(tel))}</a>` : ""}
              ${mapsHref ? `<a href="${escapeHtml(mapsHref)}" target="_blank" rel="noopener noreferrer" class="pc-maps-link" title="Route in Google Maps">Route</a>` : ""}
            </div>
          </div>
        `;
      }

      if (res.links && res.links.length > 0) {
        const sichereLinks = res.links.map((l) => (l ? { label: l.label, url: safeUrl(l.url) } : null)).filter((l) => l && l.url);
        if (sichereLinks.length > 0) {
          html += `<ul class="pc-links-list">`;
          sichereLinks.forEach((l) => {
            html += `<li><a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer" class="pc-link-item">${escapeHtml(l.label)}</a></li>`;
          });
          html += `</ul>`;
        }
      }

      html += renderGroundedMetaHtml(res);
      if (res.ki) html += `<div class="pc-ki-hinweis">Diese Antwort hat eine KI aus den Inhalten unserer Website formuliert.</div>`;
      // Themenkarte, „Meinst Du“ und KI-Antworten zeigen den Wegweiser-Hinweis als kleine Zeile
      if ((res.ki || res.art === "themenkarte" || res.art === "meinst-du") && res.secondaryNotice) {
        html += `<div class="pc-datenhinweis">${escapeHtml(res.secondaryNotice)}</div>`;
      }

      html += `<button type="button" class="pc-tts-btn" aria-pressed="false" data-tts="${escapeHtml(spokenText)}">🔊 Vorlesen</button>`;

      if (res.chips && res.chips.length > 0) {
        html += `<div class="pc-chips">`;
        const kompakt = res.chips.length > 8;
        const limit = 6;
        let sichtbar = 0;
        let versteckt = 0;
        res.chips.forEach((c) => {
          const istStandorte = c === "Alle Standorte";
          const ausblenden = kompakt && !istStandorte && sichtbar >= limit;
          if (ausblenden) versteckt++;
          else if (!istStandorte) sichtbar++;
          html += `<button type="button" class="pc-chip${ausblenden ? " pc-chip-hidden" : ""}" data-query="${escapeHtml(c)}">${escapeHtml(c)}</button>`;
        });
        if (versteckt > 0) {
          html += `<button type="button" class="pc-chip pc-chip-more">+ ${versteckt} weitere anzeigen</button>`;
        }
        html += `</div>`;
      }

      html += getFeedbackBarHtml();

      appendMsg(html, "bot");
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      handleSend();
    });

    const askQuery = (q, isVoice = false) => {
      toggleChat(true);
      input.value = q;
      handleSend(isVoice);
    };

    const sdkApi = {
      open: () => toggleChat(true),
      close: () => toggleChat(false),
      toggle: () => toggleChat(),
      search: askQuery,
      ask: askQuery,
      setClinicContext: (clinicId) => engine.setClinicContext(clinicId),
      setLanguage: (lang) => engine.setLanguage(lang),
      resetConversation: () => {
        cancelPendingRequests();
        verlauf.length = 0;
        antwortTitel.length = 0;
        if (typeof engine.resetContext === "function") engine.resetContext();
        stopSpeaking();
        stopListening();
      },
      getHealthCheck: () => (typeof engine.getHealthCheck === "function" ? engine.getHealthCheck() : { status: "ok" }),
      engine
    };

    window.ParacelsusWidget = sdkApi;
    window.ParacelsusNavigator = sdkApi;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
