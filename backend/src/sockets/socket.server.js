const { Server } = require("socket.io");
const jwt = require('jsonwebtoken')
const { generateResponce, generateEmbanding } = require("../services/ai.service")
const messageModel = require("../models/message.model");
const userModel = require("../models/user.model");
const { createMemory, queryMemory } = require("../services/vector.srvice");
const chatModel = require("../models/chat.model");
const { parseSocketCookieToken } = require("../utils/socketAuth");

const initiateSocketServer = (httpServer) => {

    const io = new Server(httpServer, {
        cors: {
            origin: 'http://localhost:5173',
            credentials: true,
        }
    })

    io.use(async (socket, next) => {
        const token = parseSocketCookieToken(socket.handshake.headers?.cookie || '');

        if (!token) {
            return next(new Error("authentication error: no token provided"))
        }

        try {
            const decoded = await jwt.verify(token, process.env.JWT_SECRET)
            const user = await userModel.findById(decoded.id)

            if (!user) {
                return next(new Error("authentication error: user not found"))
            }

            socket.user = user
            next()

        } catch (err) {
            console.log(err)
            next(new Error("authentication error: invalid token"))
        }

    })

    io.on("connection", (socket) => {

        console.log(socket.id, "user connected");
        socket.on("ai-message", async (rawPayload) => {
            try {
                if (!rawPayload || typeof rawPayload !== 'string') {
                    socket.emit('error', 'Invalid message payload')
                    return
                }

                const messagePayload = JSON.parse(rawPayload)
                const { chat: chatId, content } = messagePayload || {}

                if (!chatId || !content || !String(content).trim()) {
                    socket.emit('error', 'Message content is required')
                    return
                }

                const [Chat, msg, vectors] = await Promise.all([
                    chatModel.findById(chatId),
                    messageModel.create({
                        user: socket.user._id,
                        chat: chatId,
                        content: content.trim(),
                        role: "user",
                    }),
                    generateEmbanding(content.trim())
                ])

                if (!Chat) {
                    socket.emit("error", "chat not found")
                    return
                }

                const [relevantMemories] = await Promise.all([
                    queryMemory({
                        querryVector: vectors,
                        limit: 10,
                        metadata: { user: { $eq: socket.user._id.toString() } }
                    })
                ])

                await createMemory({
                    vectors,
                    messageId: msg._id,
                    metadata: {
                        chat: chatId.toString(),
                        user: socket.user._id.toString(),
                        text: content.trim()
                    }
                })

                const responce = await generateResponce(content.trim(), Chat.interactionId, relevantMemories);

                socket.emit("ai-responce",
                    {
                        content: responce,
                        chat: chatId
                    })

                Chat.interactionId = responce.id;
                Chat.lastActivity = new Date();

                const [updatedChat, aimsg, responceEmbendding] = await Promise.all([
                    Chat.save(),
                    messageModel.create({
                        user: socket.user._id,
                        chat: chatId,
                        content: responce.text,
                        role: "model"
                    }),
                    generateEmbanding(responce.text)
                ])

                await createMemory({
                    vectors: responceEmbendding,
                    messageId: aimsg._id,
                    metadata: {
                        chat: chatId.toString(),
                        user: socket.user._id.toString(),
                        text: responce.text
                    }
                })

                console.log('AI response saved for chat', updatedChat._id)

            } catch (err) {
                console.log(err)
                socket.emit("error", "something went error!")
            }
        })
    })

}

module.exports = initiateSocketServer