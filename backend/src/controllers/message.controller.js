const chatModel = require("../models/chat.model")
const messageModel = require("../models/message.model")

const createChat = async (req, res) => {
    const {title} = req.body
    const user = req.user

    const chat = await chatModel.create({user:user._id,title:title || "New chat"})

    res.status(200).json({message:"Chat created successfully",chat})
}

const getChats = async (req, res) => {
    try {
        const chats = await chatModel.find({ user: req.user._id }).sort({ updatedAt: -1 })
        res.status(200).json({ chats })
    } catch (error) {
        res.status(500).json({ message: "Unable to fetch chats" })
    }
}

const getMessages = async (req, res) => {
    try {
        const { chatId } = req.params
        const chat = await chatModel.findOne({ _id: chatId, user: req.user._id })
        if (!chat) {
            return res.status(404).json({ message: "chat not found" })
        }

        const messages = await messageModel.find({ chat: chat._id }).sort({ createdAt: 1 })
        res.status(200).json({ messages })
    } catch (error) {
        res.status(500).json({ message: "Unable to fetch messages" })
    }
}

const updateChatTitle = async (req, res) => {
    try {
        const { chatId } = req.params
        const { title } = req.body
        const nextTitle = String(title || '').replace(/\s+/g, ' ').trim()

        if (!nextTitle) {
            return res.status(400).json({ message: "Chat title is required" })
        }

        const chat = await chatModel.findOneAndUpdate(
            { _id: chatId, user: req.user._id },
            { title: nextTitle, lastActivity: new Date() },
            { new: true }
        )

        if (!chat) {
            return res.status(404).json({ message: "chat not found" })
        }

        res.status(200).json({ chat })
    } catch (error) {
        res.status(500).json({ message: "Unable to update chat title" })
    }
}

module.exports = {createChat, getChats, getMessages, updateChatTitle}