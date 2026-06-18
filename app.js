// Application State
let allMedia = [];
let groupedMedia = {};
let currentLightboxIndex = -1;
let observer;

// DOM Elements
const folderInput = document.getElementById('folder-input');
const btnSelectFolder = document.getElementById('btn-select-folder');
const galleryContainer = document.getElementById('gallery-container');
const emptyState = document.getElementById('empty-state');
const timelineView = document.getElementById('timeline-view');
const statusArea = document.getElementById('status-area');

// Lightbox Elements
const lightbox = document.getElementById('lightbox');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxVideo = document.getElementById('lightbox-video');
const lightboxTitle = document.getElementById('lightbox-title');
const btnLightboxClose = document.getElementById('btn-lightbox-close');
const btnLightboxPrev = document.getElementById('btn-lightbox-prev');
const btnLightboxNext = document.getElementById('btn-lightbox-next');

// Supported extensions
const imageExtensions = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'heic'];
const videoExtensions = ['mp4', 'webm', 'mov', 'mkv', 'm4v'];

// Initialize App
function init() {
    setupEventListeners();
    setupIntersectionObserver();
}

function setupEventListeners() {
    // Trigger hidden input click when button is pressed
    btnSelectFolder.addEventListener('click', () => {
        folderInput.click();
    });
    
    // Handle the selected files
    folderInput.addEventListener('change', handleFolderSelected);
    
    // Lightbox controls
    btnLightboxClose.addEventListener('click', closeLightbox);
    btnLightboxPrev.addEventListener('click', showPrevMedia);
    btnLightboxNext.addEventListener('click', showNextMedia);
    
    // Close lightbox on clicking background
    lightbox.addEventListener('click', (e) => {
        if(e.target === lightbox || e.target.classList.contains('lightbox-content') || e.target.id === 'lightbox-media-container') {
            closeLightbox();
        }
    });
    
    // Keyboard navigation
    document.addEventListener('keydown', (e) => {
        if (!lightbox.classList.contains('active')) return;
        if (e.key === 'Escape') closeLightbox();
        if (e.key === 'ArrowLeft') showPrevMedia();
        if (e.key === 'ArrowRight') showNextMedia();
    });
}

function setupIntersectionObserver() {
    observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const el = entry.target;
                const fileObj = el.fileObj;
                
                if (fileObj && !el.src) {
                    const url = URL.createObjectURL(fileObj);
                    el.src = url;
                    
                    if (el.tagName.toLowerCase() === 'video') {
                        el.onloadeddata = () => {
                            el.classList.add('loaded');
                        };
                    } else {
                        el.onload = () => {
                            el.classList.add('loaded');
                        };
                    }
                }
                
                observer.unobserve(el);
            }
        });
    }, {
        root: galleryContainer,
        rootMargin: '400px 0px', // Pre-load elements before they scroll into view
        threshold: 0.1
    });
}

// ----------------------------------------------------
// Directory & File Processing via Input API
// ----------------------------------------------------
async function handleFolderSelected(e) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    statusArea.textContent = 'Scanning files...';
    emptyState.style.display = 'none';
    
    timelineView.innerHTML = `
        <div style="text-align:center; padding: 60px;">
            <i class="bx bx-loader-alt bx-spin" style="font-size:48px; color:var(--accent-color)"></i>
            <p style="margin-top:16px; color:var(--text-secondary)">Discovering your memories...</p>
        </div>
    `;
    
    // Defer processing so the UI loader can render
    setTimeout(() => {
        processFiles(files);
    }, 50);
}

function processFiles(files) {
    allMedia = [];
    
    // Parse through FileList object securely
    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const ext = file.name.split('.').pop().toLowerCase();
        
        const isImage = imageExtensions.includes(ext);
        const isVideo = videoExtensions.includes(ext);
        
        if (isImage || isVideo) {
            allMedia.push({
                file: file,
                name: file.name,
                lastModified: file.lastModified,
                size: file.size,
                type: isVideo ? 'video' : 'image',
                path: file.webkitRelativePath
            });
        }
    }
    
    if (allMedia.length === 0) {
        timelineView.innerHTML = '';
        emptyState.style.display = 'flex';
        emptyState.querySelector('h2').textContent = 'No media found';
        emptyState.querySelector('p').textContent = 'Try selecting another folder containing images or videos.';
        statusArea.textContent = '0 files found';
        return;
    }

    // Sort descending by date (newest first)
    allMedia.sort((a, b) => b.lastModified - a.lastModified);
    
    // Group items by date
    groupedMedia = groupMediaByDate(allMedia);
    
    renderTimeline(groupedMedia);
    
    let folderName = 'Folder';
    if (allMedia[0] && allMedia[0].path) {
        folderName = allMedia[0].path.split('/')[0];
    }
    
    statusArea.textContent = `${allMedia.length} items loaded from ${folderName}`;
}

// ----------------------------------------------------
// UI Rendering
// ----------------------------------------------------
function groupMediaByDate(mediaItems) {
    const groups = {};
    mediaItems.forEach((media, index) => {
        // Formatter for headers (e.g., "Monday, March 24, 2024")
        const date = new Date(media.lastModified);
        const groupKey = date.toLocaleDateString(undefined, { 
            weekday: 'long', 
            month: 'long', 
            year: 'numeric', 
            day: 'numeric' 
        });
        
        if (!groups[groupKey]) {
            groups[groupKey] = [];
        }
        
        media.globalIndex = index; // track the global order for lightbox
        groups[groupKey].push(media);
    });
    return groups;
}

function renderTimeline(groups) {
    timelineView.innerHTML = '';
    
    for (const [dateStr, mediaItems] of Object.entries(groups)) {
        const groupEl = document.createElement('div');
        groupEl.className = 'timeline-group';
        
        const dateEl = document.createElement('div');
        dateEl.className = 'timeline-date';
        dateEl.textContent = dateStr;
        
        const gridEl = document.createElement('div');
        gridEl.className = 'photo-grid';
        
        mediaItems.forEach(media => {
            const itemEl = document.createElement('div');
            itemEl.className = 'photo-item';
            
            let mediaEl;
            if (media.type === 'video') {
                mediaEl = document.createElement('video');
                mediaEl.muted = true;
                mediaEl.preload = "metadata";
                
                // Play Icon overlay
                const playIcon = document.createElement('div');
                playIcon.className = 'video-indicator';
                playIcon.innerHTML = "<i class='bx bx-play'></i>";
                itemEl.appendChild(playIcon);
            } else {
                mediaEl = document.createElement('img');
            }
            
            // Attach file object for Lazy Loader to pick up
            mediaEl.fileObj = media.file;
            
            // Handle Lightbox click
            itemEl.addEventListener('click', () => openLightbox(media.globalIndex));
            
            itemEl.appendChild(mediaEl);
            gridEl.appendChild(itemEl);
            
            // Observe for lazy load
            observer.observe(mediaEl);
        });
        
        groupEl.appendChild(dateEl);
        groupEl.appendChild(gridEl);
        timelineView.appendChild(groupEl);
    }
}

// ----------------------------------------------------
// Lightbox Functionality
// ----------------------------------------------------
let activeObjectURL = null;

function openLightbox(index) {
    if (index < 0 || index >= allMedia.length) return;
    
    currentLightboxIndex = index;
    const media = allMedia[index];
    
    lightboxTitle.textContent = media.name;
    
    // Revoke old URL to save memory
    if (activeObjectURL) {
        URL.revokeObjectURL(activeObjectURL);
    }
    
    activeObjectURL = URL.createObjectURL(media.file);
    
    if (media.type === 'video') {
        lightboxImg.style.display = 'none';
        lightboxVideo.style.display = 'block';
        lightboxVideo.src = activeObjectURL;
        
        // Autoplay if possible
        const playPromise = lightboxVideo.play();
        if (playPromise !== undefined) {
            playPromise.catch(error => {
                // Auto-play was prevented.
                console.log("Autoplay prevented:", error);
            });
        }
    } else {
        lightboxVideo.pause();
        lightboxVideo.style.display = 'none';
        lightboxVideo.src = '';
        
        lightboxImg.style.display = 'block';
        lightboxImg.src = activeObjectURL;
    }
    
    lightbox.classList.add('active');
    
    btnLightboxPrev.style.opacity = index > 0 ? "1" : "0.3";
    btnLightboxNext.style.opacity = index < allMedia.length - 1 ? "1" : "0.3";
}

function closeLightbox() {
    lightbox.classList.remove('active');
    setTimeout(() => {
        lightboxImg.src = ''; 
        lightboxVideo.pause();
        lightboxVideo.src = '';
        if (activeObjectURL) {
            URL.revokeObjectURL(activeObjectURL);
            activeObjectURL = null;
        }
    }, 300); // Wait for CSS transition
}

function showPrevMedia() {
    if (currentLightboxIndex > 0) openLightbox(currentLightboxIndex - 1);
}

function showNextMedia() {
    if (currentLightboxIndex < allMedia.length - 1) openLightbox(currentLightboxIndex + 1);
}

// Boot up
document.addEventListener('DOMContentLoaded', init);
