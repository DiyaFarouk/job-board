require("dotenv").config()
const express = require("express")
const cookieParser = require("cookie-parser")
const cors = require("cors")
const { connectdb } = require("./config/db.js")
const { bootstrapAdmin } = require("./config/bootstrap-admin.js")
const authRoutes = require("./routes/auth.route.js")
const companyRoutes = require("./routes/company.route.js")
const jobRoutes = require("./routes/job.routes.js")
const applicationRoutes = require("./routes/application.route.js")
const { closeExpiredJobs } = require("./controllers/job.controller.js")

const app = express()

const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true)
        }
        return callback(new Error("Origin not allowed by CORS"))
    },
    credentials: true
}))
app.use(express.json({ limit: "1mb" }))
app.use(cookieParser())

app.get("/api/health", (_req, res) => {
    res.status(200).json({ status: "ok" })
})

app.use("/api/auth", authRoutes)
app.use("/api/companies", companyRoutes)
app.use("/api/jobs", jobRoutes)
app.use("/api/applications", applicationRoutes)

app.use((_req, res) => {
    res.status(404).json({ message: "Route not found" })
})

app.use((error, _req, res, _next) => {
    console.error(error)
    res.status(500).json({ message: "Internal server error" })
})

const startServer = async () => {
    await connectdb()
    await bootstrapAdmin()
    await closeExpiredJobs()
    const port = Number(process.env.PORT) || 5001
    const server = app.listen(port, () => {
        console.log(`Server is running on port ${port}`)
    })
    const interval = setInterval(closeExpiredJobs, 60 * 60 * 1000)
    interval.unref()
    return server
}

if (require.main === module) {
    startServer().catch((error) => {
        console.error("Failed to start server:", error.message)
        process.exit(1)
    })
}

module.exports = { app, startServer }