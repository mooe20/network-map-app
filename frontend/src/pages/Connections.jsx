import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';

const RELATIONSHIP_COLORS = {
  '家族': '#f472b6',
  'ビジネス': '#34d399',
  '地元': '#fbbf24',
  '大学': '#60a5fa',
  'イベント(留学・趣味・活動)': '#a78bfa',
  'バイト・インターン': '#6ee7b7',
  'SNS': '#94a3b8',
  '♡': '#ef4444',
  'その他': '#d1d5db',
  '友人': '#60a5fa',
  '同僚': '#34d399',
  '所属': '#a78bfa',
  '活動': '#6ee7b7',
  '出身大学': '#fbbf24',
  '面識あり': '#94a3b8',
  '関係不良': '#f87171',
};

export default function Connections() {
  const [connections, setConnections] = useState([]);
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/connections/list'),
      api.get('/connections/pending'),
    ]).then(([cRes, pRes]) => {
      setConnections(cRes.data);
      setPending(pRes.data);
    }).finally(() => setLoading(false));
  }, []);

  const handleAccept = async (id) => {
    await api.put(`/connections/${id}`, { status: 'accepted' });
    setPending(prev => prev.filter(r => r.id !== id));
    const res = await api.get('/connections/list');
    setConnections(res.data);
  };

  const handleReject = async (id) => {
    await api.put(`/connections/${id}`, { status: 'rejected' });
    setPending(prev => prev.filter(r => r.id !== id));
  };

  const handleMet = async (connectionId, delta) => {
    try {
      const res = await api.put(`/connections/${connectionId}/met`, { delta });
      setConnections(prev => prev.map(c =>
        c.connection_id === connectionId ? { ...c, met_count: res.data.met_count } : c
      ));
    } catch {}
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-gray-400 text-sm">
        読み込み中...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* Header */}
      <div
        className="bg-white border-b px-4 pb-3 flex-shrink-0"
        style={{ paddingTop: 'max(1rem, env(safe-area-inset-top, 0px))' }}
      >
        <h1 className="text-lg font-bold text-gray-900">つながり</h1>
        <p className="text-xs text-gray-500 mt-0.5">{connections.length}人とつながっています</p>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* 申請セクション */}
        {pending.length > 0 && (
          <div className="px-4 pt-4 pb-2">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              申請 ({pending.length})
            </p>
            <div className="space-y-2">
              {pending.map(req => (
                <div key={req.id} className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100">
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0"
                      style={{ backgroundColor: '#6366f1' }}
                    >
                      {req.name[0]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm text-gray-900 truncate">{req.name}</p>
                      {req.company && <p className="text-xs text-gray-500 truncate">{req.company}</p>}
                      <span className="inline-flex items-center gap-1 mt-0.5">
                        <span
                          className="w-2 h-2 rounded-full inline-block"
                          style={{ backgroundColor: RELATIONSHIP_COLORS[req.relationship_type] || '#94a3b8' }}
                        />
                        <span className="text-xs text-gray-400">{req.relationship_type}</span>
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleReject(req.id)}
                      className="flex-1 py-2 text-xs border border-gray-200 rounded-xl font-medium text-gray-600 hover:bg-gray-50 transition-colors"
                    >
                      拒否
                    </button>
                    <button
                      onClick={() => handleAccept(req.id)}
                      className="flex-1 py-2 text-xs bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 transition-colors"
                    >
                      承認
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* つながり一覧 */}
        <div className="px-4 pt-3 pb-4">
          {connections.length > 0 && (
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              つながり一覧
            </p>
          )}
          {connections.length === 0 && pending.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <svg className="w-8 h-8 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <p className="text-gray-400 text-sm">まだつながりがありません</p>
              <p className="text-gray-300 text-xs mt-1">発見タブからユーザーを探しましょう</p>
            </div>
          ) : (
            <div className="space-y-2">
              {connections.map(conn => (
                <div key={conn.user_id} className="bg-white rounded-2xl shadow-sm border border-gray-100">
                  <Link
                    to={`/profile/${conn.user_id}`}
                    className="flex items-center gap-3 p-3"
                  >
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-base flex-shrink-0"
                      style={{ backgroundColor: conn.node_color || '#6366f1' }}
                    >
                      {conn.name[0]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm text-gray-900 truncate">{conn.name}</p>
                      {conn.company && <p className="text-xs text-gray-500 truncate">{conn.company}</p>}
                      <span className="inline-flex items-center gap-1 mt-0.5">
                        <span
                          className="w-2 h-2 rounded-full inline-block"
                          style={{ backgroundColor: RELATIONSHIP_COLORS[conn.relationship_type] || '#94a3b8' }}
                        />
                        <span className="text-xs text-gray-400">{conn.relationship_type}</span>
                      </span>
                    </div>
                    <svg className="w-4 h-4 text-gray-300 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                  {/* 会った回数 */}
                  <div className="flex items-center justify-between px-3 pb-3 pt-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-gray-400">会った回数</span>
                      <span className="text-xs font-bold text-gray-700">{conn.met_count || 0}回</span>
                      {(conn.met_count || 0) >= 15 && <span className="text-[10px] bg-red-50 text-red-500 font-medium px-1.5 py-0.5 rounded-full">強</span>}
                      {(conn.met_count || 0) >= 6 && (conn.met_count || 0) < 15 && <span className="text-[10px] bg-indigo-50 text-indigo-500 font-medium px-1.5 py-0.5 rounded-full">中</span>}
                      {(conn.met_count || 0) < 6 && (conn.met_count || 0) > 0 && <span className="text-[10px] bg-gray-100 text-gray-400 font-medium px-1.5 py-0.5 rounded-full">弱</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleMet(conn.connection_id, -1)}
                        disabled={!conn.met_count}
                        className="w-7 h-7 rounded-lg bg-gray-100 text-gray-500 font-bold text-base flex items-center justify-center disabled:opacity-30 active:bg-gray-200"
                      >−</button>
                      <button
                        onClick={() => handleMet(conn.connection_id, 1)}
                        className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-600 font-bold text-base flex items-center justify-center active:bg-indigo-200"
                      >＋</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
