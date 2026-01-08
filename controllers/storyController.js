const fs = require('fs');
const path = require('path');
const mammoth = require('mammoth');
const Story = require('../models/storyModel');
const Chapter = require('../models/chapterModel');

// ... (các hàm getNewStories, getRecommendedStories, ... giữ nguyên)
exports.getNewStories = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 16;
        const offset = (page - 1) * limit;

        const total = await Story.countAll();
        const totalPages = Math.ceil(total / limit);
        const stories = await Story.findNew(limit, offset);

        const storiesWithChapters = await Promise.all(stories.map(async (story) => {
            const chapters = await Story.getChaptersByStoryId(story.id, 2);
            story.chapters = chapters.reverse().map(chap => ({ id: chap.id, name: chap.name, is_premium: chap.is_premium }));
            return story;
        }));

        res.json({ totalPages, currentPage: page, stories: storiesWithChapters });
    } catch (error) {
        console.error('Lỗi khi lấy truyện mới:', error);
        res.status(500).json({ message: 'Lỗi server', error: error.message });
    }
};

exports.getRecommendedStories = async (req, res) => {
    try {
        const stories = await Story.findRecommended(15);
        const storiesWithChapters = await Promise.all(stories.map(async (story) => {
            const chapters = await Story.getChaptersByStoryId(story.id, 2);
            story.chapters = chapters.reverse().map(chap => ({ id: chap.id, name: chap.name, is_premium: chap.is_premium }));
            return story;
        }));
        res.json(storiesWithChapters);
    } catch (error) {
        console.error('Lỗi khi lấy truyện đề cử:', error);
        res.status(500).json({ message: 'Lỗi server', error: error.message });
    }
};

exports.getTopWeeklyStories = async (req, res) => {
    try {
        const stories = await Story.findTopWeekly(7);
        res.json(stories);
    } catch (error) {
        console.error('Lỗi khi lấy top truyện tuần:', error);
        res.status(500).json({ message: 'Lỗi server' });
    }
};

exports.filterStoriesByGenre = async (req, res) => {
    const { genres } = req.query; 
    if (!genres) {
        return res.status(400).json({ message: 'Vui lòng chọn ít nhất một thể loại.' });
    }
    try {
        const genreList = genres.split(',').map(g => g.trim());
        const stories = await Story.filterByGenres(genreList);
        res.json(stories);
    } catch (error) {
        console.error('Lỗi khi lọc truyện theo thể loại:', error);
        res.status(500).json({ message: 'Lỗi server' });
    }
};

exports.searchStories = async (req, res) => {
    try {
        const query = (req.query.q || '').trim();
        if (!query || query.length < 2) {
            return res.json([]);
        }
        const stories = await Story.search(`%${query.toLowerCase()}%`, 8);
        res.json(stories);
    } catch (error) {
        res.status(500).json({ message: 'Lỗi server', error: error.message });
    }
};

exports.getStoryById = async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const userId = req.query.userId ? parseInt(req.query.userId) : null;

        if (isNaN(id)) return res.status(400).json({ message: 'ID truyện không hợp lệ.' });
        
        const story = await Story.findById(id);
        if (!story) return res.status(404).json({ message: 'Không tìm thấy truyện' });

        story.isFavorited = await Story.isFavorited(userId, id);
        story.chapters = await Story.getChaptersByStoryId(id);
        
        res.json(story);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Lỗi server', error: error.message });
    }
};

exports.rateStory = async (req, res) => {
    const storyId = parseInt(req.params.id);
    const { userId, rating } = req.body;
    if (!userId || !rating || rating < 1 || rating > 5 || isNaN(storyId)) {
        return res.status(400).json({ message: 'Dữ liệu không hợp lệ.' });
    }
    try {
        const updatedStory = await Story.rate(storyId, userId, rating);
        res.status(200).json({ message: 'Cảm ơn bạn đã đánh giá!', ...updatedStory });
    } catch (error) {
        console.error('Lỗi khi đánh giá:', error);
        res.status(500).json({ message: 'Lỗi server khi đánh giá.' });
    }
};

exports.purchaseFullStory = async (req, res) => {
    const storyId = parseInt(req.params.id);
    const { userId } = req.body;

    if (!userId || isNaN(storyId)) {
        return res.status(400).json({ message: 'Dữ liệu không hợp lệ.' });
    }

    try {
        const newBalance = await Story.purchaseFull(storyId, userId);
        res.status(200).json({ 
            message: 'Mua trọn bộ truyện thành công!',
            newBalance: newBalance
        });
    } catch (error) {
        console.error('Lỗi khi mua trọn bộ truyện:', error);
        res.status(error.message.includes('Coin') || error.message.includes('mua') ? 400 : 500).json({ 
            message: error.message || 'Lỗi server khi thực hiện giao dịch.'
        });
    }
};

exports.createStory = async (req, res) => {
    const { title, author, synopsis, genre, chapter_fee, full_purchase_fee, status, views, author_id } = req.body;

    if (!title || !author || !synopsis || !author_id) {
        return res.status(400).json({ message: 'Vui lòng cung cấp đầy đủ thông tin.' });
    }

    const storyData = { 
        title, 
        author, 
        synopsis, 
        genre: genre || null, 
        author_id, 
        chapter_fee: parseInt(chapter_fee) || 0, 
        full_purchase_fee: parseInt(full_purchase_fee) || 0,
        status: status || 'Đang tiến hành',
        views: parseInt(views) || 0
    };
    
    let chapterData = {};
    let filePaths = { cover: null, chapter: null };

    try {
        if (req.files && req.files['cover_image']) {
            filePaths.cover = req.files['cover_image'][0].path.replace(/\\/g, "/").replace('public/', '');
        }

        if (req.files && req.files['chapter_file']) {
            const chapterFile = req.files['chapter_file'][0];
            filePaths.chapter = chapterFile.path.replace(/\\/g, "/");
            const fileExtension = path.extname(chapterFile.originalname).toLowerCase();
            
            if (fileExtension === '.txt') {
                chapterData.content = fs.readFileSync(chapterFile.path, 'utf8');
            } else if (fileExtension === '.docx') {
                const result = await mammoth.extractRawText({ path: chapterFile.path });
                chapterData.content = result.value.replace(/\n/g, '<br>');
            } else {
                throw new Error('Định dạng tệp chapter không được hỗ trợ.');
            }
        }

        const newStoryId = await Story.create(storyData, chapterData, filePaths);
        res.status(201).json({ message: 'Thêm truyện thành công!', storyId: newStoryId });

    } catch (error) {
        if (filePaths.cover && fs.existsSync(path.join(__dirname, '..', 'public', filePaths.cover))) fs.unlinkSync(path.join(__dirname, '..', 'public', filePaths.cover));
        if (filePaths.chapter && fs.existsSync(filePaths.chapter)) fs.unlinkSync(filePaths.chapter);
        console.error('Lỗi khi thêm truyện mới:', error);
        res.status(500).json({ message: 'Lỗi server khi thêm truyện.', error: error.message });
    }
};

exports.updateStory = async (req, res) => {
    const storyId = parseInt(req.params.id);
    const { title, author, synopsis, chapter_fee, full_purchase_fee, status, views } = req.body;

    if (isNaN(storyId) || !title || !author || !synopsis) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ message: 'Dữ liệu không hợp lệ.' });
    }

    try {
        let newCoverImagePath = null;
        if (req.file) {
            newCoverImagePath = req.file.path.replace(/\\/g, "/").replace('public/', '');
        }

        const storyData = { 
            title, 
            author, 
            synopsis, 
            chapter_fee: parseInt(chapter_fee) || 0, 
            full_purchase_fee: parseInt(full_purchase_fee) || 0,
            status,
            views: parseInt(views) || 0
        };
        const updatedStory = await Story.update(storyId, storyData, newCoverImagePath);

        res.status(200).json({ message: 'Cập nhật truyện thành công!', story: updatedStory });
    } catch (error) {
        if (req.file) fs.unlinkSync(req.file.path);
        console.error('Lỗi khi cập nhật truyện:', error);
        res.status(500).json({ message: 'Lỗi server khi cập nhật truyện.', error: error.message });
    }
};

exports.addChapterToStory = async (req, res) => {
    const storyId = parseInt(req.params.id);
    const { is_premium } = req.body;

    if (isNaN(storyId) || !req.file) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ message: 'Dữ liệu không hợp lệ.' });
    }

    let chapterContent = '';
    try {
        const fileExtension = path.extname(req.file.originalname).toLowerCase();
        if (fileExtension === '.txt') {
            chapterContent = fs.readFileSync(req.file.path, 'utf8');
        } else if (fileExtension === '.docx') {
            const result = await mammoth.extractRawText({ path: req.file.path });
            chapterContent = result.value.replace(/\n/g, '<br>');
        } else {
            throw new Error('Định dạng tệp không được hỗ trợ.');
        }
    } catch (readErr) {
        fs.unlinkSync(req.file.path);
        return res.status(500).json({ message: 'Không thể đọc nội dung từ tệp.', error: readErr.message });
    }

    try {
        const lastChapter = await Chapter.findLastByStoryId(storyId);
        const nextChapterNumber = lastChapter ? lastChapter.chapter_number + 1 : 1;
        const isPremiumChapter = is_premium === 'on' || is_premium === true;
        
        const newChapterId = await Chapter.create(
            storyId, 
            nextChapterNumber, 
            `Chương ${nextChapterNumber}`, 
            chapterContent, 
            req.file.path.replace(/\\/g, "/"), 
            0, // Lượt xem ban đầu của chapter mới luôn là 0
            isPremiumChapter
        );
        
        await Story.updateOnNewChapter(storyId);
        
        res.status(201).json({ message: `Thêm Chapter ${nextChapterNumber} thành công!`, chapterId: newChapterId });
    } catch (error) {
        fs.unlinkSync(req.file.path);
        console.error('Lỗi khi thêm chapter:', error);
        res.status(500).json({ message: 'Lỗi server khi thêm chapter.', error: error.message });
    }
};

exports.batchAddChapters = async (req, res) => {
    const storyId = parseInt(req.params.id);
    const { is_premium } = req.body;
    const files = req.files;

    if (isNaN(storyId) || !files || files.length === 0) {
        return res.status(400).json({ message: 'Dữ liệu không hợp lệ, cần ID truyện và tệp chương.' });
    }

    try {
        const lastChapter = await Chapter.findLastByStoryId(storyId);
        let nextChapterNumber = lastChapter ? lastChapter.chapter_number + 1 : 1;
        
        const chaptersData = [];

        for (const file of files) {
            let chapterContent = '';
            const fileExtension = path.extname(file.originalname).toLowerCase();

            if (fileExtension === '.txt') {
                chapterContent = fs.readFileSync(file.path, 'utf8');
            } else if (fileExtension === '.docx') {
                const result = await mammoth.extractRawText({ path: file.path });
                chapterContent = result.value.replace(/\n/g, '<br>');
            } else {
                console.warn(`Bỏ qua tệp không hỗ trợ: ${file.originalname}`);
                continue; 
            }

            chaptersData.push({
                chapter_number: nextChapterNumber,
                title: `Chương ${nextChapterNumber}`,
                content: chapterContent,
                file_path: file.path.replace(/\\/g, "/"),
                views: 0,
                is_premium: is_premium === 'on' || is_premium === true,
            });
            nextChapterNumber++;
        }

        if (chaptersData.length > 0) {
            await Chapter.createBatch(storyId, chaptersData);
            await Story.updateOnNewChapter(storyId);
        }
        
        // Dọn dẹp tệp đã tải lên
        files.forEach(file => fs.unlinkSync(file.path));

        res.status(201).json({ message: `Thêm thành công ${chaptersData.length} chương!` });
    } catch (error) {
        files.forEach(file => {
            if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
        });
        console.error('Lỗi khi thêm hàng loạt chapter:', error);
        res.status(500).json({ message: 'Lỗi server khi thêm hàng loạt chapter.', error: error.message });
    }
};


exports.getRelatedStories = async (req, res) => {
    const { genre } = req.query;
    const currentStoryId = parseInt(req.query.currentStoryId) || 0;

    if (!genre) {
        return res.status(400).json({ message: 'Genre parameter is required.' });
    }

    try {
        const stories = await Story.findRelatedByGenre(genre, currentStoryId, 5);
        res.status(200).json(stories);
    } catch (error) {
        console.error('Lỗi khi lấy truyện cùng thể loại:', error);
        res.status(500).json({ message: 'Lỗi server khi lấy truyện cùng thể loại.' });
    }
};