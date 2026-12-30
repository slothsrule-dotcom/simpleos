
(() => {
  const $ = id => document.getElementById(id);
  const so = window.so;

  if (!so) {
    console.error('SimpleBrowse: SimpleOS bridge is unavailable.');
    return;
  }

  const strip = $('tabstrip');
  const address = $('address');
  const marksBar = $('marks');

  if (!strip || !address || !marksBar) {
    console.error('SimpleBrowse: Required browser elements are missing.');
    return;
  }

  let tabState = { tabs: [], active: null };
  let marks = [];

  // Load saved bookmarks.
  try {
    const saved = JSON.parse(localStorage.getItem('marks') || '[]');
    if (Array.isArray(saved)) {
      marks = saved.filter(
        item => typeof item === 'string' && /^https?:\/\//i.test(item)
      ).slice(-15);
    }
  } catch {
    marks = [];
  }

  function renderTabs(state) {
    console.log('SimpleBrowse received tabs:', state);
    tabState = state;
    strip.replaceChildren();

    for (const tab of state.tabs || []) {
      const element = document.createElement('div');
      element.className =
        'tab' + (state.active === tab.id ? ' active' : '');

      const select = document.createElement('button');
      select.className = 'tab-select';
      select.type = 'button';
      select.textContent = (tab.title || 'New tab').slice(0, 24);
      select.title = tab.title || 'New tab';
      select.setAttribute('aria-label', 'Switch to ' + (tab.title || 'New tab'));

      select.onclick = () => so.switchTab(tab.id);

      const close = document.createElement('button');
      close.className = 'tab-close';
      close.type = 'button';
      close.textContent = '×';
      close.title = 'Close tab';
      close.setAttribute('aria-label', 'Close tab');

      close.onclick = event => {
        event.stopPropagation();
        so.closeTab(tab.id);
      };

      element.append(select, close);
      strip.append(element);
    }

    const activeTab = (state.tabs || []).find(
      tab => tab.id === state.active
    );

    if (activeTab && document.activeElement !== address) {
      address.value = activeTab.url.includes('start.html')
  ? ''
  : activeTab.url || '';
    }

    if (!activeTab && document.activeElement !== address) {
      address.value = '';
    }
  }

  function renderBookmarks() {
    marksBar.replaceChildren();

    for (const url of marks) {
      const button = document.createElement('button');
      button.type = 'button';

      let label = url;
      try {
        label = new URL(url).hostname.replace(/^www\./, '');
      } catch {}

      button.textContent = '☆ ' + label;
      button.title = url;
      button.onclick = () => so.newTab(url);

      marksBar.append(button);
    }
  }

  function addBookmark() {
    const activeTab = (tabState.tabs || []).find(
      tab => tab.id === tabState.active
    );

    if (!activeTab || !/^https?:\/\//i.test(activeTab.url || '')) {
      return;
    }

    if (marks.includes(activeTab.url)) {
      return;
    }

    marks.push(activeTab.url);
    marks = marks.slice(-15);

    localStorage.setItem('marks', JSON.stringify(marks));
    renderBookmarks();
  }

  // Receive tab updates from Electron.
  so.onTabs(renderTabs);

  const securityScreen = $('browser-security');
const securityAddress = $('security-address');

so.onSecurityWarning(details => {
  securityAddress.textContent = details.address;
  securityScreen.hidden = false;
});

$('security-return').onclick = async () => {
  await so.nav('security:return');
};

so.onSecurityClear(() => {
  securityScreen.hidden = true;
});

  // Browser controls.
  $('newtab').onclick = () => {
  so.newTab();
  };

  $('back').onclick = () => so.nav('back');
  $('forward').onclick = () => so.nav('forward');
  $('refresh').onclick = () => so.nav('refresh');

async function navigate() {
  const value = address.value.trim();

  if (!value) return;

  await so.nav('go', value);
}

  $('go').onclick = navigate;

  address.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      navigate();
      address.blur();
    }
  });

  $('save').onclick = addBookmark;

  renderBookmarks();
})();
