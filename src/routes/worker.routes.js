import express from "express";
import bcrypt from "bcryptjs";
import { db, auth } from "../config/firebase.config.js";

const router = express.Router();

/* =================================================
   GET ALL WORKERS (ADMIN PANEL)
================================================= */

router.get("/", async (req, res) => {
  try {
    const snapshot = await db.collection("workers").get();

    const workers = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    res.json(workers);

  } catch (error) {
    console.error("Fetch workers error:", error);
    res.status(500).json({
      message: "Failed to fetch workers"
    });
  }
});

/* =================================================
   SEARCH WORKERS (NAME + LOCATION)
================================================= */

router.get("/search/query", async (req, res) => {
  try {
    const { q } = req.query;

    if (!q) {
      return res.json([]);
    }

    const query = q.toLowerCase();

    const snapshot = await db.collection("workers").get();

    const results = snapshot.docs
      .map(doc => ({
        id: doc.id,
        ...doc.data()
      }))
      .filter(worker => {
        const name = worker.profile?.name?.toLowerCase() || "";
        const location = worker.address?.location?.toLowerCase() || "";

        return name.includes(query) || location.includes(query);
      });

    res.json(results);

  } catch (error) {
    console.error("Search error:", error);
    res.status(500).json({
      message: "Search failed"
    });
  }
});

/* =================================================
   WORKER REGISTRATION
================================================= */

router.post("/register", async (req, res) => {
  try {
    const {
      name,
      phone,
      email,
      username,
      password,
      photoUrl,
      aadhaar,
      address,
      location,
      bankName,
      bankAccount,
      ifsc,
      services,
      workingDays,
      workingTime,
      hourlyPay
    } = req.body;

    if (!name || !phone || !password) {
      return res.status(400).json({
        message: "Name, phone and password required"
      });
    }

    const cleanPhone = phone.trim();

    const existing = await db
      .collection("workers")
      .where("profile.phone", "==", cleanPhone)
      .limit(1)
      .get();

    if (!existing.empty) {
      return res.status(409).json({
        message: "Phone already registered"
      });
    }

    const firebaseEmail = email
      ? email.trim()
      : `${cleanPhone}@worker-app.com`;

    const authUser = await auth.createUser({
      email: firebaseEmail,
      password: password.trim(),
      displayName: name.trim()
    });

    const hashedPassword = await bcrypt.hash(password.trim(), 10);

    const workerId = "WORKER-" + Date.now();

    const newWorker = {
      workerId,
      firebaseAuthUid: authUser.uid,
      role: "worker",
      approved: false,
      isBanned: false,

      profile: {
        name: name.trim(),
        phone: cleanPhone,
        email: (email || "").trim(),
        username: (username || "").trim(),
        password: hashedPassword,
        photoUrl: photoUrl || ""
      },

      address: {
        location: (location || "").trim(),
        address: (address || "").trim(),
        aadhaar: (aadhaar || "").trim()
      },

      bank: {
        bankName: (bankName || "").trim(),
        bankAccount: (bankAccount || "").trim(),
        ifsc: (ifsc || "").trim()
      },

      work: {
        services: Array.isArray(services)
          ? services
          : services
          ? [services]
          : [],
        hourlyPay: hourlyPay ? String(hourlyPay) : "0",
        workingDays: (workingDays || "").trim(),
        workingTime: (workingTime || "").trim()
      },

      // Add default wallet structure for new workers
      wallet: {
        balance: 0,
        totalEarnings: 0
      },

      createdAt: Date.now()
    };

    await db.collection("workers").doc(workerId).set(newWorker);

    res.status(201).json({
      success: true,
      workerId,
      message: "Registration successful. Awaiting admin approval"
    });

  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({
      message: "Server error during registration"
    });
  }
});

/* =================================================
   WORKER LOGIN
================================================= */

router.post("/login", async (req, res) => {
  try {
    const { phone, password } = req.body;

    if (!phone || !password) {
      return res.status(400).json({
        message: "Phone and password required"
      });
    }

    const cleanPhone = phone.trim();

    const snap = await db
      .collection("workers")
      .where("profile.phone", "==", cleanPhone)
      .limit(1)
      .get();

    if (snap.empty) {
      return res.status(401).json({
        message: "Invalid phone or password"
      });
    }

    const worker = snap.docs[0].data();

    if (worker.isBanned) {
      return res.status(403).json({
        message: "Account suspended"
      });
    }

    if (!worker.approved) {
      return res.status(403).json({
        message: "Account not approved yet"
      });
    }

    const match = await bcrypt.compare(
      password.trim(),
      worker.profile.password
    );

    if (!match) {
      return res.status(401).json({
        message: "Invalid phone or password"
      });
    }

    res.json({
      success: true,
      workerId: worker.workerId,
      role: worker.role,
      profile: worker.profile,
      address: worker.address,
      bank: worker.bank,
      work: worker.work
    });

  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      message: "Server error during login"
    });
  }
});

/* =================================================
   SEND OTP FOR PASSWORD RESET
================================================= */

router.post("/send-otp", async (req, res) => {
  try {
    const { phone, workerId } = req.body;

    const workerDoc = await db.collection("workers")
      .doc(workerId)
      .get();

    if (!workerDoc.exists) {
      return res.status(404).json({
        message: "Worker not found"
      });
    }

    const worker = workerDoc.data();

    if (worker.profile.phone !== phone) {
      return res.status(401).json({
        message: "Phone mismatch"
      });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    await db.collection("password_otps").doc(workerId).set({
      otp,
      phone,
      expiresAt: Date.now() + 5 * 60 * 1000
    });

    console.log("OTP:", otp);

    res.json({
      success: true,
      message: "OTP sent"
    });

  } catch (error) {
    console.error("OTP error:", error);
    res.status(500).json({
      message: "Failed to send OTP"
    });
  }
});

/* =================================================
   RESET PASSWORD
================================================= */

router.post("/reset-password", async (req, res) => {
  try {
    const { workerId, otp, newPassword } = req.body;

    const otpDoc = await db
      .collection("password_otps")
      .doc(workerId)
      .get();

    if (!otpDoc.exists) {
      return res.status(400).json({
        message: "OTP not found"
      });
    }

    const otpData = otpDoc.data();

    if (otpData.otp !== otp) {
      return res.status(401).json({
        message: "Invalid OTP"
      });
    }

    if (Date.now() > otpData.expiresAt) {
      return res.status(401).json({
        message: "OTP expired"
      });
    }

    const workerDoc = await db.collection("workers")
      .doc(workerId)
      .get();

    const worker = workerDoc.data();
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await db.collection("workers")
      .doc(workerId)
      .update({
        "profile.password": hashedPassword
      });

    await auth.updateUser(worker.firebaseAuthUid, {
      password: newPassword
    });

    await db.collection("password_otps").doc(workerId).delete();

    res.json({
      success: true,
      message: "Password reset successful"
    });

  } catch (error) {
    console.error("Reset error:", error);
    res.status(500).json({
      message: "Password reset failed"
    });
  }
});


/* =================================================
   GET WORKER DASHBOARD STATS (NEW!)
================================================= */

router.get("/dashboard-stats", async (req, res) => {
  try {
    // Determine workerId. 
    // Usually req.user is set by your authMiddleware. 
    // Fallback to req.query.workerId if you are passing it manually from the frontend.
    const workerId = req.user?.uid || req.user?.workerId || req.query.workerId;

    if (!workerId) {
      return res.status(401).json({ 
        message: "Unauthorized. Worker ID missing. Please check your auth middleware or pass ?workerId=XYZ in the frontend API call." 
      });
    }

    const workerDoc = await db.collection("workers").doc(workerId).get();

    if (!workerDoc.exists) {
      return res.status(404).json({ message: "Worker not found" });
    }

    const workerData = workerDoc.data();

    // In a real production app, you would query your "bookings" collection 
    // to calculate these numbers dynamically. For now, we pull from the worker profile 
    // or provide structured fallback data.

    res.json({
      walletBalance: workerData.wallet?.balance || workerData.walletBalance || 0,
      completedJobs: workerData.work?.completedJobs || 0, 
      totalHours: workerData.work?.totalHours || 0,
      efficiency: workerData.work?.efficiency || 100,
      
      // Sample data for the chart and history - you will update this 
      // later when your booking/payment logic is complete.
      dailyWages: [400, 600, 0, 800, 200, 1100, 500],
      recentTransactions: [
         { title: "Service Payment", amount: "₹500", status: "Paid", time: "1h ago" },
         { title: "Plumbing Fix", amount: "₹300", status: "Pending", time: "3h ago" }
      ]
    });

  } catch (error) {
    console.error("Dashboard stats error:", error);
    res.status(500).json({ message: "Failed to fetch dashboard stats" });
  }
});


/* =================================================
   GET WORKER PROFILE
================================================= */

router.get("/:workerId", async (req, res) => {
  try {
    const workerDoc = await db.collection("workers")
      .doc(req.params.workerId)
      .get();

    if (!workerDoc.exists) {
      return res.status(404).json({
        message: "Worker not found"
      });
    }

    res.json(workerDoc.data());

  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Failed to fetch worker"
    });
  }
});

/* =================================================
   UPDATE WORKER PROFILE
================================================= */

router.patch("/:workerId", async (req, res) => {
  try {
    const workerRef = db.collection("workers")
      .doc(req.params.workerId);

    const workerDoc = await workerRef.get();

    if (!workerDoc.exists) {
      return res.status(404).json({
        message: "Worker not found"
      });
    }

    const updates = req.body;
    updates.updatedAt = Date.now();

    await workerRef.update(updates);

    res.json({
      success: true,
      message: "Profile updated successfully"
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Profile update failed"
    });
  }
});

/* =================================================
   ADMIN APPROVE WORKER
================================================= */

router.patch("/:workerId/approve", async (req, res) => {
  try {
    await db.collection("workers")
      .doc(req.params.workerId)
      .update({ approved: true });

    res.json({ success: true });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Approval failed"
    });
  }
});

/* =================================================
   ADMIN BAN WORKER
================================================= */

router.patch("/:workerId/ban", async (req, res) => {
  try {
    await db.collection("workers")
      .doc(req.params.workerId)
      .update({ isBanned: true });

    res.json({ success: true });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Ban failed"
    });
  }
});

/* =================================================
   ADMIN UNBAN WORKER
================================================= */

router.patch("/:workerId/unban", async (req, res) => {
  try {
    await db.collection("workers")
      .doc(req.params.workerId)
      .update({ isBanned: false });

    res.json({ success: true });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Unban failed"
    });
  }
});

/* =================================================
   DELETE WORKER
================================================= */

router.delete("/:workerId", async (req, res) => {
  try {
    const workerDoc = await db
      .collection("workers")
      .doc(req.params.workerId)
      .get();

    if (!workerDoc.exists) {
      return res.status(404).json({
        message: "Worker not found"
      });
    }

    const { firebaseAuthUid } = workerDoc.data();

    await auth.deleteUser(firebaseAuthUid);
    await workerDoc.ref.delete();

    res.json({
      success: true,
      message: "Worker deleted"
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Deletion failed"
    });
  }
});

export default router;