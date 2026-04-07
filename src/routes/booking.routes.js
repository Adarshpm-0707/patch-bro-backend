import express from "express";
import { db } from "../config/firebase.config.js";

const router = express.Router();

/* =================================================
   GET BOOKINGS FOR A WORKER
   GET /api/bookings/worker/:workerId
================================================= */

router.get("/worker/:workerId", async (req, res) => {
  try {
    const { workerId } = req.params;

    if (!workerId) {
      return res.status(400).json({
        success: false,
        message: "Worker ID is required",
      });
    }

    console.log("📌 Fetching bookings for:", workerId);

    const snapshot = await db
      .collection("bookings")
      .where("workerId", "==", workerId)
      .get();

    if (snapshot.empty) {
      return res.status(200).json({
        success: true,
        data: [],
        message: "No bookings found",
      });
    }

    const bookings = snapshot.docs.map((doc) => {
      const data = doc.data();

      return {
        id: doc.id,

        // ✅ FIRESTORE FIELDS
        bookingDate: data.date || "",
        bookingTime: data.time || "",
        totalAmount: data.amount || 0,
        status: data.status || "pending",

        // ✅ PAYMENT
        paymentMethod: data.paymentId ? "Online" : "Cash",
        paymentId: data.paymentId || null,

        // ✅ CUSTOMER (you only store userId)
        customerId: data.userId || "",
        customerName: data.userName || data.userId || "User",
        customerPhone: data.phone || "N/A",

        // OPTIONAL (future fields)
        workType: data.workType || "Service",
        location: data.location || "Not provided",

        createdAt: data.createdAt || null,
      };
    });

    return res.status(200).json({
      success: true,
      count: bookings.length,
      data: bookings,
    });
  } catch (error) {
    console.error("❌ Booking Fetch Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch bookings",
    });
  }
});

/* =================================================
   GET SINGLE BOOKING
   GET /api/bookings/:id
================================================= */

router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const doc = await db.collection("bookings").doc(id).get();

    if (!doc.exists) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        id: doc.id,
        ...doc.data(),
      },
    });
  } catch (error) {
    console.error("❌ Single Booking Error:", error);

    return res.status(500).json({
      success: false,
      message: "Error fetching booking",
    });
  }
});

/* =================================================
   UPDATE BOOKING STATUS (ACCEPT / REJECT)
   PUT /api/bookings/:id/status
================================================= */

router.put("/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["confirmed", "cancelled"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status",
      });
    }

    const bookingRef = db.collection("bookings").doc(id);

    const bookingDoc = await bookingRef.get();

    if (!bookingDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    const currentData = bookingDoc.data();

    // ❗ Prevent double updates
    if (currentData.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "Booking already processed",
      });
    }

    await bookingRef.update({
      status,
      updatedAt: new Date(),
    });

    return res.status(200).json({
      success: true,
      message:
        status === "confirmed"
          ? "Booking accepted"
          : "Booking rejected",
    });
  } catch (error) {
    console.error("❌ Status Update Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update booking status",
    });
  }
});

export default router;