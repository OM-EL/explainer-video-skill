import React from 'react';
import {
	Arrow,
	Camera,
	Chip,
	CloudBlocked,
	Counter,
	CrowdGrid,
	Dim,
	E,
	EnclaveChip,
	EnrollRing,
	FaceCloud,
	FaceIDGlyph,
	Glow,
	Meter,
	Note,
	NumberGrid,
	Padlock,
	Polaroid,
	ProfileCard,
	SettingsList,
	ShareSheet,
	TouchIDButton,
	clamp01,
	mix,
	prog,
	tween,
	useCue,
	usePalette,
	useKit,
} from '../../../src/engine';
import {ACCOUNT} from '../../../src/account';

const IR = '#ff4f7a';

/** "That's why a photo of you can't unlock it. A photo is flat. No nose, no eye sockets, no depth." */
export const Photo: React.FC = () => {
	const c = useCue();
	const pal = usePalette();
	const {fonts} = useKit();
	const lock = c.p('unlock', c.sec(0.3));
	const shake = lock > 0 && lock < 1 ? Math.sin(c.frame * 1.6) * 14 * (1 - lock) : 0;
	const edge = c.p('flat', c.sec(0.6), E.inOut);
	const flatMap = c.p('flat', c.sec(0.7));
	const cam = [
		{at: 'unlock', x: 740, y: 700, zoom: 1.3, dur: 0.4},
		{at: 'flat', x: 470, y: 950, zoom: 1.08, dur: 0.45},
		{at: 'nose', x: 480, y: 1200, zoom: 1.14, dur: 0.45},
		{at: 'depth', x: 540, y: 1050, zoom: 1, dur: 0.45},
	];
	const items = [
		{ref: 'nose', label: 'no nose'},
		{ref: 'sockets', label: 'no eye sockets'},
		{ref: 'depth', label: 'no depth'},
	];
	return (
		<Camera keys={cam} drift={0.035}>
			<div style={{position: 'absolute', left: 90, top: 540, ...c.enter("That's", 'pop'), perspective: 1400}}>
				<div style={{transform: `rotateY(${edge * 72}deg)`, transformOrigin: '50% 50%'}}>
					<Polaroid w={420} tilt={-4}>
						<FaceCloud w={372} h={409} mode="ir" yaw={2} dot={1.7} />
					</Polaroid>
				</div>
			</div>
			<div style={{position: 'absolute', left: 640, top: 600, transform: `translateX(${shake}px)`, opacity: clamp01(lock * 2), textAlign: 'center'}}>
				<Padlock size={110} open={0} color={lock > 0.2 ? pal.danger : pal.ink} />
				<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 30, letterSpacing: '0.12em', color: pal.danger, marginTop: 10}}>STAYS LOCKED</div>
			</div>
			{flatMap > 0 && (
				<div style={{position: 'absolute', left: 560, top: 860, opacity: clamp01(flatMap * 2)}}>
					<FaceCloud w={420} h={520} mode="depth" flat={1} yaw={18} dot={1.9} />
					<div style={{textAlign: 'center', fontFamily: fonts.caption, fontWeight: 800, fontSize: 24, letterSpacing: '0.12em', color: pal.muted, marginTop: -10}}>THE PHOTO'S DEPTH MAP</div>
				</div>
			)}
			<div style={{position: 'absolute', left: 100, top: 1180, display: 'flex', flexDirection: 'column', gap: 18}}>
				{items.map((it) => (
					<div key={it.ref} style={c.enter(it.ref, 'left')}>
						<Chip color={pal.danger} size={34} icon={<span>✕</span>}>
							{it.label}
						</Chip>
					</div>
				))}
			</div>
		</Camera>
	);
};

/** "Then a neural network turns that map into numbers, and compares them with the ones it saved when you set it up." */
export const Numbers: React.FC = () => {
	const c = useCue();
	const pal = usePalette();
	const {fonts} = useKit();
	const net = c.p('network', c.sec(0.7));
	const nums = c.p('numbers', c.sec(0.7));
	const saved = c.p('ones', c.sec(0.5));
	const cmp = c.p('compares', c.sec(0.4));
	const ring = c.between('set', 'up@end', E.linear);
	const match = c.p('up', c.sec(0.6));
	const layers = [4, 6, 6, 3];
	const nx = (l: number) => 440 + l * 90;
	const ny = (l: number, i: number) => 760 + (i - (layers[l] - 1) / 2) * 62;
	return (
		<Camera
			keys={[
				{at: 'network', x: 580, y: 780, zoom: 1.35, dur: 0.45},
				{at: 'numbers', x: 820, y: 780, zoom: 1.3, dur: 0.4},
				{at: 'compares', x: 840, y: 1060, zoom: 1.12, dur: 0.4},
				{at: 'saved', x: 540, y: 1280, zoom: 1.15, dur: 0.45},
				{at: 'up', x: 540, y: 1100, zoom: 1, dur: 0.5},
			]}
			drift={0.03}
		>
			<div style={{position: 'absolute', left: 50, top: 540, ...c.enter('Then', 'zoom')}}>
				<FaceCloud w={360} h={460} mode="depth" yaw={-12} dot={1.6} />
			</div>
			<svg style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}} width={1} height={1}>
				{layers.slice(0, -1).flatMap((n, l) =>
					Array.from({length: n}).flatMap((_, i) =>
						Array.from({length: layers[l + 1]}).map((__, j) => {
							const q = clamp01(net * 3 - l * 0.8);
							return <line key={`${l}-${i}-${j}`} x1={nx(l)} y1={ny(l, i)} x2={mix(nx(l), nx(l + 1), q)} y2={mix(ny(l, i), ny(l + 1, j), q)} stroke={pal.accent} strokeOpacity={0.35} strokeWidth={1.5} />;
						}),
					),
				)}
				{layers.flatMap((n, l) =>
					Array.from({length: n}).map((_, i) => <circle key={`n${l}-${i}`} cx={nx(l)} cy={ny(l, i)} r={11 * clamp01(net * 3 - l * 0.6)} fill={pal.accent} />),
				)}
			</svg>
			<div style={{position: 'absolute', left: 760, top: 560, opacity: clamp01(nums * 2)}}>
				<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 22, letterSpacing: '0.14em', color: pal.muted, marginBottom: 10}}>NOW</div>
				<NumberGrid cols={2} rows={8} seed={4} size={30} p={nums} lit={[]} />
			</div>
			{cmp > 0 && (
				<svg style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}} width={1} height={1}>
					<path d={`M 990 700 C 1050 760, 1050 ${mix(760, 1180, cmp)}, 990 ${mix(760, 1240, cmp)}`} fill="none" stroke={pal.warm} strokeWidth={5} strokeLinecap="round" />
					<circle cx={990} cy={mix(760, 1240, cmp)} r={9} fill={pal.warm} />
				</svg>
			)}
			<div style={{position: 'absolute', left: 120, top: 1090, width: 340, height: 340, opacity: clamp01(saved * 2)}}>
				<div style={{position: 'absolute', left: 40, top: 40}}>
					<FaceCloud w={260} h={260} mode="ir" yaw={0} dot={1.4} scale={110} />
				</div>
				<EnrollRing size={340} p={ring} />
			</div>
			<div style={{position: 'absolute', left: 760, top: 1080, opacity: clamp01(saved * 2)}}>
				<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 22, letterSpacing: '0.14em', color: pal.muted, marginBottom: 10}}>SAVED AT SETUP</div>
				<NumberGrid cols={2} rows={8} seed={4.02} size={30} p={saved} lit={[]} />
			</div>
			{match > 0 && (
				<div style={{position: 'absolute', left: 120, top: 1500, ...c.enter('up', 'rise')}}>
					<Meter w={840} value={0.96 * match} label="match" text={match > 0.95 ? 'it’s you ✓' : ''} color={pal.ok} />
				</div>
			)}
			<Note x={540} y={1650} align="center">
				Numbers illustrative
			</Note>
		</Camera>
	);
};

/** "That happens inside a locked part of the chip, the Secure Enclave, and your face data never leaves the phone." */
export const Enclave: React.FC = () => {
	const c = useCue();
	const pal = usePalette();
	const {fonts} = useKit();
	const chip = c.p('That', c.sec(0.5));
	const enc = c.p('Enclave', c.sec(0.4));
	const data = c.p('data', c.sec(0.35));
	const leave = c.between('never', 'leaves@end', E.inOut);
	const block = c.p('leaves', c.sec(0.35));
	const home = c.p('phone', c.sec(0.4));
	const token = c.p('face', c.sec(0.35));
	return (
		<Camera
			keys={[
				{at: 'locked', x: 590, y: 1160, zoom: 1.45, dur: 0.45},
				{at: 'chip', x: 420, y: 1040, zoom: 1.12, dur: 0.4},
				{at: 'Enclave', x: 590, y: 1180, zoom: 1.55, dur: 0.4},
				{at: 'face', x: 560, y: 960, zoom: 1.05, dur: 0.45},
				{at: 'never', x: 760, y: 760, zoom: 1.25, dur: 0.4},
				{at: 'phone', x: 470, y: 1030, zoom: 1.0, dur: 0.45},
			]}
			drift={0.03}
		>
			{token > 0 && (
				<div style={{position: 'absolute', left: 470, top: 1080, opacity: clamp01(token * 2) * (1 - home * 0.6), transform: `translate(${leave * 120}px, ${-leave * 160}px) scale(${mix(0.6, 1, token)})`}}>
					<FaceCloud w={150} h={170} mode="depth" dot={1.1} n={2600} />
				</div>
			)}
			<div style={{position: 'absolute', left: 120, top: 760}}>
				<EnclaveChip size={560} p={chip} enclave={enc} lock={enc} />
			</div>
			<div style={{position: 'absolute', left: 660, top: 470}}>
				<CloudBlocked w={340} p={data} block={block} />
			</div>
			{data > 0 && <Arrow x1={560} y1={1080} x2={mix(560, 760, leave)} y2={mix(1080, 720, leave)} bend={-0.15} p={Math.max(0.05, leave)} color={pal.muted} width={6} dashed />}
			{home > 0 && (
				<div style={{position: 'absolute', left: 80, top: 720, width: 640, height: 640, borderRadius: 60, border: `5px dashed ${pal.ok}`, opacity: home, boxShadow: `0 0 40px ${pal.ok}44`}}>
					<div style={{position: 'absolute', left: 30, top: -56, fontFamily: fonts.caption, fontWeight: 800, fontSize: 28, letterSpacing: '0.14em', color: pal.ok}}>STAYS ON YOUR iPHONE</div>
				</div>
			)}
		</Camera>
	);
};

/** "It even checks that you're paying attention. By default, it only unlocks if your eyes are open and looking at the screen." */
export const Attention: React.FC = () => {
	const c = useCue();
	const toggle = c.p('attention', c.sec(0.4));
	const open = c.p('open', c.sec(0.3));
	const gaze = tween(c.frame, [c.at('looking') - c.lead, c.at('looking') + c.sec(0.4)], [-0.8, 0], E.inOut);
	const scan = c.p('default', c.sec(0.3));
	const ok = c.p('screen', c.sec(0.4));
	return (
		<Camera
			keys={[
				{at: 'checks', x: 620, y: 660, zoom: 1.35, dur: 0.45},
				{at: 'attention', x: 760, y: 680, zoom: 1.6, dur: 0.4},
				{at: 'default', x: 540, y: 1120, zoom: 1.05, dur: 0.5},
				{at: 'open', x: 330, y: 1040, zoom: 1.6, dur: 0.4},
				{at: 'screen', x: 560, y: 1120, zoom: 1.0, dur: 0.45},
			]}
			drift={0.03}
		>
			<div style={{position: 'absolute', left: 130, top: 480, borderRadius: 30, overflow: 'hidden', boxShadow: '0 30px 70px rgba(20,24,40,0.18)', ...c.enter('It', 'rise'), opacity: 1 - c.p('default', c.sec(0.3)) * 0.85}}>
				<SettingsList w={820} path="Accessibility" title="Face ID & Attention" rows={[{label: 'Require Attention for Face ID', on: toggle}]} theme="light" />
			</div>
			<div style={{position: 'absolute', left: 110, top: 880, ...c.enter('default', 'zoom')}}>
				<FaceCloud w={460} h={580} mode="ir" yaw={-4} eyes={open} gaze={gaze} />
			</div>
			<div style={{position: 'absolute', left: 660, top: 980, textAlign: 'center', opacity: clamp01(scan * 2)}}>
				<FaceIDGlyph size={170} scan={scan} ok={ok} frame={c.frame} color="#1b1c22" />
				<div style={{marginTop: 40, marginLeft: 20}}>
					<Padlock size={90} open={ok} color={ok > 0.5 ? '#34C759' : '#1b1c22'} />
				</div>
			</div>
		</Camera>
	);
};

/** "The chance that a random stranger unlocks your iPhone is less than 1 in 1,000,000. With the old fingerprint sensor, it was 1 in 50,000." */
export const Odds: React.FC = () => {
	const c = useCue();
	const pal = usePalette();
	const {fonts} = useKit();
	const crowd = c.p('The', c.sec(1));
	const odd = c.p('stranger', c.sec(0.4));
	const people = c.count('less', '1,000,000@end', 0, 1000000);
	const split = c.p('fingerprint', c.sec(0.6), E.inOut);
	const small = c.p('fingerprint', c.sec(0.7));
	const odd2 = c.p('50,000', c.sec(0.4));
	const fs = mix(1, 0.5, split);
	return (
		<Camera
			keys={[
				{at: 'stranger', x: 890, y: 846, zoom: 2.2, dur: 0.45},
				{at: 'less', x: 540, y: 1000, zoom: 1, dur: 0.5},
				{at: 'old', x: 470, y: 980, zoom: 1.06, dur: 0.5},
				{at: '50,000', x: 540, y: 1000, zoom: 1, dur: 0.45},
			]}
			drift={0.03}
		>
			<div style={{position: 'absolute', left: mix(144, 545, split), top: mix(600, 820, split), transform: `scale(${fs})`, transformOrigin: '0 0'}}>
				<CrowdGrid n={1000} cols={40} dot={12} gap={8} p={crowd} odd={517} oddP={odd} />
				<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 30 / fs * 0.9, letterSpacing: '0.12em', color: pal.ink, marginTop: 24, opacity: clamp01(odd * 2)}}>FACE ID · 1 IN 1,000,000</div>
			</div>
			{split < 0.6 && c.on('less') && (
				<div style={{position: 'absolute', left: 540, top: 1230, transform: 'translateX(-50%)', opacity: 1 - split * 1.6}}>
					<Counter value={Math.round(people)} size={110} label="people" />
				</div>
			)}
			<Note x={540} y={1630} align="center">
				Each dot = 1,000 people · odds: Apple
			</Note>
			{small > 0 && (
				<>
					<div style={{position: 'absolute', left: 150, top: 560, ...c.enter('fingerprint', 'pop')}}>
						<TouchIDButton size={200} scan={odd2} />
					</div>
					<div style={{position: 'absolute', left: 100, top: 840, opacity: clamp01(small * 2)}}>
						<CrowdGrid n={50} cols={10} dot={26} gap={12} p={small} odd={23} oddP={odd2} />
						<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 27, letterSpacing: '0.12em', color: pal.ink, marginTop: 24, opacity: clamp01(odd2 * 2)}}>TOUCH ID · 1 IN 50,000</div>
					</div>
				</>
			)}
		</Camera>
	);
};

/** "The odds of a mix-up are higher for twins, for siblings who look like you, and for kids under 13." */
export const Twins: React.FC = () => {
	const c = useCue();
	const pal = usePalette();
	const tw = c.p('twins', c.sec(0.45));
	const sib = c.p('siblings', c.sec(0.45));
	// the child arrives on "kids", where the camera lands (on "13" the camera would wait on an empty spot)
	const kid = c.p('kids', c.sec(0.45));
	const meter = c.between('higher', 'twins@end', E.outSoft);
	return (
		<Camera
			keys={[
				{at: 'twins', x: 540, y: 760, zoom: 1.15, dur: 0.45},
				{at: 'siblings', x: 290, y: 1300, zoom: 1.3, dur: 0.45},
				{at: 'like', x: 540, y: 1040, zoom: 1.0, dur: 0.4},
				{at: 'kids', x: 790, y: 1320, zoom: 1.35, dur: 0.45},
				{at: '13', x: 540, y: 1080, zoom: 1, dur: 0.5},
			]}
			drift={0.035}
		>
			<div style={{position: 'absolute', left: 90, top: 500, ...c.enter('The', 'pop')}}>
				<FaceCloud w={360} h={450} mode="ir" yaw={14} dot={1.6} />
			</div>
			<div style={{position: 'absolute', left: 630, top: 500, opacity: clamp01(tw * 2), transform: `translateX(${(1 - prog(tw, 0, 1, E.out)) * 80}px)`}}>
				<FaceCloud w={360} h={450} mode="ir" yaw={-14} dot={1.6} variant={{nose: 0.98, eyes: 0.15}} />
			</div>
			<div style={{position: 'absolute', left: 520, top: 680, fontSize: 90, fontWeight: 800, color: pal.warm, opacity: clamp01(tw * 2)}}>≈</div>
			<div style={{position: 'absolute', left: 150, top: 980, opacity: clamp01(meter * 2)}}>
				<Meter w={780} value={0.88 * meter} label="mix-up risk" text={meter > 0.9 ? 'higher' : ''} color={pal.warm} />
			</div>
			<div style={{position: 'absolute', left: 110, top: 1110, opacity: clamp01(sib * 2), transform: `translateY(${(1 - prog(sib, 0, 1, E.out)) * 50}px)`}}>
				<FaceCloud w={320} h={400} mode="ir" yaw={8} dot={1.5} variant={{nose: 0.9, eyes: 0.6, width: 0.96, chin: 1.3}} />
				<div style={{textAlign: 'center', marginTop: -6}}>
					<Chip color={c.on('like') ? pal.warm : pal.muted} variant={c.on('like') ? 'solid' : 'soft'} size={26}>
						{c.on('like') ? 'sibling ≈ you' : 'sibling'}
					</Chip>
				</div>
			</div>
			<div style={{position: 'absolute', left: 640, top: 1150, opacity: clamp01(kid * 2), transform: `translateY(${(1 - prog(kid, 0, 1, E.out)) * 50}px)`}}>
				<FaceCloud w={300} h={360} mode="ir" yaw={-8} dot={1.5} variant={{child: 1}} />
				<div style={{textAlign: 'center', marginTop: -6}}>
					<Chip color={pal.warm} variant="solid" size={26}>
						under 13
					</Chip>
				</div>
			</div>
		</Camera>
	);
};

/** "And it keeps learning your face, so growing a beard won't lock you out." */
export const Learning: React.FC = () => {
	const c = useCue();
	const scan = c.p('learning', c.sec(0.3));
	const beard = c.p('growing', c.sec(1.1), E.inOut);
	const ok = c.p('out', c.sec(0.4));
	const pal = usePalette();
	return (
		<Camera
			keys={[
				{at: 'learning', x: 700, y: 820, zoom: 1.2, dur: 0.45},
				{at: 'beard', x: 470, y: 1180, zoom: 1.55, dur: 0.5},
				{at: 'out', x: 600, y: 980, zoom: 1, dur: 0.45},
			]}
			drift={0.03}
		>
			<div style={{position: 'absolute', left: 160, top: 520, ...c.enter('And', 'zoom')}}>
				<FaceCloud w={620} h={780} mode="ir" yaw={10} beard={beard} />
			</div>
			<div style={{position: 'absolute', left: 820, top: 560, opacity: clamp01(scan * 2)}}>
				<FaceIDGlyph size={130} scan={scan} ok={ok} frame={c.frame} />
			</div>
			<div style={{position: 'absolute', left: 840, top: 1260, opacity: clamp01(ok * 2)}}>
				<Padlock size={80} open={ok} color={pal.ok} />
			</div>
			<div style={{position: 'absolute', left: 540, top: 1360, transform: 'translateX(-50%)', ...c.enter('beard', 'rise')}}>
				<Chip size={30} color={pal.accent}>
					face data updated
				</Chip>
			</div>
		</Camera>
	);
};

/** "So in the dark, Face ID never saw your face. It measured it." */
export const Callback: React.FC = () => {
	const c = useCue();
	const dark = c.p('dark', c.sec(0.6), E.inOut);
	const dots = c.p('face#2', c.sec(0.7), E.outSoft);
	const glyph = c.p('Face', c.sec(0.3));
	const meas = c.p('measured', c.sec(0.7), E.inOut);
	const yaw = tween(c.frame, [c.at('measured') - c.lead, c.at('measured') + c.sec(1.4)], [-20, 28], E.inOut);
	return (
		<Camera
			keys={[
				// low enough that the Face ID glyph (top 470) never rises into the two-line caption
				{at: 'dark', x: 540, y: 870, zoom: 1.2, dur: 0.5},
				{at: 'saw', x: 540, y: 810, zoom: 1.42, dur: 0.45},
				{at: 'measured', x: 540, y: 960, zoom: 1.02, dur: 0.5},
			]}
			drift={0.03}
		>
			<div style={{position: 'absolute', left: 470, top: 470, opacity: clamp01(glyph * 2) * (1 - dots)}}>
				<FaceIDGlyph size={140} scan={glyph} frame={c.frame} />
			</div>
			<Glow x={540} y={980} r={560} color={IR} strength={meas * 0.5} />
			<div style={{position: 'absolute', left: 200, top: 500}}>
				<FaceCloud w={680} h={860} mode="ir" yaw={-20} light={1 - dark * 0.95} />
			</div>
			<div style={{position: 'absolute', left: 200, top: 500, opacity: dots}}>
				<FaceCloud w={680} h={860} mode={meas > 0 ? 'depth' : 'dots'} from="dots" blend={meas} landed={dots} yaw={yaw} />
			</div>
		</Camera>
	);
};

/** "Follow me, and send this to the friend with a twin." */
export const CTA: React.FC = () => {
	const c = useCue();
	const followed = c.p('me', c.sec(0.35));
	const sheet = c.p('send', c.sec(0.4));
	const picked = c.p('friend', c.sec(0.3));
	const sent = c.p('twin', c.sec(0.35));
	return (
		<Camera drift={0.03}>
			<div style={{position: 'absolute', left: 110, top: 490, ...c.enter('Follow', 'rise')}}>
				<Dim p={sheet * 0.8}>
					<ProfileCard w={860} handle={ACCOUNT.handle} name={ACCOUNT.name} bio={ACCOUNT.bio} posts={String(ACCOUNT.postsBefore + 1)} followers={ACCOUNT.followers} following={ACCOUNT.following} avatar={ACCOUNT.avatar ? <img src={ACCOUNT.avatar} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : ACCOUNT.name.charAt(0)} followed={followed} />
				</Dim>
			</div>
			{sheet > 0 && (
				<div style={{position: 'absolute', left: 110, top: 840, opacity: clamp01(sheet * 2), transform: `translateY(${(1 - prog(sheet, 0, 1, E.out)) * 220}px)`}}>
					<ShareSheet w={860} contacts={[{name: 'Sam', color: '#f59e0b'}, {name: 'Lea', color: '#10b981'}, {name: 'Max', color: '#6366f1'}, {name: 'Ivy', color: '#ec4899'}]} pick={1} picked={picked} sent={sent} message="you and your twin, watch this" typed={c.between('friend', 'twin@end', E.linear)} />
				</div>
			)}
		</Camera>
	);
};
