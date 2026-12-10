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
  const baseUrl = currentScript ? currentScript.src.substring(0, currentScript.src.lastIndexOf("/")) : "";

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
    <button class="paracelsus-chat-launcher" id="pcLauncherBtn" aria-label="Klinik-Wegweiser öffnen" aria-expanded="false" aria-controls="pcChatDrawer">
      <div class="launcher-icon-wrap">
        <img src="${baseUrl}/assets/bildmarke_p.png" alt="Paracelsus">
      </div>
      <div class="launcher-text-wrap">
        <span class="launcher-label">Wegweiser</span>
        <span class="launcher-sublabel">Klinik und Fachbereich finden</span>
      </div>
    </button>

    <!-- Chat Drawer Window -->
    <div class="paracelsus-chat-window closed" id="pcChatDrawer" role="dialog" aria-modal="false" aria-labelledby="pcHeaderTitle" aria-hidden="true">
      <div class="pc-header">
        <div class="pc-header-brand">
          <div class="pc-brand-p">
            <img src="${baseUrl}/assets/bildmarke_p.png" alt="Paracelsus">
          </div>
          <div class="pc-header-info">
            <h4 id="pcHeaderTitle">Paracelsus Wegweiser</h4>
            <span id="pcHeaderSub">Automatischer Assistent</span>
          </div>
        </div>
        <div class="pc-header-controls">
          <button class="pc-font-btn" id="pcFontBtn" title="Schrift vergrößern">A+</button>
          <button class="pc-close-btn" id="pcCloseBtn" aria-label="Schließen">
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
            <button class="pc-chip" data-query="Ich habe Beschwerden">Ich habe Beschwerden</button>
            <button class="pc-chip" data-query="Termin vereinbaren">Termin vereinbaren</button>
            <button class="pc-chip" data-query="Mein Aufenthalt">Mein Aufenthalt</button>
            <button class="pc-chip" data-query="Alle Standorte">Alle Standorte</button>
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
          aria-label="Suchanfrage eingeben"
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
      script.onload = () => resolve();
      script.onerror = () => (optional ? resolve() : reject(new Error("Skript nicht geladen: " + url)));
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

  // Die Wissensbasis (rund 1,2 MB) wird erst geladen, wenn jemand den Wegweiser wirklich benutzt.
  // Das Widget läuft in einem Shadow DOM, damit kein CSS in die Host-Website (Squarespace) durchschlägt.
  function init() {
    ensureBrandFonts();
    const host = document.createElement("div");
    host.id = "paracelsusWidgetHost";
    document.body.appendChild(host);
    const root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;

    if (baseUrl) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `${baseUrl}/src/widget.css`;
      root.appendChild(link);
    }

    const wrapper = document.createElement("div");
    wrapper.innerHTML = widgetHtml;
    root.appendChild(wrapper.firstElementChild);

    const cfg = getInitialWidgetConfig();
    const launcher = root.getElementById("pcLauncherBtn");
    let zustand = "neu";
    const wartend = [];

    function starte(danach) {
      if (zustand === "bereit") { if (danach) danach(); return; }
      if (danach) wartend.push(danach);
      if (zustand === "laedt") return;
      zustand = "laedt";
      // Wissensbasis, Themen und Geografie parallel laden, danach die Engine
      Promise.all([
        loadScript(`${baseUrl}/data/website-wissen.js`, "PARACELSUS_WEBSITE_WISSEN", false),
        loadScript(`${baseUrl}/data/themen.js`, "PARACELSUS_THEMEN", true),
        loadScript(`${baseUrl}/src/themen.js`, "ParacelsusThemen", true),
        loadScript(`${baseUrl}/src/geografie.js`, "ParacelsusGeografie", true)
      ])
        .then(() => loadScript(`${baseUrl}/src/bot-engine.js`, "ParacelsusBotEngine", false))
        .then(() => {
          const engine = new window.ParacelsusBotEngine(window.PARACELSUS_WEBSITE_WISSEN);
          if (cfg.clinic) engine.setClinicContext(cfg.clinic);
          launcher.removeEventListener("click", ersterKlick);
          attachListeners(root, engine, cfg);
          zustand = "bereit";
          wartend.splice(0).forEach((f) => f());
        })
        .catch(() => {
          zustand = "neu";
          wartend.length = 0;
        });
    }

    const ersterKlick = () => starte(() => window.ParacelsusWidget.open());
    launcher.addEventListener("click", ersterKlick);
    launcher.addEventListener("pointerenter", () => starte(), { once: true });
    launcher.addEventListener("focus", () => starte(), { once: true });

    const vorab = {
      open: () => starte(() => window.ParacelsusWidget.open()),
      ask: (q) => starte(() => window.ParacelsusWidget.ask(q)),
      search: (q) => starte(() => window.ParacelsusWidget.ask(q))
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

  function speakText(text, btn = null) {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance !== "function" || !text) {
      stopSpeaking();
      return;
    }
    const clean = String(text).replace(/<[^>]*>?/gm, "").replace(/[•*#🔒🧠]/g, "").trim();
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

  function attachListeners(root, engine, cfg = {}) {
    const drawer = root.getElementById("pcChatDrawer");
    const launcher = root.getElementById("pcLauncherBtn");
    const closeBtn = root.getElementById("pcCloseBtn");
    const form = root.getElementById("pcDrawerForm");
    const input = root.getElementById("pcDrawerInput");
    const messages = root.getElementById("pcDrawerMessages");
    const voiceBtn = root.getElementById("pcVoiceBtn");
    const fontBtn = root.getElementById("pcFontBtn");

    let fontCycleIndex = 0;
    fontBtn.addEventListener("click", () => {
      fontCycleIndex = (fontCycleIndex + 1) % 3;
      drawer.classList.remove("font-size-large", "font-size-xlarge");
      if (fontCycleIndex === 1) {
        drawer.classList.add("font-size-large");
        fontBtn.innerText = "A++";
      } else if (fontCycleIndex === 2) {
        drawer.classList.add("font-size-xlarge");
        fontBtn.innerText = "A";
      } else {
        fontBtn.innerText = "A+";
      }
    });

    if (cfg.kiEndpoint) {
      const sub = root.getElementById("pcHeaderSub");
      if (sub) sub.textContent = "Automatischer Assistent mit KI";
    }

    function toggleChat(force) {
      if (typeof force === "boolean") {
        if (force) drawer.classList.remove("closed");
        else drawer.classList.add("closed");
      } else {
        drawer.classList.toggle("closed");
      }
      const isOpen = !drawer.classList.contains("closed");
      launcher.classList.toggle("chat-open", isOpen);
      launcher.setAttribute("aria-expanded", isOpen ? "true" : "false");
      drawer.setAttribute("aria-hidden", isOpen ? "false" : "true");
      if (isOpen) {
        const isCoarsePointer = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
        if (!isCoarsePointer) {
          setTimeout(() => {
            if (!drawer.classList.contains("closed")) input.focus();
          }, 250);
        }
      } else {
        stopSpeaking();
      }
    }

    // Modern Web Guidance: IME-safe enter-to-submit check (prevents premature submit during character conversion)
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        if (event.isComposing || event.keyCode === 229) {
          return;
        }
      }
    });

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

    let recognition = null;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition && cfg.voice) {
      recognition = new SpeechRecognition();
      recognition.lang = "de-DE";
      recognition.interimResults = false;
      recognition.onstart = () => {
        voiceBtn.classList.add("recording");
        input.placeholder = "Ich höre zu …";
      };
      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        input.value = transcript;
        handleSend(true);
      };
      recognition.onerror = () => {
        voiceBtn.classList.remove("recording");
        input.placeholder = "Anliegen, Fachbereich oder Ort";
      };
      recognition.onend = () => {
        voiceBtn.classList.remove("recording");
        input.placeholder = "Anliegen, Fachbereich oder Ort";
      };

      voiceBtn.addEventListener("click", () => {
        try {
          recognition.start();
        } catch (err) {
          recognition.stop();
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

    function formatBotMarkdown(str) {
      return String(str || "")
        .replace(/\+49(89|211|421|511|561|4193|3741|37423|37464) ?(\d{2,})/g, "+49 $1 $2")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>");
    }

    function renderGroundedMetaHtml(res) {
      if (!res || res.closedWorldBoundary || res.type === "fallback" || res.clinic || !Array.isArray(res.sources) || res.sources.length === 0) return "";
      let meta = `<div class="pc-grounded-meta"><div class="pc-sources-list">`;
      res.sources.forEach(s => {
        if (s && s.url && s.label) {
          meta += `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" class="pc-source-pill">🔗 ${escapeHtml(s.label)} &nearr;</a>`;
        }
      });
      meta += `</div></div>`;
      return meta;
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

    // KI-Schicht: nur wenn ein Endpunkt eingetragen ist. Notfall, leere Eingaben und Grenzfälle
    // (medizinische Beratung, fremde Themen) beantwortet immer der lokale Wegweiser, ohne dass etwas gesendet wird.
    function frageKi(text, lokal) {
      const scrub = (typeof window.scrubPII === "function") ? window.scrubPII : (x) => x;
      const ctrl = (typeof AbortController === "function") ? new AbortController() : null;
      const timer = setTimeout(() => { if (ctrl) ctrl.abort(); }, 22000);
      return fetch(cfg.kiEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          frage: scrub(text).slice(0, 600),
          standort: engine.context.lastClinicId || null,
          thema: engine.context.lastThema || (antwortTitel[antwortTitel.length - 1] || null),
          verlauf: verlauf.slice(-4)
        }),
        signal: ctrl ? ctrl.signal : undefined
      })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error("status " + r.status))))
        .then((d) => {
          clearTimeout(timer);
          if (!d || typeof d.antwort !== "string" || !d.antwort.trim() || d.nichtGefunden) return lokal;
          const st = d.standortId ? engine.standorte.find((s) => s.id === d.standortId) : null;
          if (st) engine.setClinicContext(st.id);
          return {
            type: st ? "match" : "info",
            ki: true,
            title: typeof d.titel === "string" && d.titel ? d.titel : "Paracelsus Wegweiser",
            message: formatBotMarkdown(escapeHtml(d.antwort)).replace(/\n/g, "<br>"),
            clinic: st || undefined,
            links: Array.isArray(d.links) ? d.links.filter((l) => l && /^https:\/\//.test(l.url || "")).slice(0, 6) : [],
            chips: Array.isArray(d.chips) ? d.chips.slice(0, 5).map(String) : (lokal.chips || []),
            secondaryNotice: (lokal && lokal.secondaryNotice) || "Ich bin ein Wegweiser und ersetze kein ärztliches Gespräch. Im Notfall wähle 112.",
            spokenSummary: d.antwort
          };
        })
        .catch(() => { clearTimeout(timer); return lokal; });
    }

    function handleSend(isVoice = false) {
      const text = input.value.trim();
      if (!text) return;

      appendMsg(text, "user");
      input.value = "";

      const merkeVerlauf = (res) => {
        if (!res || res.type === "emergency" || /^neue\s+frage/i.test(text)) {
          verlauf.length = 0;
          antwortTitel.length = 0;
          return;
        }
        const sauber = ((typeof window.scrubPII === "function") ? window.scrubPII(text) : text).slice(0, 300);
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
        setTimeout(() => renderResponse(lokal, isVoice), 250);
      } else {
        appendMsg("…", "bot", "pc-typing");
        frageKi(text, lokal).then((res) => {
          const tipp = messages.querySelector(".pc-typing");
          if (tipp) tipp.remove();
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
          ? `<a href="tel:${telLink(res.altCall)}" class="pc-emergency-call-btn" style="margin-left: 6px;">${escapeHtml(res.altActionText || "Notruf " + res.altCall + " anrufen")}</a>`
          : "";
        const html = `
          <div class="pc-emergency-head">${escapeHtml(res.alertTitle)}</div>
          <p class="pc-emergency-lead">${escapeHtml(res.message)}</p>
          <p style="font-size: 13px; line-height: 1.4; margin-bottom: 10px;">${escapeHtml(res.guidance)}</p>
          <a href="tel:${telLink(res.emergencyCall)}" class="pc-emergency-call-btn">${escapeHtml(res.actionText)}</a>${zweiterAnruf}
          <button type="button" class="pc-tts-btn" aria-pressed="false" data-tts="${escapeHtml(ttsText)}">🔊 Vorlesen</button>
          <p style="font-size: 11px; margin-top: 10px; opacity: 0.85;">${escapeHtml(res.secondaryNotice)}</p>
        `;
        appendMsg(html, "bot", "emergency-box");
        return;
      }

      let html = `<strong>${escapeHtml(res.title || "Paracelsus Wegweiser")}</strong><br>${formatBotMarkdown(res.message || "")}`;

      if (res.clinic) {
        const tel = String(res.clinic.phone || "");
        html += `
          <div class="pc-clinic-card">
            <div class="pc-clinic-header">
              <span class="pc-clinic-badge">Standort</span>
              <span class="pc-clinic-name">${escapeHtml(res.clinic.name)}</span>
              <span class="pc-clinic-location">${escapeHtml(res.clinic.address || res.clinic.city)}</span>
            </div>
            <div class="pc-clinic-actions">
              <a href="${escapeHtml(res.clinic.url)}" target="_blank" rel="noopener noreferrer" class="pc-btn-primary">Kontakt &rarr;</a>
              ${tel ? `<a href="tel:${escapeHtml(tel.replace(/[^+\d]/g, ""))}" class="pc-phone-label">${escapeHtml(tel.replace(/\+49(89|211|421|511|561|4193|3741|37423|37464) ?(\d{2,})/g, "+49 $1 $2"))}</a>` : ""}
              ${res.clinic.mapsUrl ? `<a href="${escapeHtml(res.clinic.mapsUrl)}" target="_blank" rel="noopener noreferrer" class="pc-maps-link" title="Route in Google Maps">Route</a>` : ""}
            </div>
          </div>
        `;
      }

      if (res.links && res.links.length > 0) {
        html += `<ul style="margin-top: 10px; padding-left: 18px; font-size: 13px;">`;
        res.links.forEach(l => {
          html += `<li><a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer" style="color: var(--gruen); font-weight: 700;">${escapeHtml(l.label)}</a></li>`;
        });
        html += `</ul>`;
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
          html += `<button class="pc-chip${ausblenden ? " pc-chip-hidden" : ""}" data-query="${escapeHtml(c)}">${escapeHtml(c)}</button>`;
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

    if (cfg.autoOpen) {
      toggleChat(true);
    }

    const sdkApi = {
      open: () => toggleChat(true),
      close: () => toggleChat(false),
      toggle: () => toggleChat(),
      search: (q, isVoice = false) => {
        toggleChat(true);
        input.value = q;
        handleSend(isVoice);
      },
      ask: (q, isVoice = false) => {
        toggleChat(true);
        input.value = q;
        handleSend(isVoice);
      },
      setClinicContext: (clinicId) => engine.setClinicContext(clinicId),
      setLanguage: (lang) => engine.setLanguage(lang),
      resetConversation: () => {
        verlauf.length = 0;
        antwortTitel.length = 0;
        if (typeof engine.resetContext === "function") engine.resetContext();
        stopSpeaking();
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
