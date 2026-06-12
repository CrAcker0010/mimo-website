// Mimo Modding - Main Application JavaScript
// Handles loading tracks, tutorials, and lesson content

const ASSETS_BASE = 'assets/lessons-en/tracks/';

// ====================
// Utility Functions
// ====================

function getQueryParam(param) {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(param);
}

function showLoading(element) {
    element.innerHTML = '<div class="loading">Loading...</div>';
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ====================
// Track Listing (Home Page)
// ====================

async function loadTracks() {
    const tracksGrid = document.getElementById('tracksGrid');
    if (!tracksGrid) return;

    try {
        const response = await fetch(ASSETS_BASE + 'tracks.json');
        const data = await response.json();
        const tracks = data.tracks;

        renderTracks(tracks);
        updateStats(tracks);
    } catch (error) {
        console.error('Error loading tracks:', error);
        tracksGrid.innerHTML = '<div class="loading">Error loading tracks. Please try again.</div>';
    }
}

function renderTracks(tracks) {
    const tracksGrid = document.getElementById('tracksGrid');
    if (!tracksGrid) return;

    tracksGrid.innerHTML = tracks.map((track, index) => {
        const tutorialCount = track.sections.reduce((sum, section) => sum + section.tutorialIds.length, 0);
        const badges = [];
        if (track.isNew) badges.push('<span class="track-badge new">NEW</span>');
        if (track.isHidden) badges.push('<span class="track-badge hidden">HIDDEN</span>');

        return `
            <div class="track-card" onclick="navigateToTrack(${track.id})">
                <div class="track-header">
                    <div class="track-icon">${getTrackIcon(track.onboardingCategory)}</div>
                    <div class="track-info">
                        <h3>${escapeHtml(track.title)}${badges.join('')}</h3>
                    </div>
                </div>
                <p class="track-description">${escapeHtml(track.descriptionContent)}</p>
                <div class="track-meta">
                    <span><strong>${track.sections.length}</strong> Sections</span>
                    <span><strong>${tutorialCount}</strong> Tutorials</span>
                </div>
            </div>
        `;
    }).join('');
}

function getTrackIcon(category) {
    const icons = {
        'build': '&#128170;',
        'web': '&#127760;',
        'data': '&#128202;',
        'mobile': '&#128241;',
        'default': '&#128640;'
    };
    return icons[category] || icons['default'];
}

function updateStats(tracks) {
    const trackCountEl = document.getElementById('trackCount');
    const tutorialCountEl = document.getElementById('tutorialCount');

    if (trackCountEl) {
        animateNumber(trackCountEl, tracks.filter(t => !t.isHidden).length);
    }

    if (tutorialCountEl) {
        const totalTutorials = tracks.reduce((sum, track) => {
            return sum + track.sections.reduce((s, sec) => s + sec.tutorialIds.length, 0);
        }, 0);
        animateNumber(tutorialCountEl, totalTutorials);
    }
}

function animateNumber(element, target) {
    const duration = 1000;
    const start = 0;
    const startTime = performance.now();

    function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.floor(start + (target - start) * eased);
        element.textContent = current;

        if (progress < 1) {
            requestAnimationFrame(update);
        }
    }

    requestAnimationFrame(update);
}

function navigateToTrack(trackId) {
    window.location.href = `track.html?id=${trackId}`;
}

// ====================
// Track Detail Page
// ====================

async function loadTrackDetail() {
    const trackId = getQueryParam('id');
    if (!trackId) {
        showTrackError('No track specified');
        return;
    }

    const pageTitle = document.querySelector('.page-title');
    const pageDescription = document.querySelector('.page-description');
    const pageMeta = document.querySelector('.page-meta');
    const sectionsContainer = document.querySelector('.sections-container');

    try {
        // Load tracks metadata
        const tracksResponse = await fetch(ASSETS_BASE + 'tracks.json');
        const tracksData = await tracksResponse.json();
        const track = tracksData.tracks.find(t => t.id === parseInt(trackId));

        if (!track) {
            showTrackError('Track not found');
            return;
        }

        // Update page header
        if (pageTitle) pageTitle.textContent = track.title;
        if (pageDescription) pageDescription.textContent = track.descriptionContent;
        if (pageMeta) {
            const tutorialCount = track.sections.reduce((sum, section) => sum + section.tutorialIds.length, 0);
            pageMeta.innerHTML = `
                <span>${track.sections.length} Sections</span>
                <span>${tutorialCount} Tutorials</span>
                ${track.isNew ? '<span class="track-badge new">NEW</span>' : ''}
            `;
        }

        // Load tutorials
        const tutorialPromises = track.sections.flatMap(section =>
            section.tutorialIds.map(id => loadTutorial(id))
        );

        const tutorials = await Promise.all(tutorialPromises);
        const tutorialMap = {};
        tutorials.forEach((t, i) => {
            if (t) {
                const flatId = track.sections.flatMap(s => s.tutorialIds)[i];
                tutorialMap[flatId] = t;
            }
        });

        // Render sections
        if (sectionsContainer) {
            sectionsContainer.innerHTML = track.sections.map((section, sectionIndex) => {
                const sectionTutorials = section.tutorialIds.map((id, idx) => {
                    const tutorial = tutorialMap[id];
                    return {
                        id: id,
                        title: tutorial ? tutorial.title : `Tutorial ${id}`,
                        lang: tutorial ? tutorial.codeLanguage : 'html'
                    };
                });

                return `
                    <div class="section-block">
                        <div class="section-header" onclick="toggleSection(${sectionIndex})">
                            <div>
                                <h3 class="section-title">${escapeHtml(section.name)}</h3>
                                <p class="section-description">${escapeHtml(section.description)}</p>
                            </div>
                            <div class="section-toggle ${sectionIndex === 0 ? 'open' : ''}">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M6 9l6 6 6-6"/>
                                </svg>
                            </div>
                        </div>
                        <div class="tutorial-list ${sectionIndex === 0 ? 'open' : ''}" id="section-${sectionIndex}">
                            ${sectionTutorials.map((t, idx) => `
                                <div class="tutorial-item" onclick="navigateToTutorial(${trackId}, ${t.id})">
                                    <div class="tutorial-number">${idx + 1}</div>
                                    <div class="tutorial-info">
                                        <h4>${escapeHtml(t.title)}</h4>
                                        <p>${escapeHtml(section.name)} - Lesson ${idx + 1}</p>
                                    </div>
                                    <span class="tutorial-lang ${t.lang}">${escapeHtml(t.lang)}</span>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                `;
            }).join('');
        }

    } catch (error) {
        console.error('Error loading track:', error);
        showTrackError('Error loading track details');
    }
}

async function loadTutorial(id) {
    try {
        const response = await fetch(ASSETS_BASE + `tutorial-${id}.json`);
        if (!response.ok) return null;
        const data = await response.json();
        return data.tutorial;
    } catch {
        return null;
    }
}

function showTrackError(message) {
    const container = document.querySelector('.sections-container');
    if (container) {
        container.innerHTML = `<div class="loading">${message}</div>`;
    }
}

function toggleSection(index) {
    const list = document.getElementById(`section-${index}`);
    const toggle = document.querySelectorAll('.section-toggle')[index];
    const allLists = document.querySelectorAll('.tutorial-list');
    const allToggles = document.querySelectorAll('.section-toggle');

    if (list.classList.contains('open')) {
        list.classList.remove('open');
        toggle.classList.remove('open');
    } else {
        list.classList.add('open');
        toggle.classList.add('open');
    }
}

function navigateToTutorial(trackId, tutorialId) {
    window.location.href = `tutorial.html?track=${trackId}&tutorial=${tutorialId}`;
}

// ====================
// Tutorial/Lesson Page
// ====================

let currentTrack = null;
let currentTutorial = null;
let currentChapterIndex = 0;
let currentLessonIndex = 0;

async function loadTutorialLesson() {
    const trackId = getQueryParam('track');
    const tutorialId = getQueryParam('tutorial');

    if (!trackId || !tutorialId) {
        showLessonError('Missing track or tutorial ID');
        return;
    }

    const lessonTitle = document.querySelector('.lesson-title');
    const sidebarHeader = document.querySelector('.sidebar-header');
    const lessonContent = document.querySelector('.lesson-content');

    try {
        // Load tracks
        const tracksResponse = await fetch(ASSETS_BASE + 'tracks.json');
        const tracksData = await tracksResponse.json();
        currentTrack = tracksData.tracks.find(t => t.id === parseInt(trackId));

        if (!currentTrack) {
            showLessonError('Track not found');
            return;
        }

        // Load tutorial
        currentTutorial = await loadTutorial(parseInt(tutorialId));

        if (!currentTutorial) {
            showLessonError('Tutorial not found');
            return;
        }

        // Update title
        if (lessonTitle) lessonTitle.textContent = currentTutorial.title;

        // Build sidebar
        buildLessonSidebar();

        // Load first lesson
        if (currentTutorial.chapters && currentTutorial.chapters.length > 0) {
            currentChapterIndex = 0;
            currentLessonIndex = 0;
            renderLesson();
        }

    } catch (error) {
        console.error('Error loading lesson:', error);
        showLessonError('Error loading lesson');
    }
}

function buildLessonSidebar() {
    const chapterList = document.querySelector('.chapter-list');
    if (!chapterList || !currentTutorial.chapters) return;

    chapterList.innerHTML = currentTutorial.chapters.map((chapter, cIdx) => {
        const isActive = cIdx === 0;
        return `
            <div class="chapter-item ${isActive ? 'active' : ''}" onclick="selectChapter(${cIdx})">
                <h4>${escapeHtml(chapter.title)}</h4>
                <p>${chapter.lessons ? chapter.lessons.length : 0} lessons</p>
            </div>
        `;
    }).join('');

    updateProgress();
}

function updateProgress() {
    const progressFill = document.querySelector('.lesson-progress-fill');
    const progressText = document.querySelector('.lesson-progress-text');

    if (currentTutorial.chapters && progressFill) {
        const totalLessons = currentTutorial.chapters.reduce((sum, ch) => sum + (ch.lessons ? ch.lessons.length : 0), 0);
        const completed = currentChapterIndex;
        const percentage = totalLessons > 0 ? Math.round((completed / totalLessons) * 100) : 0;
        progressFill.style.width = percentage + '%';

        if (progressText) {
            progressText.textContent = `${currentChapterIndex + 1} of ${totalLessons} completed`;
        }
    }
}

function selectChapter(index) {
    currentChapterIndex = index;
    currentLessonIndex = 0;

    // Update active state
    document.querySelectorAll('.chapter-item').forEach((el, i) => {
        el.classList.toggle('active', i === index);
    });

    renderLesson();
}

function renderLesson() {
    const lessonContent = document.querySelector('.lesson-content');
    if (!lessonContent || !currentTutorial.chapters) return;

    const chapter = currentTutorial.chapters[currentChapterIndex];
    if (!chapter || !chapter.lessons || chapter.lessons.length === 0) return;

    const lesson = chapter.lessons[currentLessonIndex];
    if (!lesson) return;

    // Update navigation buttons
    updateNavButtons();

    // Build lesson HTML
    let html = '';

    // Process interactive content
    if (lesson.interactiveContent) {
        html = parseInteractiveContent(lesson.interactiveContent);
    } else {
        html = `<p>${escapeHtml(lesson.title || 'No content available')}</p>`;
    }

    lessonContent.innerHTML = html;

    // Handle code editors
    initCodeEditors();

    // Handle selections
    initSelectionHandlers();

    updateProgress();
}

function parseInteractiveContent(content) {
    // Parse the custom HTML-like content
    let html = content
        .replace(/<!DOCTYPE html >/gi, '')
        .replace(/<html><body>/i, '')
        .replace(/<\/body><\/html>/i, '')
        .trim();

    // Handle <code> elements with version attributes
    html = html.replace(/<code([^>]*)>/gi, (match, attrs) => {
        const hasVersion = attrs.includes('version');
        return `<pre class="code-block" ${attrs}>`;
    });
    html = html.replace(/<\/code>/gi, '</pre>');

    // Handle webview elements - render as preview
    html = html.replace(/<webview[^>]*content="([^"]*)"[^>]*><\/webview>/gi, (match, encodedContent) => {
        const decoded = decodeHtmlEntities(encodedContent);
        return `<div class="preview-container"><iframe class="preview-frame" srcdoc="${encodeURIComponent(decoded)}"></iframe></div>`;
    });

    // Handle visible-if attributes
    html = html.replace(/\s*visible-if="[^"]*"/gi, '');

    // Handle selection elements
    html = html.replace(/<selection[^>]*>/gi, (match) => {
        return '<div class="selection-container">';
    });
    html = html.replace(/<\/selection>/gi, '</div>');

    // Handle selection items
    html = html.replace(/<item\s+value="([^"]*)"\s+correct="(true|false)"[^>]*>([\s\S]*?)<\/item>/gi, (match, value, correct, content) => {
        return `<div class="selection-option" data-value="${value}" data-correct="${correct}">${content}</div>`;
    });

    // Handle p with visible-if
    html = html.replace(/<p\s+visible-if="wrong"[^>]*>([\s\S]*?)<\/p>/gi, '<div class="feedback-message incorrect" style="display:none;">$1</div>');

    return html;
}

function decodeHtmlEntities(str) {
    return str
        .replace(/</g, '<')
        .replace(/>/g, '>')
        .replace(/"/g, '"')
        .replace(/&#xA;/g, '\n')
        .replace(/&#xD;/g, '\r')
        .replace(/&/g, '&');
}

function initCodeEditors() {
    // Make code blocks editable for simple exercises
    document.querySelectorAll('pre.code-block').forEach(pre => {
        if (!pre.querySelector('.code-editor')) {
            const code = pre.textContent;
            const editor = document.createElement('div');
            editor.className = 'code-editor';
            editor.contentEditable = 'true';
            editor.textContent = code;

            const header = document.createElement('div');
            header.className = 'code-editor-header';
            header.innerHTML = `
                <div class="code-editor-tabs">
                    <span class="code-tab active">index.html</span>
                </div>
                <div class="code-actions">
                    <button class="btn-reset" onclick="resetCode(this)">Reset</button>
                    <button class="btn-run" onclick="runCode(this)">Run</button>
                </div>
            `;

            const container = document.createElement('div');
            container.className = 'code-editor-container';

            pre.replaceWith(container);
            container.appendChild(header);
            container.appendChild(editor);

            // Create output div
            const output = document.createElement('div');
            output.className = 'code-output';
            output.style.display = 'none';
            output.innerHTML = '<h4>Output</h4><div class="output-content"></div>';
            container.appendChild(output);
        }
    });
}

function initSelectionHandlers() {
    document.querySelectorAll('.selection-option').forEach(option => {
        option.addEventListener('click', () => {
            const container = option.closest('.selection-container');
            const allOptions = container.querySelectorAll('.selection-option');
            const isCorrect = option.dataset.correct === 'true';

            allOptions.forEach(opt => {
                opt.classList.remove('correct', 'incorrect');
                if (opt.dataset.correct === 'true') {
                    opt.classList.add('correct');
                }
            });

            if (!isCorrect) {
                option.classList.add('incorrect');
            }

            // Show feedback
            const feedback = container.parentElement.querySelector('.feedback-message');
            if (feedback) {
                feedback.style.display = 'block';
            }
        });
    });
}

function resetCode(button) {
    const container = button.closest('.code-editor-container');
    const editor = container.querySelector('.code-editor');
    // Reset to initial content
}

function runCode(button) {
    const container = button.closest('.code-editor-container');
    const editor = container.querySelector('.code-editor');
    const output = container.querySelector('.code-output');

    if (output) {
        output.style.display = 'block';
        const outputContent = output.querySelector('.output-content');
        if (outputContent) {
            // Try to render the HTML
            const code = editor.textContent;
            outputContent.innerHTML = `<iframe class="preview-frame" srcdoc="${encodeURIComponent(code)}"></iframe>`;
        }
    }
}

function updateNavButtons() {
    const prevBtn = document.getElementById('prevLesson');
    const nextBtn = document.getElementById('nextLesson');

    if (prevBtn) {
        prevBtn.disabled = currentChapterIndex === 0 && currentLessonIndex === 0;
    }

    if (nextBtn) {
        const hasNext = currentChapterIndex < currentTutorial.chapters.length - 1 ||
            currentLessonIndex < (currentTutorial.chapters[currentChapterIndex]?.lessons?.length || 0) - 1;
        nextBtn.disabled = !hasNext;
    }
}

function prevLesson() {
    if (currentLessonIndex > 0) {
        currentLessonIndex--;
    } else if (currentChapterIndex > 0) {
        currentChapterIndex--;
        currentLessonIndex = (currentTutorial.chapters[currentChapterIndex]?.lessons?.length || 1) - 1;
    }
    selectChapter(currentChapterIndex);
}

function nextLesson() {
    const chapter = currentTutorial.chapters[currentChapterIndex];
    if (!chapter || !chapter.lessons) return;

    if (currentLessonIndex < chapter.lessons.length - 1) {
        currentLessonIndex++;
    } else if (currentChapterIndex < currentTutorial.chapters.length - 1) {
        currentChapterIndex++;
        currentLessonIndex = 0;
    }
    selectChapter(currentChapterIndex);
}

function showLessonError(message) {
    const content = document.querySelector('.lesson-content');
    if (content) {
        content.innerHTML = `<div class="loading">${message}</div>`;
    }
}

// ====================
// Mobile Menu
// ====================

function initMobileMenu() {
    const btn = document.getElementById('mobileMenuBtn');
    const navLinks = document.querySelector('.nav-links');

    if (btn && navLinks) {
        btn.addEventListener('click', () => {
            navLinks.classList.toggle('open');
        });
    }
}

// ====================
// Initialize
// ====================

document.addEventListener('DOMContentLoaded', () => {
    // Determine which page we're on
    const path = window.location.pathname;

    if (path.includes('track.html')) {
        loadTrackDetail();
    } else if (path.includes('tutorial.html')) {
        loadTutorialLesson();
    } else {
        // Home page
        loadTracks();
    }

    initMobileMenu();
});

// Make functions globally available
window.navigateToTrack = navigateToTrack;
window.toggleSection = toggleSection;
window.navigateToTutorial = navigateToTutorial;
window.selectChapter = selectChapter;
window.prevLesson = prevLesson;
window.nextLesson = nextLesson;
window.resetCode = resetCode;
window.runCode = runCode;