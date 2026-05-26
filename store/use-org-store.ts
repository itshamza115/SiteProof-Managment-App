import { create } from 'zustand';

export interface Organization {
  id: string;
  name: string;
  companyType: string;
  createdAt: string;
  ownerId: string;
  userRole?: string;
}

interface OrgState {
  activeOrg: Organization | null;
  organizations: Organization[];
  setActiveOrg: (org: Organization | null) => void;
  setOrganizations: (orgs: Organization[]) => void;
}

export const useOrgStore = create<OrgState>((set) => ({
  activeOrg: null,
  organizations: [],
  setActiveOrg: (activeOrg) => set({ activeOrg }),
  setOrganizations: (organizations) => set({ organizations }),
}));
