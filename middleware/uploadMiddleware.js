const multer = require('multer');
const path = require('path');
const fs = require('fs');

const dynamicStoryStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        let uploadPath = 'public/uploads/others'; // Thư mục mặc định
        if (file.fieldname === 'cover_image') {
            uploadPath = 'public/uploads/story_covers';
        } else if (file.fieldname === 'chapter_file') {
            uploadPath = 'public/uploads/chapters';
        } else if (file.fieldname === 'avatar') {
            uploadPath = 'public/uploads/avatars';
        }
        fs.mkdirSync(uploadPath, { recursive: true });
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const extension = path.extname(file.originalname);
        let prefix = 'file-';
        if (file.fieldname === 'cover_image') prefix = 'cover-';
        else if (file.fieldname === 'chapter_file') prefix = 'chapter-';
        else if (file.fieldname === 'avatar') prefix = 'avatar-';
        cb(null, prefix + uniqueSuffix + extension);
    }
});

const upload = multer({ storage: dynamicStoryStorage });

module.exports = upload;