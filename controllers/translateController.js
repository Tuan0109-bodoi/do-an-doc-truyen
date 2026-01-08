const geminiService = require('../services/geminiService');

exports.handleTranslation = async (req, res) => {
    const { text } = req.body;

    try {
        const translatedText = await geminiService.translateText(text);
        res.json({ translatedText });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};