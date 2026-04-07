import express from "express";
import bcrypt from "bcryptjs";
import { db } from "../config/firebase.config.js";

const router = express.Router();

/* ======================================================
   ADMIN DASHBOARD STATS
   GET /api/admin/stats
====================================================== */
router.get("/stats", async (req, res) => {

  try {

    const snapshot = await db.collection("workers").get();

    let total = 0;
    let active = 0;
    let pending = 0;
    let banned = 0;

    snapshot.forEach((doc) => {

      const worker = doc.data();

      total++;

      if (worker.isBanned === true) {
        banned++;
      } 
      else if (worker.approved === true) {
        active++;
      } 
      else {
        pending++;
      }

    });

    res.json({
      success: true,
      total,
      active,
      pending,
      banned,
      platformFees: 0
    });

  } catch (err) {

    console.error("Stats error:", err);

    res.status(500).json({
      success: false,
      message: "Failed to fetch stats"
    });

  }

});


/* ======================================================
   CREATE ADMIN (SIGNUP)
====================================================== */
router.post("/register", async (req, res) => {

  try {

    let { name, username, password, confirmPassword } = req.body;

    name = (name || "").trim();
    username = (username || "").trim().toLowerCase();
    password = (password || "").trim();
    confirmPassword = (confirmPassword || "").trim();

    if (!name || !username || !password || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "All fields are required"
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Passwords do not match"
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters"
      });
    }

    const existing = await db
      .collection("admins")
      .where("username", "==", username)
      .limit(1)
      .get();

    if (!existing.empty) {
      return res.status(409).json({
        success: false,
        message: "Username already exists"
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const adminData = {
      name,
      username,
      password: hashedPassword,
      role: "admin",
      approved: false,
      isBanned: false,
      createdAt: Date.now()
    };

    const doc = await db.collection("admins").add(adminData);

    res.status(201).json({
      success: true,
      adminId: doc.id,
      message: "Admin created. Waiting for Super Admin approval."
    });

  } catch (err) {

    console.error("Admin register error:", err);

    res.status(500).json({
      success: false,
      message: "Admin creation failed"
    });

  }

});


/* ======================================================
   ADMIN LOGIN
====================================================== */
router.post("/login", async (req, res) => {

  try {

    let { username, password } = req.body;

    username = (username || "").trim().toLowerCase();
    password = (password || "").trim();

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: "Username and password required"
      });
    }

    const snap = await db
      .collection("admins")
      .where("username", "==", username)
      .limit(1)
      .get();

    if (snap.empty) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password"
      });
    }

    const doc = snap.docs[0];
    const admin = doc.data();

    if (admin.isBanned) {
      return res.status(403).json({
        success: false,
        message: "Your account has been banned"
      });
    }

    if (!admin.approved) {
      return res.status(403).json({
        success: false,
        message: "Waiting for Super Admin approval"
      });
    }

    const valid = await bcrypt.compare(password, admin.password);

    if (!valid) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password"
      });
    }

    await doc.ref.update({
      lastLogin: Date.now()
    });

    res.json({
      success: true,
      adminId: doc.id,
      role: admin.role || "admin",
      name: admin.name || "Admin"
    });

  } catch (err) {

    console.error("Admin login error:", err);

    res.status(500).json({
      success: false,
      message: "Server error"
    });

  }

});


/* ======================================================
   GET ALL ADMINS
====================================================== */
router.get("/admins", async (req, res) => {

  try {

    const snapshot = await db.collection("admins").get();

    const admins = snapshot.docs.map(doc => {

      const data = doc.data();

      return {
        id: doc.id,
        name: data.name,
        username: data.username,
        role: data.role,
        approved: data.approved,
        isBanned: data.isBanned,
        createdAt: data.createdAt
      };

    });

    admins.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    res.json(admins);

  } catch (err) {

    console.error("Admin fetch error:", err);

    res.status(500).json({
      success: false,
      message: "Failed to load admins"
    });

  }

});


/* ======================================================
   APPROVE ADMIN
====================================================== */
router.patch("/admins/:id/approve", async (req, res) => {

  try {

    const adminRef = db.collection("admins").doc(req.params.id);
    const adminDoc = await adminRef.get();

    if (!adminDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Admin not found"
      });
    }

    await adminRef.update({
      approved: true,
      isBanned: false,
      approvedAt: Date.now()
    });

    res.json({
      success: true,
      message: "Admin approved"
    });

  } catch (err) {

    console.error("Approve admin error:", err);

    res.status(500).json({
      success: false,
      message: "Approval failed"
    });

  }

});


/* ======================================================
   BAN ADMIN
====================================================== */
router.patch("/admins/:id/ban", async (req, res) => {

  try {

    const adminRef = db.collection("admins").doc(req.params.id);
    const adminDoc = await adminRef.get();

    if (!adminDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Admin not found"
      });
    }

    await adminRef.update({
      isBanned: true,
      approved: false,
      bannedAt: Date.now()
    });

    res.json({
      success: true,
      message: "Admin banned"
    });

  } catch (err) {

    console.error("Ban admin error:", err);

    res.status(500).json({
      success: false,
      message: "Ban failed"
    });

  }

});


/* ======================================================
   DELETE ADMIN
====================================================== */
router.delete("/admins/:id", async (req, res) => {

  try {

    const snapshot = await db.collection("admins").get();

    if (snapshot.size <= 1) {
      return res.status(400).json({
        success: false,
        message: "Cannot delete the last admin"
      });
    }

    const adminRef = db.collection("admins").doc(req.params.id);
    const adminDoc = await adminRef.get();

    if (!adminDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Admin not found"
      });
    }

    await adminRef.delete();

    res.json({
      success: true,
      message: "Admin deleted"
    });

  } catch (err) {

    console.error("Admin delete error:", err);

    res.status(500).json({
      success: false,
      message: "Admin deletion failed"
    });

  }

});

export default router;