const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { checkAuthenticated } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

// Tất cả các route trong file này đều yêu cầu đăng nhập
router.use(checkAuthenticated);

router.get('/:userId/favorites', userController.getUserFavorites);
router.post('/favorites/toggle', userController.toggleFavorite);

router.get('/:userId/history', userController.getUserHistory);
router.post('/history/log', userController.logHistory);

router.post('/interaction/log', userController.logInteraction);

router.put('/:id/profile', upload.single('avatar'), userController.updateUserProfile);
router.put('/:id/password', userController.updateUserPassword);

module.exports = router;