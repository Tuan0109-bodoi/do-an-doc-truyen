const express = require('express');
const router = express.Router();
const chapterController = require('../controllers/chapterController');
const { checkAuthenticated } = require('../middleware/authMiddleware');

// Route này không cần check auth vì logic controller sẽ xử lý quyền truy cập
router.get('/:id', chapterController.getChapterDetails);

// Route này yêu cầu người dùng phải đăng nhập để mua chương
router.post('/:id/purchase', checkAuthenticated, chapterController.purchaseChapter);

module.exports = router;