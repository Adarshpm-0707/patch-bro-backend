import express from "express";

import {
  raiseTicket,
  getAdminTickets,
  getMessages,
  sendMessage,
  closeTicket
} from "../controllers/support.controller.js";

const router = express.Router();

/* =================================================
   CREATE SUPPORT TICKET
================================================= */

router.post("/tickets", raiseTicket);

/* =================================================
   GET ALL TICKETS
================================================= */

router.get("/tickets", getAdminTickets);

/* =================================================
   GET TICKET MESSAGES
================================================= */

router.get("/tickets/:ticketId/messages", getMessages);

/* =================================================
   SEND MESSAGE
================================================= */

router.post("/tickets/:ticketId/messages", sendMessage);

/* =================================================
   CLOSE SUPPORT TICKET (NEW)
================================================= */

router.put("/tickets/:ticketId", closeTicket);

export default router;