(() => {
  const calendar = document.querySelector("[data-calendar-year]");
  const year = Number(calendar.dataset.calendarYear);
  const monthSelect = calendar.querySelector("#festival-month");
  const grid = calendar.querySelector("#festival-month-grid");
  const agenda = calendar.querySelector("#festival-agenda");
  const agendaTitle = calendar.querySelector("#festival-agenda-title");
  const showMonth = calendar.querySelector("#festival-all-days");
  const events = [];
  const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const monthFormat = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" });

  // Use the dates in the detailed listings so edits there also update the monthly view.
  for (const entry of document.querySelectorAll(".festival-list > li[id]")) {
    const label = entry.dataset.calendarLabel || entry.querySelector("h3").textContent;
    const dates = entry.querySelectorAll(":scope > time, :scope > span > time");
    if (entry.hasAttribute("data-range")) {
      events.push({ label, target: entry.id, start: dates[0].dateTime, end: dates[1].dateTime, season: entry.hasAttribute("data-season") });
    } else if (!entry.hasAttribute("data-subdates-only")) {
      for (const date of dates) {
        events.push({ label, target: entry.id, start: date.dateTime, end: date.dateTime });
      }
    }
    for (const date of entry.querySelectorAll("time[data-observance]")) {
      events.push({ label: date.dataset.observance, target: entry.id, start: date.dateTime, end: date.dataset.through || date.dateTime });
    }
  }
  events.sort((a, b) => a.start.localeCompare(b.start));

  function dateInMonth(month, day) {
    return new Date(Date.UTC(year, month, day));
  }

  for (let month = 0; month < 12; month++) {
    monthSelect.add(new Option(monthFormat.format(dateInMonth(month, 1)), String(month)));
  }

  function showAgenda(items, heading, day = "") {
    agendaTitle.textContent = heading;
    showMonth.hidden = !day;
    agenda.replaceChildren();
    for (const event of items) {
      const row = document.createElement("li");
      const date = document.createElement("span");
      date.textContent = dateFormat.format(new Date(event.start));
      if (event.end !== event.start) {
        date.textContent += " – " + dateFormat.format(new Date(event.end));
      }
      const link = document.createElement("a");
      link.href = "#" + event.target;
      link.textContent = event.label;
      row.append(date, link);
      agenda.append(row);
    }
    for (const button of grid.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.date === day));
    }
  }

  function renderMonth() {
    const month = Number(monthSelect.value);
    const first = dateInMonth(month, 1);
    const last = dateInMonth(month + 1, 0);
    const firstISO = first.toISOString().slice(0, 10);
    const lastISO = last.toISOString().slice(0, 10);
    const items = events.filter(event => event.start <= lastISO && event.end >= firstISO);
    const monthName = monthFormat.format(first);
    grid.setAttribute("aria-label", monthName + " " + year);
    const body = grid.tBodies[0];
    body.replaceChildren();
    let week = body.insertRow();
    for (let blank = 0; blank < first.getUTCDay(); blank++) week.insertCell();
    for (let day = 1; day <= last.getUTCDate(); day++) {
      if (week.cells.length === 7) week = body.insertRow();
      const cell = week.insertCell();
      const iso = dateInMonth(month, day).toISOString().slice(0, 10);
      // The two lunar months have published boundaries, but no daily ceremony appointments.
      const onDay = items.filter(event => event.season
        ? iso === event.start || iso === event.end
        : iso >= event.start && iso <= event.end);
      if (!onDay.length) {
        cell.textContent = day;
        continue;
      }
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = day;
      button.dataset.date = iso;
      const dateLabel = day + " " + monthName;
      button.setAttribute("aria-label", dateLabel + ", " + onDay.map(event => event.label).join(", "));
      button.setAttribute("aria-controls", "festival-agenda");
      button.addEventListener("click", () => {
        if (button.getAttribute("aria-pressed") === "true") {
          showAgenda(items, monthName + " festivals");
        } else {
          showAgenda(onDay, dateLabel, iso);
        }
      });
      cell.append(button);
    }
    while (week.cells.length < 7) week.insertCell();
    showAgenda(items, monthName + " festivals");
  }

  monthSelect.addEventListener("change", renderMonth);
  showMonth.addEventListener("click", () => {
    renderMonth();
    monthSelect.focus();
  });
  renderMonth();
  calendar.querySelector("#festival-month-view").hidden = false;
  calendar.querySelector("#festival-quarter-links").hidden = true;
})();
