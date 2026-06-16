// ==========================================
// App State Management
// ==========================================
let state = {
    releaseNotes: [],      // Raw unstructured feed entries
    filteredNotes: [],     // Filtered entries
    categories: new Set(), // Set of all unique categories in feed
    activeCategories: new Set(), // Enabled categories filters
    searchQuery: '',       // Search filter string
    selectedUpdate: null,  // Holds selected update, date, and link for tweet composer
    theme: 'dark'          // Current active theme
};

// ==========================================
// DOM Element Cache
// ==========================================
const DOM = {
    body: document.body,
    themeToggle: document.getElementById('theme-toggle'),
    refreshBtn: document.getElementById('refresh-btn'),
    refreshSpinner: document.querySelector('#refresh-btn .spinner'),
    refreshBtnText: document.querySelector('#refresh-btn .btn-text'),
    searchInput: document.getElementById('search-input'),
    categoryFiltersContainer: document.getElementById('category-filters'),
    totalCount: document.getElementById('total-count'),
    featureCount: document.getElementById('feature-count'),
    lastFetchedTime: document.getElementById('last-fetched-time'),
    loadingState: document.getElementById('loading-state'),
    errorState: document.getElementById('error-state'),
    errorMessage: document.getElementById('error-message'),
    retryBtn: document.getElementById('retry-btn'),
    emptyState: document.getElementById('empty-state'),
    notesTimeline: document.getElementById('notes-timeline'),
    
    // Modal Elements
    tweetModal: document.getElementById('tweet-modal'),
    tweetTextarea: document.getElementById('tweet-textarea'),
    charCounter: document.getElementById('char-counter'),
    tweetPreviewText: document.getElementById('tweet-preview-text'),
    autoShortenBtn: document.getElementById('auto-shorten-btn'),
    sendTweetBtn: document.getElementById('send-tweet-btn'),
    closeModalBtn: document.getElementById('close-modal-btn'),
    cancelModalBtn: document.getElementById('cancel-modal-btn')
};

// ==========================================
// Initialization & Theme Handling
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    bindEvents();
    fetchReleaseNotes(false);
});

function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    state.theme = savedTheme;
    
    if (savedTheme === 'light') {
        DOM.body.classList.remove('dark-theme');
        DOM.body.classList.add('light-theme');
    } else {
        DOM.body.classList.add('dark-theme');
        DOM.body.classList.remove('light-theme');
    }
}

function toggleTheme() {
    if (state.theme === 'dark') {
        state.theme = 'light';
        DOM.body.classList.remove('dark-theme');
        DOM.body.classList.add('light-theme');
    } else {
        state.theme = 'dark';
        DOM.body.classList.add('dark-theme');
        DOM.body.classList.remove('light-theme');
    }
    localStorage.setItem('theme', state.theme);
}

// ==========================================
// Event Listeners Binding
// ==========================================
function bindEvents() {
    DOM.themeToggle.addEventListener('click', toggleTheme);
    DOM.refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));
    DOM.retryBtn.addEventListener('click', () => fetchReleaseNotes(true));
    
    // Live Filtering
    DOM.searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        filterNotes();
    });
    
    // Modal events
    DOM.closeModalBtn.addEventListener('click', closeTweetModal);
    DOM.cancelModalBtn.addEventListener('click', closeTweetModal);
    DOM.autoShortenBtn.addEventListener('click', autoShortenTweet);
    DOM.sendTweetBtn.addEventListener('click', publishTweet);
    
    // Live tweet preview input listener
    DOM.tweetTextarea.addEventListener('input', (e) => {
        updateTweetCharCount(e.target.value);
    });
    
    // Close modal on outside card click
    DOM.tweetModal.addEventListener('click', (e) => {
        if (e.target === DOM.tweetModal) {
            closeTweetModal();
        }
    });

    // Close modal on Escape key press
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !DOM.tweetModal.classList.contains('hidden')) {
            closeTweetModal();
        }
    });
}

// ==========================================
// Data Fetching
// ==========================================
async function fetchReleaseNotes(forceRefresh = false) {
    showLoading(true);
    
    // Update spinner states
    DOM.refreshSpinner.classList.remove('hidden');
    DOM.refreshBtnText.textContent = "Loading...";
    DOM.refreshBtn.disabled = true;
    
    try {
        const url = `/api/release-notes${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`Server returned status ${response.status}`);
        }
        
        const result = await response.json();
        
        if (!result.success) {
            throw new Error(result.error || "Failed to fetch data");
        }
        
        state.releaseNotes = result.data || [];
        
        // Format last checked time
        if (result.last_fetched) {
            const date = new Date(result.last_fetched);
            DOM.lastFetchedTime.textContent = date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) + ' ' + date.toLocaleDateString();
        } else {
            DOM.lastFetchedTime.textContent = "Recently";
        }
        
        // Dynamically compute all unique categories
        extractCategories();
        
        // Render Filters
        renderCategoryFilters();
        
        // Initial Filtering & Render
        filterNotes();
        showLoading(false);
        
    } catch (err) {
        console.error("Fetch error:", err);
        DOM.errorMessage.textContent = err.message || "An unexpected error occurred.";
        showError(true);
    } finally {
        DOM.refreshSpinner.classList.add('hidden');
        DOM.refreshBtnText.textContent = "Refresh Feed";
        DOM.refreshBtn.disabled = false;
    }
}

function extractCategories() {
    state.categories.clear();
    state.releaseNotes.forEach(entry => {
        entry.updates.forEach(update => {
            if (update.type) {
                state.categories.add(update.type.trim());
            }
        });
    });
}

// ==========================================
// Rendering Filters and Timeline
// ==========================================
function renderCategoryFilters() {
    DOM.categoryFiltersContainer.innerHTML = '';
    
    // Sort categories alphabetically
    const sortedCategories = Array.from(state.categories).sort();
    
    sortedCategories.forEach(cat => {
        const pill = document.createElement('div');
        pill.className = 'filter-pill';
        pill.setAttribute('data-category', cat.toLowerCase());
        pill.innerHTML = `<span>${cat}</span>`;
        
        // Set active state if selected
        if (state.activeCategories.has(cat.toLowerCase())) {
            pill.classList.add('active');
        }
        
        pill.addEventListener('click', () => {
            const catLower = cat.toLowerCase();
            if (state.activeCategories.has(catLower)) {
                state.activeCategories.delete(catLower);
                pill.classList.remove('active');
            } else {
                state.activeCategories.add(catLower);
                pill.classList.add('active');
            }
            filterNotes();
        });
        
        DOM.categoryFiltersContainer.appendChild(pill);
    });
}

function filterNotes() {
    const query = state.searchQuery.toLowerCase().trim();
    const hasCategoryFilter = state.activeCategories.size > 0;
    
    let filtered = [];
    let totalNotesCount = 0;
    let featuresCount = 0;
    
    state.releaseNotes.forEach(entry => {
        const matchingUpdates = entry.updates.filter(update => {
            // Check category filter
            const matchesCategory = !hasCategoryFilter || state.activeCategories.has(update.type.toLowerCase());
            
            // Check text search query
            const matchesSearch = !query || 
                update.text_content.toLowerCase().includes(query) ||
                update.type.toLowerCase().includes(query) ||
                entry.date_str.toLowerCase().includes(query);
                
            return matchesCategory && matchesSearch;
        });
        
        if (matchingUpdates.length > 0) {
            filtered.push({
                ...entry,
                updates: matchingUpdates
            });
            totalNotesCount += matchingUpdates.length;
            
            // Accumulate feature counts
            matchingUpdates.forEach(u => {
                if (u.type.toLowerCase() === 'feature') {
                    featuresCount++;
                }
            });
        }
    });
    
    state.filteredNotes = filtered;
    
    // Update stats labels
    DOM.totalCount.textContent = totalNotesCount;
    DOM.featureCount.textContent = featuresCount;
    
    renderTimeline();
}

function renderTimeline() {
    DOM.notesTimeline.innerHTML = '';
    
    if (state.filteredNotes.length === 0) {
        DOM.emptyState.classList.remove('hidden');
        return;
    }
    DOM.emptyState.classList.add('hidden');
    
    state.filteredNotes.forEach(entry => {
        // Create Timeline Group container
        const group = document.createElement('div');
        group.className = 'timeline-group';
        
        // Date Header
        const dateHeader = document.createElement('div');
        dateHeader.className = 'timeline-date-header';
        dateHeader.innerHTML = `
            <div class="timeline-dot">
                <svg viewBox="0 0 24 24">
                    <path fill="currentColor" d="M19,19H5V8H19M16,1H8V3H16M19,3H17V1H15V3H9V1H7V3H5C3.89,3 3,3.9 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5C21,3.89 20.1,3 19,3Z"/>
                </svg>
            </div>
            <h2>${entry.date_str}</h2>
        `;
        group.appendChild(dateHeader);
        
        // Timeline Cards Container
        const cardsContainer = document.createElement('div');
        cardsContainer.className = 'timeline-cards';
        
        entry.updates.forEach((update, index) => {
            const card = document.createElement('article');
            const typeLower = update.type.toLowerCase();
            card.className = 'update-card';
            card.setAttribute('data-type', typeLower);
            
            // Generate visual highlight indicator
            const isSelected = state.selectedUpdate && 
                              state.selectedUpdate.update.text_content === update.text_content &&
                              state.selectedUpdate.dateStr === entry.date_str;
                              
            if (isSelected) {
                card.classList.add('selected');
            }
            
            card.innerHTML = `
                <div class="card-header">
                    <div class="card-meta">
                        <span class="type-badge">${update.type}</span>
                        <span class="card-date">${entry.date_str}</span>
                    </div>
                    <div class="selected-indicator" title="Selected update">
                        <svg viewBox="0 0 24 24" width="14" height="14">
                            <path fill="currentColor" d="M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z"/>
                        </svg>
                    </div>
                </div>
                <div class="card-body">
                    ${update.content_html}
                </div>
                <div class="card-actions">
                    <button class="btn btn-secondary btn-sm share-tweet-btn" aria-label="Share on X">
                        <svg viewBox="0 0 24 24" width="14" height="14">
                            <path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                        <span>Tweet Update</span>
                    </button>
                </div>
            `;
            
            // Clicking the card anywhere selects it
            card.addEventListener('click', (e) => {
                // If clicked a link inside, let standard navigation happen
                if (e.target.tagName.toLowerCase() === 'a') return;
                
                // Select card
                selectCard(card, update, entry.date_str, entry.link);
            });
            
            // Share button event
            const btn = card.querySelector('.share-tweet-btn');
            btn.addEventListener('click', (e) => {
                e.stopPropagation(); // prevent card selection double trigger
                selectCard(card, update, entry.date_str, entry.link);
                openTweetComposer(update, entry.date_str, entry.link);
            });
            
            cardsContainer.appendChild(card);
        });
        
        group.appendChild(cardsContainer);
        DOM.notesTimeline.appendChild(group);
    });
}

function selectCard(cardElement, update, dateStr, entryLink) {
    // Unselect all other cards
    document.querySelectorAll('.update-card').forEach(c => c.classList.remove('selected'));
    
    // Select this card
    cardElement.classList.add('selected');
    
    // Save to state
    state.selectedUpdate = { update, dateStr, entryLink };
}

// ==========================================
// Tweet Composer & Modal Logic
// ==========================================
function openTweetComposer(update, dateStr, entryLink) {
    const prefix = `BigQuery Update (${dateStr}):\n[${update.type}] `;
    
    // Pre-calculate hashtag length or format
    const hashtag = ` #BigQuery #GoogleCloud`;
    
    // Strip trailing slash/fragment issues for link if needed
    const linkStr = entryLink ? `\n\nRead details: ${entryLink}` : '';
    
    // Assemble initial text draft
    const mainText = update.text_content;
    const fullTweet = prefix + mainText + linkStr + hashtag;
    
    DOM.tweetTextarea.value = fullTweet;
    updateTweetCharCount(fullTweet);
    
    // Open Modal
    DOM.tweetModal.classList.remove('hidden');
}

function updateTweetCharCount(text) {
    const length = text.length;
    DOM.charCounter.textContent = `${length} / 280`;
    
    // Set warning/danger visual triggers
    DOM.charCounter.className = 'char-counter';
    DOM.sendTweetBtn.disabled = false;
    
    if (length > 280) {
        DOM.charCounter.classList.add('danger');
        DOM.sendTweetBtn.disabled = true; // Disable posting if over limit
    } else if (length > 240) {
        DOM.charCounter.classList.add('warning');
    }
    
    // Update live preview block
    DOM.tweetPreviewText.textContent = text;
}

function autoShortenTweet() {
    if (!state.selectedUpdate) return;
    
    const { update, dateStr, entryLink } = state.selectedUpdate;
    
    const prefix = `BigQuery Update (${dateStr}):\n[${update.type}] `;
    const linkStr = entryLink ? `\n\nRead details: ${entryLink}` : '';
    const hashtag = ` #BigQuery #GoogleCloud`;
    
    const metaLength = prefix.length + linkStr.length + hashtag.length;
    const maxDescLength = 280 - metaLength - 3; // 3 for the ellipsis "..."
    
    if (maxDescLength <= 0) {
        // Severe limit, just construct direct link tweet
        const fallbackText = `BigQuery Update [${update.type}]: ${entryLink} #BigQuery`;
        DOM.tweetTextarea.value = fallbackText.substring(0, 280);
        updateTweetCharCount(DOM.tweetTextarea.value);
        return;
    }
    
    let descriptionText = update.text_content;
    if (descriptionText.length > maxDescLength) {
        descriptionText = descriptionText.substring(0, maxDescLength).trim() + '...';
    }
    
    const shortened = prefix + descriptionText + linkStr + hashtag;
    DOM.tweetTextarea.value = shortened;
    updateTweetCharCount(shortened);
}

function publishTweet() {
    const text = DOM.tweetTextarea.value;
    if (text.length > 280) return; // Prevent publishing overflow
    
    const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(shareUrl, '_blank', 'noopener,noreferrer');
    
    closeTweetModal();
}

function closeTweetModal() {
    DOM.tweetModal.classList.add('hidden');
}

// ==========================================
// Loader/UI State Management
// ==========================================
function showLoading(isLoading) {
    if (isLoading) {
        DOM.loadingState.classList.remove('hidden');
        DOM.errorState.classList.add('hidden');
        DOM.notesTimeline.classList.add('hidden');
        DOM.emptyState.classList.add('hidden');
    } else {
        DOM.loadingState.classList.add('hidden');
        DOM.notesTimeline.classList.remove('hidden');
    }
}

function showError(isError) {
    if (isError) {
        DOM.errorState.classList.remove('hidden');
        DOM.loadingState.classList.add('hidden');
        DOM.notesTimeline.classList.add('hidden');
        DOM.emptyState.classList.add('hidden');
    } else {
        DOM.errorState.classList.add('hidden');
    }
}
