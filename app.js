const STORAGE_KEY = 'atlas-portable-library-state-v1';
const SUPPORTED_TYPES = ['image/', 'video/'];

const DEMO_LIBRARY = [
  { name: 'Roadtrip-Sunrise.jpg', folder: 'Drive/DCIM/Trips', type: 'image/jpeg', date: '2026-03-23T07:42:00', color: '#d6724f' },
  { name: 'Grandma-Birthday.png', folder: 'Drive/Family/2025', type: 'image/png', date: '2026-03-22T18:12:00', color: '#4f6f64' },
  { name: 'Workshop-Board.jpeg', folder: 'Drive/Work/References', type: 'image/jpeg', date: '2026-03-22T09:15:00', color: '#7b5f98' },
  { name: 'Beach-Walk.mp4', folder: 'Drive/DCIM/Trips', type: 'video/mp4', date: '2026-03-20T16:03:00', color: '#315c75' }
];

class AtlasPortableApp {
  constructor() {
    this.state = {
      items: [],
      organizer: this.loadOrganizerState(),
      activeFilter: 'all',
      activeType: 'all',
      query: '',
      selectedId: null
    };

    this.elements = {
      folderInput: document.getElementById('folder-input'),
      seedDemo: document.getElementById('seed-demo'),
      exportState: document.getElementById('export-state'),
      clearLibrary: document.getElementById('clear-library'),
      searchInput: document.getElementById('search-input'),
      timeline: document.getElementById('timeline'),
      emptyState: document.getElementById('empty-state'),
      viewTitle: document.getElementById('view-title'),
      navLinks: [...document.querySelectorAll('.nav-link')],
      typeChips: [...document.querySelectorAll('.chip')],
      statItems: document.getElementById('stat-items'),
      statFolders: document.getElementById('stat-folders'),
      statFavorites: document.getElementById('stat-favorites'),
      statTagged: document.getElementById('stat-tagged'),
      inspectorEmpty: document.getElementById('inspector-empty'),
      inspectorPanel: document.getElementById('inspector-panel'),
      previewFrame: document.getElementById('preview-frame'),
      detailTitle: document.getElementById('detail-title'),
      detailMeta: document.getElementById('detail-meta'),
      detailPath: document.getElementById('detail-path'),
      tagInput: document.getElementById('tag-input'),
      tagList: document.getElementById('tag-list'),
      favoriteToggle: document.getElementById('favorite-toggle'),
      openFile: document.getElementById('open-file'),
      saveTags: document.getElementById('save-tags'),
      groupTemplate: document.getElementById('group-template'),
      cardTemplate: document.getElementById('card-template')
    };

    this.bindEvents();
    this.render();
  }

  bindEvents() {
    this.elements.folderInput.addEventListener('change', (event) => {
      this.loadFiles(event.target.files);
      event.target.value = '';
    });

    this.elements.seedDemo.addEventListener('click', () => this.loadDemoLibrary());
    this.elements.exportState.addEventListener('click', () => this.exportOrganizerData());
    this.elements.clearLibrary.addEventListener('click', () => this.clearSession());

    this.elements.searchInput.addEventListener('input', (event) => {
      this.state.query = event.target.value.trim().toLowerCase();
      this.render();
    });

    this.elements.navLinks.forEach((button) => {
      button.addEventListener('click', () => {
        this.state.activeFilter = button.dataset.filter;
        this.render();
      });
    });

    this.elements.typeChips.forEach((button) => {
      button.addEventListener('click', () => {
        this.state.activeType = button.dataset.type;
        this.render();
      });
    });

    this.elements.favoriteToggle.addEventListener('click', () => this.toggleFavorite());
    this.elements.saveTags.addEventListener('click', () => this.saveTags());
    this.elements.openFile.addEventListener('click', () => this.openSelectedItem());
  }

  loadOrganizerState() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch (error) {
      return {};
    }
  }

  persistOrganizerState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state.organizer));
  }

  loadFiles(fileList) {
    const files = [...fileList].filter((file) =>
      SUPPORTED_TYPES.some((prefix) => file.type.startsWith(prefix))
    );

    this.revokeObjectUrls();

    this.state.items = files.map((file, index) => {
      const key = this.fileKey(file, index);
      const organizerEntry = this.state.organizer[key] || { favorite: false, tags: [] };
      return {
        id: key,
        file,
        name: file.name,
        folder: this.extractFolder(file),
        type: file.type.startsWith('video/') ? 'video' : 'image',
        date: new Date(file.lastModified || Date.now()),
        url: URL.createObjectURL(file),
        favorite: organizerEntry.favorite,
        tags: organizerEntry.tags
      };
    });

    this.state.selectedId = this.state.items[0]?.id || null;
    this.render();
  }

  loadDemoLibrary() {
    this.revokeObjectUrls();

    this.state.items = DEMO_LIBRARY.map((item, index) => {
      const key = `demo-${index}-${item.name}`;
      const organizerEntry = this.state.organizer[key] || { favorite: false, tags: [] };
      return {
        id: key,
        file: null,
        name: item.name,
        folder: item.folder,
        type: item.type.startsWith('video/') ? 'video' : 'image',
        date: new Date(item.date),
        url: this.createDemoDataUrl(item),
        favorite: organizerEntry.favorite,
        tags: organizerEntry.tags
      };
    });

    this.state.selectedId = this.state.items[0]?.id || null;
    this.render();
  }

  createDemoDataUrl(item) {
    const label = item.type.startsWith('video/') ? 'VIDEO' : 'PHOTO';
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="900" height="900" viewBox="0 0 900 900">
        <defs>
          <linearGradient id="g" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0%" stop-color="${item.color}" />
            <stop offset="100%" stop-color="#f3d2b0" />
          </linearGradient>
        </defs>
        <rect width="900" height="900" fill="url(#g)" rx="42" />
        <circle cx="690" cy="180" r="88" fill="rgba(255,255,255,0.28)" />
        <text x="84" y="700" fill="#fff7f0" font-family="Segoe UI, sans-serif" font-size="72" font-weight="700">${item.name}</text>
        <text x="84" y="790" fill="#fff7f0" font-family="Segoe UI, sans-serif" font-size="34">${label}  ${item.folder}</text>
      </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  fileKey(file, index) {
    return [file.webkitRelativePath || file.name, file.lastModified, file.size, index].join('::');
  }

  extractFolder(file) {
    const fullPath = file.webkitRelativePath || file.name;
    const parts = fullPath.split('/');
    parts.pop();
    return parts.join('/') || 'Root Folder';
  }

  getVisibleItems() {
    const query = this.state.query;

    return this.state.items.filter((item) => {
      if (this.state.activeType !== 'all' && item.type !== this.state.activeType) {
        return false;
      }

      if (this.state.activeFilter === 'favorites' && !item.favorite) {
        return false;
      }

      if (this.state.activeFilter === 'untagged' && item.tags.length > 0) {
        return false;
      }

      if (this.state.activeFilter === 'recent') {
        const ageMs = Date.now() - item.date.getTime();
        if (ageMs > 1000 * 60 * 60 * 24 * 30) {
          return false;
        }
      }

      if (!query) {
        return true;
      }

      const haystack = [item.name, item.folder, item.tags.join(' ')].join(' ').toLowerCase();
      return haystack.includes(query);
    }).sort((a, b) => b.date - a.date);
  }

  groupItems(items) {
    return items.reduce((groups, item) => {
      const key = item.date.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(item);
      return groups;
    }, {});
  }

  render() {
    this.syncControls();
    this.renderStats();

    const visibleItems = this.getVisibleItems();
    const groups = this.groupItems(visibleItems);
    this.elements.timeline.innerHTML = '';
    this.elements.emptyState.style.display = visibleItems.length ? 'none' : 'block';

    Object.entries(groups).forEach(([label, items]) => {
      const groupNode = this.elements.groupTemplate.content.firstElementChild.cloneNode(true);
      groupNode.querySelector('.group-title').textContent = label;
      groupNode.querySelector('.group-count').textContent = `${items.length} item${items.length === 1 ? '' : 's'}`;
      const grid = groupNode.querySelector('.media-grid');

      items.forEach((item) => {
        const card = this.renderCard(item);
        grid.appendChild(card);
      });

      this.elements.timeline.appendChild(groupNode);
    });

    if (!visibleItems.find((item) => item.id === this.state.selectedId)) {
      this.state.selectedId = visibleItems[0]?.id || null;
    }

    this.renderInspector();
  }

  syncControls() {
    this.elements.navLinks.forEach((button) => {
      button.classList.toggle('active', button.dataset.filter === this.state.activeFilter);
    });

    this.elements.typeChips.forEach((button) => {
      button.classList.toggle('active', button.dataset.type === this.state.activeType);
    });

    const activeTitle = this.elements.navLinks.find((button) => button.dataset.filter === this.state.activeFilter)?.textContent;
    this.elements.viewTitle.textContent = activeTitle || 'All Memories';
  }

  renderStats() {
    const items = this.state.items;
    const folders = new Set(items.map((item) => item.folder));
    const favorites = items.filter((item) => item.favorite).length;
    const tagged = items.filter((item) => item.tags.length > 0).length;

    this.elements.statItems.textContent = items.length;
    this.elements.statFolders.textContent = folders.size;
    this.elements.statFavorites.textContent = favorites;
    this.elements.statTagged.textContent = tagged;
  }

  renderCard(item) {
    const card = this.elements.cardTemplate.content.firstElementChild.cloneNode(true);
    const thumb = card.querySelector('.media-thumb');
    const name = card.querySelector('.media-name');
    const subtitle = card.querySelector('.media-subtitle');
    const badges = card.querySelector('.media-badges');

    let previewElement;
    if (item.type === 'video') {
      previewElement = document.createElement('video');
      previewElement.src = item.url;
      previewElement.muted = true;
      previewElement.playsInline = true;
    } else {
      previewElement = document.createElement('img');
      previewElement.src = item.url;
      previewElement.alt = item.name;
      previewElement.loading = 'lazy';
    }

    thumb.appendChild(previewElement);
    name.textContent = item.name;
    subtitle.textContent = item.folder;

    if (item.favorite) {
      badges.appendChild(this.createBadge('Favorite', 'favorite'));
    }
    if (item.type === 'video') {
      badges.appendChild(this.createBadge('Video', 'video'));
    }
    item.tags.slice(0, 2).forEach((tag) => {
      badges.appendChild(this.createBadge(tag));
    });

    card.classList.toggle('selected', item.id === this.state.selectedId);
    card.addEventListener('click', () => {
      this.state.selectedId = item.id;
      this.render();
    });
    card.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.state.selectedId = item.id;
        this.render();
      }
    });

    return card;
  }

  createBadge(text, modifier = '') {
    const badge = document.createElement('span');
    badge.className = `badge ${modifier}`.trim();
    badge.textContent = text;
    return badge;
  }

  renderInspector() {
    const item = this.state.items.find((entry) => entry.id === this.state.selectedId);

    if (!item) {
      this.elements.inspectorEmpty.classList.remove('hidden');
      this.elements.inspectorPanel.classList.add('hidden');
      return;
    }

    this.elements.inspectorEmpty.classList.add('hidden');
    this.elements.inspectorPanel.classList.remove('hidden');
    this.elements.previewFrame.innerHTML = '';

    const preview = document.createElement(item.type === 'video' ? 'video' : 'img');
    preview.src = item.url;
    if (item.type === 'video') {
      preview.controls = true;
    } else {
      preview.alt = item.name;
    }
    this.elements.previewFrame.appendChild(preview);

    const formattedDate = item.date.toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short'
    });

    this.elements.detailTitle.textContent = item.name;
    this.elements.detailMeta.textContent = `${item.type === 'video' ? 'Video' : 'Photo'}  |  ${formattedDate}`;
    this.elements.detailPath.textContent = item.folder;
    this.elements.tagInput.value = item.tags.join(', ');
    this.elements.favoriteToggle.textContent = item.favorite ? 'Remove Favorite' : 'Add to Favorites';

    this.elements.tagList.innerHTML = '';
    if (!item.tags.length) {
      this.elements.tagList.appendChild(this.createBadge('No tags yet'));
    } else {
      item.tags.forEach((tag) => {
        const tagNode = document.createElement('span');
        tagNode.className = 'tag';
        tagNode.textContent = tag;
        this.elements.tagList.appendChild(tagNode);
      });
    }
  }

  toggleFavorite() {
    const item = this.state.items.find((entry) => entry.id === this.state.selectedId);
    if (!item) {
      return;
    }

    item.favorite = !item.favorite;
    this.updateOrganizerEntry(item);
    this.render();
  }

  saveTags() {
    const item = this.state.items.find((entry) => entry.id === this.state.selectedId);
    if (!item) {
      return;
    }

    item.tags = this.elements.tagInput.value
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);

    this.updateOrganizerEntry(item);
    this.render();
  }

  updateOrganizerEntry(item) {
    this.state.organizer[item.id] = {
      favorite: item.favorite,
      tags: item.tags
    };
    this.persistOrganizerState();
  }

  exportOrganizerData() {
    const payload = {
      exportedAt: new Date().toISOString(),
      organizer: this.state.organizer
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'atlas-organizer-data.json';
    link.click();
    URL.revokeObjectURL(url);
  }

  openSelectedItem() {
    const item = this.state.items.find((entry) => entry.id === this.state.selectedId);
    if (!item) {
      return;
    }

    window.open(item.url, '_blank', 'noopener,noreferrer');
  }

  clearSession() {
    this.revokeObjectUrls();
    this.state.items = [];
    this.state.selectedId = null;
    this.state.query = '';
    this.elements.searchInput.value = '';
    this.render();
  }

  revokeObjectUrls() {
    this.state.items.forEach((item) => {
      if (item.file && item.url) {
        URL.revokeObjectURL(item.url);
      }
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.app = new AtlasPortableApp();
});
