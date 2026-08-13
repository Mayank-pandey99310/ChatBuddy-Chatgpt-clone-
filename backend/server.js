require("dotenv").config()
const app = require("./src/app")
const cookieParser = require('cookie-parser')
const dbConnect = require("./src/db/bd_connect")
const authRoutes = require("./src/routes/auth.routes")
const messageRoutes = require("./src/routes/message.routes")
const { createServer } = require("http");
const httpServer = createServer(app);
const initiateSocketServer = require("./src/sockets/socket.server")


app.use(cookieParser())

dbConnect()
initiateSocketServer(httpServer)
app.use("/auth",authRoutes)
app.use("/chat",messageRoutes)

httpServer.listen(3000,()=>{
    console.log("app is listening on port 3000")
})