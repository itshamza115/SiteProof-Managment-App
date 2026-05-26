'use client';

import { toast } from 'sonner';

import { useEffect, useState } from 'react';
import { collection, query, where, getDocs, addDoc, doc, updateDoc, deleteDoc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useOrgStore } from '@/store/use-org-store';
import { useAuthStore } from '@/store/use-auth-store';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { UserPlus, Trash2, ShieldAlert } from 'lucide-react';
import { ConfirmModal } from '@/components/ConfirmModal';

export default function TeamPage() {
  const { activeOrg } = useOrgStore();
  const { user } = useAuthStore();
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('worker');
  const [inviting, setInviting] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<{ id: string, userId: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredMembers = members.filter(m => 
    m.fullName?.toLowerCase().includes(searchQuery.toLowerCase()) || 
    m.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.role?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEffect(() => {
    if (!activeOrg) return;

    const fetchMembers = async () => {
      try {
        const q = query(collection(db, 'organization_members'), where('organizationId', '==', activeOrg.id));
        const snap = await getDocs(q);
        
        // Fetch user details for each member
        const membersData = await Promise.all(snap.docs.map(async (d) => {
          const memberData = d.data();
          let email = 'Unknown';
          let fullName = 'Unknown';
          
          try {
            const userDoc = await getDocs(query(collection(db, 'users'), where('__name__', '==', memberData.userId)));
            if (!userDoc.empty) {
              email = userDoc.docs[0].data().email;
              fullName = userDoc.docs[0].data().fullName;
            }
          } catch (e) {
            console.error("Error fetching user details", e);
          }
          
          return { id: d.id, ...memberData, email, fullName };
        }));
        
        setMembers(membersData);
      } catch (error) {
        console.error("Error fetching members:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchMembers();
  }, [activeOrg]);

  const handleInvite = async () => {
    if (!inviteEmail || !activeOrg || !user) return;
    
    setInviting(true);
    try {
      // In a real app, this would trigger a cloud function to send an email invite.
      // For this demo, we'll just simulate adding a placeholder member if they don't exist,
      // or adding them directly if they do.
      
      const userQ = query(collection(db, 'users'), where('email', '==', inviteEmail.toLowerCase()));
      const userSnap = await getDocs(userQ);
      
      let targetUserId = `invited_${Date.now()}`;
      let targetFullName = 'Pending Invite';
      
      if (!userSnap.empty) {
        targetUserId = userSnap.docs[0].id;
        targetFullName = userSnap.docs[0].data().fullName;
      }
      
      const memberData = {
        organizationId: activeOrg.id,
        userId: targetUserId,
        role: inviteRole,
        joinedAt: new Date().toISOString(),
      };
      
      const docId = `${activeOrg.id}_${targetUserId}`;
      await setDoc(doc(db, 'organization_members', docId), memberData);
      
      setMembers([...members, { id: docId, ...memberData, email: inviteEmail, fullName: targetFullName }]);
      setInviteEmail('');
      toast.success(`Invitation sent to ${inviteEmail}`);
    } catch (error) {
      console.error("Error inviting member:", error);
      toast.error("Failed to invite member.");
    } finally {
      setInviting(false);
    }
  };

  const confirmRemoveMember = async () => {
    if (!memberToRemove) return;
    
    try {
      await deleteDoc(doc(db, 'organization_members', memberToRemove.id));
      setMembers(members.filter(m => m.id !== memberToRemove.id));
      setMemberToRemove(null);
    } catch (error) {
      console.error("Error removing member:", error);
      toast.error("Failed to remove member.");
    }
  };

  const handleRemoveMember = (memberId: string, memberUserId: string) => {
    if (memberUserId === user?.uid) {
      toast.error("You cannot remove yourself.");
      return;
    }
    setMemberToRemove({ id: memberId, userId: memberUserId });
  };

  if (loading) {
    return <div className="animate-pulse flex space-x-4"><div className="flex-1 space-y-4 py-1"><div className="h-4 bg-slate-200 rounded w-3/4"></div></div></div>;
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Team Management</h1>
          <p className="text-slate-500">Manage members and roles for {activeOrg?.name}.</p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Input 
            placeholder="Search members..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full sm:w-64"
          />
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Organization Members</CardTitle>
              <CardDescription>People with access to this organization&apos;s projects.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {filteredMembers.map((member) => (
                  <div key={member.id} className="flex items-center justify-between p-4 border rounded-lg bg-white">
                    <div>
                      <p className="font-medium">{member.fullName}</p>
                      <p className="text-sm text-slate-500">{member.email}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800 capitalize">
                        {member.role}
                      </span>
                      {member.userId !== user?.uid && ((activeOrg?.userRole === 'admin' || activeOrg?.ownerId === user?.uid) || activeOrg?.userRole === 'pm') && (
                        <Button variant="ghost" size="icon" onClick={() => handleRemoveMember(member.id, member.userId)} className="text-red-500 hover:text-red-700 hover:bg-red-50">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {((activeOrg?.userRole === 'admin' || activeOrg?.ownerId === user?.uid) || activeOrg?.userRole === 'pm') && (
            <Card>
              <CardHeader>
                <CardTitle>Invite Member</CardTitle>
                <CardDescription>Add a new person to your team.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <Input 
                    id="email" 
                    type="email" 
                    placeholder="colleague@example.com" 
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role">Role</Label>
                  <select 
                    id="role"
                    value={inviteRole} 
                    onChange={(e) => setInviteRole(e.target.value)}
                    className="flex h-10 w-full items-center justify-between rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-950 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="admin">Admin</option>
                    <option value="pm">Project Manager</option>
                    <option value="supervisor">Supervisor</option>
                    <option value="worker">Worker</option>
                    <option value="client">Client (View Only)</option>
                  </select>
                </div>
                <Button className="w-full" onClick={handleInvite} disabled={inviting || !inviteEmail.trim()}>
                  <UserPlus className="mr-2 h-4 w-4" />
                  {inviting ? 'Sending...' : 'Send Invite'}
                </Button>
              </CardContent>
            </Card>
          )}
          
          <Card className="bg-amber-50 border-amber-200">
            <CardContent className="p-4 flex items-start gap-3 text-amber-800">
              <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium mb-1">Role Permissions</p>
                <p>Admins have full access. PMs can manage projects. Supervisors can log daily updates. Workers can only view assigned tasks and upload photos.</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmModal
        isOpen={!!memberToRemove}
        title="Remove Member"
        description="Are you sure you want to remove this member from the organization?"
        onConfirm={confirmRemoveMember}
        onCancel={() => setMemberToRemove(null)}
        confirmText="Remove"
      />
    </div>
  );
}
