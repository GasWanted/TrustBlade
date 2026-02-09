"use client";

import { useState, useEffect, useRef } from "react";
import { Bell, Check, CheckCheck } from "lucide-react";
import { timeAgo } from "@/lib/utils";
import type { Notification } from "@/lib/types";

interface NotificationBellProps {
  variant?: "light" | "dark";
  userId?: string;
}

export default function NotificationBell({ variant = "dark", userId }: NotificationBellProps) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const isDark = variant === "dark";

  useEffect(() => {
    if (!userId) return;

    async function fetchNotifications() {
      try {
        const res = await fetch(`/api/notifications?userId=${userId}&limit=10`);
        if (res.ok) {
          const data = await res.json();
          setNotifications(data.notifications || []);
          setUnreadCount(data.unread_count || 0);
        }
      } catch (e) {
        console.error("Failed to fetch notifications:", e);
      }
    }

    fetchNotifications();
    const interval = setInterval(fetchNotifications, 60 * 1000);
    return () => clearInterval(interval);
  }, [userId]);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const markAllRead = async () => {
    if (!userId) return;
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, markAllRead: true }),
      });
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (e) {
      console.error("Failed to mark notifications read:", e);
    }
  };

  const bellColor = isDark ? "text-slate-400 hover:text-white" : "text-slate-500 hover:text-slate-900";
  const dropdownBg = isDark ? "bg-slate-800 border-slate-700" : "bg-white border-slate-200";
  const itemBg = isDark ? "hover:bg-slate-700/50" : "hover:bg-slate-50";
  const textColor = isDark ? "text-white" : "text-slate-900";
  const subtextColor = isDark ? "text-slate-400" : "text-slate-500";

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`relative p-2 rounded-lg transition-colors ${bellColor}`}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className={`absolute right-0 top-full mt-2 w-80 rounded-xl border shadow-lg z-50 ${dropdownBg}`}>
          <div className="flex items-center justify-between px-4 py-3 border-b border-inherit">
            <h4 className={`font-semibold text-sm ${textColor}`}>Notifications</h4>
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                className="flex items-center gap-1 text-xs text-primary-400 hover:text-primary-300"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className={`px-4 py-8 text-center text-sm ${subtextColor}`}>
                No notifications yet
              </div>
            ) : (
              notifications.map(n => (
                <div
                  key={n.id}
                  className={`px-4 py-3 ${itemBg} transition-colors ${
                    !n.read ? "border-l-2 border-primary-400" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className={`text-sm font-medium ${textColor}`}>{n.title}</p>
                      <p className={`text-xs mt-0.5 ${subtextColor}`}>{n.message}</p>
                    </div>
                    {!n.read && (
                      <Check className="w-3.5 h-3.5 text-primary-400 flex-shrink-0 mt-0.5" />
                    )}
                  </div>
                  <p className={`text-xs mt-1 ${subtextColor}`}>{timeAgo(n.created_at)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
