const Genre = require('../models/genreModel');

exports.getAllGenres = async (req, res) => {
    try {
        const genres = await Genre.findAll();
        res.json(genres);
    } catch (error) {
        console.error('Lỗi khi lấy danh sách thể loại:', error);
        res.status(500).json({ message: 'Lỗi server' });
    }
};

exports.addGenre = async (req, res) => {
    const { name } = req.body;
    if (!name || name.trim() === '') {
        return res.status(400).json({ message: 'Tên thể loại không được để trống.' });
    }
    try {
        const existingGenre = await Genre.findByName(name.trim());
        if (existingGenre) {
            return res.status(200).json(existingGenre);
        }

        const newGenreId = await Genre.create(name);
        const newGenre = await Genre.findById(newGenreId);
        
        res.status(201).json(newGenre);
    } catch (error) {
        console.error('Lỗi khi thêm thể loại mới:', error);
        res.status(500).json({ message: 'Lỗi server khi thêm thể loại.' });
    }
};