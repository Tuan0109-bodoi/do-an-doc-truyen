const express = require('express');
const router = express.Router();
const commentController = require('../controllers/commentController');
const { checkAuthenticated } = require('../middleware/authMiddleware');

// Tất cả các route thao tác trên một bình luận cụ thể đều yêu cầu đăng nhập
router.use(checkAuthenticated);

router.post('/:id/like', commentController.toggleCommentLike);
router.delete('/:id', commentController.deleteComment);

module.exports = router;