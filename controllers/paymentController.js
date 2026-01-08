const crypto = require('crypto');
const PaymentAPI = require('../services/paymentApiService');
const Payment = require('../models/paymentModel');

// Bộ nhớ đệm cho các giao dịch đang chờ xử lý
const pendingTransactions = new Map();

function generateTransactionCode() {
    const randomPart = crypto.randomBytes(4).toString('hex').toUpperCase();
    return `KEM${randomPart}`;
}

exports.generateQrCode = async (req, res) => {
    const userId = req.session.user.id;
    const transactionCode = generateTransactionCode();
    const expiryTime = Date.now() + 30 * 60 * 1000; // 30 phút

    pendingTransactions.set(userId, {
        code: transactionCode,
        expiresAt: expiryTime
    });

    const vietQR_URL = `https://api.vietqr.io/image/${process.env.VIETQR_BANK_ID}-${process.env.VIETQR_ACCOUNT_NUMBER}-${process.env.VIETQR_TEMPLATE_ID}.jpg`;
    const params = new URLSearchParams({
        accountName: process.env.VIETQR_ACCOUNT_NAME,
        addInfo: transactionCode
    });
    const qrImageUrl = `${vietQR_URL}?${params.toString()}`;

    res.json({
        qrImageUrl,
        transactionCode,
        bankName: process.env.VIETQR_BANK_NAME,
        accountNumber: process.env.VIETQR_ACCOUNT_NUMBER,
        accountName: process.env.VIETQR_ACCOUNT_NAME,
        expiresAt: expiryTime
    });
};

exports.checkTransactionStatus = async (req, res) => {
    const userId = req.session.user.id;
    const { transactionCode } = req.body;
    const pendingTx = pendingTransactions.get(userId);

    if (!pendingTx || pendingTx.code !== transactionCode) {
        return res.status(404).json({ status: 'not_found', message: 'Không tìm thấy giao dịch đang chờ.' });
    }

    if (Date.now() > pendingTx.expiresAt) {
        pendingTransactions.delete(userId);
        return res.json({ status: 'expired', message: 'Giao dịch đã hết hạn.' });
    }

    try {
        const matchedTx = await PaymentAPI.checkSepayTransactions(transactionCode);

        if (matchedTx) {
            const amount = parseFloat(matchedTx.amount_in);
            if (isNaN(amount) || amount <= 0) {
                return res.json({ status: 'pending', message: 'Đang chờ thanh toán...' });
            }

            const newBalance = await Payment.processSuccessfulPayment(userId, amount, transactionCode);
            pendingTransactions.delete(userId);

            return res.json({
                status: 'success',
                message: `Nạp thành công ${amount.toLocaleString()} Coin!`,
                newBalance: newBalance
            });
        }
        
        res.json({ status: 'pending', message: 'Đang chờ thanh toán...' });

    } catch (error) {
        res.status(500).json({ status: 'error', message: error.message });
    }
};

exports.getPaymentHistory = async (req, res) => {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId) || userId !== req.session.user.id) {
        return res.status(403).json({ message: 'Không có quyền truy cập.' });
    }
    
    const page = parseInt(req.query.page) || 1;
    const limit = 10;
    const offset = (page - 1) * limit;

    try {
        const total = await Payment.countHistoryByUserId(userId);
        const history = await Payment.getHistoryByUserId(userId, limit, offset);
        const totalPages = Math.ceil(total / limit);

        res.json({
            totalPages,
            currentPage: page,
            history
        });
    } catch (error) {
        console.error('Lỗi khi lấy lịch sử thanh toán:', error);
        res.status(500).json({ message: 'Lỗi server khi lấy lịch sử thanh toán.' });
    }
};