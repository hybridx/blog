const root = document.documentElement;
document.querySelector('#theme').onclick = () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.theme = root.dataset.theme; } catch {}
};

const search = document.querySelector('#search');
if (search) {
  const cards = [...document.querySelectorAll('.entry')];
  const filters = document.querySelectorAll('[data-filter]');
  let topic = '';
  function filter() {
    const query = search.value.trim().toLowerCase();
    for (const card of cards) {
      card.hidden = (topic && card.dataset.topic !== topic) || !card.textContent.toLowerCase().includes(query);
    }
    document.querySelector('#empty').hidden = cards.some(card => !card.hidden);
  }
  search.oninput = filter;
  filters.forEach(button => button.onclick = () => {
    topic = button.dataset.filter;
    filters.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    filter();
  });
  document.addEventListener('keydown', event => {
    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !event.target.matches('input, textarea')) {
      event.preventDefault();
      search.focus();
    }
  });
}

const gate = document.querySelector('#gate');
const password = document.querySelector('#pw');
const message = document.querySelector('#message');
document.querySelector('#dot').onclick = () => gate.showModal();
document.querySelector('#cancel').onclick = () => gate.close();
gate.onclose = () => { password.value = ''; message.textContent = ''; };
document.querySelector('#unlock').onsubmit = async event => {
  event.preventDefault();
  try {
    const response = await fetch('/api/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: password.value }),
    });
    if (response.ok) location.assign('/sinners');
    else message.textContent = response.status === 429 ? 'Try again in 15 minutes.' : 'Access denied.';
  } catch { message.textContent = 'Connection unavailable.'; }
};
