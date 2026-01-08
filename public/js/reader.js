document.addEventListener('DOMContentLoaded', function () {
    // --- DOM Elements của trang Reader ---
    const chapterSidebar = document.getElementById('chapter-sidebar');
    const sidebarOverlay = document.getElementById('sidebar-overlay');
    const openSidebarBtn = document.getElementById('open-sidebar-btn');
    const closeSidebarBtn = document.getElementById('close-sidebar-btn');
    const sidebarChapterList = document.getElementById('sidebar-chapter-list');
    const chapterContentEl = document.getElementById('chapter-content');
    const authorNameEl = document.getElementById('author-name');
    const prevChapterBtnTop = document.getElementById('prev-chapter-btn-top');
    const nextChapterBtnTop = document.getElementById('next-chapter-btn-top');
    const prevChapterBtnBottom = document.getElementById('prev-chapter-btn-bottom');
    const nextChapterBtnBottom = document.getElementById('next-chapter-btn-bottom');
    const relatedStoriesContainer = document.getElementById('related-stories-container');
    const readerCard = document.querySelector('.reader-card');

    // --- DOM Elements cho cài đặt mới ---
    const settingsPanel = document.getElementById('reader-settings-panel');
    const themeSwatches = document.querySelectorAll('.theme-swatch');
    const fontDecreaseBtn = document.getElementById('font-decrease-btn');
    const fontIncreaseBtn = document.getElementById('font-increase-btn');
    const fontSizeDisplay = document.getElementById('font-size-display');
    
    // --- State của trang ---
    let currentChapterData = null;
    let chapterReadTimer = null; // Biến để theo dõi timer cộng điểm
    const MIN_FONT_SIZE = 14;
    const MAX_FONT_SIZE = 28;
    let currentFontSize = 18;

    // --- CÁC HÀM CÀI ĐẶT ---

    function createAndInjectSettingsButton() {
        const fabContainer = document.getElementById('floating-action-container');
        if (!fabContainer) {
            // Thử lại sau một khoảng thời gian ngắn nếu shared.html chưa tải xong
            setTimeout(createAndInjectSettingsButton, 100);
            return;
        }

        const settingsBtn = document.createElement('button');
        settingsBtn.id = 'reader-settings-btn';
        settingsBtn.className = 'w-12 h-12 bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-full shadow-lg flex items-center justify-center text-xl hover:bg-slate-100 dark:hover:bg-slate-600 transition-all duration-300 border dark:border-slate-600';
        settingsBtn.innerHTML = '<i class="fas fa-cog"></i>';

        // Chèn nút cài đặt vào trước nút có sẵn đầu tiên (nút theme)
        fabContainer.prepend(settingsBtn);
        
        // Gán sự kiện ngay sau khi tạo nút
        settingsBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            settingsPanel?.classList.toggle('hidden');
        });
    }

    function applySettings() {
        const savedFontSize = localStorage.getItem('readerFontSize');
        if (savedFontSize) {
            currentFontSize = parseInt(savedFontSize, 10);
        }
        updateFontSizeDOM(currentFontSize);

        const savedLightTheme = localStorage.getItem('readerLightTheme') || 'default';
        applyTheme(savedLightTheme);
    }

    function applyTheme(themeName) {
        if (!readerCard) return;
        readerCard.classList.remove('theme-sepia', 'theme-green', 'theme-blue');
        if (themeName !== 'default') {
            readerCard.classList.add(`theme-${themeName}`);
        }
        themeSwatches.forEach(swatch => {
            const checkIcon = swatch.querySelector('i');
            const isActive = swatch.dataset.theme === themeName;
            swatch.classList.toggle('active', isActive);
            checkIcon.style.opacity = isActive ? '1' : '0';
        });
        localStorage.setItem('readerLightTheme', themeName);
    }

    function updateFontSizeDOM(newSize) {
        if (!chapterContentEl || !fontSizeDisplay) return;
        currentFontSize = Math.max(MIN_FONT_SIZE, Math.min(newSize, MAX_FONT_SIZE));
        chapterContentEl.style.fontSize = `${currentFontSize}px`;
        fontSizeDisplay.textContent = currentFontSize;
        localStorage.setItem('readerFontSize', currentFontSize);
    }

    function setupReaderSettingsEventListeners() {
        document.addEventListener('click', (e) => {
            const settingsBtn = document.getElementById('reader-settings-btn');
            if (settingsPanel && !settingsPanel.classList.contains('hidden')) {
                if (!settingsPanel.contains(e.target) && !settingsBtn.contains(e.target)) {
                    settingsPanel.classList.add('hidden');
                }
            }
        });

        themeSwatches.forEach(swatch => {
            swatch.addEventListener('click', () => {
                const themeName = swatch.dataset.theme;
                if (document.documentElement.classList.contains('dark')) {
                    document.getElementById('theme-toggle-btn')?.click();
                }
                applyTheme(themeName);
            });
        });

        fontDecreaseBtn?.addEventListener('click', () => {
            updateFontSizeDOM(currentFontSize - 2);
        });

        fontIncreaseBtn?.addEventListener('click', () => {
            updateFontSizeDOM(currentFontSize + 2);
        });
    }

    // --- HÀM TƯƠNG TÁC ---
    async function logChapterReadInteraction() {
        const user = JSON.parse(localStorage.getItem('currentUser'));
        if (!user || !currentChapterData) return;

        const chapterReadLog = JSON.parse(sessionStorage.getItem('chapterReadLog')) || [];
        if (chapterReadLog.includes(currentChapterData.id)) {
            return;
        }

        try {
            const response = await fetch(`${API_BASE_URL}/users/interaction/log`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: user.id, type: 'read_chapter' })
            });

            if(response.ok) {
                console.log("Cộng 5 điểm tương tác vì đã đọc chương.");
                chapterReadLog.push(currentChapterData.id);
                sessionStorage.setItem('chapterReadLog', JSON.stringify(chapterReadLog));
                window.showAlert('+5 điểm tương tác!', 'success');
            }
        } catch (error) {
            console.error("Lỗi khi ghi nhận điểm đọc truyện:", error);
        }
    }

    // --- HÀM TIỆN ÍCH & LOGIC CHÍNH CỦA TRANG ---
    async function fetchData(endpoint) {
        try {
            const response = await fetch(`${API_BASE_URL}${endpoint}`);
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            return await response.json();
        } catch (error) {
            console.error(`Could not fetch data from ${endpoint}:`, error);
            return null;
        }
    }

    async function loadChapter(chapterId) {
        if (!chapterId) {
            chapterContentEl.innerHTML = `<p class="text-red-500 text-center">ID chương không hợp lệ.</p>`;
            return;
        }
        
        if (chapterReadTimer) clearTimeout(chapterReadTimer);

        chapterContentEl.innerHTML = `<p class="text-center text-slate-500">Đang tải nội dung chương...</p>`;
        const user = JSON.parse(localStorage.getItem('currentUser'));
        const userId = user ? user.id : null;
        const fetchUrl = userId ? `/chapters/${chapterId}?userId=${userId}` : `/chapters/${chapterId}`;
        
        const data = await fetchData(fetchUrl);

        if (data) {
            currentChapterData = data;
            document.title = `${data.story.title} - ${data.title} - Sạp truyện mèo Kem`;
            document.getElementById('story-title-link-breadcrumb').textContent = data.story.title;
            document.getElementById('story-title-link-breadcrumb').href = `../profile/profile.html?id=${data.story.id}`;
            document.getElementById('chapter-title-breadcrumb').textContent = data.title;
            document.getElementById('current-chapter-display').textContent = data.title;
            if (authorNameEl) authorNameEl.textContent = data.story.author;

            if (data.payment_required) {
                let fullPurchaseHTML = '';
                if (data.story.full_purchase_fee && data.story.full_purchase_fee > 0) {
                    fullPurchaseHTML = `<p class="text-slate-500 dark:text-slate-400 mt-4 pt-4 border-t border-dashed">Hoặc có thể mở khóa cả bộ Truyện để có giá ưu đãi hơn với <strong>${data.story.full_purchase_fee.toLocaleString()}</strong> Coin</p><button class="mt-2 bg-teal-500 hover:bg-teal-600 text-white font-bold py-2 px-6 rounded-lg transition-colors purchase-full-story-btn" data-story-id="${data.story.id}" data-story-fee="${data.story.full_purchase_fee}"><i class="fas fa-book-reader mr-2"></i>Mở khóa cả bộ truyện</button>`;
                }
                chapterContentEl.innerHTML = `<div class="text-center p-8 border-2 border-dashed rounded-lg"><i class="fas fa-lock text-4xl text-yellow-500 mb-4"></i><h3 class="text-xl font-bold">Chương này đã bị khóa</h3><p class="text-slate-500 dark:text-slate-400 mt-2">${data.message}</p><button class="mt-4 bg-pink-500 hover:bg-pink-600 text-white font-bold py-2 px-6 rounded-lg transition-colors" data-chapter-id="${data.id}" data-is-premium="true" data-chapter-fee="${data.chapter_fee}"><i class="fas fa-coins mr-2"></i>Mở khóa với ${data.chapter_fee} Coin</button>${fullPurchaseHTML}</div>`;
            } else {
                chapterContentEl.innerHTML = data.content.replace(/\n/g, '<br>');
                if (user) {
                    try {
                        fetch(`${API_BASE_URL}/users/history/log`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ userId: user.id, storyId: data.story.id, chapterId: data.id })
                        });
                        // Bắt đầu đếm giờ để cộng điểm
                        chapterReadTimer = setTimeout(logChapterReadInteraction, 120000);
                    } catch(e) { console.error("History logging failed", e); }
                }
            }

            updateNavigation();
            renderChapterList();
            window.initializeCommentSystem(data.story.id);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            chapterContentEl.innerHTML = `<p class="text-red-500 text-center">Đã xảy ra lỗi khi tải chương. Vui lòng thử lại.</p>`;
        }
    }

    function updateNavigation() {
        if (!currentChapterData) return;
        const { allChapters, story, id: currentId } = currentChapterData;
        const currentIndex = allChapters.findIndex(c => c.id == currentId);
        
        const prevChapter = currentIndex > 0 ? allChapters[currentIndex - 1] : null;
        const nextChapter = currentIndex < allChapters.length - 1 ? allChapters[currentIndex + 1] : null;

        const navButtons = [{ el: prevChapterBtnTop, chapter: prevChapter }, { el: prevChapterBtnBottom, chapter: prevChapter }, { el: nextChapterBtnTop, chapter: nextChapter }, { el: nextChapterBtnBottom, chapter: nextChapter }];

        navButtons.forEach(item => {
            item.el.classList.remove('disabled');
            delete item.el.dataset.chapterId; delete item.el.dataset.isPremium; delete item.el.dataset.chapterFee;
            if (item.chapter) {
                item.el.href = `#`; 
                item.el.dataset.chapterId = item.chapter.id;
                item.el.dataset.isPremium = item.chapter.is_premium || 'false'; 
                item.el.dataset.chapterFee = story.chapter_fee || 0;
            } else {
                item.el.href = '#';
                item.el.classList.add('disabled');
            }
        });
    }

    function renderChapterList() {
        if (!sidebarChapterList || !currentChapterData) return;
        const { allChapters, story, id: currentId } = currentChapterData;
        
        sidebarChapterList.innerHTML = allChapters.map(chap => `
            <a href="#" class="block p-2 text-sm truncate rounded-md hover:bg-slate-200 dark:hover:bg-slate-600 ${chap.id == currentId ? 'bg-pink-600 text-white font-bold' : 'bg-slate-100 dark:bg-slate-700'}" 
               title="${chap.title}" data-chapter-id="${chap.id}" data-is-premium="${chap.is_premium || 'false'}" data-chapter-fee="${story.chapter_fee || 0}">
               ${(chap.is_premium) ? '<i class="fas fa-lock text-xs text-yellow-500 mr-1.5"></i>' : ''}
               ${chap.title || `Chương ${chap.chapter_number}`}
            </a>
        `).join('<hr class="my-1 border-slate-200 dark:border-slate-700">');
    }
    
    function setupReaderEventListeners() {
        openSidebarBtn?.addEventListener('click', () => {
            chapterSidebar?.classList.remove('-translate-x-full');
            sidebarOverlay?.classList.remove('hidden');
        });
        const closeSidebar = () => {
            chapterSidebar?.classList.add('-translate-x-full');
            sidebarOverlay?.classList.add('hidden');
        };
        closeSidebarBtn?.addEventListener('click', closeSidebar);
        sidebarOverlay?.addEventListener('click', closeSidebar);
    }

    function initializeReaderPage() {
        const urlParams = new URLSearchParams(window.location.search);
        const chapterId = urlParams.get('id');

        createAndInjectSettingsButton();
        setupReaderEventListeners();
        applySettings();
        setupReaderSettingsEventListeners();
        loadChapter(chapterId);
    }

    initializeReaderPage();
});