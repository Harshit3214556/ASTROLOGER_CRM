const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");
const { v4: uuidv4 } = require("uuid");

const app = express();
const PORT = 5000;
const JWT_SECRET = "astro_crm_secret_2024";

app.use(cors());
app.use(express.json());


const USERS_FILE = path.join(__dirname, "users.json");
const LEADS_FILE = path.join(__dirname, "leads.json");

function readJSON(filePath) {
  try {
    const data = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(data);
  } catch {
    return [];
  }
}

function writeJSON(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}


function verifyToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  if (!authHeader)
    return res.status(401).json({ message: "No token provided" });

  const token = authHeader.split(" ")[1];
  if (!token) return res.status(401).json({ message: "Malformed token" });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch {
    return res.status(403).json({ message: "Invalid or expired token" });
  }
}

// ─── Auth Routes ─────────────────────────────────────────────────────────────

// REGISTER
app.post("/api/auth/register", async (req, res) => {
  const { name, email, password, phone } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: "All fields are required" });
  }

  const users = readJSON(USERS_FILE);
  const existing = users.find(
    (u) => u.email.toLowerCase() === email.toLowerCase()
  );

  if (existing) {
    return res.status(409).json({ message: "Email already registered" });
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const newUser = {
    id: uuidv4(),
    name,
    email: email.toLowerCase(),
    password: hashedPassword,
    phone: phone || "",
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);
  writeJSON(USERS_FILE, users);

  const token = jwt.sign(
    { id: newUser.id, email: newUser.email, name: newUser.name },
    JWT_SECRET,
    { expiresIn: "7d" }
  );

  return res.status(201).json({
    message: "Registration successful",
    token,
    user: { id: newUser.id, name: newUser.name, email: newUser.email },
  });
});

// LOGIN
app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  const users = readJSON(USERS_FILE);
  const user = users.find(
    (u) => u.email.toLowerCase() === email.toLowerCase()
  );

  if (!user) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  const token = jwt.sign(
    { id: user.id, email: user.email, name: user.name },
    JWT_SECRET,
    { expiresIn: "7d" }
  );

  return res.status(200).json({
    message: "Login successful",
    token,
    user: { id: user.id, name: user.name, email: user.email },
  });
});


// GET all leads for logged-in user
app.get("/api/leads", verifyToken, (req, res) => {
  const leads = readJSON(LEADS_FILE);
  const userLeads = leads.filter((l) => l.userId === req.user.id);
  return res.status(200).json(userLeads);
});

// CREATE lead
app.post("/api/leads", verifyToken, (req, res) => {
  const { name, phone, email, birthDate, birthTime, birthPlace, notes } =
    req.body;

  if (!name || !phone) {
    return res.status(400).json({ message: "Name and phone are required" });
  }

  const leads = readJSON(LEADS_FILE);

  const newLead = {
    id: uuidv4(),
    userId: req.user.id,
    name,
    phone,
    email: email || "",
    birthDate: birthDate || "",
    birthTime: birthTime || "",
    birthPlace: birthPlace || "",
    notes: notes || "",
    status: "New",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  leads.push(newLead);
  writeJSON(LEADS_FILE, leads);

  return res.status(201).json(newLead);
});

// UPDATE lead
app.put("/api/leads/:id", verifyToken, (req, res) => {
  const { id } = req.params;
  const leads = readJSON(LEADS_FILE);

  const index = leads.findIndex(
    (l) => l.id === id && l.userId === req.user.id
  );

  if (index === -1) {
    return res.status(404).json({ message: "Lead not found" });
  }

  const updatedLead = {
    ...leads[index],
    ...req.body,
    id,
    userId: req.user.id,
    updatedAt: new Date().toISOString(),
  };

  leads[index] = updatedLead;
  writeJSON(LEADS_FILE, leads);

  return res.status(200).json(updatedLead);
});

// DELETE lead
app.delete("/api/leads/:id", verifyToken, (req, res) => {
  const { id } = req.params;
  const leads = readJSON(LEADS_FILE);

  const index = leads.findIndex(
    (l) => l.id === id && l.userId === req.user.id
  );

  if (index === -1) {
    return res.status(404).json({ message: "Lead not found" });
  }

  leads.splice(index, 1);
  writeJSON(LEADS_FILE, leads);

  return res.status(200).json({ message: "Lead deleted successfully" });
});

// GET dashboard stats
app.get("/api/dashboard", verifyToken, (req, res) => {
  const leads = readJSON(LEADS_FILE);
  const userLeads = leads.filter((l) => l.userId === req.user.id);

  const stats = {
    total: userLeads.length,
    new: userLeads.filter((l) => l.status === "New").length,
    contacted: userLeads.filter((l) => l.status === "Contacted").length,
    interested: userLeads.filter((l) => l.status === "Interested").length,
    converted: userLeads.filter((l) => l.status === "Converted").length,
    lost: userLeads.filter((l) => l.status === "Lost").length,
  };

  return res.status(200).json({ stats, recentLeads: userLeads.slice(-5).reverse() });
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "Server is running", timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Astrologer CRM server running on http://localhost:${PORT}`);
});