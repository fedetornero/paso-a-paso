(function () {
  "use strict";

  var DATA  = (window.ACTIVITIES || []).slice().sort(function (a, b) { return a.rank - b.rank; });
  var TOTAL = DATA.length;
  var SCORES     = DATA.map(function (a) { return a.compositeScore; });
  var SCORE_MIN  = Math.min.apply(null, SCORES);
  var SCORE_MAX  = Math.max.apply(null, SCORES);
  var PROG_KEY   = "paso-a-paso-progreso-v1";

  /* ── utilidades ─────────────────────────────────────────────── */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $all(sel, ctx) { return [].slice.call((ctx || document).querySelectorAll(sel)); }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    (attrs = attrs || {});
    Object.keys(attrs).forEach(function (k) {
      if (k === "class")   node.className = attrs[k];
      else if (k === "html") node.innerHTML = attrs[k];
      else if (k.slice(0, 2) === "on" && typeof attrs[k] === "function")
        node.addEventListener(k.slice(2), attrs[k]);
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) {
      if (c == null) return;
      node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return node;
  }

  function tierOf(rank) {
    if (rank <= 10) return "facil";
    if (rank <= 21) return "medio";
    return "dificil";
  }
  var TIER_LABEL = { facil: "Fácil", medio: "Medio", dificil: "Difícil" };
  var TIER_DOT   = { facil: "#16A34A", medio: "#D97706", dificil: "#DC2626" };

  function loadProgress() {
    try { return JSON.parse(localStorage.getItem(PROG_KEY)) || {}; }
    catch (e) { return {}; }
  }
  function saveProgress(id, correct, total) {
    var p = loadProgress();
    p[id] = { correct: correct, total: total };
    try { localStorage.setItem(PROG_KEY, JSON.stringify(p)); } catch (e) {}
  }

  /* ── router ─────────────────────────────────────────────────── */
  function route() {
    var h = (location.hash || "#/").replace(/^#/, "");
    var parts = h.split("/").filter(Boolean);
    return (parts[0] === "actividad" && parts[1])
      ? { view: "detail", id: decodeURIComponent(parts[1]) }
      : { view: "list" };
  }

  function render() {
    var r   = route();
    var app = $("#app");
    app.innerHTML = "";
    if (r.view === "detail") {
      var act = DATA.find(function (a) { return a.id === r.id; });
      act ? renderDetail(app, act) : renderNotFound(app);
    } else {
      renderList(app);
    }
    window.scrollTo({ top: 0, behavior: "auto" });
    app.focus({ preventScroll: true });
  }

  window.addEventListener("hashchange", render);
  document.addEventListener("DOMContentLoaded", render);

  /* ── SVG perfil de dificultad ───────────────────────────────── */
  function buildProfile() {
    var W = 680, H = 148, padX = 12, padTop = 16, padBot = 18;
    var iW = W - padX * 2, iH = H - padTop - padBot;
    var ns = "http://www.w3.org/2000/svg";

    var pts = DATA.map(function (a, i) {
      var x  = padX + (iW * i) / (TOTAL - 1);
      var pn = (a.compositeScore - SCORE_MIN) / (SCORE_MAX - SCORE_MIN || 1);
      var y  = padTop + iH * (1 - pn);
      return [Math.round(x * 10) / 10, Math.round(y * 10) / 10, a];
    });

    /* smooth bezier */
    var d = "M " + pts[0][0] + " " + pts[0][1];
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i], p1 = pts[i + 1];
      var mx = (p0[0] + p1[0]) / 2;
      d += " C " + mx + " " + p0[1] + " " + mx + " " + p1[1] + " " + p1[0] + " " + p1[1];
    }
    var areaD = d + " L " + pts[pts.length - 1][0] + " " + (H - padBot)
              + " L " + pts[0][0] + " " + (H - padBot) + " Z";

    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("class", "profile-svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Perfil de dificultad de las 31 actividades, de menor a mayor");

    /* gradient */
    var defs = document.createElementNS(ns, "defs");
    var lg   = document.createElementNS(ns, "linearGradient");
    lg.setAttribute("id", "pg"); lg.setAttribute("x1", "0"); lg.setAttribute("x2", "1");
    lg.setAttribute("y1", "0"); lg.setAttribute("y2", "0");
    [["0%", "#16A34A"], ["50%", "#D97706"], ["100%", "#DC2626"]].forEach(function (s) {
      var stop = document.createElementNS(ns, "stop");
      stop.setAttribute("offset", s[0]); stop.setAttribute("stop-color", s[1]);
      lg.appendChild(stop);
    });
    defs.appendChild(lg);
    svg.appendChild(defs);

    /* area */
    var area = document.createElementNS(ns, "path");
    area.setAttribute("d", areaD);
    area.setAttribute("fill", "url(#pg)");
    area.setAttribute("opacity", "0.12");
    svg.appendChild(area);

    /* line */
    var line = document.createElementNS(ns, "path");
    line.setAttribute("d", d);
    line.setAttribute("fill", "none");
    line.setAttribute("stroke", "url(#pg)");
    line.setAttribute("stroke-width", "2.5");
    line.setAttribute("stroke-linecap", "round");
    svg.appendChild(line);

    /* dots */
    pts.forEach(function (p) {
      var a  = p[2];
      var c  = document.createElementNS(ns, "circle");
      c.setAttribute("cx", p[0]); c.setAttribute("cy", p[1]); c.setAttribute("r", "4.5");
      c.setAttribute("fill", TIER_DOT[tierOf(a.rank)]);
      c.setAttribute("stroke", "#FFFFFF"); c.setAttribute("stroke-width", "2");
      c.setAttribute("class", "profile-dot");
      c.setAttribute("tabindex", "0"); c.setAttribute("role", "link");
      var t = document.createElementNS(ns, "title");
      t.textContent = a.rank + ". " + a.title;
      c.appendChild(t);
      c.addEventListener("click", function () { location.hash = "#/actividad/" + a.id; });
      c.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          location.hash = "#/actividad/" + a.id;
        }
      });
      svg.appendChild(c);
    });

    return svg;
  }

  /* ── renderList ─────────────────────────────────────────────── */
  function renderList(app) {
    var prog = loadProgress();

    /* hero */
    var hero = el("section", { class: "hero" }, [
      el("div", { class: "hero-head" }, [
        el("div", {}, [
          el("h1", { html: "Aprende español<br><em>paso a paso</em>" }),
          el("p", { class: "hero-lede" }, [
            "31 actividades de comprensión auditiva en español, de nivel A1\u2013A2. " +
            "Ordenadas de la más fácil a la más difícil. Escucha, lee y comprueba cuánto entiendes."
          ])
        ])
      ]),
      /* perfil */
      el("div", { class: "profile-card" }, [
        el("div", { class: "profile-header" }, [
          el("h2", {}, ["Perfil de dificultad · 31 actividades"]),
          el("div", { class: "tier-legend" }, [
            el("span", {}, [el("i", { class: "dot-swatch", style: "background:#16A34A" }), "Fácil (1\u201310)"]),
            el("span", {}, [el("i", { class: "dot-swatch", style: "background:#D97706" }), "Medio (11\u201321)"]),
            el("span", {}, [el("i", { class: "dot-swatch", style: "background:#DC2626" }), "Difícil (22\u201331)"])
          ])
        ]),
        el("div", { class: "profile-scroll" }, [buildProfile()])
      ])
    ]);
    app.appendChild(hero);

    /* toolbar */
    var filterGroup = el("div", { class: "filters", id: "filters" });
    app.appendChild(el("div", { class: "toolbar" }, [
      el("h2", { class: "toolbar-title" }, ["Todas las actividades"]),
      filterGroup
    ]));

    /* grid */
    var grid = el("div", { class: "grid", id: "grid" });
    app.appendChild(grid);

    /* chips */
    var current = "todas";
    var tiers   = ["todas", "facil", "medio", "dificil"];
    var tLabels = { todas: "Todas", facil: "Fácil", medio: "Medio", dificil: "Difícil" };

    function paintGrid() {
      grid.innerHTML = "";
      var list = DATA.filter(function (a) {
        return current === "todas" || tierOf(a.rank) === current;
      });
      if (!list.length) {
        grid.appendChild(el("div", { class: "empty-state" }, ["No hay actividades en este nivel."]));
        return;
      }
      list.forEach(function (a) {
        var tier = tierOf(a.rank);
        var p    = prog[a.id];
        var header = el("div", { class: "card-header" }, [
          el("div", { class: "step-badge tier-" + tier }, [String(a.rank)]),
          el("div", { class: "card-meta" }, [
            el("span", { class: "tier-label tier-" + tier }, [TIER_LABEL[tier]])
          ])
        ]);
        if (p) {
          header.appendChild(el("span", { class: "done-badge" }, ["\u2713 " + p.correct + "/" + p.total]));
        }
        grid.appendChild(el("a", { class: "card", href: "#/actividad/" + a.id }, [
          header,
          el("h3", { class: "card-title" }, [a.title]),
          el("p", { class: "card-summary" }, [a.resumenAudio || ""]),
          el("div", { class: "card-stats" }, [
            el("span", {}, [el("b", {}, [String(a.nWords)]), " palabras"]),
            el("span", {}, [el("b", {}, [String(a.nExplicit + a.nImplicit + a.nInferential)]), " ítems"]),
            el("span", {}, ["vocab. ", el("b", {}, [a.vocabScore + "/5"])])
          ])
        ]));
      });
    }

    tiers.forEach(function (t) {
      var chip = el("button", {
        class: "chip", type: "button",
        "aria-pressed": t === "todas" ? "true" : "false"
      }, [tLabels[t]]);
      chip.addEventListener("click", function () {
        current = t;
        $all(".chip", filterGroup).forEach(function (c) { c.setAttribute("aria-pressed", "false"); });
        chip.setAttribute("aria-pressed", "true");
        paintGrid();
      });
      filterGroup.appendChild(chip);
    });

    paintGrid();
  }

  /* ── renderDetail ───────────────────────────────────────────── */
  function renderDetail(app, a) {
    var tier = tierOf(a.rank);

    /* botón volver */
    app.appendChild(el("a", { class: "back-btn", href: "#/" }, ["\u2190 Todas las actividades"]));

    /* hero del detalle */
    var badgeLg = el("div", { class: "step-badge-lg tier-" + tier }, [
      el("span", { class: "num" }, [String(a.rank)]),
      el("span", { class: "of" }, ["de " + TOTAL])
    ]);

    app.appendChild(el("div", { class: "detail-hero" }, [
      badgeLg,
      el("div", { class: "detail-hero-text" }, [
        el("div", { class: "detail-badges" }, [
          el("span", { class: "badge" }, [TIER_LABEL[tier]]),
          el("span", { class: "badge" }, [a.nExplicit + " expl. · " + a.nImplicit + " impl. · " + a.nInferential + " infer."]),
          el("span", { class: "badge" }, ["vocab. " + a.vocabScore + "/5"])
        ]),
        el("h1", { class: "detail-title" }, [a.title]),
        el("p",  { class: "detail-summary" }, [a.resumenAudio || ""]),
        el("a",  { class: "source-link", href: a.link, target: "_blank", rel: "noopener" }, ["Ver actividad original \u2197"])
      ])
    ]));

    /* layout dos columnas */
    var left  = el("div", {});
    var right = el("div", {});

    /* panel de vídeo + transcripción */
    var videoPanel = el("div", { class: "panel" }, [
      el("h3", {}, ["\uD83C\uDFA7 Escucha el audio"])
    ]);
    var frame = el("div", { class: "video-frame" });
    if (a.youtubeId) {
      frame.appendChild(el("iframe", {
        src: "https://www.youtube.com/embed/" + a.youtubeId,
        title: a.title,
        allow: "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture",
        allowfullscreen: "true"
      }));
    } else {
      frame.appendChild(el("p", { style: "padding:20px;color:#999" }, ["Vídeo no disponible."]));
    }
    videoPanel.appendChild(frame);

    var toggleBtn = el("button", { class: "transcript-btn", type: "button", "aria-expanded": "false" }, [
      el("span", {}, ["Leer la transcripción"]),
      el("span", { class: "chev", "aria-hidden": "true" }, ["\u25BE"])
    ]);
    var toggleLabel   = toggleBtn.querySelector("span");
    var transcriptDiv = el("div", { class: "transcript-body" }, [a.transcript || ""]);
    transcriptDiv.setAttribute("hidden", "");
    toggleBtn.addEventListener("click", function () {
      var open = toggleBtn.getAttribute("aria-expanded") === "true";
      toggleBtn.setAttribute("aria-expanded", open ? "false" : "true");
      if (open) { transcriptDiv.setAttribute("hidden", ""); toggleLabel.textContent = "Leer la transcripción"; }
      else       { transcriptDiv.removeAttribute("hidden");  toggleLabel.textContent = "Ocultar la transcripción"; }
    });
    videoPanel.appendChild(toggleBtn);
    videoPanel.appendChild(transcriptDiv);
    left.appendChild(videoPanel);

    /* panel de justificación de dificultad */
    left.appendChild(el("div", { class: "panel" }, [
      el("h3", {}, ["\uD83D\uDCCA Por qué tiene este nivel de dificultad"]),
      el("p",  { class: "why-text" }, [a.difficultyJustification || ""])
    ]));

    /* panel del cuestionario */
    var quizPanel   = el("div", { class: "panel" });
    quizPanel.appendChild(el("h3", {}, ["\u270F\uFE0F Comprueba tu comprensión"]));
    var resultsSlot = el("div", { id: "results-slot" });
    quizPanel.appendChild(resultsSlot);

    var form = el("form", { id: "quiz-form" });
    a.items.forEach(function (it) { form.appendChild(buildItem(it)); });
    quizPanel.appendChild(form);

    var noteEl  = el("p", { class: "unanswered-note" }, [""]);
    var checkBtn = el("button", { class: "btn btn-primary", type: "button", id: "check-btn" }, ["Comprobar respuestas"]);
    var retryBtn = el("button", { class: "btn btn-ghost", type: "button", id: "retry-btn", style: "display:none" }, ["Intentar de nuevo"]);
    quizPanel.appendChild(el("div", { class: "quiz-actions" }, [checkBtn, retryBtn, noteEl]));
    right.appendChild(quizPanel);

    app.appendChild(el("div", { class: "detail-layout" }, [left, right]));
    wireQuiz(a, form, resultsSlot, noteEl, checkBtn, retryBtn);

    /* navegación anterior / siguiente */
    var idx  = DATA.findIndex(function (x) { return x.id === a.id; });
    var prev = DATA[idx - 1], next = DATA[idx + 1];
    var navRow = el("div", { class: "detail-nav" });
    navRow.appendChild(prev
      ? el("a", { class: "nav-card prev", href: "#/actividad/" + prev.id }, [
          el("span", { class: "nav-label" }, ["\u2190 más fácil"]),
          el("span", { class: "nav-title" }, [prev.title])
        ])
      : el("span", {}));
    navRow.appendChild(next
      ? el("a", { class: "nav-card next", href: "#/actividad/" + next.id }, [
          el("span", { class: "nav-label" }, ["más difícil \u2192"]),
          el("span", { class: "nav-title" }, [next.title])
        ])
      : el("span", {}));
    app.appendChild(navRow);
  }

  /* ── construir ítem del quiz ────────────────────────────────── */
  function buildItem(it) {
    var block = el("div", { class: "item-block", "data-item": it.num });
    var stemText = it.kind === "mc" ? it.stem : it.statement + "...";
    block.appendChild(el("p", { class: "item-stem" }, [
      el("span", { class: "item-num" }, [it.num + "."]),
      stemText
    ]));

    var opts = it.kind === "mc"
      ? it.options.map(function (txt, i) { return { val: String(i), lbl: txt }; })
      : [{ val: "true", lbl: "Verdadero" }, { val: "false", lbl: "Falso" }];

    var optWrap = el("div", { class: "options" });
    opts.forEach(function (opt, i) {
      var id  = "it-" + it.num + "-o" + i;
      var lbl = el("label", { class: "option", for: id }, [
        el("input", { type: "radio", name: "it-" + it.num, id: id, value: opt.val }),
        el("span", {}, [opt.lbl])
      ]);
      optWrap.appendChild(lbl);
    });
    block.appendChild(optWrap);
    block.appendChild(el("div", { class: "item-feedback", id: "fb-" + it.num }));
    return block;
  }

  /* ── quiz: comprobar / reiniciar ────────────────────────────── */
  function wireQuiz(a, form, resultsSlot, noteEl, checkBtn, retryBtn) {
    checkBtn.addEventListener("click", function () { grade(a, form, resultsSlot, noteEl, checkBtn, retryBtn); });
    retryBtn.addEventListener("click", function () { reset(a, form, resultsSlot, noteEl, checkBtn, retryBtn); });
  }

  function grade(a, form, resultsSlot, noteEl, checkBtn, retryBtn) {
    var unanswered = [], correct = 0;

    a.items.forEach(function (it) {
      var name    = "it-" + it.num;
      var sel     = form.querySelector('input[name="' + name + '"]:checked');
      var labels  = $all('input[name="' + name + '"]', form).map(function (i) { return i.closest(".option"); });
      var fb      = $("#fb-" + it.num, form.parentNode);
      var corrVal = it.kind === "mc" ? String(it.correctIndex) : String(it.correctAnswer);
      var ok      = sel ? sel.value === corrVal : false;

      if (!sel) unanswered.push(it.num);
      if (ok)   correct++;

      labels.forEach(function (lbl) {
        lbl.querySelector("input").disabled = true;
        lbl.setAttribute("data-locked", "true");
        var v = lbl.querySelector("input").value;
        if (v === corrVal)                        lbl.classList.add("is-correct");
        else if (sel && v === sel.value)          lbl.classList.add("is-incorrect");
      });

      fb.classList.add("show", ok ? "ok" : "bad");
      fb.appendChild(el("span", { class: "item-type-tag" }, [it.tipo]));
      var msg;
      if (!sel) {
        msg = "Sin responder. Respuesta correcta: " + correctLabel(it) + ".";
      } else if (ok) {
        msg = "\u00a1Correcto! " + it.justificacion;
      } else {
        msg = "Respuesta correcta: " + correctLabel(it) + ". " + it.justificacion;
      }
      fb.appendChild(el("span", {}, [msg]));
    });

    resultsSlot.innerHTML = "";
    var pct = Math.round((correct / a.items.length) * 100);
    var banner = el("div", { class: "results-banner", tabindex: "-1", id: "res-banner" }, [
      el("div", { class: "result-score" }, [correct + "/" + a.items.length]),
      el("div", { class: "result-text" }, [
        el("strong", {}, [pct + "%"]),
        " de aciertos en \u00ab" + a.title + "\u00bb."
      ])
    ]);
    resultsSlot.appendChild(banner);
    banner.focus({ preventScroll: true });

    noteEl.textContent = unanswered.length
      ? "Sin responder: ítem" + (unanswered.length > 1 ? "s" : "") + " " + unanswered.join(", ") + "."
      : "";

    checkBtn.style.display = "none";
    retryBtn.style.display = "inline-block";
    saveProgress(a.id, correct, a.items.length);
  }

  function correctLabel(it) {
    if (it.kind === "mc")  return it.options[it.correctIndex];
    return it.correctAnswer ? "Verdadero" : "Falso";
  }

  function reset(a, form, resultsSlot, noteEl, checkBtn, retryBtn) {
    resultsSlot.innerHTML = "";
    noteEl.textContent = "";
    $all("input[type=radio]", form).forEach(function (i) { i.checked = false; i.disabled = false; });
    $all(".option", form).forEach(function (l) {
      l.classList.remove("is-correct", "is-incorrect");
      l.removeAttribute("data-locked");
    });
    $all(".item-feedback", form.parentNode).forEach(function (f) {
      f.classList.remove("show", "ok", "bad");
      f.innerHTML = "";
    });
    checkBtn.style.display = "inline-block";
    retryBtn.style.display = "none";
  }

  function renderNotFound(app) {
    app.appendChild(el("div", { class: "empty-state" }, [
      el("h2", {}, ["Actividad no encontrada"]),
      el("p",  {}, [el("a", { class: "btn btn-primary", href: "#/" }, ["\u2190 Volver al inicio"])])
    ]));
  }
})();
