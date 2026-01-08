const { GoogleGenerativeAI } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash-latest" });

const translateText = async (text) => {
    if (!text || text.trim() === '') {
        return "";
    }

    try {
        const finalPrompt = `
Bạn là một dịch giả văn học chuyên nghiệp. Nhiệm vụ của bạn là dịch đoạn văn bản tiếng Trung sau đây sang tiếng Việt. Văn bản trả về phải hoàn toàn 100% là tiếng Việt, không có từ tiếng Trung nào còn sót lại.

YÊU CẦU QUAN TRỌNG:
1. Dịch với văn phong mượt mà, uyển chuyển, giàu cảm xúc, phù hợp với truyện tiểu thuyết.
2. Giữ nguyên tất cả định dạng gốc: dấu xuống dòng, khoảng trắng, thụt đầu dòng.
3. Sử dụng dấu ngoặc kép và ngoặc đơn đúng chuẩn văn học Việt Nam (ví dụ: “đoạn hội thoại” hoặc ‘suy nghĩ’).
--- VĂN BẢN TIẾNG TRUNG CẦN DỊCH ---
${text}
--- KẾT THÚC VĂN BẢN ---
`;
        const result = await model.generateContent(finalPrompt);
        const response = await result.response;
        return response.text();
    } catch (error) {
        console.error('Lỗi từ API của Gemini:', error);
        throw new Error('Đã có lỗi xảy ra phía máy chủ khi dịch văn bản.');
    }
};

module.exports = { translateText };