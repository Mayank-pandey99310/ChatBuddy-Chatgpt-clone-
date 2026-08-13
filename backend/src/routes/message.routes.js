const express = require("express")
const router = express.Router()
const {createChat, getChats, getMessages} = require("../controllers/message.controller")
const {isLoggedIn} = require("../middlewares/auth.middleware")

router.get("/", isLoggedIn, getChats)
router.post("/", isLoggedIn, createChat)
router.patch("/:chatId", isLoggedIn, require("../controllers/message.controller").updateChatTitle)
router.get("/:chatId", isLoggedIn, getMessages)

module.exports = router