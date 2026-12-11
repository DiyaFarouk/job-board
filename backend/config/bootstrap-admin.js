const bcrypt = require("bcrypt")
const User = require("../models/user.model.js")

const bootstrapAdmin = async () => {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
    const password = process.env.ADMIN_PASSWORD
    const name = process.env.ADMIN_NAME?.trim() || "Job Board Admin"

    if (!email || !password) {
        throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD must be set")
    }
    if (password.length < 16) {
        throw new Error("ADMIN_PASSWORD must be at least 16 characters")
    }

    const existingUser = await User.findOne({ email })
    if (existingUser) {
        if (existingUser.role !== "admin") {
            throw new Error("ADMIN_EMAIL is already assigned to a non-admin user")
        }
        return existingUser
    }

    const hashedPassword = await bcrypt.hash(password, 12)
    const admin = await User.create({
        name,
        email,
        password: hashedPassword,
        role: "admin"
    })

    console.log(`Bootstrapped admin account: ${email}`)
    return admin
}

module.exports = { bootstrapAdmin }
