const express = require('express');
const router = express.Router();
const member = require('../controllers/member.controller');
const { authenticate } = require('../middleware/auth');
const routes = require('../constants/routes');

router.get(routes.groups.members, authenticate, member.listMembers);
router.post(routes.groups.members, authenticate, member.addMember);
router.put(routes.members.update, authenticate, member.updateMember);
router.delete(routes.members.remove, authenticate, member.removeMember);
router.get(routes.members.summary, authenticate, member.getMemberSummary);

module.exports = router;

