const express = require('express');
const router = express.Router();
const { generateSummary } = require('../services/reportService');

// Path ใหม่: GET /report/:userId
router.get('/:userId', async (req, res) => {
  const summary = await generateSummary(req.params.userId);
  res.json(summary);
});

module.exports = router;