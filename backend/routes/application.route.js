const express = require("express")
const router = express.Router()
const {updateApplicationStatus,getApplicationById,getAllApplicationsAdmin} = require("../controllers/application.controller.js")
const {protectRoute } = require("../middleware/auth.middleware.js")
const {adminOnly, companyOnly} = require("../middleware/role.middleware.js")


router.patch("/:id/status", protectRoute, companyOnly, updateApplicationStatus)
router.get("/:id", protectRoute, getApplicationById)
router.get("/", protectRoute,adminOnly, getAllApplicationsAdmin)

module.exports = router;