const express = require("express")
const router = express.Router()
const { signIn, signUp, signOut, getCurrentUser, updateProfile } = require("../controllers/auth.controller.js")
const { protectRoute } = require("../middleware/auth.middleware.js")
const { candidateOnly } = require("../middleware/role.middleware.js")

router.post("/signup",signUp)
router.post("/signin", signIn)
router.post("/signout", signOut)
router.get("/me", protectRoute, getCurrentUser)
router.put("/profile", protectRoute, candidateOnly, updateProfile)

module.exports = router;