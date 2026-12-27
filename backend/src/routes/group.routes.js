const express = require('express');
const router = express.Router();
const group = require('../controllers/group.controller');
const { authenticate } = require('../middleware/auth');
const routes = require('../constants/routes');

router.get(routes.groups.list, authenticate, group.listGroups);
router.post(routes.groups.create, authenticate, group.createGroup);
router.get(routes.groups.get, authenticate, group.getGroup);
router.put(routes.groups.update, authenticate, group.updateGroup);
router.patch(routes.groups.status, authenticate, group.setGroupStatus);
router.post(routes.groups.acceptRules, authenticate, group.acceptRules);
router.get(routes.groups.export, authenticate, group.exportMembers);

module.exports = router;

