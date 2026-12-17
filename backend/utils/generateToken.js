
import jwt from "jsonwebtoken";

export const generateToken = (user, extraClaims = {}) => {
    return jwt.sign(
        {
            id: user.id,
            role: user.role,
            ...extraClaims
        },
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_EXPIRES_IN || "1d"
        }
    );
};
