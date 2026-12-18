import { create } from "zustand";

interface AdminStore {
  // Desktop: expanded (w-64) vs collapsed (icon rail).
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
  // Mobile: off-canvas drawer, separate from the desktop collapse state.
  isMobileNavOpen: boolean;
  openMobileNav: () => void;
  closeMobileNav: () => void;
}

export const useAdminStore = create<AdminStore>((set) => ({
  isSidebarOpen: true,
  toggleSidebar: () =>
    set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),
  isMobileNavOpen: false,
  openMobileNav: () => set({ isMobileNavOpen: true }),
  closeMobileNav: () => set({ isMobileNavOpen: false }),
}));
