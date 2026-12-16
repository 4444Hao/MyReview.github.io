'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const root = document.documentElement;
  const themeKey = 'myreview.theme.v1';
  const themes = ['auto', 'light', 'dark'];
  const themeLabels = {auto:'自动', light:'浅色', dark:'深色'};
  let theme = 'auto';
  try { const saved = localStorage.getItem(themeKey); if (themes.includes(saved)) theme = saved; } catch (_) {}
  function applyTheme() {
    if (theme === 'auto') delete root.dataset.theme;
    else root.dataset.theme = theme;
    $('theme').textContent = `主题 · ${themeLabels[theme]}`;
    $('theme').setAttribute('aria-label', `当前主题：${themeLabels[theme]}，点击切换`);
  }
  applyTheme();
  $('theme').addEventListener('click', () => {
    theme = themes[(themes.indexOf(theme) + 1) % themes.length];
    applyTheme();
    try { localStorage.setItem(themeKey, theme); } catch (_) {}
  });
  const normalize = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase().trim();
  function validate(data) {
    if (!Array.isArray(data)) throw new Error('课程注册表必须是数组');
    const ids = new Set();
    return data.map((course, i) => {
      const required = ['id','title','description','category','semester','version','path'];
      if (!course || !required.every(k => typeof course[k] === 'string' && course[k].trim())) throw new Error(`第 ${i+1} 条课程记录不完整`);
      if (ids.has(course.id)) throw new Error(`重复课程 ID: ${course.id}`);
      ids.add(course.id);
      // 仅接受本站目录内的相对 HTML 路径，避免外部链接或危险协议。
      const url = new URL(course.path, document.baseURI);
      const base = new URL('./', document.baseURI);
      if (!course.path.startsWith('./') || course.path.includes('\\') || url.protocol !== base.protocol || url.origin !== base.origin || !url.pathname.startsWith(base.pathname) || !/\.html$/i.test(url.pathname) || url.search || url.hash) throw new Error(`无效课程路径: ${course.path}`);
      return {...course, number: String(i+1).padStart(2,'0')};
    });
  }
  function make(tag, className, content) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (content !== undefined) el.textContent = content;
    return el;
  }
  function card(c) {
    const article = make('article','card');
    article.dataset.category = c.category;
    const top = make('div','card-top');
    top.append(make('span','card-number',c.number),make('span','badge',c.category));
    const content = make('div','card-content');
    content.append(make('h3','',c.title),make('p','',c.description));
    const meta = make('div','card-meta');
    meta.append(make('span','',c.semester),make('span','',c.version));
    const link = make('a','card-link','开始复习');
    link.href = c.path;
    link.setAttribute('aria-label',`开始复习：${c.title}`);
    const arrow = make('span','','↗'); arrow.setAttribute('aria-hidden','true'); link.append(arrow);
    article.append(top,content,meta,link);
    return article;
  }
  let courses = [];
  function render() {
    const terms = normalize($('search').value).split(/\s+/).filter(Boolean);
    const category = $('category').value;
    const semester = $('semester').value;
    const filtered = courses.filter(c => {
      const text = normalize([c.id,c.title,c.description,c.category,c.semester,c.version].join(' '));
      return (!category || c.category === category) && (!semester || c.semester === semester) && terms.every(t => text.includes(t));
    });
    $('course-grid').replaceChildren(...filtered.map(card));
    $('result-count').textContent = filtered.length === courses.length ? `共 ${courses.length} 门课程` : `显示 ${filtered.length} / ${courses.length} 门课程`;
    $('empty').hidden = filtered.length !== 0;
  }
  function populate(id, values) {
    const select = $(id);
    for (const value of new Set(values)) select.add(new Option(value,value));
  }
  function start(data) {
    courses = validate(data);
    $('total').textContent = String(courses.length).padStart(2,'0');
    const semesters = [...new Set(courses.map(c => c.semester))];
    $('term-summary').textContent = semesters.length === 1 ? semesters[0] : semesters.length ? `${semesters.length} 个学期` : '暂无课程';
    populate('category',courses.map(c => c.category));
    populate('semester',semesters);
    $('search').addEventListener('input',render);
    $('category').addEventListener('change',render);
    $('semester').addEventListener('change',render);
    $('reset').addEventListener('click',() => { $('search').value = ''; $('category').value = ''; $('semester').value = ''; render(); $('search').focus(); });
    $('toolbar').hidden = false;
    render();
  }
  function fallback(message) {
    $('notice').textContent = message;
    $('notice').hidden = false;
    start(JSON.parse($('fallback-courses').textContent));
  }
  async function init() {
    if (location.protocol === 'file:') {
      fallback('本地预览：当前显示初始课程快照。通过 HTTP 访问时会自动读取最新课程注册表。');
      return;
    }
    try {
      const response = await fetch('./courses.json', {cache:'no-cache'});
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      start(await response.json());
    } catch (error) {
      console.warn('MyReview: 无法读取课程注册表',error);
      fallback('课程注册表暂时无法读取，已显示初始课程入口。请检查 courses.json 或刷新页面。');
    }
  }
  init();
})();
