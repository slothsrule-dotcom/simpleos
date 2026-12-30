
(() => {
  const $ = id => document.getElementById(id);

  const now = new Date();
  const hour = now.getHours();

  $('greeting').textContent =
    hour < 12 ? 'Good morning.' :
    hour < 18 ? 'Good afternoon.' :
    'Good evening.';

  $('day').textContent = now.toLocaleDateString([], {
    weekday: 'long'
  });

  $('date').textContent = now.toLocaleDateString([], {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });

  $('search-form').addEventListener('submit', event => {
    event.preventDefault();

    const query = $('search').value.trim();

    if (!query) return;

    const looksLikeAddress =
      /^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(query);

    if (looksLikeAddress) {
      window.location.href = 'https://' + query;
    } else {
window.location.href =
  'https://www.google.com/search?q=' + encodeURIComponent(query);
    }
  });
})();
