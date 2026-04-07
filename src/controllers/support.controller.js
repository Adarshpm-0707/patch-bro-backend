import { db } from "../config/firebase.config.js";

/* =================================================
   CREATE SUPPORT TICKET
================================================= */

export const raiseTicket = async (req, res) => {

  try {

    const { message, createdBy } = req.body;

    if (!message) {
      return res.status(400).json({
        success: false,
        message: "Message is required"
      });
    }

    const ticketId = "TICKET-" + Date.now();

    const ticket = {
      ticketId,
      createdBy: createdBy || "admin",
      role: "admin",
      status: "open",
      createdAt: new Date()
    };

    await db
      .collection("supportTickets")
      .doc(ticketId)
      .set(ticket);

    await db
      .collection("supportTickets")
      .doc(ticketId)
      .collection("messages")
      .add({
        sender: "admin",
        message,
        createdAt: new Date()
      });

    res.status(200).json({
      success: true,
      ticketId,
      message: "Ticket created successfully"
    });

  } catch (error) {

    console.error("CREATE TICKET ERROR:", error);

    res.status(500).json({
      success: false,
      error: error.message
    });

  }

};


/* =================================================
   GET ALL TICKETS
================================================= */

export const getAdminTickets = async (req, res) => {

  try {

    const snapshot = await db
      .collection("supportTickets")
      .orderBy("createdAt", "desc")
      .get();

    const tickets = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    res.status(200).json({
      success: true,
      tickets
    });

  } catch (error) {

    console.error("FETCH TICKETS ERROR:", error);

    res.status(500).json({
      success: false,
      error: error.message
    });

  }

};


/* =================================================
   GET TICKET MESSAGES
================================================= */

export const getMessages = async (req, res) => {

  try {

    const { ticketId } = req.params;

    if (!ticketId) {
      return res.status(400).json({
        success: false,
        message: "Ticket ID required"
      });
    }

    const snapshot = await db
      .collection("supportTickets")
      .doc(ticketId)
      .collection("messages")
      .orderBy("createdAt")
      .get();

    const messages = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    res.status(200).json({
      success: true,
      messages
    });

  } catch (error) {

    console.error("FETCH MESSAGES ERROR:", error);

    res.status(500).json({
      success: false,
      error: error.message
    });

  }

};


/* =================================================
   SEND MESSAGE
================================================= */

export const sendMessage = async (req, res) => {

  try {

    const { ticketId } = req.params;
    const { sender, message } = req.body;

    if (!ticketId) {
      return res.status(400).json({
        success: false,
        message: "Ticket ID required"
      });
    }

    if (!message) {
      return res.status(400).json({
        success: false,
        message: "Message cannot be empty"
      });
    }

    /* Prevent sending message to closed ticket */

    const ticketRef = db.collection("supportTickets").doc(ticketId);
    const ticketSnap = await ticketRef.get();

    if (!ticketSnap.exists) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found"
      });
    }

    const ticketData = ticketSnap.data();

    if (ticketData.status === "closed") {
      return res.status(400).json({
        success: false,
        message: "Ticket is already closed"
      });
    }

    await ticketRef
      .collection("messages")
      .add({
        sender: sender || "admin",
        message,
        createdAt: new Date()
      });

    res.status(200).json({
      success: true,
      message: "Message sent"
    });

  } catch (error) {

    console.error("SEND MESSAGE ERROR:", error);

    res.status(500).json({
      success: false,
      error: error.message
    });

  }

};


/* =================================================
   CLOSE SUPPORT TICKET
================================================= */

export const closeTicket = async (req, res) => {

  try {

    const { ticketId } = req.params;

    if (!ticketId) {
      return res.status(400).json({
        success: false,
        message: "Ticket ID required"
      });
    }

    const ticketRef = db.collection("supportTickets").doc(ticketId);
    const ticketSnap = await ticketRef.get();

    if (!ticketSnap.exists) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found"
      });
    }

    await ticketRef.update({
      status: "closed",
      closedAt: new Date()
    });

    res.status(200).json({
      success: true,
      message: "Ticket closed successfully"
    });

  } catch (error) {

    console.error("CLOSE TICKET ERROR:", error);

    res.status(500).json({
      success: false,
      error: error.message
    });

  }

};