const fetch = require('node-fetch'); // Bạn cần cài đặt: npm install node-fetch@2

const PaymentAPI = {
    checkSepayTransactions: async (transactionCode) => {
        try {
            const sepayUrl = `https://my.sepay.vn/userapi/transactions/list?account_number=${process.env.SEPAY_ACCOUNT_NUMBER}&limit=10`;
            const sepayResponse = await fetch(sepayUrl, {
                headers: { 'Authorization': `Bearer ${process.env.SEPAY_API_TOKEN}` }
            });

            if (!sepayResponse.ok) {
                console.error("Lỗi từ API Sepay:", sepayResponse.status, await sepayResponse.text());
                throw new Error('Lỗi từ dịch vụ thanh toán.');
            }

            const responseData = await sepayResponse.json();
            if (responseData && responseData.transactions) {
                const matchedTx = responseData.transactions.find(
                    tx => (tx.transaction_content || '').toLowerCase().includes(transactionCode.toLowerCase())
                );
                return matchedTx || null;
            }
            return null;
        } catch (error) {
            console.error("Lỗi khi kiểm tra giao dịch Sepay:", error.message);
            throw new Error('Lỗi khi kết nối đến dịch vụ thanh toán.');
        }
    }
};

module.exports = PaymentAPI;