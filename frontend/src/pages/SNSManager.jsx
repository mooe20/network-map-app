import { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../contexts/AuthContext';

const PLATFORMS = [
  { key: 'instagram', label: 'Instagram', color: '#E1306C', bg: '#fce4ec',
    icon: () => (
      <svg viewBox="0 0 24 24" className="w-8 h-8" fill="none">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" fill="url(#ig)" />
        <defs>
          <linearGradient id="ig" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f09433"/>
            <stop offset="25%" stopColor="#e6683c"/>
            <stop offset="50%" stopColor="#dc2743"/>
            <stop offset="75%" stopColor="#cc2366"/>
            <stop offset="100%" stopColor="#bc1888"/>
          </linearGradient>
        </defs>
        <circle cx="12" cy="12" r="4.5" stroke="white" strokeWidth="1.8" fill="none"/>
        <circle cx="17" cy="7" r="1" fill="white"/>
      </svg>
    ),
  },
  { key: 'x', label: 'X', color: '#000000', bg: '#f3f4f6',
    icon: () => (
      <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center">
        <span className="text-white font-bold text-sm">𝕏</span>
      </div>
    ),
  },
  { key: 'threads', label: 'Threads', color: '#000000', bg: '#f3f4f6',
    icon: () => (
      <div className="w-8 h-8 bg-black rounded-full flex items-center justify-center">
        <span className="text-white font-bold text-base">@</span>
      </div>
    ),
  },
  { key: 'tiktok', label: 'TikTok', color: '#000000', bg: '#f3f4f6',
    icon: () => (
      <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center">
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="white">
          <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.34 6.34 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.61a8.18 8.18 0 004.78 1.52V6.68a4.85 4.85 0 01-1.01.01z"/>
        </svg>
      </div>
    ),
  },
  { key: 'bereal', label: 'BeReal', color: '#000000', bg: '#f3f4f6',
    icon: () => (
      <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center">
        <span className="text-white font-bold text-[9px]">BeReal.</span>
      </div>
    ),
  },
  { key: 'yay', label: 'Yay!', color: '#7C3AED', bg: '#ede9fe',
    icon: () => (
      <div className="w-8 h-8 bg-purple-600 rounded-full flex items-center justify-center">
        <span className="text-white font-bold text-sm">Y</span>
      </div>
    ),
  },
  { key: 'facebook', label: 'Facebook', color: '#1877F2', bg: '#e8f0fe',
    icon: () => (
      <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: '#1877F2' }}>
        <span className="text-white font-bold text-base">f</span>
      </div>
    ),
  },
  { key: 'youtube', label: 'YouTube', color: '#FF0000', bg: '#fff0f0',
    icon: () => (
      <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: '#FF0000' }}>
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="white">
          <path d="M10 15l5.19-3L10 9v6m11.56-7.83c.13.47.22 1.1.28 1.9.07.8.1 1.49.1 2.09L22 12c0 2.19-.16 3.8-.44 4.83-.25.9-.83 1.48-1.73 1.73-.47.13-1.33.22-2.65.28-1.3.07-2.49.1-3.59.1L12 19c-4.19 0-6.8-.16-7.83-.44-.9-.25-1.48-.83-1.73-1.73-.13-.47-.22-1.1-.28-1.9-.07-.8-.1-1.49-.1-2.09L2 12c0-2.19.16-3.8.44-4.83.25-.9.83-1.48 1.73-1.73.47-.13 1.33-.22 2.65-.28 1.3-.07 2.49-.1 3.59-.1L12 5c4.19 0 6.8.16 7.83.44.9.25 1.48.83 1.73 1.73z"/>
        </svg>
      </div>
    ),
  },
  { key: 'linkedin', label: 'LinkedIn', color: '#0A66C2', bg: '#e8f0fe',
    icon: () => (
      <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: '#0A66C2' }}>
        <span className="text-white font-bold text-xs">in</span>
      </div>
    ),
  },
  { key: 'notion', label: 'Notion', color: '#000000', bg: '#f3f4f6',
    icon: () => (
      <div className="w-8 h-8 bg-white border-2 border-gray-800 rounded-lg flex items-center justify-center">
        <span className="text-gray-900 font-black text-base">n</span>
      </div>
    ),
  },
];

export default function SNSManager() {
  const { user } = useAuth();
  const [snsData, setSnsData] = useState({});
  const [editingPlatform, setEditingPlatform] = useState(null);
  const [editValue, setEditValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    api.get(`/users/${user.id}`).then(res => {
      const map = {};
      (res.data.sns_links || []).forEach(s => {
        map[s.platform] = { username: s.username || '', is_public: s.is_public !== false };
      });
      setSnsData(map);
    }).catch(() => {});
  }, [user?.id]);

  const togglePublic = async (platform) => {
    const current = snsData[platform] || { username: '', is_public: true };
    const updated = { ...snsData, [platform]: { ...current, is_public: !current.is_public } };
    setSnsData(updated);
    await saveSNS(updated);
  };

  const openEdit = (platform) => {
    setEditingPlatform(platform);
    setEditValue(snsData[platform]?.username || '');
  };

  const saveEdit = async () => {
    if (editingPlatform === null) return;
    const current = snsData[editingPlatform] || { is_public: true };
    const updated = { ...snsData, [editingPlatform]: { ...current, username: editValue.trim() } };
    setSnsData(updated);
    setEditingPlatform(null);
    await saveSNS(updated);
  };

  const saveSNS = async (data) => {
    setSaving(true);
    try {
      const sns_links = Object.entries(data)
        .filter(([, v]) => v.username)
        .map(([platform, v]) => ({ platform, username: v.username, is_public: v.is_public }));
      await api.put('/users/me', { sns_links });
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch {} finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* Header */}
      <div
        className="bg-white border-b px-4 pb-3 flex-shrink-0"
        style={{ paddingTop: 'max(1rem, env(safe-area-inset-top, 0px))' }}
      >
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-gray-900">SNS</h1>
            <p className="text-xs text-gray-400 mt-0.5">公開にしたSNSだけ友達に表示されます</p>
          </div>
          {saving && <span className="text-xs text-gray-400">保存中...</span>}
          {saved && <span className="text-xs text-indigo-600">保存しました✓</span>}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="grid grid-cols-3 gap-3">
          {PLATFORMS.map(platform => {
            const data = snsData[platform.key] || { username: '', is_public: true };
            const registered = !!data.username;
            return (
              <div
                key={platform.key}
                className="bg-white rounded-2xl p-3 flex flex-col items-center gap-2 shadow-sm border border-gray-100"
              >
                <button onClick={() => openEdit(platform.key)} className="flex flex-col items-center gap-1.5">
                  {platform.icon()}
                  <span className="text-xs font-medium text-gray-700">{platform.label}</span>
                  <span className={`text-[10px] truncate max-w-full px-1 ${registered ? 'text-indigo-600 font-medium' : 'text-gray-400'}`}>
                    {registered ? `@${data.username}` : '未登録'}
                  </span>
                </button>
                {/* 公開/非公開トグル */}
                <div className="flex rounded-full border border-gray-200 overflow-hidden text-[10px]">
                  <button
                    onClick={() => data.is_public ? null : togglePublic(platform.key)}
                    className={`px-2 py-0.5 transition-colors ${data.is_public ? 'bg-gray-900 text-white' : 'text-gray-400'}`}
                  >
                    公開
                  </button>
                  <button
                    onClick={() => data.is_public ? togglePublic(platform.key) : null}
                    className={`px-2 py-0.5 transition-colors ${!data.is_public ? 'bg-gray-200 text-gray-600' : 'text-gray-400'}`}
                  >
                    非公開
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Edit Modal */}
      {editingPlatform !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-end z-50" onClick={() => setEditingPlatform(null)}>
          <div
            className="bg-white w-full rounded-t-3xl p-6"
            style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom, 0px))' }}
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-gray-900 mb-1">
              {PLATFORMS.find(p => p.key === editingPlatform)?.label}
            </h3>
            <p className="text-xs text-gray-400 mb-4">ユーザー名を入力してください（@なし）</p>
            <input
              type="text"
              value={editValue}
              onChange={e => setEditValue(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && saveEdit()}
              placeholder="例: username123"
              autoFocus
              className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 mb-4"
            />
            <div className="flex gap-3">
              <button
                onClick={() => setEditingPlatform(null)}
                className="flex-1 py-3 border border-gray-200 rounded-xl text-sm text-gray-600 font-medium"
              >
                キャンセル
              </button>
              <button
                onClick={saveEdit}
                className="flex-1 py-3 bg-indigo-600 text-white rounded-xl text-sm font-medium"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
