const router = require('express').Router();

router.use('/auth', require('./auth'));
router.use('/providers', require('./providers'));
router.use('/services', require('./services'));
router.use('/uploads', require('./uploads'));
router.use('/tokens', require('./tokens'));
router.use('/appointments', require('./appointments'));
router.use('/me', require('./me'));

module.exports = router;
