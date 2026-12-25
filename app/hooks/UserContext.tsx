"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { getSessionProfile } from "@/app/login/actions";

export type ProfileUser = {
    name: string;
    email?: string;
    avatarUrl?: string;
};

interface UserContextType {
    user: ProfileUser | null;
    setUser: (user: ProfileUser | null) => void;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export function UserProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<ProfileUser | null>(null);
    const pathname = usePathname();

    useEffect(() => {
        let isActive = true;

        const loadSessionProfile = async () => {
            try {
                const profile = await getSessionProfile();
                if (isActive) setUser(profile);
            } catch (error) {
                if (isActive) {
                    setUser(null);
                    console.error("Unable to load the session profile.", error);
                }
            }
        };

        void loadSessionProfile();
        return () => {
            isActive = false;
        };
    }, [pathname]);

    return (
        <UserContext.Provider value={{ user, setUser }}>
            {children}
        </UserContext.Provider>
    );
}

export function useUser() {
    const context = useContext(UserContext);
    if (context === undefined) {
        throw new Error("useUser must be used within UserProvider");
    }
    return context;
}

// NOTE: This hook stores presentation data only. Authentication and authorization must be decided on the server in app/auth/session.ts.