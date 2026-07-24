let onChangeCallback = null;
let activeCountries = new Set();
let activeTags = new Set();
let activeBitrates = new Set();

let filterSidebar = null;
let filterCountries = null;
let filterTags = null;
let filterBitrates = null;

let allCountries = [];
let allTags = [];
let allBitrates = [];
let countrySearch = '';
let tagSearch = '';
let lastFocusedSearch = null;

const OPEN_CLASS = 'filter-sidebar--open';

export function initFilters(stations, onChange) {
  filterSidebar = document.getElementById('filter-sidebar');
  filterCountries = document.getElementById('filter-countries');
  filterTags = document.getElementById('filter-tags');
  filterBitrates = document.getElementById('filter-bitrates');

  if (!filterSidebar) {
    console.warn('Filters: #filter-sidebar not found');
    return;
  }

  onChangeCallback = onChange;
  buildFilterOptions(stations);
  renderFilters();

  // Close button
  const closeBtn = filterSidebar.querySelector('.close-btn');
  if (closeBtn) {
    closeBtn.addEventListener('click', closeFilters);
  }

  // Close filters when clicking outside the sidebar
  document.addEventListener('click', (e) => {
    const openedByHeader = e.target.closest('#filters-toggle');
    if (!openedByHeader && filterSidebar.classList.contains(OPEN_CLASS) && !filterSidebar.contains(e.target)) {
      closeFilters();
    }
  });
}

export function openFilters() {
  if (filterSidebar) {
    filterSidebar.classList.add(OPEN_CLASS);
  }
}

export function closeFilters() {
  if (filterSidebar) {
    filterSidebar.classList.remove(OPEN_CLASS);
  }
}

export function getActiveFilters() {
  return {
    countries: Array.from(activeCountries),
    tags: Array.from(activeTags),
    bitrates: Array.from(activeBitrates)
  };
}

export function updateFilterOptions(stations) {
  buildFilterOptions(stations);
  removeUnavailableSelections();
  renderFilters();
}

export function setFiltersChangeCallback(cb) {
  onChangeCallback = cb;
}

export function clearFilters() {
  activeCountries.clear();
  activeTags.clear();
  activeBitrates.clear();
  countrySearch = '';
  tagSearch = '';
  renderFilters();
  notifyChange();
}

function buildFilterOptions(stations) {
  const countryCounts = new Map();
  const tagCounts = new Map();
  const bitrateCounts = new Map();

  for (const station of stations) {
    const country = station.country && station.country.trim() ? station.country.trim() : 'Unknown';
    countryCounts.set(country, (countryCounts.get(country) || 0) + 1);

    if (station.tags) {
      const seenTags = new Set();
      const tags = station.tags
        .split(',')
        .map(t => t.trim().toLowerCase())
        .filter(Boolean);

      for (const tag of tags) {
        if (seenTags.has(tag)) continue;
        seenTags.add(tag);
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      }
    }

    const bucket = getBitrateBucket(station.bitrate);
    bitrateCounts.set(bucket, (bitrateCounts.get(bucket) || 0) + 1);
  }

  allCountries = mapToSortedOptions(countryCounts);
  allTags = mapToSortedOptions(tagCounts);
  allBitrates = mapToSortedOptions(bitrateCounts, sortBitrateBuckets);
}

function mapToSortedOptions(map, sortFn) {
  const options = Array.from(map.entries()).map(([label, count]) => ({ label, count }));

  if (sortFn) {
    options.sort(sortFn);
  } else {
    options.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }

  return options;
}

function renderFilters() {
  renderSearchableList({
    container: filterCountries,
    options: allCountries,
    inputName: 'country',
    activeSet: activeCountries,
    query: countrySearch,
    placeholder: 'Search country...',
    emptyText: 'No country found',
    onSearch: (value) => {
      countrySearch = value;
      renderFilters();
    }
  });

  renderSearchableList({
    container: filterTags,
    options: allTags,
    inputName: 'tag',
    activeSet: activeTags,
    query: tagSearch,
    placeholder: 'Search category / genre...',
    emptyText: 'No category found',
    onSearch: (value) => {
      tagSearch = value;
      renderFilters();
    }
  });

  renderCheckboxList({
    container: filterBitrates,
    options: allBitrates,
    inputName: 'bitrate',
    activeSet: activeBitrates,
    emptyText: 'No bitrate found'
  });
}

function renderSearchableList({ container, options, inputName, activeSet, query, placeholder, emptyText, onSearch }) {
  if (!container) return;

  const normalizedQuery = query.toLowerCase().trim();
  const filteredOptions = normalizedQuery
    ? options.filter(option => option.label.toLowerCase().includes(normalizedQuery))
    : options;

  container.innerHTML = '';

  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.className = 'filter-search-input';
  searchInput.placeholder = placeholder;
  searchInput.value = query;
  searchInput.autocomplete = 'off';
  searchInput.addEventListener('input', (e) => {
    lastFocusedSearch = inputName;
    onSearch(e.target.value);
  });

  container.appendChild(searchInput);

  renderCheckboxList({
    container,
    options: filteredOptions,
    inputName,
    activeSet,
    emptyText,
    append: true
  });

  // Keep cursor focus after re-render while typing.
  if (lastFocusedSearch === inputName) {
    requestAnimationFrame(() => {
      searchInput.focus();
      searchInput.setSelectionRange(searchInput.value.length, searchInput.value.length);
    });
  }
}

function renderCheckboxList({ container, options, inputName, activeSet, emptyText, append = false }) {
  if (!container) return;
  if (!append) container.innerHTML = '';

  const list = document.createElement('div');
  list.className = 'filter-options-list';

  if (!options.length) {
    const empty = document.createElement('p');
    empty.className = 'filter-empty-text';
    empty.textContent = emptyText;
    list.appendChild(empty);
    container.appendChild(list);
    return;
  }

  for (const option of options) {
    const item = document.createElement('label');
    item.className = 'filter-item';
    if (activeSet.has(option.label)) {
      item.classList.add('filter-item--active');
    }

    const labelWrap = document.createElement('span');
    labelWrap.className = 'filter-item__label';

    const checkVisual = document.createElement('span');
    checkVisual.className = 'filter-item__check';

    const name = document.createElement('span');
    name.className = 'filter-item__name';
    name.textContent = option.label;

    const count = document.createElement('span');
    count.className = 'filter-item__count';
    count.textContent = option.count;

    const input = document.createElement('input');
    input.className = 'filter-checkbox';
    input.type = 'checkbox';
    input.value = option.label;
    input.name = inputName;
    input.checked = activeSet.has(option.label);
    input.addEventListener('change', onFilterChange);

    labelWrap.appendChild(checkVisual);
    labelWrap.appendChild(name);
    item.appendChild(input);
    item.appendChild(labelWrap);
    item.appendChild(count);
    list.appendChild(item);
  }

  container.appendChild(list);
}

function onFilterChange(e) {
  const checkbox = e.target;
  const value = checkbox.value;
  const name = checkbox.name;

  if (name === 'country') {
    toggleSet(activeCountries, value, checkbox.checked);
  } else if (name === 'tag') {
    toggleSet(activeTags, value, checkbox.checked);
  } else if (name === 'bitrate') {
    toggleSet(activeBitrates, value, checkbox.checked);
  }

  renderFilters();
  notifyChange();
}

function notifyChange() {
  if (onChangeCallback) {
    onChangeCallback(getActiveFilters());
  }
}

function toggleSet(set, value, isChecked) {
  if (isChecked) {
    set.add(value);
  } else {
    set.delete(value);
  }
}

function removeUnavailableSelections() {
  const countryLabels = new Set(allCountries.map(o => o.label));
  const tagLabels = new Set(allTags.map(o => o.label));
  const bitrateLabels = new Set(allBitrates.map(o => o.label));

  activeCountries = new Set(Array.from(activeCountries).filter(v => countryLabels.has(v)));
  activeTags = new Set(Array.from(activeTags).filter(v => tagLabels.has(v)));
  activeBitrates = new Set(Array.from(activeBitrates).filter(v => bitrateLabels.has(v)));
}

function sortBitrateBuckets(a, b) {
  const order = ['0-64 kbps', '64-128 kbps', '128-192 kbps', '192-320 kbps', '320+ kbps', 'Unknown'];
  return order.indexOf(a.label) - order.indexOf(b.label);
}

function getBitrateBucket(bitrate) {
  const b = Number(bitrate) || 0;
  if (b === 0) return 'Unknown';
  if (b <= 64) return '0-64 kbps';
  if (b <= 128) return '64-128 kbps';
  if (b <= 192) return '128-192 kbps';
  if (b <= 320) return '192-320 kbps';
  return '320+ kbps';
}
