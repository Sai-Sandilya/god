(function () {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function setupSlideshow(album) {
    const viewport = album.querySelector(".hero-window");
    const slides = Array.from(viewport.querySelectorAll("img"));
    const controls = album.querySelector(".hero-controls");
    if (!controls || slides.length < 2) return;
    const controlBar = controls.closest(".album-bar") || controls;

    let index = 0;
    let paused = reducedMotion.matches;
    let hovering = false;
    let inView = true;
    let waitingForPhoto = false;
    let timer;

    function control(label, icon) {
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-controls", viewport.id);
      button.title = label;
      button.textContent = icon;
      controls.append(button);
      return button;
    }

    const previous = control("Previous photograph", "←");
    const counter = document.createElement("span");
    counter.className = "slide-count";
    counter.setAttribute("aria-hidden", "true");
    controls.append(counter);
    const next = control("Next photograph", "→");
    const play = control("Pause slideshow", "");
    const announcement = document.createElement("span");
    announcement.className = "slide-announcement";
    announcement.setAttribute("role", "status");
    controls.append(announcement);
    controls.hidden = false;
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", "Slideshow controls");

    function updateTimer() {
      window.clearTimeout(timer);
      const label = paused ? "Play slideshow" : "Pause slideshow";
      play.setAttribute("aria-label", label);
      play.title = label;
      play.className = paused ? "slide-play" : "slide-pause";
      if (!paused && !hovering && !waitingForPhoto && inView && !document.hidden) {
        timer = window.setTimeout(() => show(index + 1), 7000);
      }
    }

    function preparePhoto(slide) {
      if (slide.dataset.srcset) {
        slide.srcset = slide.dataset.srcset;
        slide.loading = "eager";
        delete slide.dataset.srcset;
      }
    }

    async function show(number, manual = false) {
      index = (number + slides.length) % slides.length;
      const photo = slides[index];
      if (manual) paused = true;
      preparePhoto(photo);
      preparePhoto(slides[(index + 1) % slides.length]);
      if (!photo.classList.contains("is-active") && !photo.naturalWidth) {
        waitingForPhoto = true;
        updateTimer();
        try {
          await photo.decode();
        } catch {
          if (slides[index] !== photo) return;
          waitingForPhoto = false;
          if (manual) announcement.textContent = "This photograph could not be loaded.";
          updateTimer();
          return;
        }
        if (slides[index] !== photo) return;
      }
      waitingForPhoto = false;
      slides.forEach((slide, i) => {
        slide.classList.toggle("is-active", i === index);
        slide.setAttribute("aria-hidden", String(i !== index));
      });
      counter.textContent = String(index + 1).padStart(2, "0") + " / " + String(slides.length).padStart(2, "0");
      if (manual) {
        announcement.textContent = "Photograph " + (index + 1) + " of " + slides.length + ". " + slides[index].alt;
      }
      updateTimer();
    }

    previous.addEventListener("click", () => show(index - 1, true));
    next.addEventListener("click", () => show(index + 1, true));
    play.addEventListener("click", () => {
      paused = !paused;
      hovering = false;
      updateTimer();
    });
    album.addEventListener("keydown", event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        show(index + (event.key === "ArrowLeft" ? -1 : 1), true);
      }
    });
    album.addEventListener("focusin", event => {
      if (event.target.matches(":focus-visible")) {
        paused = true;
        updateTimer();
      }
    });
    controlBar.addEventListener("pointerenter", event => {
      hovering = event.pointerType === "mouse";
      updateTimer();
    });
    controlBar.addEventListener("pointerleave", () => {
      hovering = false;
      updateTimer();
    });

    let touchStart;
    viewport.addEventListener("touchstart", event => {
      touchStart = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    viewport.addEventListener("touchend", event => {
      if (!touchStart) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - touchStart.clientX;
      const dy = touch.clientY - touchStart.clientY;
      if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1), true);
      touchStart = null;
    }, { passive: true });
    viewport.addEventListener("touchcancel", () => { touchStart = null; }, { passive: true });
    viewport.addEventListener("click", event => {
      if (event.pointerType === "touch" || event.pointerType === "pen" || !window.matchMedia("(hover: hover)").matches) {
        album.toggleAttribute("data-show-controls");
      }
    });

    document.addEventListener("visibilitychange", updateTimer);
    reducedMotion.addEventListener("change", () => {
      if (reducedMotion.matches) paused = true;
      updateTimer();
    });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        updateTimer();
      }).observe(viewport);
    }
    show(0);
  }

  const album = document.querySelector(".hero .album");
  if (album) setupSlideshow(album);

  function setupNavigation(nav, toggle) {
    const groups = nav.querySelectorAll("details.nav-group");
    function closeGroups(except) {
      groups.forEach(group => { if (group !== except) group.open = false; });
    }
    function setMenu(open) {
      nav.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      if (open) nav.querySelector("summary, a").focus();
      else closeGroups();
    }
    const compactNav = window.matchMedia(document.body.classList.contains("homepage")
      ? "(max-width: 799px), (pointer: coarse) and (max-width: 1024px)"
      : "(max-width: 930px)");
    const hover = window.matchMedia("(hover: hover)");
    groups.forEach(group => {
      let openedOnHover = false;
      const summary = group.querySelector("summary");
      group.addEventListener("pointerenter", event => {
        if (compactNav.matches || !hover.matches || event.pointerType !== "mouse" || group.open) return;
        closeGroups(group);
        openedOnHover = true;
        group.open = true;
      });
      group.addEventListener("pointerleave", () => {
        if (openedOnHover && !group.contains(document.activeElement)) group.open = false;
        openedOnHover = false;
      });
      summary.addEventListener("click", event => {
        if (openedOnHover && group.open && event.detail > 0) event.preventDefault();
        openedOnHover = false;
      });
    });
    toggle.addEventListener("click", () => setMenu(!nav.classList.contains("is-open")));
    nav.addEventListener("toggle", event => {
      if (event.target.matches("details.nav-group[open]")) closeGroups(event.target);
    }, true);
    nav.addEventListener("focusout", event => {
      const group = event.target.closest("details.nav-group");
      if (group && !group.contains(event.relatedTarget)) group.open = false;
    });
    document.addEventListener("click", event => {
      if (toggle.contains(event.target)) return;
      if (!nav.contains(event.target) || event.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", event => {
      if (event.key !== "Escape") return;
      const group = nav.querySelector("details.nav-group[open]");
      if (group) {
        group.open = false;
        group.querySelector("summary").focus();
      } else if (nav.classList.contains("is-open")) {
        setMenu(false);
        toggle.focus();
      }
    });
    compactNav.addEventListener("change", () => setMenu(false));
  }

  const nav = document.querySelector(".main-nav");
  const toggle = document.querySelector(".menu-toggle");
  if (nav && toggle) setupNavigation(nav, toggle);

  if (!reducedMotion.matches && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("reveal-in");
          observer.unobserve(entry.target);
        }
      });
    });
    document.querySelectorAll("[data-reveal]").forEach(element => {
      if (element.getBoundingClientRect().top >= window.innerHeight) observer.observe(element);
    });
  }

  /* ---- puja list (shop basket), kept on this device only ---- */
  var BASKET_KEY = "peetham-puja-list";
  function readBasket() {
    try { return JSON.parse(window.localStorage.getItem(BASKET_KEY)) || {}; } catch (e) { return {}; }
  }
  function writeBasket(data) {
    try { window.localStorage.setItem(BASKET_KEY, JSON.stringify(data)); } catch (e) { /* private mode */ }
  }
  function basketLines(data) {
    return Object.keys(data).map(function (id) { return data[id].qty + " x " + data[id].name; });
  }
  function renderBasket() {
    var data = readBasket();
    var ids = Object.keys(data);
    var total = ids.reduce(function (sum, id) { return sum + data[id].qty; }, 0);
    document.querySelectorAll("[data-cart-count]").forEach(function (badge) {
      badge.textContent = String(total);
      badge.hidden = total === 0;
    });
    var list = document.getElementById("basket-list");
    if (!list) return;
    var empty = document.getElementById("basket-empty");
    var clear = document.getElementById("basket-clear");
    list.innerHTML = "";
    ids.forEach(function (id) {
      var li = document.createElement("li");
      var name = document.createElement("span");
      name.textContent = data[id].name;
      var qty = document.createElement("span");
      qty.className = "qty";
      var minus = document.createElement("button");
      minus.type = "button"; minus.textContent = "−"; minus.setAttribute("aria-label", "Fewer " + data[id].name);
      var count = document.createElement("span");
      count.textContent = String(data[id].qty);
      var plus = document.createElement("button");
      plus.type = "button"; plus.textContent = "+"; plus.setAttribute("aria-label", "More " + data[id].name);
      qty.appendChild(minus); qty.appendChild(count); qty.appendChild(plus);
      var remove = document.createElement("button");
      remove.type = "button"; remove.textContent = "×"; remove.setAttribute("aria-label", "Remove " + data[id].name);
      minus.addEventListener("click", function () {
        var d = readBasket();
        if (d[id]) { d[id].qty -= 1; if (d[id].qty <= 0) delete d[id]; }
        writeBasket(d); renderBasket();
      });
      plus.addEventListener("click", function () {
        var d = readBasket(); if (d[id]) d[id].qty += 1; writeBasket(d); renderBasket();
      });
      remove.addEventListener("click", function () {
        var d = readBasket(); delete d[id]; writeBasket(d); renderBasket();
      });
      li.appendChild(name); li.appendChild(qty); li.appendChild(remove);
      list.appendChild(li);
    });
    if (empty) empty.hidden = ids.length > 0;
    if (clear) clear.hidden = ids.length === 0;
  }
  document.querySelectorAll("[data-add]").forEach(function (button) {
    button.addEventListener("click", function () {
      var data = readBasket();
      var id = button.dataset.add;
      if (!data[id]) data[id] = { name: button.dataset.name, qty: 0 };
      data[id].qty += 1;
      writeBasket(data);
      renderBasket();
      var label = button.textContent;
      button.textContent = "Added ✓";
      window.setTimeout(function () { button.textContent = label; }, 1200);
    });
  });
  var clearButton = document.getElementById("basket-clear");
  if (clearButton) clearButton.addEventListener("click", function () { writeBasket({}); renderBasket(); });
  renderBasket();

  /* ---- build an email from a form ---- */
  function mailtoFor(form) {
    var lines = [];
    form.querySelectorAll("input, select, textarea").forEach(function (field) {
      if (field.type === "submit" || field.type === "hidden") return;
      var label = form.querySelector('label[for="' + field.id + '"]');
      var name = label ? label.textContent.trim() : (field.name || field.placeholder || "");
      if (field.type === "checkbox") {
        if (field.checked) lines.push(name);
        return;
      }
      if (field.value && field.value.trim()) lines.push(name + ": " + field.value.trim());
    });
    if (form.dataset.extra === "basket") {
      var items = basketLines(readBasket());
      lines.unshift("Puja list:\n" + (items.length ? items.join("\n") : "(no items chosen)"));
    }
    return "mailto:" + form.dataset.mailto +
      "?subject=" + encodeURIComponent(form.dataset.subject || "Website enquiry") +
      "&body=" + encodeURIComponent(lines.join("\n\n"));
  }

  document.querySelectorAll("form[data-confirm]").forEach(function (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (form.dataset.mailto) window.location.href = mailtoFor(form);
      var box = form.querySelector(".form-success");
      if (box) {
        box.classList.add("show");
        box.focus();
      }
      form.reset();
    });
  });

  var lightbox = document.querySelector(".lightbox");
  if (lightbox) {
    var lightImg = lightbox.querySelector("img");
    var close = lightbox.querySelector("button");
    const frames = Array.from(document.querySelectorAll(".frame"));
    let activeFrame;
    let opener;
    function setPhoto(frame) {
      const source = frame.querySelector("img");
      activeFrame = frame;
      lightImg.src = frame.dataset.full || source.currentSrc || source.src;
      lightImg.alt = source.alt;
      lightbox.setAttribute("aria-label", source.alt);
    }
    frames.forEach(frame => {
      frame.addEventListener("click", () => {
        opener = frame;
        setPhoto(frame);
        lightbox.classList.add("open");
        close.focus();
      });
    });
    function shut() {
      lightbox.classList.remove("open");
      lightImg.removeAttribute("src");
      if (opener) opener.focus();
    }
    close.addEventListener("click", shut);
    lightbox.addEventListener("click", event => {
      if (event.target === lightbox) shut();
    });
    lightbox.addEventListener("keydown", event => {
      if (event.key === "Escape") shut();
      if (event.key === "Tab") {
        event.preventDefault();
        close.focus();
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const offset = event.key === "ArrowLeft" ? -1 : 1;
        setPhoto(frames[(frames.indexOf(activeFrame) + offset + frames.length) % frames.length]);
      }
    });
  }

  /* ---- darshan hours and next offering, in Indian Standard Time ---- */
  const status = document.querySelector("[data-open-status]");
  if (status) {
    const sub = document.querySelector("[data-open-sub]");
    const note = document.querySelector("[data-next-offering], .today-list + .schedule-note");
    const offerings = Array.from(document.querySelectorAll(".today-list li[data-at]"));
    const indiaClock = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    });
    const periods = [
      { until: 6, state: "closed", title: "Before morning darshan", detail: "Morning darshan begins at 6:00 a.m. IST." },
      { until: 13, state: "open", title: "Morning darshan hours", detail: "The morning session runs until 1:00 p.m. IST." },
      { until: 16, state: "closed", title: "Afternoon break", detail: "Evening darshan begins at 4:00 p.m. IST." },
      { until: 19, state: "open", title: "Evening darshan hours", detail: "Closing varies between 7:00 and 9:00 p.m. IST." },
      { until: 21, state: "variable", title: "Evening closing varies", detail: "Please check with the office before visiting this evening." },
      { until: 24, state: "closed", title: "After darshan hours", detail: "Morning darshan resumes tomorrow at 6:00 a.m. IST." }
    ];

    function updateDarshan() {
      const [hour, minute] = indiaClock.format(new Date()).split(":").map(Number);
      const now = hour * 60 + minute;
      const period = periods.find(period => hour < period.until);
      status.textContent = period.title;
      status.classList.toggle("is-open", period.state === "open");
      status.classList.toggle("is-closed", period.state === "closed");
      if (sub) sub.textContent = period.detail;

      const nextToday = offerings.find(item => Number(item.dataset.at) >= now);
      const next = nextToday || offerings[0];
      for (const item of offerings) {
        item.classList.toggle("is-next", item === next);
        item.classList.toggle("is-past", item !== next && Number(item.dataset.at) < now);
      }
      if (note && next) {
        const name = next.querySelector("span").textContent;
        const time = next.querySelector("strong").textContent;
        const day = nextToday ? "today" : "tomorrow";
        const label = Number(next.dataset.at) === now ? "Scheduled now" : "Next offering";
        note.textContent = label + " · " + name + ", " + time + " " + day + " (IST)";
      }
      window.setTimeout(updateDarshan, 60000 - Date.now() % 60000);
    }
    updateDarshan();
  }

  /* ---- dismissible notice ---- */
  var notice = document.getElementById("notice");
  if (notice) {
    var NKEY = "peetham-notice-closed";
    try { if (window.sessionStorage.getItem(NKEY)) notice.hidden = true; } catch (e) { /* ignore */ }
    var closeNotice = notice.querySelector("[data-notice-close]");
    if (closeNotice) closeNotice.addEventListener("click", function () {
      notice.hidden = true;
      try { window.sessionStorage.setItem(NKEY, "1"); } catch (e) { /* ignore */ }
    });
  }

  /* ---- FAQ search and open all ---- */
  var faqSearch = document.getElementById("faq-search");
  if (faqSearch) {
    var faqs = Array.prototype.slice.call(document.querySelectorAll("#faq-list .faq"));
    var none = document.getElementById("faq-empty");
    faqSearch.addEventListener("input", function () {
      var q = faqSearch.value.trim().toLowerCase();
      var shown = 0;
      faqs.forEach(function (item) {
        var match = !q || item.textContent.toLowerCase().indexOf(q) !== -1;
        item.hidden = !match;
        if (match) shown += 1;
      });
      if (none) none.hidden = shown !== 0;
    });
    var faqToggle = document.querySelector("[data-faq-toggle]");
    if (faqToggle) faqToggle.addEventListener("click", function () {
      var openAll = faqToggle.textContent.indexOf("Open") === 0;
      faqs.forEach(function (item) { item.open = openAll; });
      faqToggle.textContent = openAll ? "Close all" : "Open all";
    });
    if (window.location.hash.length > 1) {
      var target = document.querySelector(window.location.hash);
      if (target && target.tagName === "DETAILS") target.open = true;
    }
  }

  /* ---- share this page ---- */
  document.querySelectorAll("[data-share]").forEach(function (button) {
    button.addEventListener("click", function () {
      var data = { title: document.title, url: window.location.href };
      if (navigator.share) {
        navigator.share(data).catch(function () { /* cancelled */ });
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(data.url).then(function () {
          var label = button.textContent;
          button.textContent = "Link copied";
          window.setTimeout(function () { button.textContent = label; }, 1600);
        });
      }
    });
  });

  /* ---- back to top ---- */
  var top = document.createElement("button");
  top.type = "button";
  top.className = "back-top";
  top.setAttribute("aria-label", "Back to top");
  top.textContent = "↑";
  document.body.appendChild(top);
  top.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "instant" : "smooth" }); });
  window.addEventListener("scroll", function () {
    top.classList.toggle("show", window.scrollY > 900);
  }, { passive: true });
})();
