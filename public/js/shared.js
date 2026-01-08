const userRoles = {
    "Admin": {
        icon: '👑',
        color: '#ff0000'
    },
    "Quản trị viên": {
        icon: '🎃',
        color: '#ff8c00'
    },
    "Thành viên VIP": {
        icon: '💎',
        color: '#54e8ff'
    },
    "Thành viên": {
        icon: '',
        color: '#fa7d9c'
    }
};

function loadSocketIOClient() {
    return new Promise((resolve, reject) => {
        if (typeof io !== 'undefined') {
            return resolve();
        }
        const script = document.createElement('script');
        script.src = '/socket.io/socket.io.js';
        script.onload = () => {
            console.log('Socket.IO client loaded.');
            resolve();
        };
        script.onerror = () => {
            console.error('Failed to load Socket.IO client.');
            reject('Failed to load Socket.IO client.');
        };
        document.head.appendChild(script);
    });
}

function updateUserCoinBalanceUI(newBalance) {
    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (!user) return;

    const formattedBalance = (newBalance || 0).toLocaleString();

    user.coins = newBalance;
    localStorage.setItem('currentUser', JSON.stringify(user));


    const userCoinsHeader = document.getElementById('user-coins');
    if (userCoinsHeader) {
        userCoinsHeader.innerHTML = `🪙 ${formattedBalance}`;
    }

    const modalUserCoins = document.getElementById('modal-user-coins');
    if (modalUserCoins) {
        modalUserCoins.textContent = formattedBalance;
    }

    const rechargeProfileCoins = document.getElementById('recharge-profile-coins');
    if (rechargeProfileCoins) {
        rechargeProfileCoins.textContent = formattedBalance;
    }
}

async function loadSharedHTML() {
    try {
        const response = await fetch('/shared.html');
        if (!response.ok) {
            throw new Error(`Không thể tải shared.html, status: ${response.status}`);
        }
        const html = await response.text();
        const sharedContainer = document.getElementById('shared-container');
        if (sharedContainer) {
            sharedContainer.innerHTML = html;
        } else {
            console.error('Không tìm thấy #shared-container để chèn HTML dùng chung.');
        }
    } catch (error) {
        console.error('Lỗi khi tải các thành phần dùng chung:', error);
    }
}

function getImageUrl(path, defaultImg = '/images/default_avt.png') {
    if (!path) return defaultImg;
    if (path.startsWith('http')) return path;
    const correctedPath = path.startsWith('public/') ? path.substring(7) : path;
    return `/${correctedPath}`;
}

function createCompactStoryCard(story) {
    const averageRating = story.rating_vote_count > 0 
        ? (story.rating_total_points / story.rating_vote_count).toFixed(1) 
        : "N/A";

    return `
    <a href="/profile/profile.html?id=${story.id}" class="flex items-center gap-4 p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors group">
        <img src="${getImageUrl(story.cover_image, '/images/default-cover.jpg')}" alt="${story.title}" class="w-12 h-16 object-cover rounded-md flex-shrink-0 shadow-sm">
        <div class="flex-1 overflow-hidden">
            <h4 class="font-bold text-md truncate text-slate-800 dark:text-slate-200 group-hover:text-pink-500">${story.title}</h4>
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-sm text-slate-500 dark:text-slate-400">
                <span class="flex items-center gap-1"><i class="fas fa-star text-yellow-400"></i><b>${averageRating}</b></span>
                <span class="flex items-center gap-1"><i class="fas fa-eye"></i>${(story.views || 0).toLocaleString()}</span>
                <span class="flex items-center gap-1"><i class="fas fa-clock"></i>${new Date(story.updated_at).toLocaleDateString('vi-VN')}</span>
            </div>
        </div>
    </a>`;
}

function createHistoryStoryCard(story) {
    const averageRating = story.rating_vote_count > 0 
        ? (story.rating_total_points / story.rating_vote_count).toFixed(1) 
        : "N/A";

    const readerLink = `/reader/reader.html?id=${story.last_read_chapter_id}`;

    return `
    <div class="flex items-center gap-4 p-3 rounded-xl bg-white dark:bg-slate-800 shadow-md hover:shadow-lg transition-all duration-300 hover:-translate-y-1 border border-slate-200 dark:border-slate-700">
        <a href="/profile/profile.html?id=${story.id}" class="flex-shrink-0">
            <img src="${getImageUrl(story.cover_image, '/images/default-cover.jpg')}" alt="${story.title}" class="w-16 h-24 object-cover rounded-md shadow-sm">
        </a>
        <div class="flex-1 overflow-hidden">
            <a href="/profile/profile.html?id=${story.id}" class="group">
                 <h4 class="font-bold text-md truncate text-slate-800 dark:text-slate-200 group-hover:text-pink-500">${story.title}</h4>
            </a>
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                <span class="flex items-center gap-1"><i class="fas fa-star text-yellow-400"></i><b>${averageRating}</b></span>
                <span class="flex items-center gap-1"><i class="fas fa-eye"></i>${(story.views || 0).toLocaleString()}</span>
            </div>
            <div class="mt-2.5 text-sm text-slate-600 dark:text-slate-300">
                <a href="${readerLink}" class="hover:text-pink-500 font-medium p-2 -m-2 rounded-md transition-colors block truncate">
                    <i class="fas fa-book-reader mr-1.5 opacity-80"></i>
                    Đọc tiếp: ${story.last_read_chapter_title}
                </a>
            </div>
             <div class="mt-1.5 text-xs text-slate-400 dark:text-slate-500">
                <i class="fas fa-clock mr-1"></i> ${new Date(story.last_read_at).toLocaleString('vi-VN')}
            </div>
        </div>
    </div>`;
}

// --- KHAI BÁO BIẾN VÀ HÀM TIỆN ÍCH TOÀN CỤC ---
let chapterToPurchase = null;
let alertModal, alertBox, alertIconContainer, alertTitle, alertMessage;

function showAlert(message, type = 'success', onCloseCallback = null) {
    const alertModal = document.getElementById('alert-modal');
    const alertBox = document.getElementById('alert-box');
    const alertIconContainer = document.getElementById('alert-icon-container');
    const alertTitle = document.getElementById('alert-title');
    const alertMessage = document.getElementById('alert-message');
    const alertCloseBtn = document.getElementById('alert-close-btn');

    if (!alertModal || !alertCloseBtn) {
        console.error("Không tìm thấy các element của alert modal!");
        return;
    }

    // Reset classes
    alertBox.classList.remove('alert-success', 'alert-error');

    if (type === 'success') {
        alertBox.classList.add('alert-success');
        alertIconContainer.innerHTML = '<i class="fas fa-check"></i>';
        alertTitle.textContent = 'Thành công!';
    } else {
        alertBox.classList.add('alert-error');
        alertIconContainer.innerHTML = '<i class="fas fa-times"></i>';
        alertTitle.textContent = 'Thông báo';
    }
    alertMessage.textContent = message;
    
    // Use a fresh onclick handler to prevent stacking
    alertCloseBtn.onclick = () => {
        closeModal(alertModal); 
        if (typeof onCloseCallback === 'function') {
            onCloseCallback(); 
        }
    };
    
    openModal(alertModal);
}

const openModal = (modal) => modal?.classList.remove('hidden');
const closeModal = (modal) => modal?.classList.add('hidden');

function requireLogin(message = 'Vui lòng đăng nhập để sử dụng chức năng này.') {
    if (!localStorage.getItem('currentUser')) {
        showAlert(message, 'error');
        openModal(document.getElementById('login-modal'));
        return false;
    }
    return true;
}

async function executePurchase(chapterId) {
    if (!requireLogin()) return;
    const user = JSON.parse(localStorage.getItem('currentUser'));

    const purchaseConfirmBtn = document.getElementById('purchase-confirm-btn');
    purchaseConfirmBtn.disabled = true;
    purchaseConfirmBtn.innerHTML = `<i class="fas fa-spinner fa-spin mr-2"></i>Đang xử lý...`;

    try {
        const response = await fetch(`${API_BASE_URL}/chapters/${chapterId}/purchase`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: user.id })
        });
        const result = await response.json();
        if (response.ok) {
            if (result.newBalance !== undefined) {
                updateUserCoinBalanceUI(result.newBalance);
            }
            showAlert(`Đã mua thành công! Bạn sẽ được chuyển tới trang đọc.`, 'success', () => {
                window.location.href = `/reader/reader.html?id=${chapterId}`;
            });
        } else {
            throw new Error(result.message || 'Giao dịch thất bại.');
        }
    } catch (error) {
        showAlert(error.message, 'error');
    } finally {
        closeModal(document.getElementById('purchase-confirm-modal'));
        purchaseConfirmBtn.disabled = false;
        purchaseConfirmBtn.innerHTML = `Mua`;
    }
}

async function handleChapterClick(event) {
    const chapterElement = event.target.closest('[data-chapter-id]');
    if (!chapterElement) return;
    event.preventDefault();

    const user = JSON.parse(localStorage.getItem('currentUser'));
    const chapterId = chapterElement.dataset.chapterId;
    const isPremium = chapterElement.dataset.isPremium === 'true' || chapterElement.dataset.isPremium === '1';

    // --- LOGIC MỚI CHO NGƯỜI DÙNG CHƯA ĐĂNG NHẬP ---
    if (!user) {
        if (isPremium) {
            requireLogin('Chương này cần trả phí. Vui lòng đăng nhập để mua và đọc tiếp.');
            return;
        }

        // Theo dõi số chương đã đọc của khách trong sessionStorage
        const guestReads = JSON.parse(sessionStorage.getItem('guestReads')) || {};
        const urlParams = new URLSearchParams(window.location.search);
        const storyId = urlParams.get('id');
        
        if (!storyId) return; // Cần storyId để theo dõi

        if (!guestReads[storyId]) {
            guestReads[storyId] = [];
        }

        // Nếu chương chưa được đọc, thêm vào danh sách
        if (!guestReads[storyId].includes(chapterId)) {
            // Nếu đã đọc đủ 5 chương và chương này là chương mới, yêu cầu đăng nhập
            if (guestReads[storyId].length >= 5) {
                requireLogin('Bạn đã đọc hết 5 chương miễn phí. Vui lòng đăng nhập để đọc tiếp.');
                return;
            }
            guestReads[storyId].push(chapterId);
            sessionStorage.setItem('guestReads', JSON.stringify(guestReads));
        }

        window.location.href = `/reader/reader.html?id=${chapterId}`;
        return;
    }
    
    // --- LOGIC CŨ CHO NGƯỜI DÙNG ĐÃ ĐĂNG NHẬP ---
    if (!isPremium) {
        window.location.href = `/reader/reader.html?id=${chapterId}`;
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/chapters/${chapterId}?userId=${user.id}`);
        const data = await response.json();

        if (data && !data.payment_required) {
            window.location.href = `/reader/reader.html?id=${chapterId}`;
        } else {
            const story = data.story;
            const modal = document.getElementById('purchase-confirm-modal');
            const messageEl = document.getElementById('purchase-confirm-message');
            const chapterFee = parseInt(chapterElement.dataset.chapterFee || '0');

            const setupFullPurchaseModal = () => {
                const fullStoryFee = story.full_purchase_fee;
                messageEl.innerHTML = `Bạn xác nhận sử dụng <strong>${fullStoryFee} Coin</strong> để mở khóa cả bộ truyện? Đồng ý mua?`;
                const currentConfirmBtn = document.getElementById('purchase-confirm-btn');
                const newConfirmBtnForFull = currentConfirmBtn.cloneNode(true);
                currentConfirmBtn.parentNode.replaceChild(newConfirmBtnForFull, currentConfirmBtn);
                newConfirmBtnForFull.innerHTML = 'Mua';
                newConfirmBtnForFull.addEventListener('click', () => executeFullStoryPurchase(story.id, fullStoryFee));
            };
            
            let initialMessage = `Bạn sẽ tốn <strong>${chapterFee} Coin</strong> để mở khóa chương này. Đồng ý mua?`;
            if (story && story.full_purchase_fee && story.full_purchase_fee > 0) {
                initialMessage += `<div class="text-sm mt-4 pt-3 border-t border-slate-200 dark:border-slate-700">Hoặc dùng <strong>${story.full_purchase_fee} Coin</strong> để mở khóa cả bộ, bấm <a href="#" id="prompt-full-purchase" class="font-bold text-teal-500 hover:underline">vào đây</a>!</div>`;
            }
            messageEl.innerHTML = initialMessage;
            
            const originalConfirmBtn = document.getElementById('purchase-confirm-btn');
            const newConfirmBtnForSingle = originalConfirmBtn.cloneNode(true);
            originalConfirmBtn.parentNode.replaceChild(newConfirmBtnForSingle, originalConfirmBtn);
            newConfirmBtnForSingle.innerHTML = 'Mua';
            newConfirmBtnForSingle.addEventListener('click', () => executePurchase(chapterId));
            
            const promptFullPurchaseLink = document.getElementById('prompt-full-purchase');
            if (promptFullPurchaseLink) {
                promptFullPurchaseLink.addEventListener('click', (e) => {
                    e.preventDefault();
                    setupFullPurchaseModal();
                });
            }
            
            openModal(modal);
        }
    } catch (error) {
        console.error("Error in handleChapterClick: ", error);
        showAlert('Không thể kiểm tra trạng thái chương. Vui lòng thử lại.', 'error');
    }
}

// --- MAIN EXECUTION ---
document.addEventListener('DOMContentLoaded', async function () {
    let rechargePollingInterval = null;
    let rechargeTimerInterval = null;
    let unreadMessages = 0;
    await loadSharedHTML();

    const userInfoCache = new Map();


    alertModal = document.getElementById('alert-modal');

    let newAvatarFile = null;
    let availableGenres = [];
    let selectedGenres = new Set();
    let selectedStoryIdForUpdate = null;

    const registerForm = document.querySelector('#register-modal form');
    const loginForm = document.querySelector('#login-modal form');
    const logoutBtn = document.getElementById('logout-btn');
    const userMenuButton = document.getElementById('user-menu-button');
    const userDropdownMenu = document.getElementById('user-dropdown-menu');
    const searchInput = document.getElementById('search-input');
    const searchResults = document.getElementById('search-results');
    const registerModal = document.getElementById('register-modal');
    const loginModal = document.getElementById('login-modal');
    const userInfoModal = document.getElementById('user-info-modal');
    const changePasswordModal = document.getElementById('change-password-modal');
    const addStoryMainBtn = document.getElementById('add-story-btn');
    const manageStoryModal = document.getElementById('manage-story-modal');
    const closeManageStoryModalBtn = document.getElementById('close-manage-story-modal-btn');
    const manageStoryModalTitle = document.getElementById('manage-story-modal-title');
    const manageStorySelection = document.getElementById('manage-story-selection');
    const addNewStoryOptionBtn = document.getElementById('add-new-story-option-btn');
    const updateStoryOptionBtn = document.getElementById('update-story-option-btn');
    const addStoryForm = document.getElementById('add-story-form');
    const newStoryCoverPreview = document.getElementById('new-story-cover-preview');
    const updateStoryForm = document.getElementById('update-story-form');
    const searchStoryToUpdateInput = document.getElementById('search-story-to-update');
    const updateStorySearchResults = document.getElementById('update-story-search-results');
    const selectedStoryDetails = document.getElementById('selected-story-details');
    const updateStoryCoverPreview = document.getElementById('update-story-cover-preview');
    const addChapterBtnUpdateStory = document.getElementById('add-chapter-btn-update-story');
    const addChapterModal = document.getElementById('add-chapter-modal');
    const closeAddChapterModalBtn = document.getElementById('close-add-chapter-modal-btn');
    const addChapterForm = document.getElementById('add-chapter-form');
    const alertCloseBtn = document.getElementById('alert-close-btn');
    const purchaseConfirmModal = document.getElementById('purchase-confirm-modal');
    const purchaseCancelBtn = document.getElementById('purchase-cancel-btn');

    const timeAgo = (date) => {
        const seconds = Math.floor((new Date() - new Date(date)) / 1000);
        if (seconds < 60) return "Vừa xong";
        const intervals = { 'năm': 31536000, 'tháng': 2592000, 'ngày': 86400, 'giờ': 3600, 'phút': 60 };
        for (const [unit, secondsInUnit] of Object.entries(intervals)) {
            const interval = Math.floor(seconds / secondsInUnit);
            if (interval >= 1) return `${interval} ${unit} trước`;
        }
        return "Vừa xong";
    };

    async function handleBankTransferTab() {
        if (rechargePollingInterval) clearInterval(rechargePollingInterval);
        if (rechargeTimerInterval) clearInterval(rechargeTimerInterval);

        const loadingEl = document.getElementById('bank-transfer-loading');
        const contentEl = document.getElementById('bank-transfer-content');
        const expiredEl = document.getElementById('bank-transfer-expired');
        const statusEl = document.getElementById('transfer-status');

        loadingEl.style.display = 'block';
        contentEl.style.display = 'none';
        expiredEl.style.display = 'none';
        statusEl.textContent = 'Đang chờ thanh toán...';
        statusEl.className = 'text-center font-semibold text-blue-600 dark:text-blue-400 p-3 rounded-lg bg-blue-50 dark:bg-blue-900/50';

        try {
            const response = await fetch(`${API_BASE_URL}/recharge/generate-qr`, { method: 'POST' });
            if (!response.ok) {
                const errorResult = await response.json();
                throw new Error(errorResult.message || 'Không thể tạo giao dịch.');
            }
            const data = await response.json();

            document.getElementById('qr-code-image').src = data.qrImageUrl;
            document.getElementById('bank-name').textContent = data.bankName;
            document.getElementById('account-number').textContent = data.accountNumber;
            document.getElementById('account-name').textContent = data.accountName;
            document.getElementById('transaction-code').textContent = data.transactionCode;

            loadingEl.style.display = 'none';
            contentEl.style.display = 'grid';

            const timerEl = document.getElementById('transfer-timer');
            rechargeTimerInterval = setInterval(() => {
                const remaining = data.expiresAt - Date.now();
                if (remaining <= 0) {
                    clearInterval(rechargeTimerInterval);
                    timerEl.textContent = "Hết hạn";
                    return;
                }
                const minutes = Math.floor((remaining / 1000 / 60) % 60).toString().padStart(2, '0');
                const seconds = Math.floor((remaining / 1000) % 60).toString().padStart(2, '0');
                timerEl.textContent = `${minutes}:${seconds}`;
            }, 1000);

            rechargePollingInterval = setInterval(async () => {
                try {
                    const checkResponse = await fetch(`${API_BASE_URL}/recharge/check-status`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ transactionCode: data.transactionCode })
                    });
                    const result = await checkResponse.json();

                    if (result.status === 'success') {
                        clearInterval(rechargePollingInterval);
                        clearInterval(rechargeTimerInterval);
                        
                        showAlert(result.message, 'success', () => closeModal(document.getElementById('recharge-modal')));
                        
                        updateUserCoinBalanceUI(result.newBalance);
                        statusEl.textContent = 'Thanh toán thành công!';
                        statusEl.className = 'text-center font-semibold text-green-600 dark:text-green-400 p-3 rounded-lg bg-green-50 dark:bg-green-900/50';
                    } else if (result.status === 'expired') {
                        clearInterval(rechargePollingInterval);
                        clearInterval(rechargeTimerInterval);
                        contentEl.style.display = 'none';
                        expiredEl.style.display = 'block';
                    }
                } catch (pollError) {
                    console.error("Lỗi trong quá trình polling:", pollError);
                }
            }, 5000);

        } catch (error) {
            showAlert(error.message, 'error');
            loadingEl.style.display = 'none';
        }
    }

    document.getElementById('regenerate-qr-btn')?.addEventListener('click', handleBankTransferTab);    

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

    async function loadAvailableGenres() {
        const data = await fetchData('/genres');
        if (data) {
            availableGenres = data;
        }
    }

    async function renderGenres() {
        const container = document.getElementById('new-story-genre-container');
        if (!container) return;
        
        container.innerHTML = '';
        availableGenres.forEach(genre => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = genre.name;
            btn.className = `genre-btn ${selectedGenres.has(genre.name) ? 'selected' : ''}`;
            btn.addEventListener('click', () => {
                selectedGenres.has(genre.name) ? selectedGenres.delete(genre.name) : selectedGenres.add(genre.name);
                renderGenres();
            });
            container.appendChild(btn);
        });

        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.textContent = '+ Thêm';
        addBtn.className = 'genre-btn add-new';
        const input = document.createElement('input');
        input.type = 'text';
        input.placeholder = 'Thể loại mới...';
        input.className = 'hidden w-40 px-3 py-1 border rounded-full bg-transparent focus:outline-none focus:ring-1 focus:ring-pink-500 text-sm';
        
        addBtn.addEventListener('click', () => { 
            addBtn.classList.add('hidden'); 
            input.classList.remove('hidden'); 
            input.focus(); 
        });
        
        const addNewGenre = async () => {
            const newGenreName = input.value.trim();
            if (newGenreName) {
                try {
                    const response = await fetch(`${API_BASE_URL}/genres`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ name: newGenreName })
                    });
                    if (response.ok) {
                        selectedGenres.add(newGenreName);
                        await loadAvailableGenres(); 
                        renderGenres();
                    } else {
                        const result = await response.json();
                        showAlert(result.message || 'Lỗi khi thêm thể loại.', 'error');
                    }
                } catch (err) {
                    showAlert('Không thể kết nối để thêm thể loại.', 'error');
                }
            } else {
                 renderGenres();
            }
        };

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                addNewGenre();
            }
        });
        input.addEventListener('blur', addNewGenre);
        
        container.appendChild(addBtn);
        container.appendChild(input);
    }

    function setupRechargeModal() {
        const rechargeNavLink = document.getElementById('recharge-nav-link');
        const rechargeModal = document.getElementById('recharge-modal');
        const closeRechargeModalBtn = document.getElementById('close-recharge-modal-btn');
        const rechargeNav = document.getElementById('recharge-nav');
        const contentPanels = document.querySelectorAll('.recharge-content-panel');
        const rechargeSubmenuToggle = document.getElementById('nav-recharge-coin');
        const rechargeSubmenu = document.getElementById('recharge-submenu');
        const sidebar = document.getElementById('recharge-sidebar');
        const toggleSidebarBtn = document.getElementById('toggle-sidebar-btn');
        const toggleIcon = toggleSidebarBtn?.querySelector('i');

        const openRechargeModal = () => {
            if (!requireLogin()) return;
            const user = JSON.parse(localStorage.getItem('currentUser'));
            
            document.getElementById('recharge-profile-avatar').src = getImageUrl(user.avatar);
            document.getElementById('recharge-profile-name').textContent = user.display_name;
            document.getElementById('recharge-profile-coins').textContent = (user.coins || 0).toLocaleString();
            
            if (window.innerWidth < 768) {
                sidebar.classList.add('collapsed');
                if (toggleIcon) {
                    toggleIcon.classList.remove('fa-chevron-left');
                    toggleIcon.classList.add('fa-bars');
                }
            } else {
                sidebar.classList.remove('collapsed');
                if (toggleIcon) {
                    toggleIcon.classList.remove('fa-bars');
                    toggleIcon.classList.add('fa-chevron-left');
                }
            }
            
            openModal(rechargeModal);
            document.getElementById('nav-payment-history').click();
        };

        const closeRechargeModal = () => {
            clearInterval(rechargePollingInterval);
            clearInterval(rechargeTimerInterval);
            closeModal(rechargeModal);
        };

        toggleSidebarBtn?.addEventListener('click', () => {
            const isCollapsed = sidebar.classList.toggle('collapsed');
            if (isCollapsed) {
                toggleIcon?.classList.remove('fa-chevron-left');
                toggleIcon?.classList.add('fa-bars');
            } else {
                toggleIcon?.classList.remove('fa-bars');
                toggleIcon?.classList.add('fa-chevron-left');
            }
        });

        rechargeNavLink?.addEventListener('click', (e) => {
            e.preventDefault();
            userDropdownMenu?.classList.add('hidden');
            openRechargeModal();
        });

        closeRechargeModalBtn?.addEventListener('click', closeRechargeModal);

        rechargeSubmenuToggle?.addEventListener('click', () => {
            rechargeSubmenu.classList.toggle('hidden');
            rechargeSubmenuToggle.querySelector('i.fa-chevron-down').classList.toggle('rotate-180');
        });
        
        rechargeNav?.addEventListener('click', (e) => {
            const navItem = e.target.closest('.recharge-nav-item');
            if (!navItem || !navItem.dataset.content) return;

            clearInterval(rechargePollingInterval);
            clearInterval(rechargeTimerInterval);

            e.preventDefault();
            if (navItem.id === 'nav-recharge-coin') return;

            rechargeNav.querySelectorAll('.recharge-nav-item.active').forEach(item => item.classList.remove('active'));
            navItem.classList.add('active');

            const targetContentId = navItem.dataset.content;
            contentPanels.forEach(panel => {
                panel.classList.toggle('hidden', panel.id !== targetContentId);
            });

            if (targetContentId === 'content-bank-transfer') {
                handleBankTransferTab();
            } else if (targetContentId === 'content-history') {
                fetchAndRenderPaymentHistory(1);
            } else if (targetContentId === 'content-purchased') {
                fetchAndRenderPurchasedStories();
            }
            
            if (window.innerWidth < 768 && !sidebar.classList.contains('collapsed')) {
                toggleSidebarBtn.click();
            }
        });
    }

    async function fetchAndRenderPaymentHistory(page = 1) {
        const tableBody = document.getElementById('payment-history-table-body');
        const paginationControls = document.getElementById('history-pagination-controls');
        if (!tableBody || !paginationControls) return;
        const user = JSON.parse(localStorage.getItem('currentUser'));

        tableBody.innerHTML = `<tr><td colspan="5" class="text-center p-6">Đang tải dữ liệu...</td></tr>`;
        paginationControls.innerHTML = '';

        try {
            const response = await fetch(`${API_BASE_URL}/users/${user.id}/payment-history?page=${page}&limit=10`);
            if (!response.ok) throw new Error(`Lỗi mạng: ${response.statusText}`);
            
            const data = await response.json();
            if (data && data.history && data.history.length > 0) {
                tableBody.innerHTML = data.history.map((item, index) => {
                    let statusClass, statusText;
                    switch (item.status) {
                        case 'Completed':
                            statusClass = 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
                            statusText = 'Hoàn thành';
                            break;
                        case 'Failed':
                            statusClass = 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
                            statusText = 'Thất bại';
                            break;
                        default:
                            statusClass = 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300';
                            statusText = 'Đang xử lý';
                    }
                    const itemNumber = ((data.currentPage - 1) * 10) + index + 1;
                    return `<tr class="bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                            <td class="px-6 py-4 font-medium text-slate-900 dark:text-white">${itemNumber}</td>
                            <td class="px-6 py-4">${item.method}</td>
                            <td class="px-6 py-4 font-semibold text-green-600 dark:text-green-400">${item.amount.toLocaleString()} Coin</td>
                            <td class="px-6 py-4">${new Date(item.created_at).toLocaleString('vi-VN')}</td>
                            <td class="px-6 py-4"><span class="px-2 py-1 rounded-full text-xs font-semibold ${statusClass}">${statusText}</span></td>
                        </tr>`;
                }).join('');
            } else {
                tableBody.innerHTML = `<tr><td colspan="5" class="text-center p-6 text-slate-500">Không có lịch sử giao dịch.</td></tr>`;
            }
            if (data.totalPages > 1) {
                for (let i = 1; i <= data.totalPages; i++) {
                    const pageButton = document.createElement('button');
                    pageButton.textContent = i;
                    pageButton.className = `px-4 py-2 rounded-md text-sm font-semibold transition-colors ${i === data.currentPage ? 'bg-pink-500 text-white cursor-default' : 'bg-slate-200 dark:bg-slate-700 hover:bg-pink-200 dark:hover:bg-pink-800/50'}`;
                    pageButton.disabled = i === data.currentPage;
                    pageButton.addEventListener('click', () => fetchAndRenderPaymentHistory(i));
                    paginationControls.appendChild(pageButton);
                }
            }

        } catch (error) {
            console.error("Lỗi khi tải lịch sử thanh toán:", error);
            tableBody.innerHTML = `<tr><td colspan="5" class="text-center p-6 text-red-500">Đã xảy ra lỗi khi tải dữ liệu.</td></tr>`;
        }
    }

    async function fetchAndRenderPurchasedStories() {
        const container = document.getElementById('purchased-stories-list');
        if (!container) return;
        container.innerHTML = `<p class="col-span-full text-center p-6">Đang tải dữ liệu...</p>`;
        container.innerHTML = `<p class="col-span-full text-center p-6 text-slate-500">Bạn chưa mua trọn bộ truyện nào.</p>`;
    }

    async function executeFullStoryPurchase(storyId, storyFee) {
        if (!requireLogin()) return;
        const user = JSON.parse(localStorage.getItem('currentUser'));

        const purchaseConfirmBtn = document.getElementById('purchase-confirm-btn');
        purchaseConfirmBtn.disabled = true;
        purchaseConfirmBtn.innerHTML = `<i class="fas fa-spinner fa-spin mr-2"></i>Đang xử lý...`;

        try {
            const response = await fetch(`${API_BASE_URL}/stories/${storyId}/purchase-full`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: user.id })
            });
            const result = await response.json();
            if (response.ok) {
                if (result.newBalance !== undefined) {
                    updateUserCoinBalanceUI(result.newBalance);
                }
                showAlert(result.message, 'success', () => window.location.reload());
            } else {
                throw new Error(result.message || 'Giao dịch thất bại.');
            }
        } catch (error) {
            showAlert(error.message, 'error');
        } finally {
            closeModal(document.getElementById('purchase-confirm-modal'));
            purchaseConfirmBtn.disabled = false;
            purchaseConfirmBtn.innerHTML = `Mua`;
        }
    }

    function setupGenreSearchModal() {
        const genreBtnHeader = document.getElementById('genre-nav-link');
        const modal = document.getElementById('genre-search-modal');
        const closeBtn = document.getElementById('genre-modal-close-btn');
        const filterInput = document.getElementById('genre-filter-input');
        const listContainer = document.getElementById('genre-list-container');
        const searchBtn = document.getElementById('genre-search-submit-btn');
        const resultsContainer = document.getElementById('genre-search-results-container');
        
        if (!genreBtnHeader || !modal) return;

        let selectedForSearch = new Set();

        const renderGenreList = () => {
            const filterText = filterInput.value.toLowerCase();
            listContainer.innerHTML = '';
            availableGenres
                .filter(genre => genre.name.toLowerCase().includes(filterText))
                .forEach(genre => {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.textContent = genre.name;
                    btn.dataset.genreName = genre.name;
                    btn.className = `genre-select-btn ${selectedForSearch.has(genre.name) ? 'selected' : ''}`;
                    btn.addEventListener('click', () => {
                        selectedForSearch.has(genre.name) ? selectedForSearch.delete(genre.name) : selectedForSearch.add(genre.name);
                        renderGenreList();
                    });
                    listContainer.appendChild(btn);
                });
        };

        genreBtnHeader.addEventListener('click', (e) => {
            e.preventDefault();
            selectedForSearch.clear();
            filterInput.value = '';
            renderGenreList();
            resultsContainer.innerHTML = '<p class="text-center text-slate-500">Hãy chọn thể loại và nhấn tìm kiếm để xem kết quả.</p>';
            openModal(modal);
        });

        closeBtn.addEventListener('click', () => closeModal(modal));
        filterInput.addEventListener('input', renderGenreList);

        searchBtn.addEventListener('click', async () => {
            if (selectedForSearch.size === 0) {
                return showAlert('Vui lòng chọn ít nhất một thể loại.', 'error');
            }
            resultsContainer.innerHTML = '<p class="text-center text-slate-500">Đang tìm kiếm...</p>';
            const genreQuery = Array.from(selectedForSearch).join(',');
            const stories = await fetchData(`/stories/filter-by-genres?genres=${encodeURIComponent(genreQuery)}`);
            
            if (stories && stories.length > 0) {
                resultsContainer.innerHTML = `<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">${stories.map(createGenreResultCard).join('')}</div>`;
            } else {
                resultsContainer.innerHTML = '<p class="text-center text-slate-500">Không tìm thấy truyện nào phù hợp.</p>';
            }
        });
    }

    function createGenreResultCard(story) {
        const averageRating = story.rating_vote_count > 0 
            ? (story.rating_total_points / story.rating_vote_count).toFixed(1) 
            : "0.0";

        return `
        <a href="/profile/profile.html?id=${story.id}" class="flex items-center gap-4 group p-3 rounded-xl bg-white dark:bg-slate-800 shadow-md hover:shadow-lg transition-all duration-300 hover:-translate-y-1 border border-slate-200 dark:border-slate-700">
            <img src="${getImageUrl(story.cover_image, '/images/default-cover.jpg')}" alt="${story.title}" class="w-16 h-24 object-cover rounded-md flex-shrink-0 shadow-sm">
            <div class="overflow-hidden flex-grow">
                <h4 class="font-bold text-md truncate group-hover:text-pink-600 dark:group-hover:text-pink-400 transition-colors">${story.title}</h4>
                <div class="text-sm text-slate-500 dark:text-slate-400 mt-2 space-y-1.5">
                    <div class="flex items-center justify-between">
                        <span class="flex items-center gap-1.5"><i class="fas fa-star text-yellow-400"></i> ${averageRating}</span>
                        <span class="flex items-center gap-1.5"><i class="fas fa-eye"></i> ${(story.views || 0).toLocaleString()}</span>
                    </div>
                    <div class="flex items-center gap-1.5"><i class="fas fa-clock"></i> ${new Date(story.updated_at).toLocaleDateString('vi-VN')}</div>
                </div>
            </div>
        </a>`;
    }

    function setupMobileMenu() {
        const mobileMenuButton = document.getElementById('mobile-menu-button');
        const mobileMenu = document.getElementById('mobile-menu');

        if (!mobileMenuButton || !mobileMenu) return;

        mobileMenuButton.addEventListener('click', (e) => {
            e.stopPropagation();
            mobileMenu.classList.toggle('hidden');
            const icon = mobileMenuButton.querySelector('i');
            if (icon) {
                icon.classList.toggle('fa-bars');
                icon.classList.toggle('fa-times');
            }
        });

        const setupMobileLink = (mobileId, desktopId) => {
            const mobileLink = document.getElementById(mobileId);
            const desktopLink = document.getElementById(desktopId);
            if (mobileLink && desktopLink) {
                mobileLink.addEventListener('click', (e) => {
                    e.preventDefault();
                    desktopLink.click();
                    mobileMenu.classList.add('hidden');
                    const icon = mobileMenuButton.querySelector('i');
                    if(icon) {
                        icon.classList.add('fa-bars');
                        icon.classList.remove('fa-times');
                    }
                });
            }
        };

        setupMobileLink('mobile-genre-nav-link', 'genre-nav-link');
        setupMobileLink('mobile-favorites-nav-link', 'favorites-nav-link');
        setupMobileLink('mobile-history-nav-link', 'history-nav-link');

        const mobileSearchInput = document.getElementById('mobile-search-input');
        const mobileSearchResults = document.getElementById('mobile-search-results');
        
        if (mobileSearchInput && mobileSearchResults) {
            mobileSearchInput.addEventListener('input', async (e) => {
                const query = e.target.value.trim();
                if (query.length < 2) {
                    mobileSearchResults.classList.add('hidden');
                    return;
                }
                const stories = await fetchData(`/stories/search?q=${encodeURIComponent(query)}`);
                if (stories && stories.length > 0) {
                    mobileSearchResults.innerHTML = stories.map(story => `<a href="/profile/profile.html?id=${story.id}" class="flex items-center p-2 hover:bg-slate-100 dark:hover:bg-slate-700 border-b border-slate-100 dark:border-slate-700 last:border-b-0"><img src="${getImageUrl(story.cover_image, '/images/default-cover.jpg')}" alt="${story.title}" class="w-12 h-16 object-cover rounded-md mr-4 flex-shrink-0"><span class="font-semibold text-slate-800 dark:text-slate-200">${story.title}</span></a>`).join('');
                    mobileSearchResults.classList.remove('hidden');
                } else {
                    mobileSearchResults.innerHTML = '<p class="p-4 text-center text-slate-500">Không tìm thấy truyện nào.</p>';
                    mobileSearchResults.classList.remove('hidden');
                }
            });
        }
    }

    function setupFavoritesModal() {
        const favLink = document.getElementById('favorites-nav-link');
        const modal = document.getElementById('favorites-modal');
        const closeBtn = document.getElementById('favorites-modal-close-btn');
        const container = document.getElementById('favorites-list-container');
    
        if (!favLink || !modal || !closeBtn || !container) return;
    
        favLink.addEventListener('click', async (e) => {
            e.preventDefault();
            if (!requireLogin('Vui lòng đăng nhập để xem danh sách yêu thích.')) return;
            const user = JSON.parse(localStorage.getItem('currentUser'));
    
            openModal(modal);
            container.innerHTML = '<p class="text-center text-slate-500">Đang tải...</p>';
    
            const favoriteStories = await fetchData(`/users/${user.id}/favorites`);
    
            if (favoriteStories && favoriteStories.length > 0) {
                container.innerHTML = `<div class="space-y-4">${favoriteStories.map(createCompactStoryCard).join('')}</div>`;
            } else {
                container.innerHTML = '<p class="text-center text-slate-500">Bạn chưa có truyện yêu thích nào.</p>';
            }
        });
    
        closeBtn.addEventListener('click', () => closeModal(modal));
    }

    function setupHistoryModal() {
        const historyLink = document.getElementById('history-nav-link');
        const modal = document.getElementById('history-modal');
        const closeBtn = document.getElementById('history-modal-close-btn');
        const container = document.getElementById('history-list-container');

        if (!historyLink || !modal || !closeBtn || !container) return;

        historyLink.addEventListener('click', async (e) => {
            e.preventDefault();
            if (!requireLogin('Vui lòng đăng nhập để xem lịch sử đọc.')) return;
            const user = JSON.parse(localStorage.getItem('currentUser'));

            openModal(modal);
            container.innerHTML = '<p class="text-center text-slate-500">Đang tải...</p>';

            const historyStories = await fetchData(`/users/${user.id}/history`);

            if (historyStories && historyStories.length > 0) {
                container.innerHTML = `<div class="space-y-4">${historyStories.map(createHistoryStoryCard).join('')}</div>`;
            } else {
                container.innerHTML = '<p class="text-center text-slate-500">Bạn chưa đọc truyện nào.</p>';
            }
        });

        closeBtn.addEventListener('click', () => closeModal(modal));
    }

    function updateUserUI(user) {
        document.body.classList.add('logged-in');
        document.body.classList.remove('logged-out');

        const userView = document.getElementById('user-view');
        if (!userView) return;

        // Get role configuration, default to "Thành viên" if role is not found
        const roleConfig = userRoles[user.role] || userRoles['Thành viên'];
        const vipConfig = userRoles['Thành viên VIP'];

        // Determine the final display configuration
        const displayConfig = user.vip_status && user.role === 'Thành viên' ? vipConfig : roleConfig;
        const displayName = (displayConfig.icon ? `${displayConfig.icon} ` : '') + user.display_name;

        document.getElementById('user-avatar').src = getImageUrl(user.avatar);
        const userNameElement = document.getElementById('user-display-name');
        userNameElement.textContent = displayName;
        userNameElement.style.color = displayConfig.color;

        const userVipStatus = document.getElementById('user-vip-status');
        if (user.role === 'Admin' || user.role === 'Quản trị viên') {
            userVipStatus.textContent = user.role;
            userVipStatus.style.color = displayConfig.color;
        } else {
            userVipStatus.textContent = user.vip_status ? 'Thành viên VIP' : 'Thành viên';
            userVipStatus.style.color = user.vip_status ? vipConfig.color : 'inherit';
        }
        document.getElementById('user-coins').innerHTML = `🪙 ${(user.coins || 0).toLocaleString()}`;

        const addStoryMainBtn = document.getElementById('add-story-btn');
        if (addStoryMainBtn) {
            addStoryMainBtn.classList.toggle('hidden', user.role !== 'Admin' && user.role !== 'Quản trị viên');
        }
        const translateLink = document.getElementById('translate-nav-link');
        if (translateLink) {
            translateLink.classList.toggle('hidden', user.role !== 'Admin' && user.role !== 'Quản trị viên');
        }

        document.getElementById('mobile-guest-actions')?.classList.add('hidden');
    }

    function resetToGuestUI() {
        document.body.classList.add('logged-out');
        document.body.classList.remove('logged-in');
        document.getElementById('mobile-guest-actions')?.classList.remove('hidden');
    }
    
    function populateUserInfoModal() {
        const user = JSON.parse(localStorage.getItem('currentUser'));
        if (!user) return;
        document.getElementById('modal-user-avatar').src = getImageUrl(user.avatar);
        document.getElementById('modal-user-name').textContent = user.display_name;
        document.getElementById('modal-display-name-input').value = user.display_name;
        document.getElementById('modal-user-email').value = user.email;
        document.getElementById('modal-user-coins').textContent = (user.coins || 0).toLocaleString();
        document.getElementById('modal-stats-week').textContent = (user.interaction_points_week || 0).toLocaleString();
        document.getElementById('modal-stats-month').textContent = (user.interaction_points_month || 0).toLocaleString();
        document.getElementById('modal-stats-total').textContent = (user.interaction_points_all_time || 0).toLocaleString();
        document.getElementById('modal-user-level').textContent = user.level || 1;
        const roleText = (user.role === 'Admin' || user.role === 'Quản trị viên') 
            ? user.role 
            : (user.vip_status ? '💎 Thành viên VIP' : 'Thành viên');
        document.getElementById('modal-user-vip-status').textContent = roleText;
    }

    async function handleRegisterSubmit(e) {
        e.preventDefault();
        const formData = new FormData(registerForm);
        const data = Object.fromEntries(formData.entries());
        if (data.password !== data.confirm_password) return showAlert('Mật khẩu nhập lại không khớp!', 'error');
        try {
            const response = await fetch(`${API_BASE_URL}/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
            const result = await response.json();
            if (response.ok) {
                showAlert('Đăng ký thành công! Vui lòng đăng nhập.', 'success');
                closeModal(registerModal);
                openModal(loginModal);
            } else {
                showAlert(result.message || 'Có lỗi xảy ra', 'error');
            }
        } catch (error) { showAlert('Không thể kết nối đến máy chủ.', 'error'); }
    }

    async function handleLoginSubmit(e) {
        e.preventDefault();
        const formData = new FormData(loginForm);
        const data = Object.fromEntries(formData.entries());
        try {
            const response = await fetch(`${API_BASE_URL}/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
            const result = await response.json();
            if (response.ok) {
                localStorage.setItem('currentUser', JSON.stringify(result.user));
                closeModal(loginModal);
                showAlert(result.message, 'success', () => window.location.reload());
            } else {
                showAlert(result.message || 'Có lỗi xảy ra', 'error');
            }
        } catch (error) { showAlert('Không thể kết nối đến máy chủ.', 'error'); }
    }
    
    async function handleSaveUserInfo() {
        if (!requireLogin()) return;
        const user = JSON.parse(localStorage.getItem('currentUser'));
        const newDisplayName = document.getElementById('modal-display-name-input').value;
        const formData = new FormData();
        formData.append('display_name', newDisplayName);
        if (newAvatarFile) formData.append('avatar', newAvatarFile);
        try {
            const response = await fetch(`${API_BASE_URL}/users/${user.id}/profile`, { method: 'PUT', body: formData });
            const result = await response.json();
            if (response.ok) {
                localStorage.setItem('currentUser', JSON.stringify(result.user));
                updateUserUI(result.user);
                closeModal(userInfoModal);
                showAlert('Đã cập nhật thành công!', 'success');
                newAvatarFile = null;
            } else {
                showAlert(result.message || 'Có lỗi xảy ra', 'error');
            }
        } catch (error) { showAlert('Không thể kết nối để lưu thay đổi.', 'error'); }
    }

    async function handleChangePassword(e) {
        e.preventDefault();
        if (!requireLogin()) return;
        const user = JSON.parse(localStorage.getItem('currentUser'));
        const formData = new FormData(document.getElementById('change-password-form'));
        const newPassword = formData.get('new_password');
        const confirmPassword = formData.get('confirm_new_password');
        if (newPassword !== confirmPassword) return showAlert('Mật khẩu nhập lại không khớp!', 'error');
        try {
            const response = await fetch(`${API_BASE_URL}/users/${user.id}/password`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ new_password: newPassword })
            });
            const result = await response.json();
            if (response.ok) {
                closeModal(changePasswordModal);
                showAlert(result.message, 'success');
            } else {
                showAlert(result.message, 'error');
            }
        } catch (error) { showAlert('Không thể kết nối để đổi mật khẩu.', 'error'); }
    }

    const handleCommentSection = () => {
        const commentBox = document.getElementById('comment-box');
        const loginToComment = document.getElementById('login-to-comment');
        if (localStorage.getItem('currentUser')) {
            commentBox?.classList.remove('hidden');
            loginToComment?.classList.add('hidden');
        } else {
            commentBox?.classList.add('hidden');
            loginToComment?.classList.remove('hidden');
        }
    };
    
    function setupUserInfoPopup() {
        const popup = document.getElementById('user-info-popup');
        if (!popup) return;

        document.addEventListener('click', (e) => {
            const userLink = e.target.closest('.user-info-link');
            const isClickInsidePopup = popup.contains(e.target);

            // Ẩn popup nếu người dùng bấm ra ngoài
            // và không phải bấm vào một link người dùng khác
            if (!isClickInsidePopup && !userLink) {
                popup.classList.add('hidden');
                return;
            }
            
            // Nếu bấm vào link người dùng, thì hiển thị popup
            if (userLink) {
                e.preventDefault();
                const userId = parseInt(userLink.dataset.userId, 10);
                const userData = userInfoCache.get(userId);

                if (!userData) {
                    console.error(`Popup Error: Dữ liệu cho user ID: ${userId} không có trong cache.`);
                    popup.classList.add('hidden'); // Đảm bảo popup được ẩn nếu không có dữ liệu
                    return;
                }

                // 1. Điền dữ liệu vào popup
                document.getElementById('popup-user-avatar').src = getImageUrl(userData.avatar || null);
                document.getElementById('popup-user-name').textContent = userData.display_name || 'Không rõ';
                document.getElementById('popup-user-level').textContent = `Level ${userData.level || 1}`;
                document.getElementById('popup-user-role').textContent = userData.role || 'Thành viên';
                document.getElementById('popup-user-points').textContent = (userData.interaction_points_all_time || 0).toLocaleString();

                // 2. Xóa class 'hidden' ĐỂ popup có kích thước và vị trí trong layout
                popup.classList.remove('hidden'); 

                // 3. Tính toán và thiết lập vị trí chính xác cho popup
                // Phải thực hiện sau khi xóa class 'hidden'
                const rect = userLink.getBoundingClientRect();
                popup.style.top = `${rect.top + window.scrollY - popup.offsetHeight - 10}px`;
                popup.style.left = `${rect.left + window.scrollX + (rect.width / 2) - (popup.offsetWidth / 2)}px`;
            }
        });
    }

    const renderComments = (comments, container, isReply = false) => {
        const currentUser = JSON.parse(localStorage.getItem('currentUser'));
        const isAdmin = currentUser && (currentUser.role === 'Admin' || currentUser.role === 'Quản trị viên');
        if (!container) return;
        if (isReply) comments.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
        
        container.innerHTML = comments.map(comment => {
            // Cache user info
            userInfoCache.set(comment.user_id, {
                avatar: comment.avatar,
                display_name: comment.display_name,
                level: comment.level,
                role: comment.role,
                vip_status: comment.vip_status, // Make sure to cache vip_status
                interaction_points_all_time: comment.interaction_points_all_time
            });

            // Get role configuration
            const roleConfig = userRoles[comment.role] || userRoles['Thành viên'];
            const vipConfig = userRoles['Thành viên VIP'];
            const displayConfig = comment.vip_status && comment.role === 'Thành viên' ? vipConfig : roleConfig;
            const displayNameWithIcon = (displayConfig.icon ? `${displayConfig.icon} ` : '') + comment.display_name;

            return `
            <div class="comment-container" data-comment-id="${comment.id}">
                <div class="flex items-start gap-3">
                    <img src="${getImageUrl(comment.avatar)}" alt="Avatar" class="w-10 h-10 rounded-full object-cover flex-shrink-0 user-info-link cursor-pointer" data-user-id="${comment.user_id}">
                    <div class="flex-1">
                        <div class="bg-slate-100 dark:bg-slate-700/50 rounded-lg px-4 py-2">
                            <div class="flex items-center justify-between">
                                <a href="#" class="font-bold user-info-link" data-user-id="${comment.user_id}" style="color: ${displayConfig.color};">
                                    ${displayNameWithIcon}
                                </a>
                                <span class="text-xs text-slate-500 dark:text-slate-400">${timeAgo(comment.created_at)}</span>
                            </div>
                            <p class="text-slate-700 dark:text-slate-300 whitespace-pre-wrap mt-1">${comment.content}</p>
                        </div>
                        <div class="actions text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-4">
                            <button class="like-btn hover:text-pink-600 ${comment.liked_by_user ? 'text-pink-600' : ''}">
                                <i class="fas fa-heart mr-1"></i>Thích (${comment.like_count})
                            </button>
                            <button class="reply-btn hover:text-pink-600">
                                <i class="fas fa-reply mr-1"></i>Trả lời
                            </button>
                            ${isAdmin ? `<button class="delete-btn text-red-500 hover:text-red-700"><i class="fas fa-trash-alt mr-1"></i>Xóa</button>` : ''}
                        </div>
                        <div class="reply-form-container mt-2"></div>
                        <div class="replies-container mt-3 pl-5 border-l-2 border-slate-200 dark:border-slate-700 space-y-3"></div>
                    </div>
                </div>
            </div>`;
        }).join('');

        // Handle recursion for replies
        comments.forEach(comment => {
            if (comment.children && comment.children.length > 0) {
                const repliesContainer = container.querySelector(`.comment-container[data-comment-id="${comment.id}"] .replies-container`);
                if (repliesContainer) renderComments(comment.children, repliesContainer, true);
            }
        });
    }


    async function loadComments(storyId) {
        const commentListContainer = document.getElementById('comment-list-container');
        if (!commentListContainer) return;
        const user = JSON.parse(localStorage.getItem('currentUser'));
        const userId = user ? user.id : null;
        const endpoint = `/stories/${storyId}/comments${userId ? '?userId=' + userId : ''}`;
        try {
            const commentData = await fetchData(endpoint);
            if (commentData && commentData.length > 0) {
                renderComments(commentData, commentListContainer);
            } else {
                commentListContainer.innerHTML = '<p class="text-center text-slate-500">Chưa có bình luận nào. Hãy là người đầu tiên!</p>';
            }
        } catch (error) {
            console.error("Could not load comments:", error);
            commentListContainer.innerHTML = '<p class="text-center text-red-500">Lỗi khi tải bình luận.</p>';
        }
    }
    
    window.initializeCommentSystem = (storyId) => {
        const submitCommentBtn = document.getElementById('submit-comment-btn');
        const commentListContainer = document.getElementById('comment-list-container');
        handleCommentSection();
        loadComments(storyId);
        submitCommentBtn?.addEventListener('click', async () => {
            if (!requireLogin('Vui lòng đăng nhập để bình luận.')) return;
            const textarea = document.getElementById('comment-textarea');
            const content = textarea.value.trim();
            const user = JSON.parse(localStorage.getItem('currentUser'));
            if (!content) return showAlert('Vui lòng nhập nội dung bình luận.', 'error');
            try {
                const response = await fetch(`${API_BASE_URL}/stories/${storyId}/comments`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ userId: user.id, content: content, parent_id: null })
                });
                if (response.ok) {
                    textarea.value = '';
                    await loadComments(storyId);
                } else {
                    const result = await response.json();
                    showAlert(result.message || 'Có lỗi xảy ra', 'error');
                }
            } catch (error) {
                showAlert('Không thể kết nối đến máy chủ.', 'error');
            }
        });
        commentListContainer?.addEventListener('click', async (e) => {
            const user = JSON.parse(localStorage.getItem('currentUser'));
            const likeBtn = e.target.closest('.like-btn');
            if (likeBtn) {
                e.preventDefault();
                if (!requireLogin('Vui lòng đăng nhập để thích bình luận.')) return;
                const commentId = likeBtn.closest('.comment-container').dataset.commentId;
                try {
                    const response = await fetch(`${API_BASE_URL}/comments/${commentId}/like`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ userId: user.id })
                    });
                    if (response.ok) await loadComments(storyId);
                } catch (error) { showAlert('Lỗi khi thích bình luận.', 'error'); }
            }
            const replyBtn = e.target.closest('.reply-btn');
            if (replyBtn) {
                e.preventDefault();
                if (!requireLogin('Vui lòng đăng nhập để trả lời.')) return;
                const replyFormContainer = replyBtn.closest('.comment-container').querySelector('.reply-form-container');
                if (replyFormContainer.innerHTML !== '') {
                    replyFormContainer.innerHTML = '';
                    return;
                }
                replyFormContainer.innerHTML = `<div class="reply-form flex items-start gap-2"><img src="${getImageUrl(user.avatar)}" class="w-8 h-8 rounded-full object-cover"><div class="flex-1"><textarea class="w-full p-2 border rounded-lg bg-slate-50 dark:bg-slate-700 dark:border-slate-600 focus:outline-none focus:ring-1 focus:ring-pink-500 text-sm" rows="2" placeholder="Viết câu trả lời..."></textarea><div class="text-right mt-1.5"><button class="cancel-reply-btn text-xs font-semibold px-3 py-1 rounded hover:bg-slate-200 dark:hover:bg-slate-600">Hủy</button><button class="submit-reply-btn text-xs font-bold px-3 py-1 rounded bg-pink-500 hover:bg-pink-600 text-white">Gửi</button></div></div></div>`;
            }
            const submitReplyBtn = e.target.closest('.submit-reply-btn');
            if (submitReplyBtn) {
                e.preventDefault();
                if (!requireLogin()) return;
                const formDiv = submitReplyBtn.closest('.reply-form');
                const content = formDiv.querySelector('textarea').value.trim();
                if (!content) return showAlert('Vui lòng nhập nội dung.', 'error');
                const parentId = formDiv.closest('.comment-container').dataset.commentId;
                try {
                    const response = await fetch(`${API_BASE_URL}/stories/${storyId}/comments`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ userId: user.id, content: content, parent_id: parentId })
                    });
                    if (response.ok) await loadComments(storyId);
                } catch (error) { showAlert('Lỗi khi gửi trả lời.', 'error'); }
            }
            const cancelReplyBtn = e.target.closest('.cancel-reply-btn');
            if (cancelReplyBtn) {
                cancelReplyBtn.closest('.reply-form-container').innerHTML = '';
            }
            const deleteBtn = e.target.closest('.delete-btn');
            if (deleteBtn) {
                e.preventDefault();
                if (!requireLogin()) return;
                if (!confirm('Bạn có chắc chắn muốn xóa bình luận này không?')) return;
                const commentId = deleteBtn.closest('.comment-container').dataset.commentId;
                try {
                    const response = await fetch(`${API_BASE_URL}/comments/${commentId}`, {
                        method: 'DELETE',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ userId: user.id })
                    });
                    const result = await response.json();
                    if (response.ok) {
                        showAlert(result.message, 'success');
                        await loadComments(storyId);
                    } else {
                        showAlert(result.message, 'error');
                    }
                } catch (error) { showAlert('Lỗi khi xóa bình luận.', 'error'); }
            }
        });
    };
    
    function showManageStorySelection() {
        if (!manageStoryModalTitle || !manageStorySelection || !addStoryForm || !updateStoryForm) return;
        manageStoryModalTitle.textContent = 'Quản lý truyện';
        manageStorySelection.classList.remove('hidden');
        addStoryForm.classList.add('hidden');
        updateStoryForm.classList.add('hidden');
        selectedStoryDetails?.classList.add('hidden');
        updateStorySearchResults?.classList.add('hidden');
        if (searchStoryToUpdateInput) searchStoryToUpdateInput.value = '';
    }

    function showAddNewStoryForm() {
        if (!manageStoryModalTitle || !manageStorySelection || !addStoryForm || !updateStoryForm) return;
        manageStoryModalTitle.textContent = 'Thêm truyện mới';
        manageStorySelection.classList.add('hidden');
        addStoryForm.classList.remove('hidden');
        updateStoryForm.classList.add('hidden');
        addStoryForm.reset();
        newStoryCoverPreview?.classList.add('hidden');
        if (newStoryCoverPreview) newStoryCoverPreview.src = '#';
        selectedGenres.clear();
        renderGenres();
    }

    function showUpdateStoryForm() {
        if (!manageStoryModalTitle || !manageStorySelection || !addStoryForm || !updateStoryForm) return;
        manageStoryModalTitle.textContent = 'Cập nhật truyện';
        manageStorySelection.classList.add('hidden');
        addStoryForm.classList.add('hidden');
        updateStoryForm.classList.remove('hidden');
        selectedStoryDetails?.classList.add('hidden');
        updateStorySearchResults?.classList.add('hidden');
        if(searchStoryToUpdateInput) searchStoryToUpdateInput.value = '';
    }

    async function handleAddNewStory(e) {
        e.preventDefault();
        if (!requireLogin()) return;
        const user = JSON.parse(localStorage.getItem('currentUser'));
        const formData = new FormData(addStoryForm);
        formData.append('genre', Array.from(selectedGenres).join(', '));
        formData.append('author_id', user.id);

        const chapterFile = formData.get('chapter_file');
        if (chapterFile && chapterFile.size === 0) {
            formData.delete('chapter_file');
        }

        if (!formData.get('title') || !formData.get('author') || !formData.get('synopsis')) {
            return showAlert('Vui lòng điền đầy đủ Tên, Tác giả và Giới thiệu.', 'error');
        }
        try {
            const response = await fetch(`${API_BASE_URL}/stories`, { method: 'POST', body: formData });
            const result = await response.json();
            if (response.ok) {
                showAlert('Thêm truyện mới thành công!', 'success', () => closeModal(manageStoryModal));
            } else {
                showAlert(result.message || 'Lỗi khi thêm truyện.', 'error');
            }
        } catch (error) { showAlert('Không thể kết nối.', 'error'); }
    }

    async function handleUpdateStory(e) {
        e.preventDefault();
        if (!requireLogin()) return;
        if (!selectedStoryIdForUpdate) return showAlert('Vui lòng chọn truyện để cập nhật.', 'error');
        const formData = new FormData(updateStoryForm);
        if (!formData.get('title') || !formData.get('author') || !formData.get('synopsis')) {
            return showAlert('Vui lòng điền đủ thông tin.', 'error');
        }
        try {
            const response = await fetch(`${API_BASE_URL}/stories/${selectedStoryIdForUpdate}`, { method: 'PUT', body: formData });
            const result = await response.json();
            if (response.ok) {
                showAlert('Cập nhật truyện thành công!', 'success', () => {
                    closeModal(manageStoryModal);
                    location.reload();
                });
            } else {
                showAlert(result.message || 'Lỗi khi cập nhật.', 'error');
            }
        } catch (error) { showAlert('Không thể kết nối.', 'error'); }
    }

    async function handleAddSingleChapter(e) {
        e.preventDefault();
        if (!requireLogin()) return;
        if (!selectedStoryIdForUpdate) {
            return showAlert('Vui lòng chọn truyện từ mục "Cập nhật truyện" trước.', 'error');
        }
    
        const singleFileInput = document.getElementById('chapter-file');
        const isPremiumCheckbox = document.getElementById('is-premium-toggle');
        
        if (!singleFileInput.files || singleFileInput.files.length === 0) {
            return showAlert('Vui lòng chọn một tệp chapter duy nhất để tải lên.', 'error');
        }

        const formData = new FormData();
        formData.append('chapter_file', singleFileInput.files[0]);
        if (isPremiumCheckbox.checked) {
            formData.append('is_premium', 'on');
        }

        try {
            const url = `${API_BASE_URL}/stories/${selectedStoryIdForUpdate}/chapters`;
            const response = await fetch(url, { method: 'POST', body: formData });
            const result = await response.json();

            if (response.ok) {
                closeModal(addChapterModal);
                showAlert(result.message || 'Thêm chapter thành công!', 'success', () => location.reload());
            } else {
                showAlert(result.message || 'Có lỗi xảy ra khi thêm chapter.', 'error');
            }
        } catch (error) {
            showAlert('Không thể kết nối để thêm chapter.', 'error');
        }
    }

    async function handleFolderSelection(event) {
        if (!selectedStoryIdForUpdate) {
            return showAlert('Vui lòng chọn một truyện từ mục "Cập nhật truyện" trước khi thêm folder.', 'error');
        }
        const files = Array.from(event.target.files);
        if (files.length === 0) return;

        const chapterFiles = files.map(file => {
            const match = file.name.match(/(\d+)/);
            if (match) {
                return { file, number: parseInt(match[0], 10) };
            }
            return null;
        }).filter(Boolean);

        if (chapterFiles.length === 0) {
            return showAlert('Không tìm thấy file chapter nào có số trong tên (ví dụ: Chương 1.docx).', 'error');
        }

        chapterFiles.sort((a, b) => a.number - b.number);

        for (let i = 0; i < chapterFiles.length - 1; i++) {
            if (chapterFiles[i+1].number - chapterFiles[i].number > 1) {
                const missingChapter = chapterFiles[i].number + 1;
                event.target.value = ''; // Reset input
                return showAlert(`Đã thiếu chương ${missingChapter} trong Folder này. Quá trình tải lên đã bị dừng.`, 'error');
            }
        }
        
        const formData = new FormData();
        const isPremiumCheckbox = document.getElementById('is-premium-toggle');
        if (isPremiumCheckbox?.checked) {
            formData.append('is_premium', 'on');
        }
        chapterFiles.forEach(item => {
            formData.append('chapter_files', item.file);
        });
        
        showAlert(`Đã tìm thấy ${chapterFiles.length} chapter. Bắt đầu tải lên...`, 'success');
        await handleBatchChapterUpload(formData, selectedStoryIdForUpdate);
        event.target.value = ''; // Reset input
    }

    async function handleBatchChapterUpload(formData, storyId) {
        try {
            const response = await fetch(`${API_BASE_URL}/stories/${storyId}/batch-chapters`, {
                method: 'POST',
                body: formData,
            });
            const result = await response.json();
            if (response.ok) {
                closeModal(document.getElementById('add-chapter-modal'));
                closeModal(document.getElementById('manage-story-modal'));
                showAlert(result.message, 'success', () => window.location.reload());
            } else {
                showAlert(result.message || 'Tải lên hàng loạt thất bại.', 'error');
            }
        } catch (error) {
            showAlert('Lỗi kết nối khi tải lên hàng loạt chapter.', 'error');
        }
    }

    function setupAuthEventListeners() {
        document.getElementById('register-btn')?.addEventListener('click', (e) => { e.preventDefault(); openModal(registerModal); });
        document.getElementById('login-btn')?.addEventListener('click', (e) => { e.preventDefault(); openModal(loginModal); });
        document.getElementById('login-from-comment-btn')?.addEventListener('click', (e) => { e.preventDefault(); openModal(loginModal); });
        document.getElementById('close-modal-btn')?.addEventListener('click', () => closeModal(registerModal));
        document.getElementById('close-login-modal-btn')?.addEventListener('click', () => closeModal(loginModal));
        document.getElementById('show-register-modal-link')?.addEventListener('click', (e) => { e.preventDefault(); closeModal(loginModal); openModal(registerModal); });
        registerForm?.addEventListener('submit', handleRegisterSubmit);
        loginForm?.addEventListener('submit', handleLoginSubmit);
        logoutBtn?.addEventListener('click', async (e) => {
            e.preventDefault();
            try {
                const response = await fetch(`${API_BASE_URL}/logout`, { method: 'POST' });
                const result = await response.json();
                
                if(response.ok) {
                    localStorage.removeItem('currentUser');
                    userDropdownMenu?.classList.add('hidden');
                    showAlert(result.message, 'success', () => window.location.href = '/index.html');
                } else {
                    showAlert(result.message, 'error');
                }
            } catch (error) {
                showAlert('Lỗi kết nối khi đăng xuất.', 'error');
            }
        });
        userMenuButton?.addEventListener('click', (e) => { e.stopPropagation(); userDropdownMenu?.classList.toggle('hidden'); });
        document.addEventListener('click', (e) => {
            if (userDropdownMenu && !userDropdownMenu.classList.contains('hidden') && !userMenuButton?.contains(e.target) && !userDropdownMenu.contains(e.target)) {
                userDropdownMenu.classList.add('hidden');
            }
        });
        document.getElementById('user-info-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            populateUserInfoModal();
            userDropdownMenu?.classList.add('hidden');
            openModal(userInfoModal);
        });
        document.getElementById('close-user-info-modal-btn')?.addEventListener('click', () => closeModal(userInfoModal));
        document.getElementById('change-avatar-btn')?.addEventListener('click', () => document.getElementById('avatar-upload-input')?.click());
        document.getElementById('avatar-upload-input')?.addEventListener('change', (event) => {
            const file = event.target.files[0];
            if (file) {
                newAvatarFile = file;
                const reader = new FileReader();
                reader.onload = (e) => { document.getElementById('modal-user-avatar').src = e.target.result; };
                reader.readAsDataURL(file);
            }
        });
        document.getElementById('save-user-info-btn')?.addEventListener('click', handleSaveUserInfo);
        document.getElementById('change-password-btn')?.addEventListener('click', () => { closeModal(userInfoModal); openModal(changePasswordModal); });
        document.getElementById('close-password-modal-btn')?.addEventListener('click', () => closeModal(changePasswordModal));
        document.getElementById('change-password-form')?.addEventListener('submit', handleChangePassword);
    }
    
    function setupSearch() {
        if (!searchInput || !searchResults) return;
        searchInput.addEventListener('input', async (e) => {
            const query = e.target.value.trim();
            if (query.length < 2) {
                searchResults.classList.add('hidden');
                return;
            }
            const stories = await fetchData(`/stories/search?q=${encodeURIComponent(query)}`);
            if (stories && stories.length > 0) {
                searchResults.innerHTML = stories.map(story => `<a href="/profile/profile.html?id=${story.id}" class="flex items-center p-2 hover:bg-slate-100 dark:hover:bg-slate-700 border-b border-slate-100 dark:border-slate-700 last:border-b-0"><img src="${getImageUrl(story.cover_image, '/images/default-cover.jpg')}" alt="${story.title}" class="w-12 h-16 object-cover rounded-md mr-4 flex-shrink-0"><span class="font-semibold text-slate-800 dark:text-slate-200">${story.title}</span></a>`).join('');
                searchResults.classList.remove('hidden');
            } else {
                searchResults.innerHTML = '<p class="p-4 text-center text-slate-500">Không tìm thấy truyện nào.</p>';
                searchResults.classList.remove('hidden');
            }
        });
        document.addEventListener('click', (e) => {
            if (!searchResults.contains(e.target) && e.target !== searchInput) {
                searchResults.classList.add('hidden');
            }
        });
    }

    function setupThemeAndScroll() {
        const themeToggleBtn = document.getElementById('theme-toggle-btn');
        const scrollToTopBtn = document.getElementById('scroll-to-top-btn');
        const themeToggleIcon = document.getElementById('theme-toggle-icon');
        const htmlTag = document.documentElement;
        const applyTheme = (isDark) => {
            htmlTag.classList.toggle('dark', isDark);
            localStorage.setItem('theme', isDark ? 'dark' : 'light');
            if(themeToggleIcon) {
                themeToggleIcon.classList.toggle('fa-moon', !isDark);
                themeToggleIcon.classList.toggle('fa-sun', isDark);
            }
        };
        themeToggleBtn?.addEventListener('click', () => applyTheme(!htmlTag.classList.contains('dark')));
        window.addEventListener('scroll', () => scrollToTopBtn?.classList.toggle('hidden', window.scrollY <= 300));
        scrollToTopBtn?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
        if(themeToggleIcon) {
            themeToggleIcon.classList.toggle('fa-sun', htmlTag.classList.contains('dark'));
            themeToggleIcon.classList.toggle('fa-moon', !htmlTag.classList.contains('dark'));
        }
    }

    function setupPasswordToggles() {
        document.querySelectorAll('[data-toggle-password]').forEach(btn => {
            btn.addEventListener('click', () => {
                const passwordInput = btn.closest('.relative').querySelector('[data-password-input]');
                const icon = btn.querySelector('i');
                if (passwordInput.type === 'password') {
                    passwordInput.type = 'text';
                    icon.classList.replace('fa-eye', 'fa-eye-slash');
                } else {
                    passwordInput.type = 'password';
                    icon.classList.replace('fa-eye-slash', 'fa-eye');
                }
            });
        });
    }

    function setupManageStoryEventListeners() {
        if (!addStoryMainBtn) return;
        addStoryMainBtn.addEventListener('click', (e) => {
            e.preventDefault();
            document.getElementById('user-dropdown-menu')?.classList.add('hidden');
            openModal(manageStoryModal);
            showManageStorySelection();
        });
        closeManageStoryModalBtn?.addEventListener('click', () => closeModal(manageStoryModal));
        addNewStoryOptionBtn?.addEventListener('click', showAddNewStoryForm);
        updateStoryOptionBtn?.addEventListener('click', showUpdateStoryForm);
        
        document.getElementById('new-story-cover-image')?.addEventListener('change', (event) => {
            const file = event.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => { newStoryCoverPreview.src = e.target.result; newStoryCoverPreview.classList.remove('hidden'); };
                reader.readAsDataURL(file);
            }
        });
        document.getElementById('update-story-cover-image')?.addEventListener('change', (event) => {
            const file = event.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => { updateStoryCoverPreview.src = e.target.result; };
                reader.readAsDataURL(file);
            }
        });

        addChapterBtnUpdateStory?.addEventListener('click', (e) => { 
            e.preventDefault(); 
            if (!selectedStoryIdForUpdate) return showAlert('Vui lòng chọn truyện trước khi thêm chapter.', 'error'); 
            openModal(addChapterModal); 
        });

        closeAddChapterModalBtn?.addEventListener('click', () => closeModal(addChapterModal));
        
        addStoryForm?.addEventListener('submit', handleAddNewStory);
        updateStoryForm?.addEventListener('submit', handleUpdateStory);
        addChapterForm?.addEventListener('submit', handleAddSingleChapter);

        document.getElementById('chapter-folder-input')?.addEventListener('change', handleFolderSelection);
        
        searchStoryToUpdateInput?.addEventListener('input', async () => {
            const query = searchStoryToUpdateInput.value.trim();
            if (query.length < 2) {
                updateStorySearchResults.classList.add('hidden');
                selectedStoryDetails.classList.add('hidden');
                selectedStoryIdForUpdate = null;
                return;
            }
            const stories = await fetchData(`/stories/search?q=${encodeURIComponent(query)}`);
            if (stories && stories.length > 0) {
                updateStorySearchResults.innerHTML = stories.map(story => 
                `<div class="p-3 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer" 
                     data-story-id="${story.id}" 
                     data-story-title="${story.title}" 
                     data-story-author="${story.author || ''}" 
                     data-story-synopsis="${story.synopsis || ''}" 
                     data-story-cover="${story.cover_image || ''}" 
                     data-story-fee="${story.chapter_fee || 0}"
                     data-story-full-fee="${story.full_purchase_fee || 0}"
                     data-story-status="${story.status || 'Đang tiến hành'}"
                     data-story-views="${story.views || 0}">
                     <h4 class="font-semibold">${story.title}</h4>
                     <p class="text-sm text-slate-500">${story.author || 'N/A'}</p>
                </div>`
            ).join('');
            updateStorySearchResults.classList.remove('hidden');
            } else {
                updateStorySearchResults.innerHTML = '<div class="p-3 text-center">Không tìm thấy.</div>';
                updateStorySearchResults.classList.remove('hidden');
            }
        });
        updateStorySearchResults?.addEventListener('click', (e) => {
            const selectedDiv = e.target.closest('[data-story-id]');
            if (selectedDiv) {
                const storyData = selectedDiv.dataset;
                selectedStoryIdForUpdate = storyData.storyId;
                document.getElementById('update-story-title').value = storyData.storyTitle;
                document.getElementById('update-story-author').value = storyData.storyAuthor;
                document.getElementById('update-story-synopsis').value = storyData.storySynopsis;
                document.getElementById('update-story-fee').value = storyData.storyFee;
                document.getElementById('update-story-full-fee').value = storyData.storyFullFee;
                document.getElementById('update-story-status').value = storyData.storyStatus;
                document.getElementById('update-story-views').value = storyData.storyViews;
                updateStoryCoverPreview.src = getImageUrl(storyData.storyCover, '/images/default-cover.jpg');
                selectedStoryDetails.classList.remove('hidden');
                updateStorySearchResults.classList.add('hidden');
                searchStoryToUpdateInput.value = storyData.storyTitle;
            }
        });
    }

    function setupGlobalChat() {
        // 1. Lấy các phần tử DOM cần thiết
        const chatBubbleBtn = document.getElementById('chat-bubble-btn');
        const chatBox = document.getElementById('chat-box');
        const closeChatBoxBtn = document.getElementById('close-chat-box-btn');
        const chatMessages = document.getElementById('chat-messages');
        const chatInput = document.getElementById('chat-input');
        const sendChatBtn = document.getElementById('send-chat-btn');
        const currentUser = JSON.parse(localStorage.getItem('currentUser'));

        // 2. Khai báo biến và tạo huy hiệu (badge)
        let unreadMessages = 0;
        const unreadBadge = document.createElement('span');
        unreadBadge.id = 'chat-unread-badge';
        unreadBadge.className = 'absolute top-0 right-0 w-6 h-6 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center border-2 border-white dark:border-slate-800 hidden';
        chatBubbleBtn?.appendChild(unreadBadge);

        // 3. Các hàm tiện ích
        const updateUnreadBadge = () => {
            if (unreadMessages === 0) {
                unreadBadge.classList.add('hidden');
            } else {
                unreadBadge.textContent = unreadMessages > 25 ? '25+' : unreadMessages;
                unreadBadge.classList.remove('hidden');
            }
        };

        const scrollToBottom = () => {
            // Đợi một khoảng thời gian ngắn để đảm bảo DOM đã cập nhật trước khi cuộn
            setTimeout(() => {
                if (chatMessages) {
                    chatMessages.scrollTop = chatMessages.scrollHeight;
                }
            }, 50);
        };

        // 4. Hàm renderChatMessage (được định nghĩa bên trong để sử dụng các biến cục bộ)
        const renderChatMessage = (msg) => {
            const msgDiv = document.createElement('div');
            const isSelf = currentUser && msg.user_id === currentUser.id;

            msgDiv.className = `chat-message-group ${isSelf ? 'self' : ''}`;
            
            userInfoCache.set(msg.user_id, {
                avatar: msg.avatar,
                display_name: msg.display_name,
                level: msg.level,
                role: msg.role,
                vip_status: msg.vip_status,
                interaction_points_all_time: msg.interaction_points_all_time
            });

            const roleConfig = userRoles[msg.role] || userRoles['Thành viên'];
            const vipConfig = userRoles['Thành viên VIP'];
            const displayConfig = msg.vip_status && msg.role === 'Thành viên' ? vipConfig : roleConfig;
            const displayNameWithIcon = (displayConfig.icon ? `${displayConfig.icon} ` : '') + msg.display_name;

            const welcomeMsg = chatMessages.querySelector('.text-center');
            if (welcomeMsg) {
                welcomeMsg.remove();
            }

            let messageHTML = '';
            
            if (!isSelf) {
                messageHTML = `
                    <img src="${getImageUrl(msg.avatar)}" alt="Avatar" class="w-8 h-8 rounded-full object-cover flex-shrink-0 user-info-link cursor-pointer" data-user-id="${msg.user_id}">
                    <div class="flex-grow">
                        <div class="chat-message-content inline-block">
                            <div class="flex items-center justify-between gap-3 mb-1">
                                <a href="#" class="font-bold text-sm block user-info-link" data-user-id="${msg.user_id}" style="color: ${displayConfig.color};">
                                    ${displayNameWithIcon}
                                </a>
                                <span class="text-xs text-slate-400 dark:text-slate-500 flex-shrink-0">${timeAgo(msg.created_at)}</span>
                            </div>
                            <p class="text-sm">${msg.content}</p>
                        </div>
                    </div>
                `;
            } else {
                messageHTML = `
                    <div class="flex-grow"></div>
                    <div class="chat-message-content">
                        <p class="text-sm">${msg.content}</p>
                    </div>
                    <img src="${getImageUrl(msg.avatar)}" alt="Avatar" class="w-8 h-8 rounded-full object-cover user-info-link cursor-pointer" data-user-id="${msg.user_id}">
                `;
            }
            
            msgDiv.innerHTML = messageHTML;
            chatMessages.appendChild(msgDiv);
        };

        // 5. Thiết lập các trình xử lý sự kiện
        chatBubbleBtn?.addEventListener('click', () => {
            const isNowHidden = chatBox.classList.toggle('hidden');
            if (!isNowHidden) { // Nếu chat box được mở
                unreadMessages = 0;
                updateUnreadBadge();
                scrollToBottom();
            }
        });

        closeChatBoxBtn?.addEventListener('click', () => {
            chatBox?.classList.add('hidden');
        });

        const sendMessage = () => {
            const content = chatInput.value.trim();
            if (content) {
                if (!currentUser) return requireLogin('Vui lòng đăng nhập để chat.');
                socket.emit('chat message', { userId: currentUser.id, content: content });
                chatInput.value = '';
            }
        };

        sendChatBtn.addEventListener('click', sendMessage);
        chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                sendMessage();
            }
        });
        
        // 6. Kết nối Socket.IO và xử lý sự kiện từ server
        const socket = io("http://localhost:3005");

        socket.on('connect', () => {
            socket.emit('request history');
        });

        socket.on('chat history', (history) => {
            chatMessages.innerHTML = ''; 
            if (history && history.length > 0) {
                history.forEach(msg => renderChatMessage(msg));
            } else {
                chatMessages.innerHTML = '<p class="text-center text-slate-400 text-sm">Chào mừng đến với kênh chat chung!</p>';
            }
            // Cuộn xuống dưới cùng sau khi tải xong toàn bộ lịch sử
            scrollToBottom();
        });

        socket.on('chat message', (msg) => {
            const isChatBoxHidden = chatBox.classList.contains('hidden');
            
            // Luôn render tin nhắn
            renderChatMessage(msg);
            
            if (isChatBoxHidden) {
                // Nếu chat box đóng, tăng số tin chưa đọc
                unreadMessages++;
                updateUnreadBadge();
            } else {
                // Nếu chat box đang mở, cuộn xuống tin nhắn mới nhất
                scrollToBottom();
            }
        });
        
        socket.on('chat error', (errorMessage) => {
            showAlert(errorMessage, 'error');
        });
    }

    async function initializeSharedComponents() {
        await loadAvailableGenres();
        try {
            await loadSocketIOClient();
        } catch (error) {
            console.error(error);
            return; 
        }
        const loggedInUser = localStorage.getItem('currentUser');
        if (loggedInUser) {
            updateUserUI(JSON.parse(loggedInUser));
        } else {
            resetToGuestUI();
        }
        setupAuthEventListeners();
        setupSearch();
        setupThemeAndScroll();
        setupPasswordToggles();
        setupManageStoryEventListeners();
        setupGenreSearchModal();
        setupFavoritesModal();
        setupHistoryModal();
        setupRechargeModal();
        setupMobileMenu();
        setupUserInfoPopup(); 
        setupGlobalChat();
        
        alertCloseBtn?.addEventListener('click', () => closeModal(alertModal));
        alertModal?.addEventListener('click', (e) => {
            if (e.target === alertModal) {
                 closeModal(alertModal);
            }
        });
        
        purchaseCancelBtn?.addEventListener('click', () => closeModal(purchaseConfirmModal));
        
        document.body.addEventListener('click', handleChapterClick);
        document.body.addEventListener('click', function(event) {
            const purchaseFullBtn = event.target.closest('.purchase-full-story-btn');
            if (purchaseFullBtn) {
                event.preventDefault();
                if (!requireLogin()) return;
                
                const storyId = purchaseFullBtn.dataset.storyId;
                const storyFee = parseInt(purchaseFullBtn.dataset.storyFee);
                chapterToPurchase = null;

                const modal = document.getElementById('purchase-confirm-modal');
                const messageEl = document.getElementById('purchase-confirm-message');
                messageEl.textContent = `Bạn có chắc muốn mua trọn bộ truyện này với giá ${storyFee.toLocaleString()} Coin không?`;

                const confirmBtn = document.getElementById('purchase-confirm-btn');
                const newConfirmBtn = confirmBtn.cloneNode(true);
                confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);

                newConfirmBtn.addEventListener('click', () => {
                    executeFullStoryPurchase(storyId, storyFee);
                });

                openModal(modal);
            }
        });
    }
    
    initializeSharedComponents();
});