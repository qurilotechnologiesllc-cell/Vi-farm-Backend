const express = require("express");
const router = express.Router();
const {authMiddleware, authorizeRoles } = require("../middleware/authMiddleware");
const {
    createAccountDeletionRequest,
    getAdminAccountDeletionRequests,
    updateAccountDeletionRequest
} = require("../controllers/userAccountDeletationController");

router.post("/request", createAccountDeletionRequest);
router.get("/admin/requests", authMiddleware, authorizeRoles("Admin"), getAdminAccountDeletionRequests);
router.put("/account-deletion-request", authMiddleware, authorizeRoles("Admin"), updateAccountDeletionRequest);

module.exports = router;