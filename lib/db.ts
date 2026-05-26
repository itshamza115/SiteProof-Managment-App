import { collection, doc, getDoc, getDocs, query, setDoc, where, orderBy, addDoc, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { Organization } from '@/store/use-org-store';

export async function getUserProfile(userId: string) {
  const docRef = doc(db, 'users', userId);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    return { id: docSnap.id, ...docSnap.data() } as any;
  }
  return null;
}

export async function createUserProfile(userId: string, email: string, fullName: string) {
  const userRef = doc(db, 'users', userId);
  await setDoc(userRef, {
    email,
    fullName,
    createdAt: new Date().toISOString(),
  });
  return { id: userId, email, fullName, createdAt: new Date().toISOString() };
}

export async function getUserOrganizations(userId: string): Promise<Organization[]> {
  const membersRef = collection(db, 'organization_members');
  const q = query(membersRef, where('userId', '==', userId));
  const querySnapshot = await getDocs(q);
  
  const orgMappings = querySnapshot.docs.map(doc => ({
    orgId: doc.data().organizationId,
    role: doc.data().role
  }));
  
  if (orgMappings.length === 0) return [];

  const orgs: Organization[] = [];
  for (const mapping of orgMappings) {
    const orgSnap = await getDoc(doc(db, 'organizations', mapping.orgId));
    if (orgSnap.exists()) {
      orgs.push({ id: orgSnap.id, ...orgSnap.data(), userRole: mapping.role } as Organization);
    }
  }
  return orgs;
}

export async function createOrganization(userId: string, name: string, companyType: string) {
  const orgRef = await addDoc(collection(db, 'organizations'), {
    name,
    companyType,
    ownerId: userId,
    createdAt: new Date().toISOString(),
  });

  await setDoc(doc(db, 'organization_members', `${orgRef.id}_${userId}`), {
    organizationId: orgRef.id,
    userId,
    role: 'admin',
    joinedAt: new Date().toISOString(),
  });

  return { id: orgRef.id, name, companyType, ownerId: userId, createdAt: new Date().toISOString(), userRole: 'admin' } as Organization;
}

// Helper to log timeline events
export async function logTimelineEvent(orgId: string, projectId: string, eventType: string, entityType: string, entityId: string, actorId: string, title: string, summary: string) {
  await addDoc(collection(db, 'timeline_events'), {
    organizationId: orgId,
    projectId,
    eventType,
    entityType,
    entityId,
    eventTime: new Date().toISOString(),
    actorId,
    title,
    summary
  });
}
