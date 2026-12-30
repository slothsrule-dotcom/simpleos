(() => {
  const $ = id => document.getElementById(id);
  const so = window.so;

  let current = null;
  let trail = [];
  let picked = [];
  let dest = null;

  function tick() {
    const d = new Date();
    $('clock').textContent = d.toLocaleDateString([], {
      weekday: 'long',
      month: 'long',
      day: 'numeric'
    });
    $('time').textContent = d.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit'
    });
  }

  tick();
  setInterval(tick, 30000);

  function home() {
    so.hide();
    $('browser').hidden = true;
    $('panel').hidden = true;
    $('home').hidden = false;
  }

  function panel(title, html) {
    so.hide();
    $('browser').hidden = true;
    $('home').hidden = true;
    $('panel').hidden = false;
    $('title').textContent = title;
    $('content').innerHTML = html;
  }

  function status(s) {
    if ($('status')) $('status').textContent = s;
  }

  async function attempt(f) {
    try {
      return await f();
    } catch (e) {
      status('Problem: ' + e.message);
    }
  }

  $('panel-home').onclick = home;
  $('browser-home').onclick = home;
  $('start').onclick = home;

  document.querySelectorAll('[data-page]').forEach(b => {
    b.onclick = () => show(b.dataset.page);
  });

  async function show(p) {
if (p === 'browser' || p === 'email') {
  $('home').hidden = true;
  $('panel').hidden = true;
  $('browser').hidden = false;

  await attempt(() =>
    p === 'email'
      ? so.newTab('https://mail.yahoo.com')
      : so.newTab()
  );

  return;
}

    if (p === 'files' || p === 'photos') {
      panel(
        p === 'files' ? 'SimpleOS Files' : 'My Photos',
        '<div class="row" id="places"></div><div class="row"><button id="up">↑ Up</button><button id="backfolder">← Back</button><strong id="folder"></strong></div><div class="files" id="entries"></div><p id="status"></p>'
      );

      const places = await so.places();

      if (p === 'files') {
        const rec = document.createElement('section');
        rec.innerHTML =
          '<h3>Recommended for you</h3><p>Recently changed photos and documents</p><div class="recommended" id="recent"></div>';
        $('content').insertBefore(rec, $('content').firstChild);

        await attempt(async () => {
          const list = await so.recommended();
          for (const item of list) {
            const b = document.createElement('button');
            b.className = 'recentitem';

            const im = document.createElement('div');
            im.className = 'preview';

            if (item.image) {
              const data = await so.preview(item.path);
              if (data) {
                const img = document.createElement('img');
                img.src = data;
                img.alt = '';
                im.append(img);
              } else {
                im.textContent = '🖼️';
              }
            } else {
              im.textContent = '📄';
            }

            const t = document.createElement('span');
            t.textContent = item.name;
            b.append(im, t);
            b.onclick = () => so.open(item.path);
            $('recent').append(b);
          }
          if (!list.length) $('recent').textContent = 'Your recent files will appear here.';
        });
      }

      for (const [name, dir] of Object.entries(places)) {
        const b = document.createElement('button');
        b.textContent = name;
        b.onclick = () => load(dir);
        $('places').append(b);
      }

      $('up').onclick = () => {
        if (current) {
          const i = current.lastIndexOf('\\');
          if (i > 2) load(current.slice(0, i));
        }
      };

      $('backfolder').onclick = () => {
        if (trail.length) load(trail.pop(), false);
      };

      if (p === 'photos') {
        await load(places.Pictures);
      } else {
        current = null;
        $('folder').textContent = 'Choose a location above';
        $('entries').replaceChildren();
        $('up').hidden = true;
        $('backfolder').hidden = true;
      }
      return;
    }

    if (p === 'import') {
      panel(
        'Import Photos',
        '<p>Choose just the photos you want from the SD card. Your originals will not be deleted.</p><div class="row"><button id="pick">Select Pictures</button><button id="dest">Choose Save Folder</button><button id="copy">Copy Selected Photos</button></div><p id="selection">No photos selected</p><p id="where"></p><p id="status"></p>'
      );

      picked = [];
      dest = null;

      $('pick').onclick = () =>
        attempt(async () => {
          picked = await so.pick();
          $('selection').textContent = picked.length + ' photos selected';
        });

      $('dest').onclick = () =>
        attempt(async () => {
          dest = await so.destination();
          $('where').textContent = dest || '';
        });

      $('copy').onclick = () =>
        attempt(async () => {
          if (!picked.length || !dest) {
            status('Select pictures and a destination first.');
            return;
          }
          if (!confirm('Copy selected photos?')) return;
          status('Copying...');
          const r = await so.copy(picked, dest);
          status('Copied ' + r.copied + ' photos; skipped ' + r.skipped + '.');
        });
      return;
    }

    if (p === 'settings') {
      panel(
        'Personalize SimpleOS',
        '<div class="settingscard"><h3>🎨 Appearance</h3><p>Choose how your computer looks.</p><div class="row"><label>Theme <select id="theme"><option value="blue">Ocean blue</option><option value="mint">Soft mint</option><option value="sunset">Warm sunset</option></select></label><button id="wallpick">Choose Custom Wallpaper</button><button id="wallreset">Reset Wallpaper</button></div><label><input type="checkbox" id="large"> Larger text</label></div><div class="settingscard"><h3>🚀 Startup</h3><p>Open SimpleOS automatically after signing in.</p><label><input type="checkbox" id="startup"> Launch at Windows sign-in (installed version)</label></div><div class="settingscard"><h3>🔄 Updates & Maintenance</h3><p>Check for improvements or return to Windows.</p><div class="row"><button id="updates">Check for Updates</button><button id="quit">Exit SimpleOS</button></div><p id="status"></p></div>'
      );

      $('theme').value = localStorage.theme || 'blue';
      $('theme').onchange = e => {
        localStorage.theme = e.target.value;
        theme();
      };

      $('large').checked = localStorage.large === 'yes';
      $('large').onchange = e => {
        localStorage.large = e.target.checked ? 'yes' : 'no';
        theme();
      };

      $('wallpick').onclick = () =>
        attempt(async () => {
          const w = await so.wall();
          if (w) {
            localStorage.wallpaper = w;
            theme();
          }
        });

      $('wallreset').onclick = () => {
        localStorage.removeItem('wallpaper');
        theme();
      };

      $('startup').checked = await so.startup();
      $('startup').onchange = () =>
        attempt(async () =>
          status((await so.setStartup($('startup').checked)) ? 'Startup enabled' : 'Startup disabled')
        );

      $('updates').onclick = () =>
        attempt(async () => status('Version: ' + (await so.updates())));

      $('quit').onclick = () => so.quit();
    }
  }

  async function load(path, push = true) {
    await attempt(async () => {
      const data = await so.list(path);
      if (push && current && current !== data.folder) trail.push(current);
      current = data.folder;
      $('folder').textContent = current;
      $('entries').replaceChildren();

      const filtered = data.items.filter(
        x =>
          !x.name.startsWith('.') &&
          !['AppData', 'NTUSER.DAT', 'ntuser.dat.LOG1', 'ntuser.dat.LOG2'].includes(x.name)
      );

      for (const item of filtered) {
        const b = document.createElement('button');
        const icon = document.createElement('span');
        const label = document.createElement('span');

        icon.textContent = item.dir
          ? '📁'
          : /\.(jpg|jpeg|png|webp|gif|bmp)$/i.test(item.name)
            ? '🖼️'
            : '📄';
        label.textContent = item.name;
        b.append(icon, label);

        b.onclick = () => status('Double-click to open ' + item.name);
        b.ondblclick = () =>
          item.dir ? load(current + '\\' + item.name) : so.open(current + '\\' + item.name);

        $('entries').append(b);

        if (!item.dir && /\.(jpg|jpeg|png|webp|gif|bmp)$/i.test(item.name)) {
          so.preview(current + '\\' + item.name)
            .then(data => {
              if (data) {
                icon.textContent = '';
                const img = document.createElement('img');
                img.className = 'filethumb';
                img.src = data;
                img.alt = '';
                icon.append(img);
              }
            })
            .catch(() => {});
        }
      }
    });
  }

  function theme() {
    document.body.className = '';
    if (localStorage.theme && localStorage.theme !== 'blue') {
      document.body.classList.add(localStorage.theme);
    }
    if (localStorage.large === 'yes') {
      document.body.classList.add('large');
    }
    if (localStorage.wallpaper) {
      document.body.classList.add('custom');
      document.body.style.setProperty('--wall', 'url("' + localStorage.wallpaper + '")');
    }
  }

  theme();

  const wifiPanel = $('wifiPanel');
  const wifiStatus = $('wifiStatus');
  const wifiNetworks = $('wifiNetworks');
  const wifiRefresh = $('wifiRefresh');
  const wifiToggle = $('wifiToggle');
  let wifiBusy = false;
  const wifiDisconnect = document.createElement('button');
wifiDisconnect.className = 'wifi-connect';
wifiDisconnect.textContent = 'Disconnect';
wifiDisconnect.hidden = true;
wifiStatus.insertAdjacentElement('afterend', wifiDisconnect);

wifiDisconnect.onclick = async () => {
  wifiDisconnect.disabled = true;
  wifiDisconnect.textContent = 'Disconnecting...';

  try {
    const result = await so.disconnectWifi();

    if (!result.ok) {
      throw new Error(result.error || 'Could not disconnect.');
    }

    await updateWifi();
  } catch (error) {
    alert('Could not disconnect: ' + error.message);
  } finally {
    wifiDisconnect.disabled = false;
    wifiDisconnect.textContent = 'Disconnect';
  }
};

  async function updateWifi() {
    if (wifiBusy) return;
    wifiBusy = true;
    wifiRefresh.disabled = true;
    wifiRefresh.textContent = 'Scanning...';
    wifiNetworks.replaceChildren();
    const loading = document.createElement('p');
    loading.className = 'wifi-message';
    loading.textContent = 'Looking for nearby networks...';
    wifiNetworks.append(loading);

    try {
      const status = await so.getWifiStatus();
      updateTaskbarWifi(status);
      wifiStatus.textContent = status.connected
        ? `Connected to ${status.network || 'Wi-Fi'}`
        : 'Not connected';

    wifiDisconnect.hidden = !status.connected;

      const networks = await so.scanWifi();
      wifiNetworks.replaceChildren();

      if (!networks.length) {
        const empty = document.createElement('p');
        empty.className = 'wifi-message';
        empty.textContent = 'No networks found. Check that Wi-Fi is turned on.';
        wifiNetworks.append(empty);
        return;
      }

      networks.forEach(network => {
        const item = document.createElement('div');
        item.className = 'wifi-network';
        const info = document.createElement('div');
        info.className = 'wifi-network-info';
        const name = document.createElement('strong');
        name.textContent = network;
        const detail = document.createElement('span');
        detail.textContent = status.connected && status.network === network
          ? 'Currently connected' : 'Wi-Fi network';
        info.append(name, detail);

        const connect = document.createElement('button');
        connect.className = 'wifi-connect';
        connect.textContent = status.connected && status.network === network
          ? 'Connected' : 'Connect';
        connect.disabled = status.connected && status.network === network;
        connect.onclick = async () => {
          const password = await new Promise(resolve => {
  const overlay = document.createElement('div');
  overlay.className = 'wifi-password-overlay';

  overlay.innerHTML = `
    <div class="wifi-password-dialog">
      <h2>Connect to Wi-Fi</h2>
      <p>Enter the password for this network.</p>
      <input type="password" id="wifiPasswordInput"
        placeholder="Wi-Fi password" autocomplete="off">
      <div class="wifi-password-actions">
        <button id="wifiCancel">Cancel</button>
        <button id="wifiConfirm">Connect</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const input = overlay.querySelector('#wifiPasswordInput');

  overlay.querySelector('#wifiCancel').onclick = () => {
    overlay.remove();
    resolve(null);
  };

  overlay.querySelector('#wifiConfirm').onclick = () => {
    const value = input.value;
    overlay.remove();
    resolve(value);
  };

  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      overlay.querySelector('#wifiConfirm').click();
    }

    if (event.key === 'Escape') {
      overlay.querySelector('#wifiCancel').click();
    }
  });

  input.focus();
});
          if (password === null) return;
          connect.disabled = true;
          connect.textContent = 'Connecting...';
          try {
            const result = await so.connectWifi(network, password);
            if (!result.ok) throw new Error(result.error || 'Could not connect.');
            wifiStatus.textContent = `Connected to ${network}`;
            await updateWifi();
          } catch (e) {
            alert('Could not connect: ' + e.message);
            connect.disabled = false;
            connect.textContent = 'Connect';
          }
        };
        item.append(info, connect);
        wifiNetworks.append(item);
      });
    } catch (e) {
      wifiStatus.textContent = 'Could not check Wi-Fi';
      wifiNetworks.replaceChildren();
      const error = document.createElement('p');
      error.className = 'wifi-message';
      error.textContent = e.message || 'Something went wrong.';
      wifiNetworks.append(error);
    } finally {
      wifiBusy = false;
      wifiRefresh.disabled = false;
      wifiRefresh.textContent = 'Scan again';
    }
  }

wifiToggle.onclick = async () => {
  wifiPanel.hidden = !wifiPanel.hidden;

  if (!wifiPanel.hidden) {
    await updateWifi();
  }
};

function updateTaskbarWifi(status) {
    const button = $('wifiToggle');
    const icon = $('wifiIcon');
    const label = $('wifiLabel');
    if (!button || !icon || !label) return;

    if (status.connected) {
      icon.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 8.8a15 15 0 0 1 19 0"/><path d="M5.8 12.1a10 10 0 0 1 12.4 0"/><path d="M9.1 15.5a5 5 0 0 1 5.8 0"/><circle cx="12" cy="19" r="1" fill="currentColor" stroke="none"/></svg>';
      label.textContent = 'Connected';
      button.title = `Connected to ${status.network || 'Wi-Fi'}`;
      button.classList.add('is-connected');
    } else {
      icon.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M8.4 8.4a15 15 0 0 1 13.1.4"/><path d="M5.2 12.5a10 10 0 0 1 4.2-2.2"/><path d="M14.6 14.6a5 5 0 0 1 2.2-.2"/><path d="M12 19h.01"/></svg>';
      label.textContent = 'No Wi-Fi';
      button.title = 'Not connected to Wi-Fi';
      button.classList.remove('is-connected');
    }
    button.setAttribute('aria-label', button.title);
  }

  async function refreshTaskbarWifi() {
    try {
      const status = await so.getWifiStatus();
      updateTaskbarWifi(status);
      if (!wifiPanel.hidden) {
        wifiStatus.textContent = status.connected
          ? `Connected to ${status.network || 'Wi-Fi'}`
          : 'Not connected';
        wifiDisconnect.hidden = !status.connected;
      }
    } catch (error) {
      console.error('Wi-Fi status update failed:', error);
    }
  }

  refreshTaskbarWifi();
  setInterval(refreshTaskbarWifi, 10000);
    $('wifiClose').onclick = () => { wifiPanel.hidden = true; };
  wifiRefresh.onclick = updateWifi;

  function drawMarks() {
    $('marks').replaceChildren();
    for (const u of marks) {
      const b = document.createElement('button');
      b.textContent = '☆ ' + u.replace(/^https?:\/\//, '').slice(0, 23);
      b.onclick = () => so.newTab(u);
      $('marks').append(b);
    }
  }

  drawMarks();

  so.onUpdate(() => {
    if (confirm('An update downloaded. Restart to install?')) so.install();
  });
})();