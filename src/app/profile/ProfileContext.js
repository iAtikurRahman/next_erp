"use client";
import { createContext, useState, useContext } from "react";

export const ProfileContext = createContext({
  profilePic: null,
  setProfilePic: () => {},
  profileName: null,
  setProfileName: () => {},
});

export const useProfile = () => useContext(ProfileContext);

export function ProfileProvider({ children }) {
  const [profilePic, setProfilePic] = useState(null);
  const [profileName, setProfileName] = useState(null);
  return (
    <ProfileContext.Provider value={{ profilePic, setProfilePic, profileName, setProfileName }}>
      {children}
    </ProfileContext.Provider>
  );
} 