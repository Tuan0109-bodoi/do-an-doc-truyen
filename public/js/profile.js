document.addEventListener('DOMContentLoaded', function () {
    // --- DOM Elements của trang Profile ---
    const storyTitle = document.getElementById('story-title');
    const chapterListContainer = document.getElementById('chapter-list');
    const showMoreBtn = document.getElementById('show-more-chapters-btn');
    const collapseChaptersBtn = document.getElementById('collapse-chapters-btn');
    const popularStoriesSidebar = document.getElementById('popular-stories-sidebar');
    
    let fullChapterList = [];
    const CHAPTER_LIMIT = 12; // Đặt giới hạn chương ở đây

    // --- HÀM TIỆN ÍCH CHO TRANG NÀY ---
    async function fetchData(endpoint) {
        try {
            const response = await fetch(`${API_BASE_URL}${endpoint}`);
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            return await response.json();
        } catch (error) {
            console.error("Could not fetch data:", error);
            return null;
        }
    }
    
    function getImageUrl(path, defaultImg = '/images/default-cover.jpg') {
        if (!path) return defaultImg;
        if (path.startsWith('http')) return path;
        const correctedPath = path.startsWith('public/') ? path.substring(7) : path;
        const baseUrl = window.location.origin;
        return `${baseUrl}/${correctedPath}`;
    }

    function showToast(message, type = 'success', duration = 3000) {
        const container = document.getElementById('toast-container');
        if (!container) return;
        const toast = document.createElement('div');
        toast.className = `toast ${type} show`;
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(() => {
            toast.classList.remove('show');
            toast.addEventListener('transitionend', () => toast.remove());
        }, duration);
    }
    
    // --- CÁC HÀM HIỂN THỊ DÀNH RIÊNG CHO TRANG PROFILE ---

    function renderChapters(chapters, storyFee = 0) {
        if (!chapterListContainer) return;
        chapterListContainer.innerHTML = chapters.map((chapter, index) => {
            const isNew = index < 3;
            return `
            <div class="relative">
                <a href="#" class="block w-full text-center py-2 px-3 rounded-md bg-slate-100 dark:bg-slate-700 hover:bg-pink-500 hover:text-white dark:hover:bg-pink-500 transition-colors text-slate-700 dark:text-slate-300 font-medium truncate"
                   data-chapter-id="${chapter.id}"
                   data-is-premium="${chapter.is_premium}"
                   data-chapter-fee="${storyFee}">
                   ${chapter.is_premium ? '<i class="fas fa-lock text-xs text-yellow-500 mr-1.5"></i>' : ''}
                   ${chapter.name || `Chương ${chapter.chapter_number}`}
                </a>
                ${isNew ? '<span class="absolute top-0 right-0 bg-pink-500 text-white text-xs font-semibold py-0.5 px-1.5 rounded-sm transform translate-x-1/4 -translate-y-1/4">New</span>' : ''}
            </div>`;
        }).join('');
    }

    function renderStoryDetails(story) {
        if (!story) {
            if(storyTitle) storyTitle.textContent = 'Không tìm thấy truyện';
            return;
        }
        document.title = `${story.title} - Sạp truyện mèo Kem`;
        
        if(storyTitle) storyTitle.textContent = story.title;
        document.getElementById('story-author').textContent = story.author || 'Đang cập nhật';
        document.getElementById('story-genre').textContent = story.genre || 'Đang cập nhật';
        document.getElementById('story-status').textContent = story.status || 'Đang cập nhật';
        
        const storyViewsCount = document.getElementById('story-views-count');
        if (storyViewsCount) {
            storyViewsCount.textContent = (story.views || 0).toLocaleString();
        }
        const storyCover = document.getElementById('story-cover');
        if (storyCover) {
            storyCover.src = getImageUrl(story.cover_image, '../images/default-cover.jpg');
            if (story.status === 'Hoàn thành') {
                const fullTag = document.createElement('span');
                fullTag.className = 'absolute top-0 left-0 bg-green-500 text-white text-xs font-bold py-1 px-2.5 rounded-br-lg z-10';
                fullTag.textContent = 'Full';
                storyCover.parentElement.prepend(fullTag);
            }
        }

        const storySynopsisEl = document.getElementById('story-synopsis');
        if (storySynopsisEl && story.synopsis) {
            storySynopsisEl.innerHTML = story.synopsis.replace(/\n/g, '<br>');
            // Thêm class để giới hạn dòng và kiểm tra
            storySynopsisEl.classList.add('synopsis-collapsed');
            // Dùng timeout nhỏ để trình duyệt có thời gian render và tính toán chiều cao
            setTimeout(() => {
                const toggleBtn = document.getElementById('toggle-synopsis-btn');
                if (storySynopsisEl.scrollHeight > storySynopsisEl.clientHeight) {
                    toggleBtn?.classList.remove('hidden');
                } else {
                    storySynopsisEl.classList.remove('synopsis-collapsed'); // Nếu không tràn, bỏ class đi
                }
            }, 100);
        } else if (storySynopsisEl) {
            storySynopsisEl.innerHTML = '<p>Nội dung đang được cập nhật...</p>';
        }

        const averageRatingEl = document.getElementById('average-rating');
        const voteCountEl = document.getElementById('vote-count');
        if (story.rating_vote_count > 0) {
            const average = (story.rating_total_points / story.rating_vote_count).toFixed(1);
            averageRatingEl.textContent = average;
            voteCountEl.textContent = `(${story.rating_vote_count} Lượt)`;
        } else {
            averageRatingEl.textContent = '0.0';
            voteCountEl.textContent = '(0 Lượt)';
        }

        const firstChapterBtn = document.getElementById('first-chapter-btn');
        if (firstChapterBtn && story.chapters && story.chapters.length > 0) {
            const firstChapter = story.chapters[story.chapters.length - 1];
            firstChapterBtn.setAttribute('data-chapter-id', firstChapter.id);
            firstChapterBtn.setAttribute('data-is-premium', firstChapter.is_premium);
            firstChapterBtn.setAttribute('data-chapter-fee', story.chapter_fee || 0);
            firstChapterBtn.href = '#';
            firstChapterBtn.style.display = 'inline-flex';
        } else if (firstChapterBtn) {
            firstChapterBtn.style.display = 'none';
        }

        const storyFee = story.chapter_fee || 0;
        fullChapterList = story.chapters || [];
        if (fullChapterList.length > CHAPTER_LIMIT) {
            renderChapters(fullChapterList.slice(0, CHAPTER_LIMIT), storyFee);
            showMoreBtn?.classList.remove('hidden');
        } else {
            renderChapters(fullChapterList, storyFee);
            showMoreBtn?.classList.add('hidden');
        }
    }

    function setupStarRating(storyId) {
        const starContainer = document.getElementById('star-rating');
        if (!starContainer) return;

        starContainer.innerHTML = '';
        for (let i = 1; i <= 5; i++) {
            const star = document.createElement('span');
            star.classList.add('star');
            star.dataset.value = i;
            star.innerHTML = '<i class="fa-solid fa-star"></i>';
            starContainer.appendChild(star);
        }

        const stars = starContainer.querySelectorAll('.star');
        
        const highlightStars = (value) => {
            stars.forEach(star => {
                star.classList.toggle('hover', star.dataset.value <= value);
            });
        };

        starContainer.addEventListener('mouseover', e => {
            const star = e.target.closest('.star');
            if (star) highlightStars(star.dataset.value);
        });

        starContainer.addEventListener('mouseout', () => highlightStars(0));

        starContainer.addEventListener('click', async e => {
            const star = e.target.closest('.star');
            if (!star) return;

            const rating = parseInt(star.dataset.value);
            const user = JSON.parse(localStorage.getItem('currentUser'));

            if (!user) {
                return showToast('Vui lòng đăng nhập để đánh giá.', 'error');
            }

            try {
                const response = await fetch(`${API_BASE_URL}/stories/${storyId}/rate`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ userId: user.id, rating })
                });
                const result = await response.json();
                
                if (response.ok) {
                    showToast(result.message);
                    document.getElementById('average-rating').textContent = (result.rating_total_points / result.rating_vote_count).toFixed(1);
                    document.getElementById('vote-count').textContent = `(${result.rating_vote_count} Lượt)`;
                } else {
                    showToast(result.message, 'error');
                }
            } catch (error) {
                showToast('Có lỗi xảy ra khi đánh giá, vui lòng thử lại.', 'error');
            }
        });
    }

    function renderPopularStories(stories) {
        if(!popularStoriesSidebar || !stories) return;
        
        const shuffleArray = (array) => {
            for (let i = array.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [array[i], array[j]] = [array[j], array[i]];
            }
            return array;
        }
        const randomStories = shuffleArray([...stories]).slice(0, 5);
        popularStoriesSidebar.innerHTML = `<div class="space-y-2">${randomStories.map(createCompactStoryCard).join('')}</div>`;
    }

    function setupFavoriteButton(storyId, isInitiallyFavorited) {
        const favoriteBtn = document.getElementById('favorite-btn');
        const heartIcon = favoriteBtn?.querySelector('i');
        if (!favoriteBtn || !heartIcon) return;
    
        let isFavorited = isInitiallyFavorited;
    
        const updateHeartState = () => {
            if (isFavorited) {
                heartIcon.classList.remove('fa-regular');
                heartIcon.classList.add('fa-solid');
                favoriteBtn.classList.add('liked');
            } else {
                heartIcon.classList.remove('fa-solid');
                heartIcon.classList.add('fa-regular');
                favoriteBtn.classList.remove('liked');
            }
        };
    
        updateHeartState();
    
        favoriteBtn.addEventListener('click', async () => {
            const user = JSON.parse(localStorage.getItem('currentUser'));
            if (!user) {
                return showToast('Vui lòng đăng nhập để yêu thích truyện.', 'error');
            }
    
            try {
                const response = await fetch(`${API_BASE_URL}/users/favorites/toggle`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ userId: user.id, storyId: storyId })
                });
    
                const result = await response.json();
    
                if (response.ok) {
                    isFavorited = result.favorited;
                    updateHeartState();
                    showToast(result.message, 'success');
                } else {
                    showToast(result.message || 'Có lỗi xảy ra', 'error');
                }
            } catch (error) {
                showToast('Không thể kết nối máy chủ.', 'error');
            }
        });
    }

    // --- SETUP EVENT LISTENERS ---
    
    function setupPageEventListeners() {
        showMoreBtn?.addEventListener('click', () => {
            const storyFee = parseInt(document.getElementById('first-chapter-btn').dataset.chapterFee || '0');
            renderChapters(fullChapterList, storyFee);
            showMoreBtn.classList.add('hidden');
            collapseChaptersBtn?.classList.remove('hidden');
        });

        collapseChaptersBtn?.addEventListener('click', () => {
            const storyFee = parseInt(document.getElementById('first-chapter-btn').dataset.chapterFee || '0');
            renderChapters(fullChapterList.slice(0, CHAPTER_LIMIT), storyFee);
            collapseChaptersBtn.classList.add('hidden');
            showMoreBtn?.classList.remove('hidden');
            chapterListContainer?.scrollIntoView({ behavior: 'smooth' });
        });

        // Event listener cho nút xem thêm/thu gọn của giới thiệu truyện
        const toggleSynopsisBtn = document.getElementById('toggle-synopsis-btn');
        toggleSynopsisBtn?.addEventListener('click', () => {
            const synopsisEl = document.getElementById('story-synopsis');
            synopsisEl?.classList.toggle('synopsis-collapsed');
            
            // Cập nhật text của nút
            if (synopsisEl?.classList.contains('synopsis-collapsed')) {
                toggleSynopsisBtn.textContent = 'Xem thêm';
            } else {
                toggleSynopsisBtn.textContent = 'Thu gọn';
            }
        });
    }

    // --- HÀM KHỞI TẠO CHÍNH ---
    async function initializeProfilePage() {
        setupPageEventListeners();

        const urlParams = new URLSearchParams(window.location.search);
        const storyId = urlParams.get('id');
        const user = JSON.parse(localStorage.getItem('currentUser'));
        const userId = user ? user.id : null;

        if (!storyId) {
            if (storyTitle) storyTitle.textContent = 'ID truyện không hợp lệ.';
            return;
        }
        
        const fetchUrl = userId ? `/stories/${storyId}?userId=${userId}` : `/stories/${storyId}`;

        const [storyData, popularData] = await Promise.all([
            fetchData(fetchUrl),
            fetchData('/stories/top-weekly')
        ]);
        
        if (storyData) {
            renderStoryDetails(storyData);
            setupStarRating(storyId);
            setupFavoriteButton(storyId, storyData.isFavorited);
            window.initializeCommentSystem(storyId);
        } else {
             if (storyTitle) storyTitle.textContent = 'Không tìm thấy hoặc có lỗi khi tải truyện.';
        }
        
        if (popularData) renderPopularStories(popularData);
    }

    initializeProfilePage();
});