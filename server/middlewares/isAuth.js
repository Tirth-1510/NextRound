import jwt from "jsonwebtoken";

const isAuth = (req, res, next) => {
  try {
    console.log("COOKIES:", req.cookies);
    console.log("TOKEN:", req.cookies?.token);
    const token = req.cookies?.token;

    if (!token) {
      return res.status(401).json({ message: "No token found" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.userId = decoded.userId; // MUST MATCH LOGIN

    if (!req.userId) {
      return res.status(401).json({ message: "Invalid token" });
    }

    next();

  } catch (error) {
    return res.status(401).json({
      message: "Auth failed",
      error: error.message
    });
  }
};


export default isAuth;