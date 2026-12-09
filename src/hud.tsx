import { DEMO_TICKS, clamp, evening, fishKinds, smooth, species, type Species, type State } from './game';
import { bodyPoint, getCamera, getFishingKinematics, projectToScreen } from './motion';

const ink = '#213e4b';
const muted = '#516c75';
const paper = '#edf2ed';
const font = '"Microsoft YaHei", Arial, sans-serif';

function FishMark({ kind, size }: { kind: Species; size: number }) {
  const fish = species[kind];
  const thin = kind === 'smelt';
  return (
    <svg width={size} height={size * 0.46} viewBox="0 0 100 46">
      <path d={thin ? 'M20 23 Q41 15 76 18 Q92 19 96 23 Q88 29 70 29 Q40 30 20 25 L3 33 L9 23 L3 14 Z'
        : 'M18 22 Q33 12 55 12 L51 6 L63 11 Q84 10 96 22 Q85 34 65 35 Q40 36 18 26 L3 35 L8 23 L3 11 Z'}
        fill={fish.color} stroke={fish.accent} strokeWidth="2" />
      {thin ? <path d="M23 24 Q57 20 84 23" fill="none" stroke="#f4fcfa" strokeWidth="2.6" /> :
        kind === 'char' ? [30, 41, 52, 64, 73].map((x, i) =>
          <circle key={x} cx={x} cy={18 + i % 2 * 4} r="2" fill="#faf0cb" />) :
        [29, 39, 49, 59, 69].map(x => <ellipse key={x} cx={x} cy="21" rx="2.8" ry="5.8" fill="#596a76" />)}
      <circle cx="85" cy="21" r="2.3" fill={ink} />
    </svg>
  );
}

export function Hud({ s, demo, width = 1280, height = 720 }: {
  s: State; demo: boolean; width?: number; height?: number;
}) {
  const sc = width / 1280;
  const px = (n: number) => Math.round(n * sc);
  const age = s.frame - s.since;
  const info = species[s.target];
  const total = fishKinds.reduce((sum, k) => sum + s.caught[k], 0);
  const title = demo ? smooth((s.frame - 3) / 16) * (1 - smooth((s.frame - 65) / 19)) : 0;
  const caught = s.phase === 'catch';
  const showGauge = s.phase === 'bite' || s.phase === 'reel';
  let gauge = [0, 0];
  if (showGauge) {
    const float = getFishingKinematics(s, bodyPoint(s, 0.4, 1.3, 0.7)).floatPos;
    const [x, y] = projectToScreen(float, getCamera(s), width, height);
    gauge = [clamp(x, px(36), width - px(36)), clamp(y - px(38), px(48), height - px(75))];
  }
  const hints = {
    row: '方向键划船 · 按住空格蓄力，松手抛竿 · H 操作',
    aim: age < 21 ? '近投 · 冰缘浅水' : age < 32 ? '中投 · 溪口洄水' : '远投 · 青石深槽',
    cast: '', wait: '等漂下沉 · X 收回', bite: '咬钩了 · 按住空格提竿',
    reel: '保持收线', lift: '', catch: '', miss: s.miss,
  };
  const panel = { backgroundColor: paper, color: ink, fontFamily: font,
    border: sc + 'px solid #a2b6b6', borderRadius: px(8),
    boxShadow: '0 5px 18px rgba(13, 39, 47, 0.24)' };
  const pad = px(18);
  return (
    <>
      <svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}>
        {Array.from({ length: 34 }, (_, i) => {
          const t = s.frame / 30;
          const layer = (i % 4) / 3;
          const x = ((i * 0.618034 + t * (0.012 + layer * 0.012) + 0.009 * Math.sin(t + i)) % 1 + 1) % 1;
          const y = (i * 0.414214 + t * (0.049 + layer * 0.065)) % 1;
          return <circle key={i} cx={x * width} cy={y * height} r={(0.7 + layer * 1.3) * sc}
            fill="#f4fcff" opacity={0.30 + layer * 0.45} />;
        })}
      </svg>

      {title > 0.01 && <div style={{ position: 'absolute', left: px(70), bottom: px(102),
        opacity: title, color: '#f5faf5', fontFamily: font, textShadow: '0 2px 10px #173039' }}>
        <div style={{ fontFamily: font, fontSize: px(53), fontWeight: 700, letterSpacing: px(5) }}>雪汀冬钓</div>
        <div style={{ fontFamily: font, fontSize: px(14), letterSpacing: px(3), marginTop: px(3) }}>SLACKWATER · WINTER INLET</div>
      </div>}
      {!demo && !s.journal && <div style={{ ...panel, position: 'absolute', top: pad, right: pad,
        fontSize: px(15), padding: px(8) }}>{evening(s.frame) > 0.48 ? '雪湾薄暮' : '冬日浅湾'} · J 图鉴</div>}
      {showGauge && <div style={{ position: 'absolute', left: gauge[0] - px(24), top: gauge[1] - px(24) }}>
        <svg width={px(48)} height={px(48)} viewBox="0 0 48 48">
          <circle cx="24" cy="24" r="18" fill="none" stroke="#263f49" strokeWidth="5" />
          <circle cx="24" cy="24" r="18" fill="none" stroke={s.slack > 8 ? '#de865b' : '#f1d496'}
            strokeWidth="3.2" strokeLinecap="round" strokeDasharray={s.phase === 'bite' ? '113 113' : (113 * s.reel) + ' 113'}
            transform="rotate(-90 24 24)" />
          {s.phase === 'bite' && <path d="M24 13 L24 26 M24 30 L24 34" stroke="#fff4d6" strokeWidth="4" />}
        </svg>
      </div>}
      {caught && !s.journal && <div style={{ ...panel, position: 'absolute', left: px(56), top: px(289),
        width: px(292), padding: px(18), opacity: smooth(age / 9) * (1 - smooth((age - 76) / 15)) }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <FishMark kind={s.target} size={px(68)} />
          <span style={{ color: muted, fontFamily: font, fontSize: px(13) }}>{info.habitat}</span>
        </div>
        <div style={{ marginTop: px(9), display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <span style={{ fontFamily: font, fontSize: px(30), fontWeight: 700 }}>{info.name}</span>
          <span style={{ fontFamily: font, fontSize: px(20), color: info.accent }}>{s.size} cm</span>
        </div>
        <div style={{ fontFamily: font, fontSize: px(13), color: muted, marginTop: px(3) }}>{info.sub} {s.isRecord ? ' · 本次纪录' : ''}</div>
        <div style={{ borderTop: sc + 'px solid #b6c8c7', marginTop: px(10), paddingTop: px(9),
          fontSize: px(14), lineHeight: 1.45 }}>{info.note}</div>
      </div>}
      {!demo && !s.help && !s.journal && hints[s.phase] && (s.phase !== 'row' || !s.used) &&
        <div style={{ position: 'absolute', bottom: px(34), width, textAlign: 'center', fontFamily: font }}>
          <span style={{ ...panel, fontSize: px(16), padding: px(9) }}>{hints[s.phase]}</span>
        </div>}
      {s.help && !s.journal && <div style={{ ...panel, position: 'absolute', left: pad, top: pad, padding: pad, fontSize: px(15) }}>
        <div style={{ fontWeight: 700, marginBottom: px(8) }}>垂钓手记</div>
        <div style={{ fontFamily: font }}>W / S 或 ↑ ↓ 划船，A / D 或 ← → 转向</div>
        <div style={{ fontFamily: font }}>按住空格蓄力；松开时决定近、中、远投</div>
        <div style={{ fontFamily: font }}>看漂下沉后按住空格收线，X 提前收回</div>
        <div style={{ fontFamily: font }}>J / Tab 图鉴 · H 收起说明</div>
      </div>}
      {total > 0 && !s.journal && !caught && <div style={{ ...panel, position: 'absolute',
        right: px(34), bottom: px(88), padding: px(8), fontSize: px(14) }}>鱼获 {total} 条</div>}
      {s.journal && <div style={{ ...panel, position: 'absolute', left: px(50), top: px(145), width: px(335), padding: pad }}>
        <div style={{ fontFamily: font, fontSize: px(24), fontWeight: 700 }}>冬湾鱼获图鉴</div>
        {fishKinds.map(kind => <div key={kind} style={{ display: 'flex', alignItems: 'center', gap: px(12),
          borderTop: sc + 'px solid #b6c8c7', marginTop: px(12), paddingTop: px(10) }}>
          <FishMark kind={kind} size={px(57)} />
          <div><div style={{ fontFamily: font, fontSize: px(17), fontWeight: 700 }}>{species[kind].name}</div>
            <div style={{ fontFamily: font, fontSize: px(12), color: muted }}>{species[kind].habitat}</div></div>
          <span style={{ fontFamily: font, fontSize: px(13), color: muted, marginLeft: 'auto' }}>
            {s.caught[kind] ? s.caught[kind] + ' 条 · ' + s.best[kind] + ' cm' : '待发现'}</span>
        </div>)}
        {!demo && <div style={{ color: muted, fontFamily: font, fontSize: px(12), marginTop: px(12) }}>J / Tab 收起</div>}
      </div>}
      {demo && s.frame > DEMO_TICKS-25 && <div style={{ position: 'absolute', top: 0, left: 0, width, height,
        backgroundColor: '#172d39', opacity: smooth((s.frame - (DEMO_TICKS-25)) / 24) }} />}
    </>
  );
}
