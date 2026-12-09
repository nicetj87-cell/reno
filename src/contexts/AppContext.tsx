import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ADMIN_EMAIL,
  CURATED_ARCHIVE_PROJECTS,
  DEFAULT_BUSINESS_HOURS,
  DEFAULT_SITE_SETTINGS,
} from '../types';
import type { BusinessHours, InteriorProject, SiteSettings, UserProfile } from '../types';

export type AppRoute =
  | '/'
  | '/portfolio'
  | '/booking'
  | '/lookup'
  | '/mypage'
  | '/admin'
  | '/privacy'
  | '/terms';

interface AppContextValue {
  route: string;
  navigate: (to: string) => void;
  authReady: boolean;
  user: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  profileLoading: boolean;
  siteSettings: SiteSettings;
  businessHours: BusinessHours;
  projects: InteriorProject[];
  hasFirestoreProjects: boolean;
  projectsLoading: boolean;
  signInWithGoogle: () => Promise<User | null>;
  logout: () => Promise<void>;
  refreshUserProfile: (uid?: string) => Promise<void>;
  saveUserProfile: (data: {
    name: string;
    phone: string;
    region: string;
    apartmentName: string;
    apartmentSize: string;
    privacyAgreed: boolean;
  }) => Promise<void>;
  refreshSiteSettings: () => Promise<void>;
  refreshBusinessHours: () => Promise<void>;
  refreshProjects: (includeHidden?: boolean) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<string>(() => window.location.pathname || '/');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [businessHours, setBusinessHours] = useState<BusinessHours>(DEFAULT_BUSINESS_HOURS);
  const [projects, setProjects] = useState<InteriorProject[]>(CURATED_ARCHIVE_PROJECTS);
  const [hasFirestoreProjects, setHasFirestoreProjects] = useState(false);
  const [projectsLoading, setProjectsLoading] = useState(true);

  const navigate = useCallback((to: string) => {
    if (to.startsWith('#')) {
      const targetId = to.slice(1);
      if (window.location.pathname !== '/') {
        window.history.pushState({}, '', '/');
        setRoute('/');
        setTimeout(() => {
          document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
        }, 80);
      } else {
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }

    const [pathname, hash] = to.split('#');
    const cleanPath = pathname || '/';
    if (window.location.pathname !== cleanPath) {
      window.history.pushState({}, '', to);
      setRoute(cleanPath);
    }
    if (hash) {
      setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshSiteSettings = useCallback(async () => {
    try {
      const snap = await getDoc(doc(db, 'site_settings', 'main'));
      if (snap.exists()) {
        const data = snap.data() as Partial<SiteSettings>;
        setSiteSettings({ ...DEFAULT_SITE_SETTINGS, ...data });
      }
    } catch {
      // Keep default site settings if doc not yet created
    }
  }, []);

  const refreshBusinessHours = useCallback(async () => {
    try {
      const snap = await getDoc(doc(db, 'business_hours', 'main'));
      if (snap.exists()) {
        const data = snap.data() as Partial<BusinessHours>;
        setBusinessHours({ ...DEFAULT_BUSINESS_HOURS, ...data });
      }
    } catch {
      // Keep default business hours if doc not yet created
    }
  }, []);

  const refreshProjects = useCallback(
    async (includeHidden = false) => {
      setProjectsLoading(true);
      try {
        const q = includeHidden
          ? query(collection(db, 'projects'), orderBy('sortOrder', 'asc'), limit(60))
          : query(
              collection(db, 'projects'),
              where('isVisible', '==', true),
              orderBy('sortOrder', 'asc'),
              limit(60),
            );
        const snap = await getDocs(q);
        if (!snap.empty) {
          const loaded = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<InteriorProject, 'id'>),
          }));
          setProjects(loaded);
          setHasFirestoreProjects(true);
        } else {
          setProjects(includeHidden ? [] : CURATED_ARCHIVE_PROJECTS);
          setHasFirestoreProjects(false);
        }
      } catch {
        // Fallback cleanly if index/empty
        try {
          const qFallback = includeHidden
            ? query(collection(db, 'projects'), limit(60))
            : query(collection(db, 'projects'), where('isVisible', '==', true), limit(60));
          const snapFallback = await getDocs(qFallback);
          if (!snapFallback.empty) {
            const loaded = snapFallback.docs
              .map((d) => ({
                id: d.id,
                ...(d.data() as Omit<InteriorProject, 'id'>),
              }))
              .sort((a, b) => a.sortOrder - b.sortOrder);
            setProjects(loaded);
            setHasFirestoreProjects(true);
          } else {
            setProjects(includeHidden ? [] : CURATED_ARCHIVE_PROJECTS);
            setHasFirestoreProjects(false);
          }
        } catch {
          setProjects(CURATED_ARCHIVE_PROJECTS);
          setHasFirestoreProjects(false);
        }
      } finally {
        setProjectsLoading(false);
      }
    },
    [],
  );

  const refreshUserProfile = useCallback(async (uidOverride?: string) => {
    const targetUid = uidOverride ?? auth.currentUser?.uid;
    if (!targetUid) {
      setUserProfile(null);
      return;
    }
    setProfileLoading(true);
    try {
      const snap = await getDoc(doc(db, 'users', targetUid));
      if (snap.exists()) {
        setUserProfile(snap.data() as UserProfile);
      } else {
        setUserProfile(null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${targetUid}`);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSiteSettings();
    void refreshBusinessHours();
    void refreshProjects(false);
  }, [refreshSiteSettings, refreshBusinessHours, refreshProjects]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setUserProfile(null);
        setAuthReady(true);
        return;
      }

      let adminFlag =
        Boolean(nextUser.emailVerified) &&
        typeof nextUser.email === 'string' &&
        nextUser.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();

      if (!adminFlag && nextUser.emailVerified) {
        try {
          const adminDoc = await getDoc(doc(db, 'admins', nextUser.uid));
          if (adminDoc.exists()) {
            adminFlag = true;
          }
        } catch {
          adminFlag = false;
        }
      }

      setIsAdmin(adminFlag);
      await refreshUserProfile(nextUser.uid);
      setAuthReady(true);
    });
    return unsub;
  }, [refreshUserProfile]);

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    return cred.user;
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setUserProfile(null);
    setIsAdmin(false);
  }, []);

  const saveUserProfile = useCallback(
    async (data: {
      name: string;
      phone: string;
      region: string;
      apartmentName: string;
      apartmentSize: string;
      privacyAgreed: boolean;
    }) => {
      const current = auth.currentUser;
      if (!current) throw new Error('로그인이 필요합니다.');
      const path = `users/${current.uid}`;
      const existingSnap = await getDoc(doc(db, 'users', current.uid));
      try {
        if (existingSnap.exists()) {
          await updateDoc(doc(db, 'users', current.uid), {
            name: data.name.trim(),
            phone: data.phone.trim(),
            region: data.region.trim(),
            apartmentName: data.apartmentName.trim(),
            apartmentSize: data.apartmentSize.trim(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'users', current.uid), {
            uid: current.uid,
            email: current.email || '',
            name: data.name.trim(),
            phone: data.phone.trim(),
            region: data.region.trim(),
            apartmentName: data.apartmentName.trim(),
            apartmentSize: data.apartmentSize.trim(),
            role: 'user',
            privacyAgreed: data.privacyAgreed,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await refreshUserProfile(current.uid);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [refreshUserProfile],
  );

  return (
    <AppContext.Provider
      value={{
        route,
        navigate,
        authReady,
        user,
        userProfile,
        isAdmin,
        profileLoading,
        siteSettings,
        businessHours,
        projects,
        hasFirestoreProjects,
        projectsLoading,
        signInWithGoogle,
        logout,
        refreshUserProfile,
        saveUserProfile,
        refreshSiteSettings,
        refreshBusinessHours,
        refreshProjects,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
