const fs = require('fs');
const path = require('path');
const mammoth = require('mammoth');
const Chapter = require('../models/chapterModel');
const Story = require('../models/storyModel');
const User = require('../models/userModel');

exports.getChapterDetails = async (req, res) => {
    const chapterId = parseInt(req.params.id);
    const userId = req.query.userId ? parseInt(req.query.userId) : null;

    if (isNaN(chapterId)) {
        return res.status(400).json({ message: 'ID chương không hợp lệ.' });
    }

    try {
        const chapter = await Chapter.findById(chapterId);
        if (!chapter) {
            return res.status(404).json({ message: 'Không tìm thấy chương.' });
        }

        const story = await Story.findById(chapter.story_id);
        if (!story) {
            return res.status(404).json({ message: 'Không tìm thấy truyện gốc của chương này.' });
        }

        let hasAccess = false;
        if (!chapter.is_premium) {
            hasAccess = true;
        } 
        else if (userId) {
            const user = await User.findById(userId);
            const fullPurchase = await Story.checkFullPurchase(userId, story.id);
            const chapterPurchase = await Story.checkChapterPurchase(userId, story.id, chapterId);
            
            if (user && (user.role === 'Admin' || user.role === 'Quản trị viên' || story.author_id === userId)) {
                hasAccess = true;
            } else if (fullPurchase || chapterPurchase) {
                hasAccess = true;
            }
        }
        
        const allChapters = await Chapter.findAllByStoryId(chapter.story_id);
        
        if (hasAccess) {
            await Chapter.incrementViews(chapterId);
            res.json({
                ...chapter,
                story,
                allChapters
            });
        } else {
            delete chapter.content; 
            res.status(200).json({
                payment_required: true,
                message: `Bạn cần ${story.chapter_fee} coin để đọc chương này.`,
                chapter_fee: story.chapter_fee,
                ...chapter,
                story, 
                allChapters
            });
        }

    } catch (error) {
        console.error('Lỗi khi lấy chi tiết chương:', error);
        res.status(500).json({ message: 'Lỗi server', error: error.message });
    }
};

exports.purchaseChapter = async (req, res) => {
    const chapterId = parseInt(req.params.id);
    const { userId } = req.body;

    if (!userId || isNaN(chapterId)) {
        return res.status(400).json({ message: 'Dữ liệu không hợp lệ.' });
    }

    try {
        const result = await Chapter.purchase(userId, chapterId);
        res.status(200).json(result);
    } catch (error) {
        console.error('Lỗi khi mua chapter:', error);
        res.status(error.message.includes('Coin') || error.message.includes('mua') ? 400 : 500).json({ 
            message: error.message || 'Lỗi server khi thực hiện giao dịch.'
        });
    }
};