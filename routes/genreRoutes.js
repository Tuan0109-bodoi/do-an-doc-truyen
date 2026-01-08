const express = require('express');
const router = express.Router();
const genreController = require('../controllers/genreController');
const { checkAdmin } = require('../middleware/authMiddleware');

// Lấy danh sách thể loại là route công khai
router.get('/', genreController.getAllGenres);

// Thêm thể loại mới yêu cầu quyền admin
router.post('/', checkAdmin, genreController.addGenre);

module.exports = router;