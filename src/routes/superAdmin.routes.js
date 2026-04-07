import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "../config/firebase.config.js";

const router = express.Router();

/* ===============================
   SUPER ADMIN SIGNUP
=============================== */

router.post("/signup", async (req, res) => {
  try {

    let { name, email, password } = req.body;

    name = name?.trim();
    email = email?.trim().toLowerCase();
    password = password?.trim();

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Name, email and password are required"
      });
    }

    const snap = await db
      .collection("superAdmins")
      .where("email", "==", email)
      .limit(1)
      .get();

    if (!snap.empty) {
      return res.status(409).json({
        message: "Super Admin already exists"
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const docRef = db.collection("superAdmins").doc();

    await docRef.set({
      superAdminId: docRef.id,
      name,
      email,
      password: hashedPassword,
      role: "super_admin",
      createdAt: Date.now(),
      lastLogin: null
    });

    return res.status(201).json({
      success: true,
      message: "Super Admin created successfully"
    });

  } catch (err) {

    console.error("SUPER ADMIN SIGNUP ERROR:", err);

    return res.status(500).json({
      message: "Server error during signup"
    });
  }
});


/* ===============================
   SUPER ADMIN LOGIN
=============================== */

router.post("/login", async (req, res) => {

  try {

    let { email, password } = req.body;

    email = email?.trim().toLowerCase();
    password = password?.trim();

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required"
      });
    }

    const snap = await db
      .collection("superAdmins")
      .where("email", "==", email)
      .limit(1)
      .get();

    if (snap.empty) {
      return res.status(401).json({
        message: "Invalid credentials"
      });
    }

    const doc = snap.docs[0];
    const admin = doc.data();

    const validPassword = await bcrypt.compare(password, admin.password);

    if (!validPassword) {
      return res.status(401).json({
        message: "Invalid credentials"
      });
    }

    await doc.ref.update({
      lastLogin: Date.now()
    });

    const token = jwt.sign(
      {
        superAdminId: admin.superAdminId,
        role: "super_admin"
      },
      process.env.JWT_SECRET,
      { expiresIn: "12h" }
    );

    return res.json({
      success: true,
      token,
      superAdminId: admin.superAdminId,
      role: "super_admin",
      name: admin.name
    });

  } catch (err) {

    console.error("SUPER ADMIN LOGIN ERROR:", err);

    return res.status(500).json({
      message: "Server error during login"
    });

  }

});

export default router;