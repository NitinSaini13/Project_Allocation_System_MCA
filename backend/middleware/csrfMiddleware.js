
import { doubleCsrf } from "csrf-csrf";

const {
    generateCsrfToken,
    doubleCsrfProtection
} = doubleCsrf({
    getSecret:()=>process.env.CSRF_SECRET,

    // Bind the CSRF token to the authenticated JWT session
    getSessionIdentifier:(req)=>{
        const token = req.cookies?.token;

        if (!token){
            throw new Error("Authenticated session required.");
        }

        return token;
    },

    cookieName:"csrfToken",

    cookieOptions: {
        httpOnly:true,
        secure:process.env.NODE_ENV === "production",
        sameSite:"lax",
        path:"/",
        maxAge:24*60*60*1000
    },

    ignoredMethods:["GET","HEAD","OPTIONS"],

    getCsrfTokenFromRequest:(req)=>{
        return req.headers["x-csrf-token"];
    }
});

export {
    generateCsrfToken,
    doubleCsrfProtection
};
