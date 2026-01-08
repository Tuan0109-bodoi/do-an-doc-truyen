const express = require('express');
const router = express.Router();
const translateController = require('../controllers/translateController');
const { checkAdmin } = require('../middleware/authMiddleware');

router.post('/', checkAdmin, translateController.handleTranslation);

module.exports = router;