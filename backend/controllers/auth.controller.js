const User = require("../models/user.model.js")
const jwt = require("jsonwebtoken")
const bcrypt = require("bcrypt")

const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/"
}

const signUp = async (req, res) => {
    try {
        const { name, email, password, role = "candidate" } = req.body

        if (!email || !name || !password) {
            return res.status(400).json({ message: "Name, email and password are required" })
        }
        if (!["candidate", "company"].includes(role)) {
            return res.status(400).json({ message: "Role must be candidate or company" })
        }
        if (typeof password !== "string" || password.length < 8) {
            return res.status(400).json({ message: "Password must be at least 8 characters" })
        }

        const normalizedEmail = String(email).trim().toLowerCase()
        const existingUser = await User.findOne({ email: normalizedEmail })
        if (existingUser) {
            return res.status(409).json({ message: "User already exists" })
        }

        const hashedPassword = await bcrypt.hash(password, 12)
        const user = await User.create({
            name: String(name).trim(),
            email: normalizedEmail,
            password: hashedPassword,
            role
        })

        const token = jwt.sign(
            { id: user._id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        )
        res.cookie("access_token", token, cookieOptions)

        return res.status(201).json({
            message: "Sign up successful",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                cv: user.cv || ""
            }
        })
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({ message: "User already exists" })
        }
        if (err.name === "ValidationError") {
            return res.status(400).json({ message: Object.values(err.errors).map((e) => e.message).join(", ") })
        }
        return res.status(500).json({ message: "Error signing up" })
    }
}

const signIn = async (req, res) => {
    try {
        const { email, password } = req.body
        if (!email || !password) {
            return res.status(400).json({ message: "Email and password are required" })
        }

        const user = await User.findOne({
            email: String(email).trim().toLowerCase()
        }).select("+password")
        if (!user) {
            return res.status(401).json({ message: "Invalid email or password" })
        }

        const isPasswordValid = await bcrypt.compare(password, user.password)
        if (!isPasswordValid) {
            return res.status(401).json({ message: "Invalid email or password" })
        }

        const token = jwt.sign(
            { id: user._id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        )
        res.cookie("access_token", token, cookieOptions)

        return res.status(200).json({
            message: "Sign in successful",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                cv: user.cv || ""
            }
        })
    } catch (error) {
        return res.status(500).json({ message: "Error signing in" })
    }
}

const signOut = (_req, res) => {
    const { maxAge: _maxAge, ...clearOptions } = cookieOptions
    res.clearCookie("access_token", clearOptions)
    return res.status(200).json({ message: "Signed out successfully" })
}

const getCurrentUser = (req, res) => {
    return res.status(200).json({
        user: {
            id: req.user._id,
            name: req.user.name,
            email: req.user.email,
            role: req.user.role,
            cv: req.user.cv || ""
        }
    })
}

const updateProfile = async (req, res) => {
    try {
        const cv = req.body?.cv
        if (typeof cv !== "string") {
            return res.status(400).json({ message: "CV must be a URL" })
        }

        const cvUrl = cv.trim()
        if (cvUrl.length > 2048) {
            return res.status(400).json({ message: "CV URL cannot exceed 2048 characters" })
        }
        if (cvUrl) {
            let parsedUrl
            try {
                parsedUrl = new URL(cvUrl)
            } catch {
                return res.status(400).json({ message: "Enter a valid CV URL" })
            }
            if (!["http:", "https:"].includes(parsedUrl.protocol)) {
                return res.status(400).json({ message: "CV URL must use HTTP or HTTPS" })
            }
        }

        req.user.cv = cvUrl
        await req.user.save()

        return res.status(200).json({
            message: "Profile updated successfully",
            user: {
                id: req.user._id,
                name: req.user.name,
                email: req.user.email,
                role: req.user.role,
                cv: req.user.cv || ""
            }
        })
    } catch (error) {
        return res.status(500).json({ message: "Error updating profile" })
    }
}

module.exports = { signUp, signIn, signOut, getCurrentUser, updateProfile }
