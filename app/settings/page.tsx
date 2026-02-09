"use client";

import { useState, useEffect } from "react";
import { Settings, Eye, EyeOff, Bell, Key, Trash2, Plus, Copy, Check } from "lucide-react";
import ErrorBoundary from "@/components/ErrorBoundary";

interface WatchedProfile {
  id: string;
  profile: {
    username: string;
    display_name: string | null;
    avatar_url: string | null;
    trust_score: number;
    trust_grade: string;
  };
  created_at: string;
}

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<"watchlist" | "notifications" | "api">("watchlist");
  const [watchlist] = useState<WatchedProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Notification preferences (local state, could be persisted)
  const [notifPrefs, setNotifPrefs] = useState({
    scoreChanges: true,
    newClaims: true,
    watchlistActivity: true,
  });

  // API keys mock
  const [apiKeys] = useState<{ id: string; name: string; key: string; created: string; daily_count: number; daily_limit: number }[]>([]);

  useEffect(() => {
    setLoading(false);
  }, []);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const tabs = [
    { id: "watchlist" as const, label: "Watchlist", icon: Eye },
    { id: "notifications" as const, label: "Notifications", icon: Bell },
    { id: "api" as const, label: "API Keys", icon: Key },
  ];

  return (
    <main className="min-h-screen bg-white">
      <div className="max-w-4xl mx-auto px-4 py-12">
        {/* Title */}
        <div className="flex items-center gap-3 mb-8">
          <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-200">
            <Settings className="w-6 h-6 text-slate-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
            <p className="text-sm text-slate-500">Manage your watchlist, notifications, and API keys</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 rounded-xl bg-slate-100 mb-8">
          {tabs.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors flex-1 justify-center ${
                  activeTab === tab.id
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <ErrorBoundary>
          {/* Watchlist Tab */}
          {activeTab === "watchlist" && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-semibold text-slate-900">Watched Profiles</h2>
                <p className="text-sm text-slate-500">{watchlist.length} profiles</p>
              </div>

              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                  ))}
                </div>
              ) : watchlist.length === 0 ? (
                <div className="text-center py-16 rounded-2xl bg-slate-50 border border-slate-200">
                  <EyeOff className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-500 mb-2">No watched profiles yet</p>
                  <p className="text-sm text-slate-400">
                    Click the Watch button on any profile to add it here
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {watchlist.map(item => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-300 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center overflow-hidden">
                          {item.profile.avatar_url ? (
                            <img src={item.profile.avatar_url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-sm font-medium text-slate-500">{item.profile.username[0].toUpperCase()}</span>
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-slate-900">{item.profile.display_name || item.profile.username}</p>
                          <p className="text-sm text-slate-500">@{item.profile.username}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="px-2 py-1 text-xs font-bold rounded bg-slate-200 text-slate-700">
                          {item.profile.trust_grade}
                        </span>
                        <button className="p-2 text-slate-400 hover:text-red-500 transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Notifications Tab */}
          {activeTab === "notifications" && (
            <div>
              <h2 className="text-lg font-semibold text-slate-900 mb-6">Notification Preferences</h2>

              <div className="space-y-4">
                {[
                  { key: "scoreChanges" as const, label: "Score Changes", desc: "Get notified when a watched profile's trust score changes" },
                  { key: "newClaims" as const, label: "New Claims", desc: "Get notified when new claims are fact-checked for watched profiles" },
                  { key: "watchlistActivity" as const, label: "Watchlist Activity", desc: "Get notified about trending claims from watched profiles" },
                ].map(pref => (
                  <div
                    key={pref.key}
                    className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    <div>
                      <p className="font-medium text-slate-900">{pref.label}</p>
                      <p className="text-sm text-slate-500">{pref.desc}</p>
                    </div>
                    <button
                      onClick={() => setNotifPrefs(prev => ({ ...prev, [pref.key]: !prev[pref.key] }))}
                      className={`relative w-11 h-6 rounded-full transition-colors ${
                        notifPrefs[pref.key] ? "bg-blue-500" : "bg-slate-300"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                          notifPrefs[pref.key] ? "translate-x-5.5 left-0.5" : "left-0.5"
                        }`}
                        style={{ transform: notifPrefs[pref.key] ? "translateX(22px)" : "translateX(0)" }}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* API Keys Tab */}
          {activeTab === "api" && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-semibold text-slate-900">API Keys</h2>
                <button
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Generate Key
                </button>
              </div>

              {apiKeys.length === 0 ? (
                <div className="text-center py-16 rounded-2xl bg-slate-50 border border-slate-200">
                  <Key className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-500 mb-2">No API keys yet</p>
                  <p className="text-sm text-slate-400">
                    Generate an API key to access higher rate limits
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {apiKeys.map(key => (
                    <div
                      key={key.id}
                      className="p-4 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <p className="font-medium text-slate-900">{key.name}</p>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-500">{key.daily_count}/{key.daily_limit} today</span>
                          <button
                            onClick={() => copyToClipboard(key.key, key.id)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 transition-colors"
                          >
                            {copiedKey === key.id ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                          </button>
                          <button className="p-1.5 text-slate-400 hover:text-red-500 transition-colors">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <code className="text-xs text-slate-500 bg-slate-100 px-2 py-1 rounded">
                        {key.key.substring(0, 12)}...
                      </code>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-8 p-4 rounded-xl bg-blue-50 border border-blue-200 text-sm text-blue-700">
                <p>
                  API keys provide higher rate limits (1,000 req/day vs 100 req/15min).
                </p>
              </div>
            </div>
          )}
        </ErrorBoundary>
      </div>
    </main>
  );
}
