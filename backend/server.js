require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const requestLogger = require("./middleware/requestLogger");
const {
  notFoundHandler,
  errorHandler,
} = require("./middleware/errorHandler");
const authRoutes = require("./routes/authRoutes");
const hubRoutes = require("./routes/hubRoutes");
const parcelRoutes = require("./routes/parcelRoutes");
const { registerNotificationListener } = require("./listeners/notificationListener");

registerNotificationListener();

const app = express();

// 1. Global request logger
app.use(requestLogger);

// 2. CORS and JSON body parser
app.use(cors());
app.use(express.json());

// 3. API routers
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/hubs", hubRoutes);
app.use("/api/v1/parcels", parcelRoutes);

// 4. 404 handler
app.use(notFoundHandler);

// 5. Global error handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  connectDB()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`SwiftParcel backend running on port ${PORT}`);
      });
    })
    .catch((err) => {
      console.error("Failed to connect to MongoDB:", err.message);
      process.exit(1);
    });
}

module.exports = app;
