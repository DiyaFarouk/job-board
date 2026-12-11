const mongoose = require("mongoose")

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, "Name is required"],
        trim: true,
        minlength: [2, "Name must be at least 2 characters"],
        maxlength: [100, "Name cannot exceed 100 characters"]
    },
    email: {
        type: String,
        required: [true, "Email is required"],
        unique: true,
        lowercase: true,
        trim: true,
        match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Invalid email address"]
    },
    password: {
        type: String,
        required: [true, "Password is required"],
        select: false
    },
    role: {
        type: String,
        enum: ["candidate", "company", "admin"],
        default: "candidate"
    },
    avatar: String,
    cv: String,
    skills: [String],
    phone: String
}, { timestamps: true })

userSchema.set("toJSON", {
    transform: (_document, returnedObject) => {
        delete returnedObject.password
        delete returnedObject.__v
        return returnedObject
    }
})

module.exports = mongoose.models.User || mongoose.model("User", userSchema)