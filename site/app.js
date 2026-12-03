(function () {
  var nav = document.getElementById("nav"), main = document.getElementById("main");
  var data = { sections: [] };

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function safeUrl(u) { return /^https?:\/\//i.test(u || "") ? u : ""; }
  function fmt(d) {
    var t = new Date(d);
    return isNaN(t) ? "" : t.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  }

  function render() {
    var id = decodeURIComponent(location.hash.slice(1));
    var sections = data.sections;
    var cur = sections.find(function (s) { return s.id === id; }) || sections[0];

    nav.replaceChildren();
    sections.forEach(function (s) {
      var a = el("a", { href: "#" + encodeURIComponent(s.id) }, s.title);
      a.appendChild(el("small", null, String(s.items.length)));
      if (cur && s.id === cur.id) a.setAttribute("aria-current", "true");
      nav.appendChild(a);
    });

    main.replaceChildren();
    if (!cur) { main.appendChild(el("p", { class: "empty" }, "Aucune rubrique pour le moment.")); return; }
    main.appendChild(el("h2", null, cur.title));
    if (!cur.items.length) main.appendChild(el("p", { class: "empty" }, "Rien ici pour l'instant."));
    cur.items.forEach(function (it) {
      var a = el("article");
      a.appendChild(el("h3", null, it.title));
      a.appendChild(el("time", { datetime: it.date }, fmt(it.date)));
      if (it.body) a.appendChild(el("p", null, it.body));
      var u = safeUrl(it.url);
      if (u) { var l = el("a", { class: "ext", href: u, target: "_blank", rel: "noopener noreferrer" }, u); a.appendChild(l); }
      main.appendChild(a);
    });
  }

  fetch("data/content.json", { cache: "no-cache" })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      data = d;
      document.getElementById("site-title").textContent = d.title || "Pense-bête";
      document.title = d.title || "Pense-bête";
      render();
    })
    .catch(function () { main.replaceChildren(el("p", { class: "empty" }, "Impossible de charger le contenu.")); });
  window.addEventListener("hashchange", render);
})();
