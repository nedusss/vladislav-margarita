'use strict';

const weddingDay = new Date('2027-01-16T10:00:00+03:00');
const countdown = document.querySelector('#countdown');

function updateCountdown() {
  const secondsLeft = Math.floor((weddingDay.getTime() - Date.now()) / 1000);
  countdown.hidden = secondsLeft <= 0;
  if (countdown.hidden) return;
  const units = {
    weeks: Math.floor(secondsLeft / 604800),
    days: Math.floor(secondsLeft / 86400) % 7,
    hours: Math.floor(secondsLeft / 3600) % 24,
    minutes: Math.floor(secondsLeft / 60) % 60,
    seconds: secondsLeft % 60,
  };
  for (const [unit, value] of Object.entries(units)) {
    countdown.querySelector(`[data-unit="${unit}"]`).textContent = String(value).padStart(2, '0');
  }
}

updateCountdown();
if (!countdown.hidden) {
  const timer = setInterval(() => {
    updateCountdown();
    if (countdown.hidden) clearInterval(timer);
  }, 1000);
}

const calendar = document.querySelector('#calendar tbody');
const firstWeekday = (new Date(Date.UTC(2027, 0, 1)).getUTCDay() + 6) % 7;
const daysInMonth = new Date(Date.UTC(2027, 1, 0)).getUTCDate();
for (let offset = 0; offset < firstWeekday + daysInMonth; offset += 7) {
  const row = calendar.insertRow();
  for (let weekday = 0; weekday < 7; weekday += 1) {
    const cell = row.insertCell();
    const day = offset + weekday - firstWeekday + 1;
    if (day < 1 || day > daysInMonth) continue;
    const number = document.createElement('span');
    number.textContent = day;
    if (day === 16) {
      number.className = 'selected';
      number.setAttribute('aria-label', '16 января, день свадьбы');
    }
    cell.append(number);
  }
}

const form = document.querySelector('#rsvp-form');
const details = document.querySelector('#guest-details');
const status = document.querySelector('#rsvp-status');
const key = 'margarita-vladislav:rsvp:2027-01-16';
const responseKey = `${key}:id`;
const sheetEndpoint = 'https://script.google.com/macros/s/AKfycbxV8JOfByKBPw3cQS_8g0027YlbhpfKX6WtmN5xypmhzqXjd3O6XpnQnf_elXuUMHpd/exec';
const submit = form.querySelector('button[type="submit"]');
const guest = form.elements.namedItem('guest');
let responseId;

try {
  responseId = localStorage.getItem(responseKey);
} catch {
  // The form can still send an answer while browser storage is unavailable.
}
responseId ||= crypto.randomUUID();

function updateAttendance() {
  const attending = form.elements.namedItem('attendance').value === 'yes';
  details.hidden = !attending;
  for (const control of details.querySelectorAll('input, textarea')) {
    control.disabled = !attending;
  }
}

try {
  const saved = JSON.parse(localStorage.getItem(key));
  if (saved && typeof saved === 'object') {
    for (const control of form.querySelectorAll('[name]')) {
      const value = saved[control.name];
      if (control.type === 'radio') control.checked = value === control.value;
      else if (control.type === 'checkbox') control.checked = Array.isArray(value) && value.includes(control.value);
      else if (typeof value === 'string') control.value = value;
    }
    if (saved.message) form.querySelector('.message').open = true;
    status.textContent = saved.id
      ? 'Ваш ответ уже отправлен. Его можно изменить.'
      : 'Нажмите «Отправить ответ», чтобы передать его организаторам.';
  }
} catch {
  // A disabled storage provider or damaged record should leave the form usable.
}
updateAttendance();

form.addEventListener('input', (event) => {
  status.textContent = '';
  if (event.target === guest) guest.setCustomValidity('');
  if (event.target.name === 'attendance') updateAttendance();
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submit.disabled) return;
  const name = guest.value.trim();
  if (!name) {
    guest.setCustomValidity('Пожалуйста, укажите имя.');
    guest.reportValidity();
    return;
  }

  const data = new FormData(form);
  const answer = { ...Object.fromEntries(data), id: responseId, guest: name, drinks: data.getAll('drinks') };
  submit.disabled = true;
  status.textContent = 'Отправляем ответ…';
  try {
    localStorage.setItem(responseKey, responseId);
  } catch {
    // Keep the response ID in memory for retries on this page.
  }
  try {
    const response = await fetch(sheetEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(answer),
      signal: AbortSignal.timeout(25000),
    });
    if (!response.ok || (await response.json()).ok !== true) throw new Error('Unconfirmed response');
    status.textContent = 'Спасибо! Ваш ответ отправлен.';
    try {
      localStorage.setItem(key, JSON.stringify(answer));
    } catch {
      // The response was already saved in the spreadsheet.
    }
  } catch {
    status.textContent = 'Не удалось подтвердить отправку. Попробуйте ещё раз.';
  } finally {
    submit.disabled = false;
  }
});

const confirmation = document.querySelector('a[href="#guest-name"]');
confirmation.addEventListener('click', () => {
  guest.focus({ preventScroll: true });
});

const music = document.querySelector('#wedding-music');
music.volume = 0.35;

function playMusic() {
  // Opening the envelope still works if the browser blocks audio playback.
  music.play().catch(() => {});
}

const envelope = document.querySelector('.envelope-gate');
if ((!location.hash || location.hash === '#top') && typeof envelope.showModal === 'function') {
  const openButton = envelope.querySelector('.envelope-open');
  const envelopeArt = envelope.querySelector('.envelope-art');
  const cover = document.querySelector('.hero');
  const coverTitle = document.querySelector('#names');
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');

  function finishOpening() {
    if (!envelope.open) return;
    envelope.close();
    window.scrollTo({ top: 0, behavior: 'instant' });
    coverTitle.focus({ preventScroll: true });
  }

  function openInvitation() {
    if (envelope.classList.contains('is-opening')) return;
    if (motionPreference.matches || typeof cover.animate !== 'function') {
      finishOpening();
      return;
    }

    window.scrollTo({ top: 0, behavior: 'instant' });
    const envelopeBounds = envelopeArt.getBoundingClientRect();
    const coverBounds = cover.getBoundingClientRect();
    const scale = Math.min(0.66, envelopeBounds.width * 0.77 / coverBounds.width);
    const left = envelopeBounds.left + (envelopeBounds.width - coverBounds.width * scale) / 2
      - coverBounds.left;
    const riseTo = Math.max(12, envelopeBounds.top - envelopeBounds.height * 0.50);
    const revealedHeight = 100 * (envelopeBounds.top - riseTo + envelopeBounds.height * 0.23)
      / (coverBounds.height * scale);
    const edge = Math.min(73, revealedHeight);
    const fullPaper = 'polygon(0 0, 100% 0, 100% 100%, 50% 100%, 0 100%)';
    const foldedPaper = `polygon(0 0, 100% 0, 100% ${edge}%, 50% ${Math.min(96, edge + 15)}%, 0 ${edge}%)`;
    const parent = cover.parentNode;
    const placeholder = document.createElement('div');
    placeholder.style.height = `${coverBounds.height}px`;
    parent.insertBefore(placeholder, cover);

    // Move the real cover into the opening scene so the paper becomes the page.
    cover.style.setProperty('--flight-left', `${coverBounds.left}px`);
    cover.style.setProperty('--flight-width', `${coverBounds.width}px`);
    cover.style.setProperty('--flight-height', `${coverBounds.height}px`);
    cover.classList.add('hero-flight');
    envelope.append(cover);
    envelope.classList.add('is-opening');

    const flight = cover.animate([
      { offset: 0, transform: `translate(${left}px, ${envelopeBounds.top}px) scale(${scale})`,
        clipPath: 'polygon(0 0, 100% 0, 100% 0, 50% 0, 0 0)' },
      { offset: 0.18, transform: `translate(${left}px, ${envelopeBounds.top}px) scale(${scale})`,
        clipPath: 'polygon(0 0, 100% 0, 100% 0, 50% 0, 0 0)', easing: 'cubic-bezier(.22,.67,.29,1)' },
      { offset: 0.49, transform: `translate(${left}px, ${riseTo}px) scale(${scale})`,
        clipPath: foldedPaper, easing: 'ease-in' },
      { offset: 0.55, transform: `translate(${left}px, ${riseTo}px) scale(${scale})`,
        clipPath: foldedPaper, easing: 'cubic-bezier(.33,.1,.23,1)' },
      { offset: 1, transform: 'translate(0, 0) scale(1)', clipPath: fullPaper },
    ], { duration: 1450, fill: 'both' });

    function landCover() {
      if (!cover.classList.contains('hero-flight')) return;
      clearTimeout(fallback);
      flight.cancel();
      cover.classList.remove('hero-flight');
      cover.style.removeProperty('--flight-left');
      cover.style.removeProperty('--flight-width');
      cover.style.removeProperty('--flight-height');
      placeholder.replaceWith(cover);
      finishOpening();
    }

    const fallback = setTimeout(landCover, 1800);
    flight.finished.then(landCover, landCover);
  }

  openButton.addEventListener('click', () => {
    if (!envelope.classList.contains('is-opening')) playMusic();
    openInvitation();
  });
  envelope.addEventListener('cancel', (event) => {
    event.preventDefault();
    openInvitation();
  });
  envelope.showModal();
}
