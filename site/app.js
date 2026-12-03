(function () {
  "use strict";

  var indexEl = document.getElementById("index"),
    trackEl = document.getElementById("track"),
    markerEl = document.getElementById("marker"),
    headEl = document.getElementById("head"),
    listEl = document.getElementById("list"),
    qEl = document.getElementById("q"),
    mainEl = document.getElementById("notes");
  var data = { title: "Pense-bête", sections: [] };
  var query = "";
  // « Traité » est mémorisé sur cet appareil (localStorage), il n'est pas partagé entre appareils.
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function loadDone() { try { return new Set(JSON.parse(load("pensebete.done") || "[]")); } catch (e) { return new Set(); } }
  function loadFilter() { var f = load("pensebete.filter"); return f === "done" || f === "all" ? f : "todo"; }
  var doneSet = loadDone(), filter = loadFilter(), view = { notes: [], filterable: false }, filterEl = null;
  function noteKey(n) { return n.s.id + "/" + n.it.id; }
  function isDone(n) { return doneSet.has(noteKey(n)); }
  function counts() {
    var c = { todo: 0, done: 0, all: view.notes.length };
    view.notes.forEach(function (n) { if (isDone(n)) c.done++; else c.todo++; });
    return c;
  }
  var reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- utilitaires ---------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function plural(n, one, many) { return n + " " + (n > 1 ? many : one); }
  function safeUrl(u) { return /^https?:\/\//i.test(u || "") ? u : ""; }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return u; } }

  // Version « sans accents, minuscule » de même longueur, pour surligner sans tenir compte des accents.
  function fold(s) {
    var out = "";
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
      out += c.length ? c.charAt(0) : s.charAt(i);
    }
    return out;
  }
  function terms(q) { return fold(q).split(/\s+/).filter(Boolean); }

  function highlight(parent, text, ts) {
    if (!ts.length) { parent.appendChild(document.createTextNode(text)); return; }
    var f = fold(text), ranges = [];
    ts.forEach(function (t) {
      for (var i = f.indexOf(t); i !== -1; i = f.indexOf(t, i + t.length)) ranges.push([i, i + t.length]);
    });
    ranges.sort(function (a, b) { return a[0] - b[0]; });
    var merged = [];
    ranges.forEach(function (r) {
      var last = merged[merged.length - 1];
      if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else merged.push(r);
    });
    var pos = 0;
    merged.forEach(function (r) {
      if (r[0] > pos) parent.appendChild(document.createTextNode(text.slice(pos, r[0])));
      parent.appendChild(el("mark", null, text.slice(r[0], r[1])));
      pos = r[1];
    });
    if (pos < text.length) parent.appendChild(document.createTextNode(text.slice(pos)));
  }

  // Texte d'une note : les liens http(s) deviennent cliquables, le reste est du texte brut.
  function renderText(parent, text, ts) {
    text.split(/(https?:\/\/[^\s<>"']+)/g).forEach(function (part, i) {
      if (i % 2 === 0) { highlight(parent, part, ts); return; }
      var trail = (part.match(/[.,;:!?)\]]+$/) || [""])[0];
      var url = part.slice(0, part.length - trail.length);
      var a = el("a", null, url);
      a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer";
      parent.appendChild(a);
      if (trail) parent.appendChild(document.createTextNode(trail));
    });
  }

  /* ---------- données ---------- */
  function allNotes() {
    var out = [];
    data.sections.forEach(function (s) {
      s.items.forEach(function (it) { out.push({ it: it, s: s, t: new Date(it.date).getTime() || 0 }); });
    });
    return out.sort(function (a, b) { return b.t - a.t; });
  }

  function route() {
    var id = decodeURIComponent(location.hash.slice(1));
    if (id && id !== "tout") {
      var s = data.sections.find(function (x) { return x.id === id; });
      if (s) return { kind: "section", section: s };
    }
    return { kind: "all" };
  }

  /* ---------- rendu ---------- */
  function renderIndex(current) {
    indexEl.replaceChildren();
    var total = allNotes().filter(function (n) { return !isDone(n); }).length;
    function entry(href, label, n, active) {
      var li = el("li"), a = el("a");
      a.href = href;
      a.appendChild(el("span", null, label));
      a.appendChild(el("span", "n", String(n)));
      if (active) a.setAttribute("aria-current", "page");
      li.appendChild(a); indexEl.appendChild(li);
    }
    entry("#tout", "Toutes les notes", total, !query && current.kind === "all");
    data.sections.forEach(function (s) {
      entry("#" + encodeURIComponent(s.id), s.title, s.items.filter(function (it) { return !doneSet.has(s.id + "/" + it.id); }).length, !query && current.kind === "section" && current.section.id === s.id);
    });
    placeMarker();
    updateFades();
  }

  function placeMarker() {
    var a = indexEl.querySelector('[aria-current="page"]');
    if (!a) { markerEl.style.setProperty("--mh", "0px"); markerEl.style.setProperty("--mw", "0px"); return; }
    markerEl.style.setProperty("--my", a.parentNode.offsetTop + "px");
    markerEl.style.setProperty("--mh", a.parentNode.offsetHeight + "px");
    markerEl.style.setProperty("--mx", a.parentNode.offsetLeft + "px");
    markerEl.style.setProperty("--mw", a.parentNode.offsetWidth + "px");
    if (trackEl.scrollWidth > trackEl.clientWidth) {
      trackEl.scrollTo({ left: Math.max(0, a.parentNode.offsetLeft - (trackEl.clientWidth - a.offsetWidth) / 2), behavior: reduceMotion ? "auto" : "smooth" });
    }
  }

  // Dégradés aux extrémités des onglets pour montrer qu'ils défilent.
  function updateFades() {
    var max = trackEl.scrollWidth - trackEl.clientWidth, x = trackEl.scrollLeft;
    trackEl.style.setProperty("--fl", max > 2 && x > 2 ? "28px" : "0px");
    trackEl.style.setProperty("--fr", max > 2 && x < max - 2 ? "28px" : "0px");
  }

  function dateStub(iso) {
    var d = new Date(iso), t = el("time", "stub");
    if (isNaN(d)) return t;
    t.dateTime = iso;
    t.appendChild(el("span", "d", String(d.getDate()).padStart(2, "0")));
    t.appendChild(el("span", "m", d.toLocaleDateString("fr-FR", { month: "short" })));
    if (d.getFullYear() !== new Date().getFullYear()) t.appendChild(el("span", "y", String(d.getFullYear())));
    t.appendChild(el("span", "t", d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })));
    return t;
  }

  function renderNote(n, showSection, ts) {
    var art = el("article", "note"), body = el("div");
    art.id = "n-" + n.s.id + "-" + n.it.id;
    art.appendChild(dateStub(n.it.date));
    var h = el("h3"); highlight(h, n.it.title || "", ts); body.appendChild(h);
    if (n.it.body) {
      var p = el("p", "text clamp"); renderText(p, n.it.body, ts); body.appendChild(p);
      var btn = el("button", "more", "Lire la suite");
      btn.type = "button"; btn.hidden = true; btn.setAttribute("aria-expanded", "false");
      btn.addEventListener("click", function () {
        var open = p.classList.toggle("clamp") === false;
        btn.setAttribute("aria-expanded", String(open));
        btn.textContent = open ? "Réduire" : "Lire la suite";
      });
      body.appendChild(btn);
    }
    var u = safeUrl(n.it.url);
    if (u && (n.it.body || "").indexOf(u) === -1) {
      var src = el("a", "src", host(u));
      src.href = u; src.target = "_blank"; src.rel = "noopener noreferrer";
      body.appendChild(src);
    }
    var d = new Date(n.it.date);
    if (showSection || !isNaN(d)) {
      var meta = el("div", "meta");
      if (showSection) {
        var r = el("a", null, n.s.title); r.href = "#" + encodeURIComponent(n.s.id); meta.appendChild(r);
      }
      if (!isNaN(d)) meta.appendChild(el("span", "time", d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })));
      body.appendChild(meta);
    }
    var lab = el("label", "done"), cb = el("input");
    cb.type = "checkbox"; cb.checked = isDone(n);
    art.classList.toggle("is-done", cb.checked);
    cb.addEventListener("change", function () {
      if (cb.checked) doneSet.add(noteKey(n)); else doneSet.delete(noteKey(n));
      store("pensebete.done", JSON.stringify(Array.from(doneSet)));
      art.classList.toggle("is-done", cb.checked);
      updateChrome();
    });
    lab.appendChild(cb); lab.appendChild(el("span", null, "Traité"));
    body.appendChild(lab);
    art.appendChild(body);
    return art;
  }

  function measureClamps() {
    listEl.querySelectorAll(".note").forEach(function (note) {
      var p = note.querySelector(".text"), b = note.querySelector(".more");
      if (!p || !b) return;
      if (p.classList.contains("clamp")) b.hidden = p.scrollHeight - p.clientHeight < 2;
    });
  }

  function head(title, sub, withClear, extra) {
    headEl.replaceChildren();
    headEl.appendChild(el("h1", withClear ? "compact" : null, title));
    if (sub || extra) {
      var line = el("p");
      line.appendChild(el("span", "cnt", sub || ""));
      if (extra) line.appendChild(el("span", "last", (sub ? ", " : "") + extra));
      headEl.appendChild(line);
    }
    if (withClear) {
      var c = el("button", "clear", "Effacer la recherche"); c.type = "button";
      c.addEventListener("click", function () { qEl.value = ""; query = ""; render(); qEl.focus(); });
      headEl.appendChild(c);
    }
  }

  function subText(c) {
    if (c.todo) return plural(c.todo, "note à traiter", "notes à traiter");
    return c.all ? "Tout est traité" : "";
  }

  function filterBar(c) {
    var g = el("div", "filter");
    g.setAttribute("role", "group"); g.setAttribute("aria-label", "Afficher les notes");
    [["todo", "À traiter"], ["done", "Traitées"], ["all", "Toutes"]].forEach(function (x) {
      var b = el("button", null, x[1]);
      b.type = "button"; b.dataset.f = x[0]; b.setAttribute("aria-pressed", String(filter === x[0]));
      b.appendChild(el("span", "n", String(c[x[0]])));
      b.addEventListener("click", function () { filter = x[0]; store("pensebete.filter", filter); render(); });
      g.appendChild(b);
    });
    return g;
  }

  // Après une coche : on met à jour les compteurs sans faire disparaître la note (on peut annuler).
  function updateChrome() {
    renderIndex(route());
    if (!view.filterable || !filterEl) return;
    var c = counts();
    filterEl.querySelectorAll("button").forEach(function (b) { b.querySelector(".n").textContent = String(c[b.dataset.f]); });
    var cnt = headEl.querySelector(".cnt");
    if (cnt) cnt.textContent = subText(c);
  }

  function lastLabel(notes) {
    if (!notes.length) return "";
    var d = new Date(notes[0].it.date);
    if (isNaN(d)) return "";
    return "dernière note le " + d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) +
      " à " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  }

  function render() {
    var current = route(), ts = terms(query), notes, showSection, title, sub;
    renderIndex(current);
    listEl.replaceChildren();

    if (!data.sections.length) {
      head(data.title || "Pense-bête", "");
      listEl.appendChild(statePara("Aucune rubrique pour l'instant. ", "Envoie « Crée une rubrique … » à ton bot Telegram."));
      return;
    }

    view.filterable = false;
    if (ts.length) {
      notes = allNotes().filter(function (n) {
        var hay = fold(n.it.title + " " + (n.it.body || "") + " " + n.s.title);
        return ts.every(function (t) { return hay.indexOf(t) !== -1; });
      });
      showSection = true;
      title = "Résultats pour « " + query.trim() + " »";
      sub = notes.length ? plural(notes.length, "note trouvée", "notes trouvées") : "";
      head(title, sub, true);
      document.title = title + " — " + data.title;
      if (!notes.length) listEl.appendChild(statePara("Aucune note ne contient ces mots. ", "Essaie un seul mot ou vérifie l'orthographe."));
    } else {
      var isSection = current.kind === "section";
      notes = isSection ? allNotes().filter(function (n) { return n.s.id === current.section.id; }) : allNotes();
      showSection = !isSection;
      view.notes = notes; view.filterable = true;
      var c = counts();
      title = isSection ? current.section.title : "Toutes les notes";
      head(title, subText(c), false, lastLabel(notes));
      document.title = isSection ? current.section.title + " — " + data.title : data.title;
      if (c.all) { filterEl = filterBar(c); headEl.appendChild(filterEl); }
      notes = notes.filter(function (n) { return filter === "all" || (filter === "done" ? isDone(n) : !isDone(n)); });
      if (!c.all) {
        listEl.appendChild(isSection
          ? statePara("Rien dans « " + current.section.title + " » pour l'instant. ", "Dicte une note à ton bot Telegram pour la remplir.")
          : statePara("Aucune note pour l'instant. ", "Dicte ta première note à ton bot Telegram."));
      } else if (!notes.length) {
        listEl.appendChild(filter === "done"
          ? statePara("Aucune note traitée. ", "Coche « Traité » sous une note pour la ranger ici.")
          : statePara("Tout est traité. ", "Les notes cochées sont dans « Traitées »."));
      }
    }

    var frag = document.createDocumentFragment();
    notes.forEach(function (n) { frag.appendChild(renderNote(n, showSection, ts)); });
    listEl.appendChild(frag);
    requestAnimationFrame(measureClamps);
  }

  function statePara(strong, rest) {
    var p = el("p", "state"); p.appendChild(el("strong", null, strong)); p.appendChild(document.createTextNode(rest)); return p;
  }

  /* ---------- événements ---------- */
  var navTimer;
  window.addEventListener("hashchange", function () { qEl.value = ""; query = ""; render(); window.scrollTo(0, 0); });
  qEl.addEventListener("input", function () { query = qEl.value; render(); });
  document.getElementById("search").addEventListener("submit", function (e) { e.preventDefault(); qEl.blur(); });
  document.addEventListener("keydown", function (e) {
    var tag = (e.target.tagName || "").toLowerCase();
    if (e.key === "/" && tag !== "input" && tag !== "textarea") { e.preventDefault(); qEl.focus(); }
    else if (e.key === "Escape" && document.activeElement === qEl) { qEl.value = ""; query = ""; render(); }
  });
  trackEl.addEventListener("scroll", updateFades, { passive: true });
  window.addEventListener("resize", function () { clearTimeout(navTimer); navTimer = setTimeout(function () { placeMarker(); measureClamps(); updateFades(); }, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { placeMarker(); measureClamps(); });

  function boot() {
    fetch("data/content.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) {
        data = { title: d.title || "Pense-bête", sections: d.sections || [] };
        document.getElementById("site-title").textContent = data.title;
        render();
      })
      .catch(function () {
        head("Pense-bête", "");
        listEl.replaceChildren(statePara("Impossible de charger les notes. ", "Recharge la page. Si le problème continue, vérifie la dernière publication dans l'onglet Actions du dépôt GitHub."));
      });
  }

  /* ---------- écran de mot de passe (verrou simple, côté navigateur) ---------- */
  var AUTH_HASH = "5211f90db2a2e96eb5227a3ced2dd59dc2b2a8cb8c64cea3a3a63a6b0817292a";
  var gateEl = document.getElementById("gate"), shellEl = document.querySelector(".shell"),
    gateForm = document.getElementById("gate-form"), pwEl = document.getElementById("pw"),
    gateErr = document.getElementById("gate-error"), started = false, fails = 0;

  function hashPw(pw) {
    var enc = new TextEncoder();
    return crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]).then(function (k) {
      return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("pensebete-v1"), iterations: 200000 }, k, 256);
    }).then(function (bits) {
      return Array.from(new Uint8Array(bits)).map(function (x) { return x.toString(16).padStart(2, "0"); }).join("");
    });
  }
  function unlock() {
    gateEl.hidden = true; shellEl.hidden = false;
    if (!started) { started = true; boot(); }
  }
  function showError(msg) { gateErr.textContent = msg; gateErr.hidden = false; }

  document.getElementById("lock").addEventListener("click", function () {
    store("pensebete.auth", ""); location.reload();
  });
  gateForm.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!(window.crypto && crypto.subtle)) { showError("Ouvre le site en https pour te connecter."); return; }
    var btn = gateForm.querySelector("button"); btn.disabled = true; gateErr.hidden = true;
    hashPw(pwEl.value).then(function (h) {
      if (h === AUTH_HASH) {
        if (document.getElementById("keep").checked) store("pensebete.auth", h);
        pwEl.value = ""; unlock(); return;
      }
      fails++;
      showError("Mot de passe incorrect. Réessaie.");
      pwEl.select();
      // ralentit les essais répétés
      setTimeout(function () { btn.disabled = false; }, Math.min(fails, 5) * 700);
    }).catch(function () { showError("Impossible de vérifier le mot de passe."); }).then(function () {
      if (!btn.disabled || fails === 0) btn.disabled = false;
    });
  });

  if (load("pensebete.auth") === AUTH_HASH) unlock();
  else { gateEl.hidden = false; pwEl.focus(); }
})();
