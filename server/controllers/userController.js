import User from "../models/user.js"
import jwt from "jsonwebtoken"

export const getCurrentUser = async (req, res) => {
    try {
        const token = req.cookies?.token
        if (!token) {
            return res.status(200).json(null)
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET)
        if (!decoded || !decoded.userId) {
            return res.status(200).json(null)
        }

        const user = await User.findById(decoded.userId)
        if (!user) {
            return res.status(200).json(null)
        }

        return res.status(200).json(user)
    } catch (error) {
        return res.status(200).json(null)
    }
}