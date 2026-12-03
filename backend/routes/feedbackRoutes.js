import express from "express";
import { createFeedback } from "../controllers/feedbackController.js";

const router = express.Router();

// Public: guest submits private feedback after a low rating
router.post("/", createFeedback);

export default router;
