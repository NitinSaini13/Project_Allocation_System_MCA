
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState
} from "react";

import {
    getCurrentUser,
    logoutUser as logoutApi
} from "../services/authService";
import { getMyPortalRules } from "../services/sectionService";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [portalRules, setPortalRules] = useState(null);
    const [loading, setLoading] = useState(true);

    const refreshPortalRules = useCallback(async () => {
        try {
            const res = await getMyPortalRules();
            setPortalRules(res?.rules || null);
            return res?.rules || null;
        } catch {
            return null;
        }
    }, []);

    // Restore session when application loads
    useEffect(() => {
        const checkSession = async () => {
            try {
                const response = await getCurrentUser();
                setUser(response.user);
                const pendingActivation =
                    Boolean(response.user?.mustChangePassword) ||
                    response.user?.accountStatus === "PENDING_ACTIVATION";
                if (response.user && !pendingActivation) {
                    const rulesRes = await getMyPortalRules().catch(() => null);
                    setPortalRules(rulesRes?.rules || null);
                } else {
                    setPortalRules(null);
                }
            } catch {
                setUser(null);
                setPortalRules(null);
            } finally {
                setLoading(false);
            }
        };

        checkSession();
    }, []);

    // Save user after successful login
    const login = (userData) => {
        setUser(userData);
        const pendingActivation =
            Boolean(userData?.mustChangePassword) ||
            userData?.accountStatus === "PENDING_ACTIVATION";
        if (userData && !pendingActivation) {
            getMyPortalRules()
                .then((res) => setPortalRules(res?.rules || null))
                .catch(() => setPortalRules(null));
        } else {
            setPortalRules(null);
        }
    };

    // Logout user
    const logout = async () => {
        await logoutApi();

        setUser(null);
        setPortalRules(null);
    };

    const updateUser = useCallback((updates) => {
        setUser((prev) => {
            if (!prev) return prev;
            const next = typeof updates === "function" ? updates(prev) : updates;
            const merged = { ...prev, ...next };
            const unchanged = Object.keys(merged).every(
                (key) => merged[key] === prev[key]
            );
            return unchanged ? prev : merged;
        });
    }, []);

    return (
        <AuthContext.Provider
            value={{
                user,
                portalRules,
                refreshPortalRules,
                loading,
                login,
                logout,
                updateUser
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
    return useContext(AuthContext);
};
