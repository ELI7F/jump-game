const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/:username', (req, res) => {
  const user = db.getUserByUsername(req.params.username);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const { id, username, name, email, meeting_duration } = user;
  res.json({ id, username, name, email, meeting_duration });
});

module.exports = router;
