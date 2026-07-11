import { useRef, useCallback, useEffect, useState } from 'react';
import ForceGraph2D from 'react-force-graph-2d';

const RELATIONSHIP_COLORS = {
  '家族': '#f472b6',
  'ビジネス': '#34d399',
  '地元': '#fbbf24',
  '大学': '#60a5fa',
  'イベント(留学・趣味・活動)': '#a78bfa',
  'バイト・インターン': '#6ee7b7',
  'SNS': '#94a3b8',
  'その他': '#d1d5db',
  '♡': '#ef4444',
};

const DEFAULT_COLOR = '#94a3b8';

const ZONE_COLORS = {
  強: { fill: 'rgba(254, 226, 226, 0.55)', label: 'rgba(239,68,68,0.75)', border: 'rgba(239,68,68,0.25)' },
  普通: { fill: 'rgba(254, 249, 195, 0.55)', label: 'rgba(202,138,4,0.75)', border: 'rgba(234,179,8,0.25)' },
  弱: { fill: 'rgba(219, 234, 254, 0.45)', label: 'rgba(96,165,250,0.75)', border: 'rgba(96,165,250,0.25)' },
};

export default function NetworkGraph({ graphData, focusedNodeId, onNodeClick, baseRadius = 0 }) {
  const fgRef = useRef();
  const containerRef = useRef();
  const [dims, setDims] = useState({ width: 800, height: 600 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      if (width > 0 && height > 0) setDims({ width, height });
    });
    ro.observe(el);
    // 初期サイズ
    const { width, height } = el.getBoundingClientRect();
    if (width > 0) setDims({ width, height });
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!fgRef.current || graphData.nodes.length === 0) return;
    // ノードは fx/fy で固定済みなのでシミュレーション不要
    fgRef.current.d3Force('charge', null);
    fgRef.current.d3Force('link', null);
    fgRef.current.d3Force('center', null);
  }, [graphData]);

  const onRenderFramePre = useCallback((ctx, globalScale) => {
    if (!baseRadius || baseRadius <= 0) return;
    const r = baseRadius;

    // エレガントな軌道リング（塗り潰しなし・細線のみ）
    [
      { ratio: 1.0, opacity: 0.10 },
      { ratio: 0.85, opacity: 0.13 },
      { ratio: 0.625, opacity: 0.16 },
    ].forEach(({ ratio, opacity }) => {
      ctx.beginPath();
      ctx.arc(0, 0, r * ratio, 0, 2 * Math.PI);
      ctx.strokeStyle = `rgba(150, 150, 200, ${opacity})`;
      ctx.lineWidth = 1.2 / globalScale;
      ctx.stroke();
    });

    // ゾーンラベル（控えめ）
    const fontSize = 9 / globalScale;
    ctx.font = `${fontSize}px -apple-system, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    [
      { label: '強', ratio: 0.625, color: 'rgba(200,140,40,0.45)' },
      { label: '普通', ratio: 0.85, color: 'rgba(150,150,185,0.45)' },
      { label: '弱', ratio: 1.0, color: 'rgba(150,150,185,0.38)' },
    ].forEach(({ label, ratio, color }) => {
      ctx.fillStyle = color;
      ctx.fillText(label, r * ratio + 4 / globalScale, 0);
    });
  }, [baseRadius]);

  const imageCacheRef = useRef({});

  useEffect(() => {
    graphData.nodes.forEach(node => {
      if (node.avatar_url && !imageCacheRef.current[node.id]) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          imageCacheRef.current[node.id] = img;
          if (fgRef.current) fgRef.current.refresh();
        };
        img.src = node.avatar_url;
      }
    });
  }, [graphData]);

  const nodeCanvasObject = useCallback((node, ctx, globalScale) => {
    const isCenter = node.id === focusedNodeId;
    const isMe = node.isMe === true;
    const r = (isCenter ? 28 : isMe ? 22 : 16) / globalScale;
    const fontSize = Math.max(10 / globalScale, 2);

    // 強さによるグロー色
    const metCount = node.met_count || 0;
    let glowColor, glowColorFaint, ringStroke;
    if (isCenter) {
      glowColor    = 'rgba(170,150,255,0.90)';
      glowColorFaint = 'rgba(200,185,255,0.50)';
      ringStroke   = 'rgba(190,175,255,0.85)';
    } else if (metCount >= 15) {
      glowColor    = 'rgba(255,165,50,0.90)';
      glowColorFaint = 'rgba(255,200,100,0.50)';
      ringStroke   = 'rgba(255,190,80,0.85)';
    } else if (metCount >= 6) {
      glowColor    = 'rgba(255,200,130,0.75)';
      glowColorFaint = 'rgba(255,220,160,0.40)';
      ringStroke   = 'rgba(240,200,130,0.75)';
    } else {
      glowColor    = 'rgba(195,195,220,0.65)';
      glowColorFaint = 'rgba(210,210,230,0.35)';
      ringStroke   = 'rgba(205,205,225,0.70)';
    }

    const ringRx = r * 1.55;
    const ringRy = r * 0.30;
    const ringOffsetY = r * 0.42;
    const ringW = (isCenter ? 2.5 : 1.8) / globalScale;

    // ── グロー光源（リング下のぼんやり光）
    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 18 / globalScale;
    ctx.beginPath();
    ctx.ellipse(node.x, node.y + ringOffsetY, ringRx * 0.85, ringRy * 0.9, 0, 0, 2 * Math.PI);
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = ringW * 1.5;
    ctx.stroke();
    ctx.restore();

    // ── リング後半（球の後ろ側）
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(node.x, node.y + ringOffsetY, ringRx, ringRy, 0, Math.PI, 2 * Math.PI);
    ctx.strokeStyle = glowColorFaint;
    ctx.lineWidth = ringW;
    ctx.stroke();
    ctx.restore();

    // ── 球体：放射グラデーション
    const grad = ctx.createRadialGradient(
      node.x - r * 0.30, node.y - r * 0.30, r * 0.04,
      node.x + r * 0.08, node.y + r * 0.08, r * 1.05
    );
    grad.addColorStop(0.00, '#ffffff');
    grad.addColorStop(0.45, '#f8f8fc');
    grad.addColorStop(0.80, '#eeeef6');
    grad.addColorStop(1.00, '#e0e0ee');

    ctx.save();
    ctx.shadowColor = 'rgba(140,130,200,0.22)';
    ctx.shadowBlur = 12 / globalScale;
    ctx.beginPath();
    ctx.arc(node.x, node.y, r, 0, 2 * Math.PI);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();

    // ── アバター写真（あれば）
    const img = imageCacheRef.current[node.id];
    if (img) {
      const clipR = r * 0.86;
      ctx.save();
      ctx.beginPath();
      ctx.arc(node.x, node.y, clipR, 0, 2 * Math.PI);
      ctx.clip();
      // 上半分だけ表示（顔寄り）
      ctx.drawImage(img, node.x - clipR, node.y - clipR * 1.1, clipR * 2, clipR * 2.2);
      ctx.restore();
      // 下側をグラデーションでフェードアウト
      const fade = ctx.createRadialGradient(node.x, node.y + r * 0.2, r * 0.3, node.x, node.y + r * 0.2, r * 0.95);
      fade.addColorStop(0, 'rgba(235,235,245,0)');
      fade.addColorStop(1, 'rgba(235,235,245,0.55)');
      ctx.save();
      ctx.beginPath();
      ctx.arc(node.x, node.y, r * 0.86, 0, 2 * Math.PI);
      ctx.fillStyle = fade;
      ctx.fill();
      ctx.restore();
    } else {
      // シルエット（グラデーション色）
      const silColor = isCenter ? '#b8b0f0' : isMe ? '#f0c060' : '#c5c5df';
      ctx.fillStyle = silColor;
      ctx.beginPath();
      ctx.arc(node.x, node.y - r * 0.16, r * 0.30, 0, 2 * Math.PI);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(node.x, node.y + r * 0.48, r * 0.38, r * 0.25, 0, Math.PI, 0);
      ctx.fill();
    }

    // ── リング前半（球の手前側）
    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 8 / globalScale;
    ctx.beginPath();
    ctx.ellipse(node.x, node.y + ringOffsetY, ringRx, ringRy, 0, 0, Math.PI);
    ctx.strokeStyle = ringStroke;
    ctx.lineWidth = ringW;
    ctx.stroke();
    ctx.restore();

    // ── パール（リング右端）
    const px = node.x + ringRx;
    const py = node.y + ringOffsetY;
    const pearlR = (isCenter ? 4 : 2.8) / globalScale;
    const pearlGrad = ctx.createRadialGradient(px - pearlR * 0.3, py - pearlR * 0.3, pearlR * 0.05, px, py, pearlR);
    pearlGrad.addColorStop(0, '#ffffff');
    pearlGrad.addColorStop(1, isCenter ? '#c0b8f8' : metCount >= 6 ? '#f8d090' : '#d8d8ec');
    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 6 / globalScale;
    ctx.beginPath();
    ctx.arc(px, py, pearlR, 0, 2 * Math.PI);
    ctx.fillStyle = pearlGrad;
    ctx.fill();
    ctx.restore();

    // ── 名前ラベル
    const labelY = node.y + r + ringRy + 6 / globalScale;
    const label = isMe ? `${node.name}（自分）` : node.name;
    ctx.font = `${isCenter || isMe ? 'bold ' : ''}${fontSize}px -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const tw = ctx.measureText(label).width;
    const pad = 2.5 / globalScale;
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.fillRect(node.x - tw / 2 - pad, labelY - pad * 0.5, tw + pad * 2, fontSize + pad);
    ctx.fillStyle = isCenter ? '#4338ca' : isMe ? '#92400e' : '#4b5563';
    ctx.fillText(label, node.x, labelY);
  }, [focusedNodeId]);

  const nodePointerAreaPaint = useCallback((node, color, ctx, globalScale) => {
    const radius = (node.id === focusedNodeId ? 24 : 17) / globalScale;
    ctx.beginPath();
    ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
  }, [focusedNodeId]);

  const linkCanvasObject = useCallback((link, ctx, globalScale) => {
    const start = link.source;
    const end = link.target;
    if (typeof start !== 'object' || typeof end !== 'object') return;

    // 通常のリンクは非表示
    if (!link.isPath) return;

    // 経路ハイライト（自分からの最短経路）
    if (link.isPath && !link.relationshipType) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.5 / globalScale;
      ctx.setLineDash([5 / globalScale, 3 / globalScale]);
      ctx.stroke();
      ctx.restore();

      // 矢印的な丸を経路方向に置く
      const midX = (start.x + end.x) / 2;
      const midY = (start.y + end.y) / 2;
      ctx.beginPath();
      ctx.arc(midX, midY, 3 / globalScale, 0, 2 * Math.PI);
      ctx.fillStyle = '#fb923c';
      ctx.fill();
      return;
    }

    // 経路上の既存エッジをオレンジで強調
    if (link.isPath && link.relationshipType) {
      const color = RELATIONSHIP_COLORS[link.relationshipType] || DEFAULT_COLOR;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 4 / globalScale;
      ctx.stroke();
      // 元の色の線を上に重ねる
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2 / globalScale;
      ctx.stroke();
      ctx.restore();

      const midX = (start.x + end.x) / 2;
      const midY = (start.y + end.y) / 2;
      const fontSize = Math.max(9 / globalScale, 2);
      ctx.font = `bold ${fontSize}px -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const text = `＋ ${link.label}`;
      const tw = ctx.measureText(text).width;
      const pad = 2 / globalScale;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillRect(midX - tw/2 - pad, midY - fontSize/2 - pad, tw + pad*2, fontSize + pad*2);
      ctx.fillStyle = color;
      ctx.fillText(text, midX, midY);
      return;
    }

    // 破線（本当に無接続）
    if (link.isPhantom) {
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const ux = dx / dist;
      const uy = dy / dist;

      // 破線
      ctx.save();
      ctx.setLineDash([6 / globalScale, 4 / globalScale]);
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.strokeStyle = '#d1d5db';
      ctx.lineWidth = 1.5 / globalScale;
      ctx.stroke();
      ctx.restore();

      // 線の上に点を3個置く
      const dotR = 3 / globalScale;
      const positions = [0.3, 0.5, 0.7];
      positions.forEach(t => {
        const px = start.x + dx * t;
        const py = start.y + dy * t;
        ctx.beginPath();
        ctx.arc(px, py, dotR, 0, 2 * Math.PI);
        ctx.fillStyle = '#9ca3af';
        ctx.fill();
      });

      // 中央に「未接続」ラベル
      const midX = (start.x + end.x) / 2;
      const midY = (start.y + end.y) / 2;
      const fontSize = Math.max(8 / globalScale, 2);
      ctx.font = `${fontSize}px -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const text = '未接続';
      const tw = ctx.measureText(text).width;
      const pad = 2.5 / globalScale;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillRect(midX - tw/2 - pad, midY - fontSize/2 - pad, tw + pad*2, fontSize + pad*2);
      ctx.fillStyle = '#9ca3af';
      ctx.fillText(text, midX, midY);
      return;
    }

    const color = RELATIONSHIP_COLORS[link.relationshipType] || DEFAULT_COLOR;

    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2 / globalScale;
    ctx.stroke();

    const midX = (start.x + end.x) / 2;
    const midY = (start.y + end.y) / 2;
    const fontSize = Math.max(9 / globalScale, 2);
    ctx.font = `${fontSize}px -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const text = `＋ ${link.label}`;
    const tw = ctx.measureText(text).width;
    const pad = 2 / globalScale;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillRect(midX - tw / 2 - pad, midY - fontSize / 2 - pad, tw + pad * 2, fontSize + pad * 2);
    ctx.fillStyle = color;
    ctx.fillText(text, midX, midY);
  }, []);

  if (graphData.nodes.length === 0) {
    return (
      <div ref={containerRef} className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="w-20 h-20 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-10 h-10 text-indigo-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <p className="text-gray-500 font-medium">まだ繋がりがありません</p>
          <p className="text-gray-400 text-sm mt-1">「検索」タブでユーザーを探しましょう</p>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%' }}>
    <ForceGraph2D
      ref={fgRef}
      width={dims.width}
      height={dims.height}
      graphData={graphData}
      nodeId="id"
      nodeCanvasObject={nodeCanvasObject}
      nodePointerAreaPaint={nodePointerAreaPaint}
      linkCanvasObject={linkCanvasObject}
      onNodeClick={onNodeClick}
      onRenderFramePre={onRenderFramePre}
      backgroundColor="#f8fafc"
      cooldownTicks={10}
      onEngineStop={() => {
        if (fgRef.current) fgRef.current.zoomToFit(500, 50);
      }}
      linkDirectionalParticles={0}
      enableNodeDrag={false}
      minZoom={0.3}
      maxZoom={5}
    />
    </div>
  );
}
