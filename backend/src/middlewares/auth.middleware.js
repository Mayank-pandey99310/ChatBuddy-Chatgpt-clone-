const jsonWebToken = require('jsonwebtoken')

const isLoggedIn = (req, res, next) => {
    const token = req.cookies.token
    if (!token) {
        return res.status(401).json({ message: "unauthorized  " })
    }

    try {
        const decoded = jsonWebToken.verify(token, process.env.JWT_SECRET)
        req.user = { _id: decoded.id }
        next()
    }catch (err) {
        return res.status(401).json({ message: "unauthorized invalid token " })
    }

}

module.exports = {isLoggedIn}