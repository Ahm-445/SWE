// Creates (or resets) an active student account for local testing.
// Usage: node src/seeds/createTestUser.js [email] [password] [level]
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });
const { sequelize } = require("../config/db");
const User = require("../models/User");

const email = process.argv[2] || "445000000@student.ksu.edu.sa";
const password = process.argv[3] || "Test@1234";
const term_level = process.argv[4] || "sixth";

(async () => {
  try {
    await sequelize.sync();
    const [user, created] = await User.findOrCreate({
      where: { email },
      defaults: { name: "طالب تجريبي", email, password, term_level, state: "active", role: "student" },
    });
    if (!created) {
      Object.assign(user, { password, term_level, state: "active" });
      await user.save();
    }
    console.log(`${created ? "Created" : "Reset"} test user: ${email} / ${password} (${term_level})`);
    process.exit(0);
  } catch (error) {
    console.error("Could not create test user:", error.message);
    process.exit(1);
  }
})();
