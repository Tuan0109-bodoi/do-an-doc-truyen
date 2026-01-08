const checkAdmin = (req, res, next) => {
    if (req.session.user && (req.session.user.role === 'Admin' || req.session.user.role === 'Quản trị viên')) {
        return next();
    }
    res.status(403).send('<h1>Sạp truyện của Mèo Kem - Permission Denied</h1><p>Bạn không có quyền truy cập trang này.</p><a href="/">Quay về trang chủ</a>');
};

const checkAuthenticated = (req, res, next) => {
    if (req.session.user) {
        return next();
    }
    res.status(401).json({ message: 'Vui lòng đăng nhập.' });
};

module.exports = { checkAdmin, checkAuthenticated };