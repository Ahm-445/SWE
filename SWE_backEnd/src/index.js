const express = require('express');
const cors = require('cors');
require('dotenv').config();
const helmet=require("helmet");
const rateLimit=require("express-rate-limit");

const { sequelize, connectDB } = require('./config/db.js');
const contactRoutes = require('./routes/contacts.js');
const telRoutes = require('./routes/telRoutes.js');
const evaluationRoutes = require('./routes/evaluations.js');
const authRoutes = require('./routes/auth.js');
const adminRoutes = require('./routes/admin.js');
const courseRoutes = require("./routes/course.js");
const planRoutes = require("./routes/plan.js");
const { router: scheduleRoutes, runSync: syncSections } = require("./routes/schedule.js");
const { ensureEvaluationSchema } = require("./services/evaluationSchema.js");
const { runRatingsSyncIfDue } = require("./services/ratingsJob.js");


const app = express();
const PORT = process.env.PORT || 8000;
app.use(helmet());
// Middleware
app.use(cors({
  origin: function (origin, callback) {

    const allowedOrigins = [
      "https://sweksu.fyi",
      "https://www.sweksu.fyi",
      "http://localhost:5173"
    ];

    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }

  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization"
  ]
}));

// Runs after CORS so a blocked request still carries CORS headers (otherwise the browser
// only reports "Failed to fetch"). Preflight OPTIONS requests are not counted.
// One dashboard visit makes ~25 requests, so keep the limit well above that.
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX) || 300,
  skip: (req) => req.method === "OPTIONS",
  message: { error: "طلبات كثيرة جداً، حاول مرة أخرى بعد قليل." },
}));

app.use(express.json());

// Routes
app.get('/', (req, res) => {
  res.send('API Server is running with PostgreSQL');
});
app.use('/api/tel', telRoutes);
app.use('/api/evaluations', evaluationRoutes);
app.use('/api/contacts', contactRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use("/api/courses", courseRoutes);
app.use("/api/plan", planRoutes);
app.use("/api/schedule", scheduleRoutes);

const startServer = async () => {
  await connectDB();
  

  await sequelize.sync();
  await ensureEvaluationSchema();
  console.log("تمت مزامنة جداول قاعدة البيانات بنجاح 🚀");

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  // Refresh Edugate sections periodically (seat status changes during registration).
  // SECTION_SYNC_HOURS=0 turns it off; the admin page can also start a sync.
  const syncHours = Number(process.env.SECTION_SYNC_HOURS ?? 12);
  if (syncHours > 0) {
    setTimeout(() => syncSections(), 60 * 1000);
    setInterval(() => syncSections(), syncHours * 60 * 60 * 1000);
  }

  // Import unimake ratings when the last successful import is older than RATINGS_SYNC_DAYS (default 7).
  // Checked every 6 hours, so a server that sleeps between visits still catches up when it wakes.
  // RATINGS_SYNC_DAYS=0 turns it off; the admin page and `npm run sync:ratings` can start one too.
  const ratingDays = Number(process.env.RATINGS_SYNC_DAYS ?? 7);
  if (ratingDays > 0) {
    const check = () => runRatingsSyncIfDue(ratingDays).catch((error) => console.error("Ratings sync check:", error.message));
    setTimeout(check, 2 * 60 * 1000);
    setInterval(check, 6 * 60 * 60 * 1000);
  }
};

startServer();