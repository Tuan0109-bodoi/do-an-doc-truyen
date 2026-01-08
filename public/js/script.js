document.addEventListener('DOMContentLoaded', async function () {
    const recommendedList = document.getElementById('recommended-list');
    const newStoriesList = document.getElementById('new-stories-list');
    const paginationControls = document.getElementById('pagination-controls');
    const newStoriesSection = document.getElementById('new-stories-section');
    const topWeeklySidebar = document.getElementById('top-weekly-sidebar');

    /**
     * @param {string} endpoint
     * @returns {Promise<Array|Object|null>}
     */
    async function fetchData(endpoint) {
        try {
            const response = await fetch(`${API_BASE_URL}${endpoint}`);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return await response.json();
        } catch (error) {
            console.error(`Could not fetch data from ${endpoint}:`, error);
            return null;
        }
    }
    
    /**
     * @param {string} path
     * @param {string} defaultImg
     * @returns {string}
     */
    function getImageUrl(path, defaultImg = '/images/default-cover.jpg') {
        if (!path) {
            return defaultImg;
        }
        if (path.startsWith('http')) {
            return path;
        }
        return `/${path.replace('public/', '')}`;
    }

    /**
     * @param {Object} story
     * @returns {string}
     */
    function createStoryCard(story) {
        const averageRating = story.rating_vote_count > 0 
            ? (story.rating_total_points / story.rating_vote_count).toFixed(1) 
            : "0.0";
        
        const fullTag = story.status === 'Hoàn thành' 
            ? '<span class="absolute top-0 left-0 bg-green-500 text-white text-xs font-bold py-1 px-2.5 rounded-br-lg z-10">Full</span>'
            : '';

        const chapterFee = story.chapter_fee || 0;

        return `
        <div class="story-card flex flex-col bg-white dark:bg-slate-800 rounded-lg overflow-hidden shadow-md hover:shadow-xl transition-shadow h-full">
            <a href="profile/profile.html?id=${story.id}" class="aspect-[2/3] block group relative">
                ${fullTag}
                <img src="${getImageUrl(story.cover_image)}" alt="${story.title}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy">
            </a>
            <div class="p-3 flex flex-col flex-grow">
                <h3 class="font-bold text-sm md:text-md flex-grow text-slate-900 dark:text-white">
                    <a href="profile/profile.html?id=${story.id}" class="hover:text-pink-600 dark:hover:text-pink-400 line-clamp-2">${story.title}</a>
                </h3>
                <div class="mt-2 space-y-1">
                    ${story.chapters && story.chapters.length > 0 
                        ? story.chapters.slice(0, 2).map(chap => `
                            <a href="#" class="chapter-btn block text-sm font-medium py-1 px-2 rounded text-left truncate bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-pink-500 hover:text-white dark:hover:bg-pink-500" 
                            data-chapter-id="${chap.id}" 
                            data-is-premium="${chap.is_premium}" 
                            data-chapter-fee="${chapterFee}">
                            ${chap.is_premium ? '<i class="fas fa-lock text-xs text-yellow-500 mr-1.5"></i>' : ''}
                            ${chap.name}
                            </a>`).join('') 
                        : '<p class="text-xs text-slate-400 h-[29px] flex items-center">Chưa có chương</p>'}
                </div>
                <div class="mt-auto pt-2 grid grid-cols-3 gap-1 text-xs text-slate-500 dark:text-slate-400">
                    <div class="flex items-center gap-1"><i class="fas fa-star text-yellow-400"></i><span class="font-bold text-slate-800 dark:text-white">${averageRating}</span></div>
                    <div class="flex items-center gap-1 justify-center"><i class="fas fa-eye"></i><span>${(story.views || 0).toLocaleString()}</span></div>
                    <div class="flex items-center gap-1 justify-end"><i class="fas fa-clock"></i><span>${new Date(story.updated_at).toLocaleDateString('vi-VN')}</span></div>
                </div>
            </div>
        </div>`;
    }

    /**
     * @param {Object} story
     * @param {number} index
     * @returns {string}
     */
    function createTopWeeklyCard(story, index) {
        const rankColors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500'];
        const rank = index + 1;
        const rankColor = rank <= 3 ? rankColors[index] : 'bg-slate-500 dark:bg-slate-600';
        const averageRating = story.rating_vote_count > 0 
            ? (story.rating_total_points / story.rating_vote_count).toFixed(1) 
            : "0.0";
        
        const fullTag = story.status === 'Hoàn thành' 
            ? '<span class="absolute top-0 left-0 bg-green-500 text-white text-[10px] font-bold py-0.5 px-1.5 rounded-br-md z-10">Full</span>'
            : '';

        return `
        <a href="profile/profile.html?id=${story.id}" class="flex items-center gap-3 group p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors">
            <span class="flex-shrink-0 w-8 h-8 rounded-full ${rankColor} text-white font-bold text-lg flex items-center justify-center">${rank}</span>
            <div class="relative flex-shrink-0">
                ${fullTag}
                <img src="${getImageUrl(story.cover_image)}" alt="${story.title}" class="w-12 h-16 object-cover rounded-md shadow-sm">
            </div>
            <div class="overflow-hidden flex-grow">
                <h4 class="font-bold text-sm truncate group-hover:text-pink-600 dark:group-hover:text-pink-400 transition-colors">${story.title}</h4>
                <div class="text-xs text-slate-500 dark:text-slate-400 mt-1.5 space-y-1">
                    <div class="flex items-center justify-between">
                        <span class="flex items-center gap-1">
                            <i class="fas fa-star text-yellow-400"></i> ${averageRating}
                        </span>
                        <span class="flex items-center gap-1">
                            <i class="fas fa-eye"></i> ${(story.views || 0).toLocaleString()}
                        </span>
                    </div>
                    <div class="flex items-center gap-1">
                        <i class="fas fa-clock"></i> ${new Date(story.updated_at).toLocaleDateString('vi-VN')}
                    </div>
                </div>
            </div>
        </a>`;
    }
    
    async function renderRecommended() {
        if (!recommendedList) return;
        const stories = await fetchData('/stories/recommended');
        if (!stories) return;

        recommendedList.innerHTML = stories.map(story => {
            const averageRating = story.rating_vote_count > 0 
                ? (story.rating_total_points / story.rating_vote_count).toFixed(1) 
                : "0.0";
            
            const fullTag = story.status === 'Hoàn thành' 
                ? '<span class="absolute top-0 left-0 bg-green-500 text-white text-xs font-bold py-1 px-2.5 rounded-br-lg z-10">Full</span>'
                : '';
            
            const chapterFee = story.chapter_fee || 0;

            return `
            <div class="swiper-slide">
                ${fullTag}
                <a href="profile/profile.html?id=${story.id}" class="block w-full h-full" aria-label="Giới thiệu truyện ${story.title}">
                    <img src="${getImageUrl(story.cover_image)}" alt="${story.title}" class="w-full h-full object-cover" loading="lazy">
                </a>
                <div class="overlay">
                    <a href="profile/profile.html?id=${story.id}" class="block">
                        <h3 class="font-bold truncate hover:text-pink-400">${story.title}</h3>
                    </a>
                    <div class="flex justify-between items-center text-xs text-slate-300 mb-2">
                        <span class="flex items-center gap-1"><i class="fas fa-eye"></i> ${story.views.toLocaleString()}</span>
                        <div class="flex items-center gap-1">
                            <i class="fas fa-star text-yellow-400"></i>
                            <span class="font-bold text-white">${averageRating}</span>
                            <span class="text-slate-300">(${story.rating_vote_count})</span>
                        </div>
                    </div>
                    <div class="mt-1 space-y-1">
                        ${story.chapters && story.chapters.length > 0 ? story.chapters.slice(0, 2).map(chap => `
                            <a href="#" class="block text-xs font-medium py-1 px-2 rounded text-left truncate bg-white/20 backdrop-blur-sm text-white hover:bg-pink-500/80 transition-colors"
                               data-chapter-id="${chap.id}"
                               data-is-premium="${chap.is_premium}"
                               data-chapter-fee="${chapterFee}">
                               ${chap.is_premium ? '<i class="fas fa-lock text-xs text-yellow-500 mr-1.5"></i>' : ''}
                               ${chap.name}
                            </a>
                        `).join('') : ''}
                    </div>
                    <div class="text-right text-xs text-slate-400 mt-2">
                        <i class="fas fa-clock mr-1"></i>${new Date(story.updated_at).toLocaleDateString('vi-VN')}
                    </div>
                </div>
            </div>`;
        }).join('');
        new Swiper('#recommended-carousel', { loop: true, slidesPerView: 2, spaceBetween: 10, autoplay: { delay: 7000, disableOnInteraction: false }, navigation: { nextEl: '.recommended-next', prevEl: '.recommended-prev' }, breakpoints: { 640: { slidesPerView: 3, spaceBetween: 20 }, 768: { slidesPerView: 4, spaceBetween: 20 }, 1024: { slidesPerView: 5, spaceBetween: 30 }, 1280: { slidesPerView: 6, spaceBetween: 30 } } });
    }

    async function renderTopWeeklySidebar() {
        if (!topWeeklySidebar) return;
        topWeeklySidebar.innerHTML = '<p class="text-sm text-slate-400">Đang tải...</p>';
        const stories = await fetchData('/stories/top-weekly');
        if (stories && stories.length > 0) {
            topWeeklySidebar.innerHTML = stories.map((story, index) => createTopWeeklyCard(story, index)).join('');
        } else {
            topWeeklySidebar.innerHTML = '<p class="text-sm text-slate-400">Không có dữ liệu.</p>';
        }
    }
    
    /**
     * @param {number} page
     * @param {boolean} shouldScroll
     */
    async function renderNewStories(page = 1, shouldScroll = false) {
        if (!newStoriesList) return;
        const data = await fetchData(`/stories/new?page=${page}&limit=16`);
        if (!data || !data.stories) return;
        
        newStoriesList.innerHTML = data.stories.map(createStoryCard).join('');
        
        if (shouldScroll && newStoriesSection) {
             newStoriesSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        setupPaginationControls(data.currentPage, data.totalPages);
    }
    
    /**
     * @param {number} currentPage
     * @param {number} totalPages
     */
    function setupPaginationControls(currentPage, totalPages) {
        if (!paginationControls || totalPages <= 1) {
            if(paginationControls) paginationControls.innerHTML = '';
            return;
        };

        paginationControls.innerHTML = '';
        const createButton = (content, page, isDisabled = false, isCurrent = false) => {
            const button = document.createElement('button');
            button.innerHTML = content;
            button.disabled = isDisabled;
            button.className = `px-3 py-1.5 md:px-4 md:py-2 rounded-md shadow-sm text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${isCurrent ? 'bg-pink-600 text-white' : 'bg-white dark:bg-slate-700 hover:bg-pink-50 dark:hover:bg-slate-600'}`;
            if (!isDisabled && !isCurrent) {
                button.addEventListener('click', () => renderNewStories(page, true));
            }
            return button;
        };
        
        paginationControls.appendChild(createButton('<i class="fas fa-chevron-left"></i>', currentPage - 1, currentPage === 1));

        const pagesToShow = [];
        if (totalPages <= 7) {
            for (let i = 1; i <= totalPages; i++) pagesToShow.push(i);
        } else {
            pagesToShow.push(1);
            if (currentPage > 3) pagesToShow.push('...');
            
            let start = Math.max(2, currentPage - 1);
            let end = Math.min(totalPages - 1, currentPage + 1);

            if (currentPage <= 3) {
                start = 2; end = 4;
            }
            if (currentPage >= totalPages - 2) {
                start = totalPages - 3; end = totalPages - 1;
            }

            for (let i = start; i <= end; i++) pagesToShow.push(i);

            if (currentPage < totalPages - 2) pagesToShow.push('...');
            pagesToShow.push(totalPages);
        }

        pagesToShow.forEach(page => {
            if (page === '...') {
                const span = document.createElement('span');
                span.className = 'px-3 py-1.5 md:px-4 md:py-2 text-sm font-semibold text-slate-500';
                span.textContent = '...';
                paginationControls.appendChild(span);
            } else {
                paginationControls.appendChild(createButton(page, page, false, page === currentPage));
            }
        });

        paginationControls.appendChild(createButton('<i class="fas fa-chevron-right"></i>', currentPage + 1, currentPage === totalPages));
    }
    
    function initializeHomePage() {
        renderRecommended();
        renderTopWeeklySidebar();
        renderNewStories(1);
    }
    
    initializeHomePage();
});