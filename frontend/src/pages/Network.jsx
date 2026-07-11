import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import NetworkGraph from '../components/NetworkGraph';

export default function Network() {
  const { user } = useAuth();
  const [graphData, setGraphData] = useState({ nodes: [], links: [] });
  const [focusedUserId, setFocusedUserId] = useState(user?.id);
  const [focusedUser, setFocusedUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth >= 768);
  const [activeFilters, setActiveFilters] = useState(new Set());
  const [strengthFilter, setStrengthFilter] = useState(null);
  const [baseRadius, setBaseRadius] = useState(0);

  useEffect(() => {
    if (focusedUserId) loadNetwork(focusedUserId);
  }, [focusedUserId]);

  const loadNetwork = async (userId) => {
    setLoading(true);
    try {
      const myId = String(user?.id);
      const focusId = String(userId);
      const isSelf = myId === focusId;

      const [networkRes, userRes] = await Promise.all([
        api.get(`/connections/network/${focusId}`),
        api.get(`/users/${focusId}`),
      ]);
      setFocusedUser(userRes.data);

      const connections = networkRes.data;
      const nodesMap = new Map();
      const linksMap = new Map();

      nodesMap.set(focusId, {
        id: focusId,
        name: userRes.data.name,
        company: userRes.data.company,
        avatar_url: userRes.data.avatar_url,
        node_color: userRes.data.node_color || '#6366f1',
        isCenter: true,
        fx: 0, fy: 0, x: 0, y: 0,
      });

      connections.forEach(conn => {
        const rid = String(conn.requester_id);
        const eid = String(conn.receiver_id);
        const metCount = conn.met_count || 0;
        const connectedToFocus = rid === focusId || eid === focusId;
        if (!nodesMap.has(rid))
          nodesMap.set(rid, { id: rid, name: conn.requester_name, company: conn.requester_company, node_color: conn.requester_node_color || '#6366f1', met_count: connectedToFocus && eid === focusId ? metCount : 0 });
        if (!nodesMap.has(eid))
          nodesMap.set(eid, { id: eid, name: conn.receiver_name, company: conn.receiver_company, node_color: conn.receiver_node_color || '#6366f1', met_count: connectedToFocus && rid === focusId ? metCount : 0 });
        // met_countをfocusノードに直接繋がるノードに設定
        if (connectedToFocus) {
          const neighborId = rid === focusId ? eid : rid;
          const node = nodesMap.get(neighborId);
          if (node) node.met_count = metCount;
        }
        const key = [rid, eid].sort().join('-');
        if (!linksMap.has(key))
          linksMap.set(key, { source: rid, target: eid, label: conn.relationship_type, relationshipType: conn.relationship_type, met_count: metCount });
      });

      if (!isSelf && !nodesMap.has(myId)) {
        const meRes = await api.get(`/users/${myId}`);
        nodesMap.set(myId, {
          id: myId,
          name: meRes.data.name,
          company: meRes.data.company,
          avatar_url: meRes.data.avatar_url,
          node_color: meRes.data.node_color || '#6366f1',
          isSelf: true,
        });
      }

      if (!isSelf) {
        try {
          const pathRes = await api.get(`/connections/path/${focusId}`);
          const pathUsers = pathRes.data.path;
          if (pathUsers && pathUsers.length >= 2) {
            pathUsers.forEach(u => {
              const uid = String(u.id);
              if (!nodesMap.has(uid)) {
                nodesMap.set(uid, { id: uid, name: u.name, company: u.company, node_color: u.node_color || '#6366f1', isPathNode: true });
              } else {
                nodesMap.get(uid).isPathNode = true;
              }
            });
            for (let i = 0; i < pathUsers.length - 1; i++) {
              const a = String(pathUsers[i].id);
              const b = String(pathUsers[i + 1].id);
              const key = [a, b].sort().join('-');
              if (linksMap.has(key)) {
                linksMap.get(key).isPath = true;
              } else {
                linksMap.set(key, { source: a, target: b, label: '', relationshipType: null, isPath: true });
              }
            }
          }
        } catch {}
      }

      const neighbors = Array.from(nodesMap.values()).filter(n => !n.isCenter);
      const meNode = nodesMap.get(myId);
      if (!isSelf && meNode && !meNode.isCenter) {
        meNode.isMe = true;
        const angle = -Math.PI * 0.75;
        const r = Math.max(60, neighbors.length * 18);
        meNode.fx = Math.cos(angle) * r;
        meNode.fy = Math.sin(angle) * r;
        meNode.x = meNode.fx;
        meNode.y = meNode.fy;
      }

      const othersToPlace = neighbors.filter(n => !n.isMe && !n.isCenter);
      const computedBaseRadius = Math.max(80, neighbors.length * 20);
      setBaseRadius(computedBaseRadius);
      const selfAngle = (!isSelf && meNode && !meNode.isCenter) ? -Math.PI * 0.75 : null;

      const getStrengthRadius = (metCount) => {
        const minR = computedBaseRadius * 0.25;
        const maxR = computedBaseRadius;
        const score = Math.min(metCount || 0, 30);
        return maxR - (maxR - minR) * (score / 30);
      };

      othersToPlace.forEach((node, i) => {
        let baseAngle = (2 * Math.PI * i) / othersToPlace.length;
        if (selfAngle !== null) {
          const gap = (2 * Math.PI) / (othersToPlace.length + 1);
          baseAngle = selfAngle + gap * (i + 1);
        }
        const r = getStrengthRadius(node.met_count);
        node.fx = Math.cos(baseAngle) * r;
        node.fy = Math.sin(baseAngle) * r;
        node.x = node.fx;
        node.y = node.fy;
      });

      const centerNode = nodesMap.get(focusId);
      if (centerNode) { centerNode.x = 0; centerNode.y = 0; }

      setGraphData({ nodes: Array.from(nodesMap.values()), links: Array.from(linksMap.values()) });
    } catch {
    } finally {
      setLoading(false);
    }
  };

  const handleNodeClick = (node) => {
    setFocusedUserId(node.id);
    setActiveFilters(new Set());
  };

  const toggleFilter = (type) => {
    setActiveFilters(prev => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  };

  const typeCounts = graphData.links
    .filter(l => l.relationshipType)
    .reduce((acc, l) => {
      acc[l.relationshipType] = (acc[l.relationshipType] || 0) + 1;
      return acc;
    }, {});

  const availableTypes = [...new Set(
    graphData.links.filter(l => l.relationshipType).map(l => l.relationshipType)
  )];

  const getStrengthZone = (metCount) => {
    if ((metCount || 0) >= 15) return '強';
    if ((metCount || 0) >= 6) return '普通';
    return '弱';
  };

  const filteredGraphData = (() => {
    let data = graphData;

    if (activeFilters.size > 0) {
      const visibleLinks = data.links.filter(l => !l.relationshipType || activeFilters.has(l.relationshipType));
      const visibleNodeIds = new Set();
      visibleLinks.forEach(l => {
        visibleNodeIds.add(typeof l.source === 'object' ? l.source.id : l.source);
        visibleNodeIds.add(typeof l.target === 'object' ? l.target.id : l.target);
      });
      data.nodes.forEach(n => { if (n.isCenter || n.isMe) visibleNodeIds.add(n.id); });
      data = { nodes: data.nodes.filter(n => visibleNodeIds.has(n.id)), links: visibleLinks };
    }

    if (strengthFilter) {
      const visibleNodeIds = new Set();
      data.nodes.forEach(n => {
        if (n.isCenter || n.isMe || getStrengthZone(n.met_count) === strengthFilter) {
          visibleNodeIds.add(n.id);
        }
      });
      const visibleLinks = data.links.filter(l => {
        const sid = typeof l.source === 'object' ? l.source.id : l.source;
        const tid = typeof l.target === 'object' ? l.target.id : l.target;
        return visibleNodeIds.has(sid) && visibleNodeIds.has(tid);
      });
      data = { nodes: data.nodes.filter(n => visibleNodeIds.has(n.id)), links: visibleLinks };
    }

    return data;
  })();

  return (
    <div className="flex h-full bg-gray-50 overflow-hidden">
      {/* Sidebar */}
      <div className={`${sidebarOpen ? 'w-64' : 'w-0'} bg-white border-r flex flex-col flex-shrink-0 transition-all duration-300 overflow-hidden`}>
        <div className="px-4 pb-3 border-b" style={{ paddingTop: 'max(1rem, env(safe-area-inset-top, 0px))' }}>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-6 h-6 bg-indigo-600 rounded-md flex items-center justify-center flex-shrink-0">
              <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
              </svg>
            </div>
            <span className="font-bold text-gray-900 text-sm">人脈マップ</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {String(focusedUserId) !== String(user?.id) && (
            <button
              onClick={() => { setFocusedUserId(user.id); setActiveFilters(new Set()); }}
              className="w-full text-left text-xs text-indigo-600 hover:text-indigo-800 mb-3 flex items-center gap-1"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              自分の人脈に戻る
            </button>
          )}

          {focusedUser && (
            <div className="p-3 bg-indigo-50 rounded-xl mb-3">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-full bg-indigo-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                  {focusedUser.name[0]}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sm text-gray-900 truncate">{focusedUser.name}</p>
                  {focusedUser.company && <p className="text-xs text-gray-500 truncate">{focusedUser.company}</p>}
                </div>
              </div>
              <Link to={`/profile/${focusedUser.id}`} className="text-xs text-indigo-600 hover:underline font-medium">
                プロフィールを見る →
              </Link>
            </div>
          )}

          <div className="mt-1">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">関係タイプ</p>
            <div className="grid grid-cols-2 gap-1">
              {Object.entries({
                '家族': '#f472b6', 'ビジネス': '#34d399', '地元': '#fbbf24', '大学': '#60a5fa',
                'イベント(留学・趣味・活動)': '#a78bfa', 'バイト・インターン': '#6ee7b7',
                'SNS': '#94a3b8', 'その他': '#d1d5db', '♡': '#ef4444',
              }).map(([type, color]) => (
                <div key={type} className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
                  <span className="text-xs text-gray-500 truncate">{type}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-gray-400 mt-3">ノードをクリックするとその人の人脈を表示します</p>
          </div>
        </div>
      </div>

      {/* Graph Area */}
      <div className="flex-1 relative overflow-hidden">
        <button
          onClick={() => setSidebarOpen(v => !v)}
          className="absolute left-3 z-10 bg-white border border-gray-200 rounded-xl p-2 shadow-sm hover:bg-gray-50 transition-colors"
          style={{ top: 'max(0.75rem, env(safe-area-inset-top, 0px))' }}
        >
          {sidebarOpen ? (
            <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7M18 19l-7-7 7-7" />
            </svg>
          ) : (
            <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M6 5l7 7-7 7" />
            </svg>
          )}
        </button>

        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-gray-400 text-sm">グラフを読み込み中...</div>
          </div>
        ) : (
          <NetworkGraph
            graphData={filteredGraphData}
            focusedNodeId={String(focusedUserId)}
            onNodeClick={handleNodeClick}
            baseRadius={baseRadius}
          />
        )}

        {!loading && (
          <div className="absolute left-0 right-0 flex justify-center px-4 pointer-events-none" style={{ bottom: '56px' }}>
            <div className="flex gap-2 pointer-events-auto">
              {[
                { zone: '強', bg: '#fee2e2', color: '#ef4444', border: '#fca5a5' },
                { zone: '普通', bg: '#fef9c3', color: '#ca8a04', border: '#fde047' },
                { zone: '弱', bg: '#dbeafe', color: '#3b82f6', border: '#93c5fd' },
              ].map(({ zone, bg, color, border }) => (
                <button
                  key={zone}
                  onClick={() => setStrengthFilter(prev => prev === zone ? null : zone)}
                  className="px-3 py-1.5 rounded-full text-xs font-bold shadow-md border-2 transition-all"
                  style={{
                    backgroundColor: strengthFilter === zone ? color : bg,
                    borderColor: strengthFilter === zone ? color : border,
                    color: strengthFilter === zone ? 'white' : color,
                  }}
                >
                  {zone}
                </button>
              ))}
              {strengthFilter && (
                <button
                  onClick={() => setStrengthFilter(null)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-gray-800 text-white shadow-md"
                >
                  全て
                </button>
              )}
            </div>
          </div>
        )}

        {!loading && availableTypes.length > 0 && (
          <div className="absolute left-0 right-0 flex justify-center px-4 pointer-events-none" style={{ bottom: '16px' }}>
            <div className="flex flex-wrap gap-2 justify-center pointer-events-auto max-w-full">
              {availableTypes.map(type => {
                const active = activeFilters.has(type);
                const color = {
                  '家族': '#f472b6', 'ビジネス': '#34d399', '地元': '#fbbf24', '大学': '#60a5fa',
                  'イベント(留学・趣味・活動)': '#a78bfa', 'バイト・インターン': '#6ee7b7',
                  'SNS': '#94a3b8', 'その他': '#d1d5db', '♡': '#ef4444',
                }[type] || '#94a3b8';
                return (
                  <button
                    key={type}
                    onClick={() => toggleFilter(type)}
                    className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium shadow-md border-2 transition-all"
                    style={{
                      backgroundColor: active ? color : 'white',
                      borderColor: color,
                      color: active ? 'white' : color,
                    }}
                  >
                    <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: active ? 'white' : color }} />
                    {type}
                    <span
                      className="absolute -top-2 -right-2 min-w-[18px] h-[18px] flex items-center justify-center rounded-full text-white text-[10px] font-bold px-1 shadow"
                      style={{ backgroundColor: active ? '#1f2937' : color }}
                    >
                      {typeCounts[type] || 0}
                    </span>
                  </button>
                );
              })}
              {activeFilters.size > 0 && (
                <button onClick={() => setActiveFilters(new Set())} className="px-3 py-1.5 rounded-full text-xs font-medium bg-gray-800 text-white shadow-md">
                  全て表示
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
