const express = require('express');
const router = express.Router();
const storyController = require('../controllers/storyController');
const commentController = require('../controllers/commentController'); // Thêm vào
const { checkAdmin, checkAuthenticated } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

const storyAndFirstChapterUpload = upload.fields([
    { name: 'cover_image', maxCount: 1 },
    { name: 'chapter_file', maxCount: 1 }
]);

// --- Public Routes ---
router.get('/new', storyController.getNewStories);
router.get('/recommended', storyController.getRecommendedStories);
router.get('/top-weekly', storyController.getTopWeeklyStories);
router.get('/filter-by-genres', storyController.filterStoriesByGenre);
router.get('/search', storyController.searchStories);
router.get('/related-by-genre', storyController.getRelatedStories);

// --- Route mới để lấy comments cho một story ---
router.get('/:id/comments', commentController.getCommentsForStory);
router.post('/:id/comments', checkAuthenticated, commentController.createComment);

router.get('/:id', storyController.getStoryById);


// --- Authenticated User Routes ---
router.post('/:id/rate', checkAuthenticated, storyController.rateStory);
router.post('/:id/purchase-full', checkAuthenticated, storyController.purchaseFullStory);

// --- Admin Routes ---
router.post('/', checkAdmin, storyAndFirstChapterUpload, storyController.createStory);
router.put('/:id', checkAdmin, upload.single('cover_image'), storyController.updateStory);
router.post('/:id/chapters', checkAdmin, upload.single('chapter_file'), storyController.addChapterToStory);
router.post('/:id/batch-chapters', checkAdmin, upload.any(), storyController.batchAddChapters);


module.exports = router;