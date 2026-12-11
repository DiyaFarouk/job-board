const mongoose = require("mongoose")

const connectdb = async () => {
    if (!process.env.MONGODB_URL) {
        throw new Error("MONGODB_URL is required")
    }
    await mongoose.connect(process.env.MONGODB_URL)
    console.log("Database connected")
    return mongoose.connection
}

module.exports = { connectdb }
