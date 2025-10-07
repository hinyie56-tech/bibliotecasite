import { nanoid } from 'nanoid';

/* ...existing code... */
// add theme persistence
const THEME_KEY = 'school-library-theme-v1';
function applyTheme(name){
  document.body.classList.remove('theme-light','theme-warm','theme-soft','theme-dark');
  document.body.classList.add('theme-' + name);
  const sel = document.getElementById('themeSelect');
  if(sel) sel.value = name;
}
function readTheme(){
  return localStorage.getItem(THEME_KEY) || 'light';
}
function writeTheme(t){
  localStorage.setItem(THEME_KEY, t);
}

// wire theme control after DOM ready (elements already referenced)
const themeSelect = document.getElementById('themeSelect');
if(themeSelect){
  themeSelect.addEventListener('change', e=>{
    applyTheme(e.target.value);
    writeTheme(e.target.value);
  });
}
// apply stored theme on load
applyTheme(readTheme());

// use structured storage to hold books/posts/pages
const STORAGE_KEY = 'school-library-store-v1';

function readStore(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw){
      // default seed
      return {
        books: sampleBooks.slice(),
        posts: [],
        pages: []
      };
    }
    return JSON.parse(raw);
  }catch(e){
    return { books: sampleBooks.slice(), posts: [], pages: [] };
  }
}
function writeStore(storeObj){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(storeObj));
}

const sampleBooks = [
  { id: nanoid(), title: "Открытие школьного музея", source: "Школьная газета", date: "2025-05-10", type: "Новость", desc: "Торжественное открытие музейной экспозиции." },
  { id: nanoid(), title: "Победа в олимпиаде по математике", source: "Учитель математики", date: "2025-03-22", type: "Достижение", desc: "Ученики 9-го класса заняли первые места." },
  { id: nanoid(), title: "Расписание родительских собраний", source: "Администрация", date: "2025-04-01", type: "Новость", desc: "График на второй семестр." }
];

// initialize combined store state
const store = readStore();

const state = {
  books: store.books || [],
  posts: store.posts || [],
  pages: store.pages || [],
  filter: '',
  category: '',
  sortBy: 'title',
  view: 'posts' // 'books' or 'posts' or 'pages'
};

const els = {
  grid: document.getElementById('booksGrid'),
  template: document.getElementById('bookCard'),
  search: document.getElementById('search'),
  categoryFilter: document.getElementById('categoryFilter'),
  sort: document.getElementById('sort'),
  addBtn: document.getElementById('addBtn'),
  modal: document.getElementById('bookModal'),
  form: document.getElementById('bookForm'),
  modalTitle: document.getElementById('modalTitle'),
  cancelBtn: document.getElementById('cancelBtn'),
  viewBooks: document.getElementById('viewBooks'),
  viewPosts: document.getElementById('viewPosts'),
  viewPages: document.getElementById('viewPages')
};

function uniqueCategories(list){
  if(state.view === 'books'){
    const s = new Set(list.map(b => b.category).filter(Boolean));
    return Array.from(s).sort();
  }else{
    const s = new Set(list.map(b => b.type).filter(Boolean));
    return Array.from(s).sort();
  }
}
function populateCategoryFilter(){
  const cats = uniqueCategories(state.books);
  els.categoryFilter.innerHTML = `<option value="">Все типы</option>` + cats.map(c=>`<option value="${c}">${c}</option>`).join('');
}

function render(){
  populateCategoryFilter();
  const filter = state.filter.trim().toLowerCase();

  // choose data set based on view
  const dataset = state.view === 'books' ? state.books : (state.view === 'pages' ? state.pages : state.posts);

  let items = dataset.filter(b=>{
    const isBook = Boolean(b.author || b.year || b.category || b.pdfData);
    if(state.view === 'books' && !isBook) return false;
    if(state.view === 'posts' && isBook) return false;
    // pages are neutral (render all)
    const textPool = (b.title || '') + ' ' + (b.source || b.author || '') + ' ' + (b.desc || '');
    const matchesText = !filter || textPool.toLowerCase().includes(filter);
    const matchesCat = !state.category || (state.view === 'books' ? b.category === state.category : b.type === state.category);
    return matchesText && matchesCat;
  });

  items.sort((a,b)=>{
    const k = state.sortBy;
    if(k === 'year') return (a.year||0) - (b.year||0);
    if(k === 'date') return String(b.date||'').localeCompare(String(a.date||'')) * -1;
    return String(a[k]||'').localeCompare(String(b[k]||''));
  });

  els.grid.innerHTML = '';
  if(items.length === 0){
    els.grid.innerHTML = `<p style="color:var(--muted)">Ничего не найдено.</p>`;
    return;
  }

  items.forEach(book=>{
    const node = els.template.content.cloneNode(true);
    node.querySelector('.book-title').textContent = book.title || book.title || (book.author || 'Без названия');
    node.querySelector('.book-source-date').textContent = state.view === 'books'
      ? `${book.author || ''} ${book.year ? '• ' + book.year : ''}`
      : `${book.source || ''} ${book.date ? '• ' + book.date : ''}`;
    node.querySelector('.book-type').textContent = state.view === 'books' ? (book.category || '') : (book.type || '');
    node.querySelector('.book-desc').textContent = book.desc || '';
    // cover
    const imgEl = node.querySelector('.book-cover');
    const coverWrap = node.querySelector('.book-cover-wrap');
    if(book.coverData){
      imgEl.src = book.coverData;
      imgEl.alt = book.title ? `Обложка: ${book.title}` : 'Обложка';
      coverWrap.style.display = 'block';
    }else{
      coverWrap.style.display = 'none';
    }
    // pdf link if present (only for books)
    const fileLink = node.querySelector('.card-file-link');
    const readBtn = node.querySelector('.read');
    if(book.pdfData && state.view === 'books'){
      fileLink.innerHTML = `<a class="btn small" href="${book.pdfData}" download="${(book.title||'file')}.pdf">Скачать PDF</a>`;
      readBtn.style.display = 'inline-block';
      readBtn.addEventListener('click', ()=>openReader(book.id));
    }else{
      fileLink.innerHTML = '';
      readBtn.style.display = 'none';
    }
    const art = node.querySelector('.book-card');
    art.dataset.id = book.id;

    art.querySelector('.borrow').addEventListener('click', ()=>borrowBook(book.id));
    const editBtnEl = art.querySelector('.edit');
    const delBtnEl = art.querySelector('.delete');
    // restrict edit/delete visibility to admin only
    if(isAdmin()){
      editBtnEl.style.display = 'inline-block';
      delBtnEl.style.display = 'inline-block';
      editBtnEl.addEventListener('click', ()=>openEdit(book.id));
      delBtnEl.addEventListener('click', ()=>deleteBook(book.id));
    }else{
      editBtnEl.style.display = 'none';
      delBtnEl.style.display = 'none';
    }

    els.grid.appendChild(node);
  });
}

function borrowBook(id){
  alert('Запись отмечена (демо). ID: ' + id);
}

function openEdit(id){
  const book = state.books.find(b=>b.id===id);
  if(!book) return;
  // populate both sets; visibility handled by view toggle
  els.form.title.value = book.title || '';
  els.form.source.value = book.source || '';
  els.form.date.value = book.date || '';
  els.form.type.value = book.type || '';
  els.form.author.value = book.author || '';
  els.form.year.value = book.year || '';
  els.form.category.value = book.category || '';
  els.form.desc.value = book.desc || '';
  // clear file inputs (can't set files programmatically)
  if(els.form.cover) els.form.cover.value = '';
  if(els.form.pdf) els.form.pdf.value = '';
  els.form.dataset.editId = id;
  els.modalTitle.textContent = 'Редактировать запись';
  // show appropriate fields
  toggleFormFields();
  els.modal.showModal();
}

function openAdd(){
  els.form.reset();
  delete els.form.dataset.editId;
  els.modalTitle.textContent = state.view === 'books' ? 'Добавить книгу' : 'Добавить запись';
  toggleFormFields();
  els.modal.showModal();
}

function deleteBook(id){
  if(!confirm('Удалить книгу?')) return;
  state.books = state.books.filter(b=>b.id!==id);
  writeStore({ books: state.books, posts: state.posts, pages: state.pages });
  render();
}

function toggleFormFields(){
  const showBook = state.view === 'books';
  document.querySelectorAll('.field-book').forEach(n=>n.style.display = showBook ? 'flex' : 'none');
  document.querySelectorAll('.field-post').forEach(n=>n.style.display = showBook ? 'none' : 'flex');
}

// add admin auth
const AUTH_KEY = 'school-library-admin-v1';
const ADMIN_PASSWORD = '123';
function isAdmin(){ return sessionStorage.getItem(AUTH_KEY) === '1'; }
function setAdmin(v){ if(v) sessionStorage.setItem(AUTH_KEY,'1'); else sessionStorage.removeItem(AUTH_KEY); updateAuthUI(); }

const loginBtn = document.getElementById('loginBtn');
const loginModal = document.getElementById('loginModal');
const loginForm = document.getElementById('loginForm');
const loginCancel = document.getElementById('loginCancel');

function updateAuthUI(){
  // show/hide add button and mark login button as logout
  if(isAdmin()){
    els.addBtn.style.display = '';
    loginBtn.textContent = 'Выйти';
    loginBtn.classList.add('primary');
  }else{
    els.addBtn.style.display = 'none';
    loginBtn.textContent = 'Вход';
    loginBtn.classList.remove('primary');
  }
}
loginBtn.addEventListener('click', ()=>{
  if(isAdmin()){ setAdmin(false); return; }
  loginModal.showModal();
});
loginCancel.addEventListener('click', ()=>loginModal.close());

loginForm.addEventListener('submit', (e)=>{
  e.preventDefault();
  const pass = (document.getElementById('adminPass').value || '').trim();
  if(pass === ADMIN_PASSWORD){
    setAdmin(true);
    loginModal.close();
  }else{
    alert('Неверный пароль');
  }
});

els.addBtn.addEventListener('click', openAdd);
els.cancelBtn.addEventListener('click', ()=>els.modal.close());
els.search.addEventListener('input', e=>{ state.filter = e.target.value; render(); });
els.categoryFilter.addEventListener('change', e=>{ state.category = e.target.value; render(); });
els.sort.addEventListener('change', e=>{ state.sortBy = e.target.value; render(); });

els.viewBooks.addEventListener('click', ()=>{
  state.view = 'books';
  els.viewBooks.classList.add('primary');
  els.viewPosts.classList.remove('primary');
  els.addBtn.textContent = 'Добавить книгу';
  render();
});

els.viewPosts.addEventListener('click', ()=>{
  state.view = 'posts';
  els.viewPosts.classList.add('primary');
  els.viewBooks.classList.remove('primary');
  els.addBtn.textContent = 'Добавить запись';
  render();
});

// view toggles: handle Pages button
const viewPagesBtn = document.getElementById('viewPages');
viewPagesBtn.addEventListener('click', ()=>{
  state.view = 'pages';
  viewPagesBtn.classList.add('primary');
  els.viewBooks.classList.remove('primary');
  els.viewPosts.classList.remove('primary');
  els.addBtn.textContent = 'Добавить страницу';
  render();
});

/* ensure initial buttons state includes pages option */
if(state.view === 'books'){ els.viewBooks.classList.add('primary'); els.addBtn.textContent = 'Добавить книгу'; }
else if(state.view === 'pages'){ viewPagesBtn.classList.add('primary'); els.addBtn.textContent = 'Добавить страницу'; }
else { els.viewPosts.classList.add('primary'); els.addBtn.textContent = 'Добавить запись'; }

// ensure admin UI reflects session
updateAuthUI();

els.form.addEventListener('submit', (ev)=>{
  ev.preventDefault();
  const f = new FormData(els.form);
  const coverFile = f.get('cover');
  const pdfFile = f.get('pdf');
  function fileToDataURL(file){
    return new Promise(resolve=>{
      if(!file || !(file instanceof File)) return resolve(null);
      const reader = new FileReader();
      reader.onload = ()=>resolve(reader.result);
      reader.onerror = ()=>resolve(null);
      reader.readAsDataURL(file);
    });
  }

  Promise.all([fileToDataURL(coverFile), fileToDataURL(pdfFile)]).then(([coverData, pdfData])=>{
    const editId = els.form.dataset.editId;
    let record;
    if(state.view === 'books'){
      record = {
        id: editId || nanoid(),
        title: (f.get('title') || '').trim(),
        desc: (f.get('desc') || '').trim(),
        author: (f.get('author') || '').trim(),
        year: f.get('year') ? Number(f.get('year')) : undefined,
        category: (f.get('category') || '').trim()
      };
      if(coverData) record.coverData = coverData;
      if(pdfData) record.pdfData = pdfData;
      if(editId){
        const idx = state.books.findIndex(b=>b.id===editId);
        if(idx>=0) state.books[idx] = { ...state.books[idx], ...record };
      }else state.books.push(record);
    }else if(state.view === 'posts'){
      record = {
        id: editId || nanoid(),
        title: (f.get('title') || '').trim(),
        source: (f.get('source') || '').trim(),
        date: (f.get('date') || '').trim(),
        type: (f.get('type') || '').trim(),
        desc: (f.get('desc') || '').trim()
      };
      if(coverData) record.coverData = coverData;
      if(editId){
        const idx = state.posts.findIndex(b=>b.id===editId);
        if(idx>=0) state.posts[idx] = { ...state.posts[idx], ...record };
      }else state.posts.push(record);
    }else if(state.view === 'pages'){
      record = {
        id: editId || nanoid(),
        title: (f.get('title') || '').trim(),
        desc: (f.get('desc') || '').trim()
      };
      if(coverData) record.coverData = coverData;
      if(editId){
        const idx = state.pages.findIndex(b=>b.id===editId);
        if(idx>=0) state.pages[idx] = { ...state.pages[idx], ...record };
      }else state.pages.push(record);
    }

    // persist combined store
    writeStore({ books: state.books, posts: state.posts, pages: state.pages });
    els.modal.close();
    render();
  });
});

/* initial render */
render();

// add recommended sample data and renderer
state.recommended = [
  { id: nanoid(), name: 'Библиотека №1 — Центр чтения', age: '6–10 лет', category: 'Детская', thumb: 'logo.png', info: 'Уютное пространство с игровыми зонами.' },
  { id: nanoid(), name: 'Школьная библиотека им. Лермонтова', age: '12–18 лет', category: 'Подростки', thumb: 'logo.png', info: 'Большой фонд учебной литературы.' },
  { id: nanoid(), name: 'Городская детская библиотека', age: '3–7 лет', category: 'Раннее развитие', thumb: 'logo.png', info: 'Сказочные чтения и мастер-классы.' }
];

function renderRecommended(){
  const cont = document.getElementById('recommendedStrip');
  if(!cont) return;
  cont.innerHTML = '';
  state.recommended.forEach(r=>{
    const el = document.createElement('article');
    el.className = 'reco-card';
    el.innerHTML = `
      <div class="reco-head">
        <img class="reco-thumb" src="${r.thumb}" alt="Лого ${r.name}" />
        <div>
          <div class="reco-name">${r.name}</div>
          <div class="reco-meta"><span>${r.age}</span><span class="reco-tag">${r.category}</span></div>
        </div>
      </div>
      <div style="font-size:13px;color:var(--muted)">${r.info}</div>
      <div style="margin-top:auto;display:flex;gap:8px;justify-content:flex-end">
        <button class="btn small">Подробнее</button>
      </div>
    `;
    cont.appendChild(el);
  });
}

// call renderer after initial render
render();
renderRecommended();

// automatic scroll for recommended strip (looping, pause on hover)
(function(){
  const strip = document.getElementById('recommendedStrip');
  if(!strip) return;
  let interval = null;
  const getCount = ()=> strip.querySelectorAll('.reco-card').length || 0;
  const step = () => {
    const count = getCount();
    if(count === 0) return;
    const viewW = strip.clientWidth;
    // current index (round to nearest)
    const currentIndex = Math.round(strip.scrollLeft / viewW);
    const nextIndex = (currentIndex + 1) % count;
    strip.scrollTo({ left: nextIndex * viewW, behavior: 'smooth' });
  };
  const start = ()=>{ if(interval) clearInterval(interval); interval = setInterval(step, 3500); };
  const stop = ()=>{ if(interval) clearInterval(interval); interval = null; };
  strip.addEventListener('mouseenter', stop);
  strip.addEventListener('focusin', stop);
  strip.addEventListener('mouseleave', start);
  // ensure snapping aligns on resize
  window.addEventListener('resize', ()=> {
    // snap to nearest card after resize
    const viewW = strip.clientWidth;
    const idx = Math.round(strip.scrollLeft / viewW);
    strip.scrollTo({ left: idx * viewW, behavior: 'instant' });
  });
  start();
})();

// add reader modal controls
const readerModal = document.getElementById('readerModal');
const readerFrame = document.getElementById('readerFrame');
const readerClose = document.getElementById('readerClose');
const readerTitle = document.querySelector('.reader-title');
const readerDownload = document.getElementById('readerDownload');

function openReader(id){
  const item = state.books.find(b=>b.id===id);
  if(!item || !item.pdfData){ alert('PDF не найден.'); return; }
  readerFrame.src = item.pdfData;
  readerTitle.textContent = item.title || 'Чтение';
  readerDownload.href = item.pdfData;
  readerDownload.download = (item.title || 'book') + '.pdf';
  readerModal.showModal();
}
function closeReader(){
  readerFrame.src = '';
  readerModal.close();
}
readerClose.addEventListener('click', closeReader);
readerModal.addEventListener('cancel', ()=>{ readerFrame.src = ''; });