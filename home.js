'use strict';

const projectUrl = 'https://asnknmopvhricsmzkrjk.supabase.co';
const publishableKey = 'sb_publishable_o17bRN6CnseMIM68cSCQ9g_j-Fvmu7r';
const thaiNumber = new Intl.NumberFormat('th-TH');
const categoryButtons = [...document.querySelectorAll('.category-card')];
const categoryColors = new Map(categoryButtons.map((button) => [button.dataset.category, button.dataset.color]));
const navLinks = [...document.querySelectorAll('.nav-link')];
const bookStatus = document.querySelector('#books-status');
const bookList = document.querySelector('#books-list');
const bookTable = document.querySelector('#books-table');
const clearFilter = document.querySelector('#clear-filter');
let books = [];
let selectedCategory = null;

function makeElement(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

async function fetchRows(table, fields) {
  const url = new URL(`/rest/v1/${table}`, projectUrl);
  url.search = new URLSearchParams({ select: fields, order: 'id.asc' });
  const response = await fetch(url, {
    headers: { apikey: publishableKey },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Data API returned ${response.status} for ${table}`);
  return response.json();
}

function renderWeek() {
  const zone = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'Asia/Bangkok',
  });
  const { year, month, day } = Object.fromEntries(zone.formatToParts().map(({ type, value }) => [type, value]));
  const today = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  const dateLabel = document.querySelector('#calendar-date');
  dateLabel.dateTime = today.toISOString().slice(0, 10);
  dateLabel.textContent = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone: 'UTC' }).format(today);

  const weekday = new Intl.DateTimeFormat('th-TH', { weekday: 'short', timeZone: 'UTC' });
  const fullDate = new Intl.DateTimeFormat('th-TH', { dateStyle: 'full', timeZone: 'UTC' });
  const monday = today.getUTCDate() - (today.getUTCDay() + 6) % 7;
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setUTCDate(monday + index);
    const item = makeElement('li');
    item.setAttribute('aria-label', fullDate.format(date));
    if (date.getTime() === today.getTime()) item.setAttribute('aria-current', 'date');
    item.append(makeElement('span', weekday.format(date)), makeElement('strong', thaiNumber.format(date.getUTCDate())));
    return item;
  });
  document.querySelector('#calendar-week').replaceChildren(...days);
}

function createBookRow(book) {
  const row = makeElement('tr');
  const title = makeElement('th', book.title);
  title.scope = 'row';
  const status = makeElement('td');
  status.append(makeElement('span', book.is_reading ? 'กำลังอ่าน' : 'พร้อมอ่าน',
    book.is_reading ? 'badge is-reading' : 'badge'));
  row.append(title, makeElement('td', book.category), makeElement('td', thaiNumber.format(book.pages)), status);
  return row;
}

function renderBooks() {
  const shown = selectedCategory ? books.filter((book) => book.category === selectedCategory) : books;
  bookList.replaceChildren(...shown.map(createBookRow));
  bookTable.hidden = !shown.length;
  clearFilter.hidden = !selectedCategory;
  for (const button of categoryButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.category === selectedCategory));
  }
  if (selectedCategory) {
    bookStatus.textContent = shown.length
      ? `${selectedCategory} · ${thaiNumber.format(shown.length)} เล่ม`
      : `ยังไม่มีหนังสือในหมวด${selectedCategory}`;
  } else {
    bookStatus.textContent = shown.length ? '' : 'ยังไม่มีหนังสือในชั้น';
  }
}

function renderPages(groups) {
  const chart = document.querySelector('#pages-chart');
  const feedback = document.querySelector('#pages-status');
  if (!groups.size) {
    feedback.textContent = 'ยังไม่มีข้อมูลจำนวนหน้า';
    return;
  }

  const maxPages = Math.max(...Array.from(groups.values(), (group) => group.pages));
  const bars = Array.from(groups, ([name, group]) => {
    const bar = makeElement('li', undefined, 'bar');
    bar.dataset.color = categoryColors.get(name) ?? '';
    bar.setAttribute('aria-label', `${name} ${thaiNumber.format(group.pages)} หน้า`);
    const plot = makeElement('div', undefined, 'bar-plot');
    const column = makeElement('span', undefined, 'bar-column');
    column.style.setProperty('--height', `${100 * group.pages / maxPages}%`);
    column.append(makeElement('span', thaiNumber.format(group.pages), 'bar-number'));
    plot.append(column);
    bar.append(plot, makeElement('span', name, 'bar-label'));
    return bar;
  });
  chart.replaceChildren(...bars);
  chart.hidden = false;
  chart.tabIndex = 0;
  feedback.textContent = '';
}

function renderReading() {
  const reading = books.filter((book) => book.is_reading);
  const feedback = document.querySelector('#summary-status');
  const summary = document.querySelector('#reading-summary');
  if (books.length) {
    const donut = document.querySelector('#reading-donut');
    donut.style.setProperty('--reading-share', `${100 * reading.length / books.length}%`);
    document.querySelector('#total-books').textContent = thaiNumber.format(books.length);
    document.querySelector('#reading-count').textContent = thaiNumber.format(reading.length);
    document.querySelector('#ready-count').textContent = thaiNumber.format(books.length - reading.length);
    summary.hidden = false;
  }
  feedback.textContent = books.length ? '' : 'ยังไม่มีหนังสือในชั้น';

  const queue = document.querySelector('#queue-list');
  const queueCount = document.querySelector('#queue-count');
  const rows = reading.map((book) => {
    const item = makeElement('li');
    const detail = makeElement('div');
    detail.append(makeElement('strong', book.title),
      makeElement('p', `${book.category} · ${thaiNumber.format(book.pages)} หน้า`));
    item.append(detail);
    return item;
  });
  queue.replaceChildren(...rows);
  queueCount.textContent = `${thaiNumber.format(reading.length)} เล่ม`;
  queueCount.hidden = !reading.length;
  document.querySelector('#queue-status').textContent = reading.length ? '' : 'ยังไม่มีหนังสือที่กำลังอ่าน';
}

async function loadBooks() {
  bookTable.setAttribute('aria-busy', 'true');
  try {
    books = await fetchRows('books', 'title,category,pages,is_reading');
    const groups = new Map();
    for (const book of books) {
      const group = groups.get(book.category) ?? { count: 0, pages: 0 };
      group.count += 1;
      group.pages += book.pages;
      groups.set(book.category, group);
    }

    for (const button of categoryButtons) {
      const count = groups.get(button.dataset.category)?.count ?? 0;
      button.querySelector('.category-count').textContent = `${thaiNumber.format(count)} เล่ม`;
      button.disabled = false;
    }
    renderPages(groups);
    renderReading();
    renderBooks();
  } catch (error) {
    console.error('Unable to load books', error);
    bookStatus.textContent = 'โหลดรายการหนังสือไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง';
    for (const id of ['#pages-status', '#summary-status', '#queue-status']) {
      document.querySelector(id).textContent = 'โหลดข้อมูลไม่สำเร็จ';
    }
  } finally {
    bookTable.removeAttribute('aria-busy');
  }
}

async function loadIdeas() {
  const list = document.querySelector('#ideas-list');
  const feedback = document.querySelector('#ideas-status');
  list.setAttribute('aria-busy', 'true');
  try {
    const ideas = await fetchRows('ideas', 'title,description');
    const cards = ideas.map((idea) => {
      const card = makeElement('article');
      card.append(makeElement('h3', idea.title), makeElement('p', idea.description));
      return card;
    });
    list.replaceChildren(...cards);
    feedback.textContent = cards.length ? '' : 'ยังไม่มีไอเดียวันว่าง';
  } catch (error) {
    console.error('Unable to load ideas', error);
    feedback.textContent = 'โหลดไอเดียไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง';
  } finally {
    list.removeAttribute('aria-busy');
  }
}

function resetFilter() {
  if (!selectedCategory) return;
  selectedCategory = null;
  renderBooks();
}

for (const button of categoryButtons) {
  button.addEventListener('click', () => {
    selectedCategory = button.dataset.category;
    renderBooks();
    const heading = document.querySelector('#books-title');
    heading.focus({ preventScroll: true });
    if (location.hash === '#books') document.querySelector('#books').scrollIntoView();
    else location.hash = 'books';
  });
}
clearFilter.addEventListener('click', () => {
  resetFilter();
  document.querySelector('#books-title').focus();
});
document.querySelector('#all-books-link').addEventListener('click', resetFilter);

function markNavigation() {
  const match = navLinks.find((link) => link.hash === location.hash) ?? navLinks[0];
  for (const link of navLinks) {
    link.removeAttribute('aria-current');
  }
  match.setAttribute('aria-current', 'location');
}

window.addEventListener('hashchange', markNavigation);
markNavigation();
renderWeek();
loadBooks();
loadIdeas();
