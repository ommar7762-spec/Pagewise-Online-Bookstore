const router = require('express').Router();

router.use('/auth', require('./auth'));
router.use('/books', require('./books'));
router.use('/books', require('./reviews'));
router.use('/', require('./catalog'));
router.use('/orders', require('./orders'));
router.use('/notifications', require('./notifications'));
router.use('/users', require('./users'));
router.use('/admin', require('./admin'));

module.exports = router;
