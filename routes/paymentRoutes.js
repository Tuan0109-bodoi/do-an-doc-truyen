const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { checkAuthenticated } = require('../middleware/authMiddleware');

// Tất cả các route trong file này đều yêu cầu đăng nhập
router.use(checkAuthenticated);

router.post('/recharge/generate-qr', paymentController.generateQrCode);
router.post('/recharge/check-status', paymentController.checkTransactionStatus);

// Route này được gộp vào đây thay vì userRoutes để quản lý tập trung
router.get('/users/:userId/payment-history', paymentController.getPaymentHistory);

module.exports = router;