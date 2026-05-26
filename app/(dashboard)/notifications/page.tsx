'use client';

import { useState, useEffect } from 'react';
import { collection, query, where, getDocs, updateDoc, deleteDoc, doc, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useOrgStore } from '@/store/use-org-store';
import { useAuthStore } from '@/store/use-auth-store';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Bell, Check, Trash2, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';
import { useIsMobile } from '@/hooks/use-mobile';
import { useRouter } from 'next/navigation';

export default function NotificationsPage() {
  const { activeOrg } = useOrgStore();
  const { user } = useAuthStore();
  const isMobile = useIsMobile();
  const router = useRouter();
  
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeOrg || !user) return;

    const fetchNotifications = async () => {
      try {
        const q = query(
          collection(db, 'notifications'), 
          where('organizationId', '==', activeOrg.id),
          where('userId', '==', user.uid),
          orderBy('createdAt', 'desc')
        );
        const snap = await getDocs(q);
        setNotifications(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (error) {
        console.error("Error fetching notifications:", error);
        toast.error("Failed to load notifications");
      } finally {
        setLoading(false);
      }
    };

    fetchNotifications();
  }, [activeOrg, user]);

  const markAsRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
      setNotifications(notifications.map(n => n.id === id ? { ...n, read: true } : n));
    } catch (error) {
      console.error("Error marking as read:", error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const unread = notifications.filter(n => !n.read);
      await Promise.all(unread.map(n => updateDoc(doc(db, 'notifications', n.id), { read: true })));
      setNotifications(notifications.map(n => ({ ...n, read: true })));
      toast.success("All marked as read");
    } catch (error) {
      console.error("Error marking all as read:", error);
      toast.error("Failed to mark all as read");
    }
  };

  const deleteNotification = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'notifications', id));
      setNotifications(notifications.filter(n => n.id !== id));
    } catch (error) {
      console.error("Error deleting notification:", error);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-4 p-4">
        <div className="h-8 w-48 bg-slate-200 rounded animate-pulse" />
        <div className="space-y-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-20 bg-slate-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const unreadCount = notifications.filter(n => !n.read).length;

  if (isMobile) {
    return (
      <div className="space-y-6 px-1 pb-24">
        <div className="flex flex-col gap-1">
          <button 
            onClick={() => router.back()}
            className="flex items-center text-blue-600 font-bold text-sm mb-2 active:opacity-50"
          >
            <ArrowLeft className="mr-1 h-4 w-4" /> Back
          </button>
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Notifications</h1>
            {unreadCount > 0 && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={markAllAsRead}
                className="text-blue-600 font-bold text-xs h-8 rounded-full bg-blue-50 px-3"
              >
                Mark all read
              </Button>
            )}
          </div>
        </div>

        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="h-20 w-20 rounded-3xl bg-slate-100 flex items-center justify-center mb-4">
              <Bell className="h-10 w-10 text-slate-300" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">No notifications</h3>
            <p className="text-sm text-slate-500 mt-1 max-w-[200px] mx-auto">
              We&apos;ll notify you when there&apos;s activity in your projects.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => (
              <div 
                key={n.id} 
                className={`p-5 rounded-3xl shadow-sm border transition-all flex gap-4 ${
                  n.read ? 'bg-white border-slate-100' : 'bg-blue-50 border-blue-100 ring-1 ring-blue-100'
                }`}
              >
                <div className={`h-10 w-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  n.read ? 'bg-slate-50 text-slate-400' : 'bg-blue-100 text-blue-600'
                }`}>
                  <Bell className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <h3 className={`text-sm font-bold truncate ${n.read ? 'text-slate-600' : 'text-slate-900'}`}>
                      {n.title}
                    </h3>
                    <span className="text-[10px] font-bold text-slate-400 whitespace-nowrap ml-2">
                      {formatDistanceToNow(new Date(n.createdAt), { addSuffix: false })}
                    </span>
                  </div>
                  <p className={`text-xs leading-relaxed ${n.read ? 'text-slate-500' : 'text-slate-700'}`}>
                    {n.message}
                  </p>
                  <div className="flex gap-3 mt-3">
                    {!n.read && (
                      <button 
                        onClick={() => markAsRead(n.id)}
                        className="text-[10px] font-black uppercase tracking-widest text-blue-600 active:opacity-50"
                      >
                        Mark Read
                      </button>
                    )}
                    <button 
                      onClick={() => deleteNotification(n.id)}
                      className="text-[10px] font-black uppercase tracking-widest text-slate-400 active:text-red-600"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
          <p className="text-slate-500">Stay updated on project activity.</p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" onClick={markAllAsRead}>
            <Check className="mr-2 h-4 w-4" /> Mark all as read
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Your Notifications
            {unreadCount > 0 && (
              <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full ml-2">
                {unreadCount} new
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {notifications.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <Bell className="h-12 w-12 mx-auto text-slate-300 mb-3" />
              <p>You have no notifications.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {notifications.map((n) => (
                <div 
                  key={n.id} 
                  className={`p-4 border rounded-lg flex items-start justify-between gap-4 transition-colors ${n.read ? 'bg-white' : 'bg-blue-50 border-blue-100'}`}
                >
                  <div className="flex-1">
                    <h3 className={`font-semibold ${n.read ? 'text-slate-700' : 'text-slate-900'}`}>{n.title}</h3>
                    <p className="text-slate-600 mt-1">{n.message}</p>
                    <p className="text-xs text-slate-400 mt-2">
                      {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {!n.read && (
                      <Button variant="ghost" size="icon" onClick={() => markAsRead(n.id)} title="Mark as read" className="text-blue-600 hover:text-blue-800 hover:bg-blue-100">
                        <Check className="h-4 w-4" />
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" onClick={() => deleteNotification(n.id)} title="Delete" className="text-slate-400 hover:text-red-600 hover:bg-red-50">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
