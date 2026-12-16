import React from 'react';
import {
	Bedroom,
	Camera,
	CameraView,
	Chip,
	DotBeam,
	DotWall,
	E,
	FACE,
	FaceCloud,
	FaceIDGlyph,
	Glow,
	LockScreen,
	Note,
	Phone,
	Polaroid,
	Ring,
	ScanLine,
	Spectrum,
	TrueDepthModule,
	clamp01,
	faceToScreen,
	mix,
	phoneSize,
	rand,
	tween,
	useCue,
	usePalette,
	useKit,
} from '../../../src/engine';

const IR = '#ff4f7a';
const at = (o: {x: number; y: number}, dx: number, dy: number) => ({x: o.x + dx, y: o.y + dy});

/** 0 s — a face in the dark, a phone; on "fires" dots fly, on "thousands" they land, on "never" they vanish. */
export const Hook: React.FC = () => {
	const c = useCue();
	const fw = 620;
	const fh = 780;
	const fx = 50;
	const fy = 500;
	const yaw = -28 + c.t * 1.2;
	const scan = c.p('look', c.sec(0.3));
	const pop = c.p('iPhone', c.sec(0.35), E.back);
	const beam = c.between('fires', 'face', E.linear);
	const land = c.p('thousands', c.sec(1.25), E.outSoft);
	const punch = c.p('dots', c.sec(0.3));
	const fade = c.p('never', c.sec(0.5), E.in);
	const one = c.p('one', c.sec(0.35), E.back);
	const ps = phoneSize(290);
	const nose = at(faceToScreen(FACE.nose[0], FACE.nose[1], {w: fw, h: fh, yaw, pitch: -4}), fx, fy);
	return (
		<Camera
			keys={[
				{at: 'iPhone', x: 820, y: 1260, zoom: 1.3, dur: 0.45},
				{at: 'fires', x: 520, y: 1000, zoom: 1.05, dur: 0.45},
				{at: 'dots', x: 400, y: 900, zoom: 1.32, dur: 0.4},
				{at: 'So', x: 540, y: 1040, zoom: 1, dur: 0.45},
				{at: 'one', x: 380, y: 980, zoom: 1.45, dur: 0.4},
			]}
			drift={0.03}
		>
			<div style={{position: 'absolute', left: fx, top: fy}}>
				<FaceCloud w={fw} h={fh} mode="ir" yaw={yaw} pitch={-4} light={0.42} />
			</div>
			<div style={{position: 'absolute', left: fx, top: fy, opacity: 1 - fade * 0.94, filter: punch > 0 && punch < 1 ? `brightness(${1 + Math.sin(punch * Math.PI) * 0.6})` : undefined}}>
				<FaceCloud w={fw} h={fh} mode="dots" yaw={yaw} pitch={-4} landed={land} />
			</div>
			<DotBeam x0={866} y0={1102} box={{x: 180, y: 640, w: 380, h: 520}} p={beam * 1.3} color={IR} />
			<div style={{position: 'absolute', left: 690, top: 1060, transform: `rotate(-14deg) scale(${mix(0.94, 1, pop)})`, transformOrigin: '50% 0%'}}>
				<Phone w={290} time="11:48">
					<LockScreen w={ps.sw} h={ps.sh} time="11:48" date="Saturday 28 November" wallpaper={['#1a1530', '#07060d']} />
					<div style={{position: 'absolute', left: ps.sw / 2 - 30, top: ps.sw * 0.13, opacity: clamp01(scan * 2)}}>
						<FaceIDGlyph size={60} scan={scan} frame={c.frame} />
					</div>
				</Phone>
			</div>
			{one > 0 && (
				<>
					<div style={{position: 'absolute', left: nose.x - 9, top: nose.y - 9, width: 18, height: 18, borderRadius: 9, background: IR, boxShadow: `0 0 24px ${IR}, 0 0 8px ${IR}`, transform: `scale(${one})`}} />
					<Ring cx={nose.x} cy={nose.y} r={48} p={one} color={IR} width={4} />
				</>
			)}
		</Camera>
	);
};

const Eye: React.FC<{size: number; p: number}> = ({size, p}) => (
	<svg width={size} height={size * 0.6} viewBox="0 0 100 60" style={{opacity: clamp01(p * 2)}}>
		<path d="M 4 30 Q 50 -14 96 30 Q 50 74 4 30 Z" fill="#f4f5f7" stroke="#0b0c0f" strokeWidth={3} />
		<circle cx={50} cy={30} r={17} fill="#3a6fd8" />
		<circle cx={50} cy={30} r={8} fill="#0b0c0f" />
		<circle cx={55} cy={25} r={3.5} fill="#fff" />
	</svg>
);

/** "Because they're infrared, a light your eyes can't see." */
export const SpectrumScene: React.FC = () => {
	const c = useCue();
	const pal = usePalette();
	const p = c.p('Because', c.sec(0.6));
	const ir = c.p('infrared', c.sec(0.4));
	const eye = c.p('eyes', c.sec(0.35));
	const cant = c.p("can't", c.sec(0.35));
	return (
		<Camera keys={[{at: 'infrared', x: 840, y: 800, zoom: 1.35, dur: 0.45}, {at: 'eyes', x: 540, y: 980, zoom: 1, dur: 0.45}]} drift={0.04}>
			<div style={{position: 'absolute', left: 70, top: 660}}>
				<Spectrum w={940} p={p} ir={ir} eye={eye} />
			</div>
			<div style={{position: 'absolute', left: 200, top: 1060, ...c.enter('eyes', 'pop')}}>
				<Eye size={300} p={eye} />
			</div>
			{cant > 0 && (
				<svg style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}} width={1} height={1}>
					<line x1={430} y1={1120} x2={mix(430, 760, cant)} y2={mix(1120, 880, cant)} stroke={pal.danger} strokeWidth={6} strokeDasharray="14 12" strokeLinecap="round" />
					<circle cx={760} cy={880} r={34 * cant} fill="none" stroke={pal.danger} strokeWidth={6} />
					<line x1={736} y1={856} x2={784} y2={904} stroke={pal.danger} strokeWidth={6} opacity={cant} />
				</svg>
			)}
			<div style={{position: 'absolute', left: 640, top: 1100, ...c.enter('see', 'rise')}}>
				<Chip color={IR} size={34}>
					invisible to you
				</Chip>
			</div>
		</Camera>
	);
};

/** "And they're not taking a photo of you. They're measuring you." */
export const NotPhoto: React.FC = () => {
	const c = useCue();
	const pal = usePalette();
	const {fonts} = useKit();
	const strike = c.p('you', c.sec(0.35));
	const meas = c.p('measuring', c.sec(0.5));
	const yaw = tween(c.frame, [c.at('measuring'), c.at('measuring') + c.sec(2)], [-35, 25], E.inOut);
	return (
		<Camera keys={[{at: 'photo', x: 300, y: 830, zoom: 1.25, dur: 0.45}, {at: 'measuring', x: 760, y: 860, zoom: 1.12, dur: 0.5}]} drift={0.035}>
			<div style={{position: 'absolute', left: 70, top: 560, ...c.enter('And', 'pop'), opacity: 1 - meas * 0.55}}>
				<Polaroid w={420} tilt={-5}>
					<FaceCloud w={372} h={409} mode="ir" yaw={4} dot={1.7} />
				</Polaroid>
				{strike > 0 && (
					<svg style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}} width={420} height={560}>
						<line x1={-10} y1={-10} x2={mix(-10, 450, strike)} y2={mix(-10, 600, strike)} stroke={pal.danger} strokeWidth={14} strokeLinecap="round" />
					</svg>
				)}
			</div>
			{meas > 0 && (
				<div style={{position: 'absolute', left: 520, top: 520, opacity: clamp01(meas * 2)}}>
					<FaceCloud w={500} h={640} mode="depth" yaw={yaw} />
					<div style={{position: 'absolute', right: -10, top: 120, width: 20, height: 400, borderRadius: 10, background: 'linear-gradient(180deg, rgb(240,70,40), rgb(250,190,40), rgb(160,230,70), rgb(30,200,190), rgb(40,110,230), rgb(48,18,120))'}} />
					<div style={{position: 'absolute', right: 20, top: 100, fontFamily: fonts.caption, fontWeight: 800, fontSize: 22, letterSpacing: '0.14em', color: pal.ink}}>NEAR</div>
					<div style={{position: 'absolute', right: 20, top: 524, fontFamily: fonts.caption, fontWeight: 800, fontSize: 22, letterSpacing: '0.14em', color: pal.ink}}>FAR</div>
				</div>
			)}
		</Camera>
	);
};

/** "Imagine you're in bed with the lights off." */
export const BedroomScene: React.FC = () => {
	const c = useCue();
	const off = c.p('off', c.sec(0.22), E.in);
	return (
		<Camera keys={[{at: 'bed', x: 560, y: 980, zoom: 1.14, dur: 0.5}, {at: 'off', x: 520, y: 1000, zoom: 1.32, dur: 0.35}]} drift={0.03}>
			<div style={{position: 'absolute', left: 70, top: 690, ...c.enter('Imagine', 'zoom')}}>
				<Bedroom w={940} on={1 - off} phoneGlow={0.25 + off * 0.75} />
			</div>
		</Camera>
	);
};

/** "A normal camera would see nothing." */
export const DarkCamera: React.FC = () => {
	const c = useCue();
	const noise = 0.25 + c.p('nothing', c.sec(0.4)) * 0.5;
	const grains = Array.from({length: 240});
	return (
		// the pushes stay low enough that the shutter and modes stay on the stage: a black viewfinder alone reads as an empty stage
		<Camera keys={[{at: 'camera', x: 540, y: 1060, zoom: 1.12, dur: 0.45}, {at: 'nothing', x: 540, y: 1100, zoom: 1.24, dur: 0.5}]} drift={0.04}>
			<div style={{position: 'absolute', left: 230, top: 520, ...c.enter('normal', 'pop')}}>
				<CameraView w={620} h={1040}>
					<div style={{position: 'absolute', inset: 0, background: '#030303'}}>
						<div style={{position: 'absolute', left: 130, top: 120, opacity: 0.05}}>
							<FaceCloud w={360} h={460} mode="ir" dot={1.6} />
						</div>
						{c.on('would') && (
							<div
								style={{
									position: 'absolute',
									left: 310 - 90 + Math.sin(c.t * 2.1) * 60,
									top: 330 - 90 + Math.cos(c.t * 1.7) * 50,
									width: 180,
									height: 180,
									border: '3px solid #FFD60A',
									borderRadius: 6,
									opacity: 0.45 + 0.45 * Math.abs(Math.sin(c.t * 5)),
									transform: `scale(${1.25 - c.p('nothing', c.sec(0.3)) * 0.25})`,
								}}
							/>
						)}
						{grains.map((_, i) => (
							<div key={i} style={{position: 'absolute', left: rand(i + c.frame * 13.1) * 620, top: rand(i * 3 + c.frame * 7.7) * 707, width: 3, height: 3, background: `rgba(255,255,255,${0.12 * noise * rand(i * 5 + c.frame)})`}} />
						))}
					</div>
				</CameraView>
			</div>
			<Note x={540} y={1600} align="center">
				Illustration: a normal camera needs visible light
			</Note>
		</Camera>
	);
};

/** "Face ID doesn't care, because it brings its own light." */
export const OwnLight: React.FC = () => {
	const c = useCue();
	const lit = c.between('care', 'light@end', E.inOut);
	const glyph = c.p('Face', c.sec(0.3));
	const ok = c.p('light', c.sec(0.4));
	return (
		<Camera keys={[{at: 'care', x: 540, y: 900, zoom: 1.18, dur: 0.5}, {at: 'light', x: 540, y: 980, zoom: 1, dur: 0.5}]} drift={0.03}>
			<div style={{position: 'absolute', left: 470, top: 470, opacity: clamp01(glyph * 2)}}>
				<FaceIDGlyph size={140} scan={glyph} ok={ok} frame={c.frame} />
			</div>
			<Glow x={540} y={1640} r={520 * (0.3 + lit)} color={IR} strength={0.25 + lit * 0.9} />
			<div style={{position: 'absolute', left: 200, top: 620, ...c.enter('Face', 'blur')}}>
				<FaceCloud w={680} h={860} mode="ir" yaw={6} light={0.14 + lit * 0.86} />
			</div>
			<div style={{position: 'absolute', left: 540, top: 1390, transform: 'translateX(-50%)', ...c.enter('light', 'rise')}}>
				<Chip color={IR} size={32}>
					infrared view
				</Chip>
			</div>
		</Camera>
	);
};

/** "Next to the front camera are three tiny parts…" */
export const Parts: React.FC = () => {
	const c = useCue();
	const three = c.p('three', c.sec(0.3)) * 0.35;
	const cam = c.p('front', c.sec(0.3));
	const flood = Math.max(three, c.p('illuminator', c.sec(0.3)));
	const dot = Math.max(three, c.p('projector', c.sec(0.3)));
	const ir = Math.max(three, c.p('camera#2', c.sec(0.3)));
	const wash = c.p('washes', c.sec(0.6));
	// the light keeps arriving while the voice finishes "in infrared": two waves run down the beam
	const wave = c.p('face', c.sec(1.5), E.linear);
	const fire = c.between('fires', 'pattern@end', E.linear);
	const land = c.p('pattern', c.sec(0.9), E.outSoft);
	const scan = c.between('reads', 'lands@end', E.linear);
	const landed2 = c.p('lands', c.sec(0.4));
	const top = 500;
	const mw = 940;
	const mh = mw * 0.3;
	const yMid = top + 100 + mh / 2;
	const px = (f: number) => 70 + f * mw;
	return (
		<Camera
			keys={[
				{at: 'front', x: px(0.62), y: yMid, zoom: 1.45, dur: 0.45},
				{at: 'three', x: 540, y: yMid + 80, zoom: 1.05, dur: 0.45},
				{at: 'illuminator', x: px(0.32), y: yMid, zoom: 1.5, dur: 0.4},
				{at: 'washes', x: 540, y: 968, zoom: 1.04, dur: 0.5},
				{at: 'dot', x: px(0.84), y: yMid, zoom: 1.5, dur: 0.5},
				{at: 'fires', x: 560, y: 1000, zoom: 1.0, dur: 0.45},
				{at: 'camera#2', x: px(0.14), y: yMid, zoom: 1.5, dur: 0.4},
				{at: 'reads', x: 540, y: 968, zoom: 1.07, dur: 0.5},
			]}
			drift={0.03}
		>
			<div style={{position: 'absolute', left: 70, top, ...c.enter('Next', 'drop')}}>
				<TrueDepthModule w={mw} cam={cam} flood={flood} dot={dot} ir={ir} />
			</div>
			{wash > 0 && (
				<svg style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}} width={1} height={1}>
					<defs>
						<linearGradient id="wash" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0" stopColor={IR} stopOpacity={0.55 * wash} />
							<stop offset="1" stopColor={IR} stopOpacity={0} />
						</linearGradient>
					</defs>
					<polygon points={`${70 + 0.32 * mw - 20},${yMid} ${70 + 0.32 * mw + 20},${yMid} 760,1640 290,1640`} fill="url(#wash)" />
					{wave > 0 &&
						wave < 1 &&
						[0, 0.5].map((off) => {
							const u = (wave * 1.6 + off) % 1;
							const at = (k: number) => {
								const x0 = 70 + 0.32 * mw;
								const y = yMid + k * (1640 - yMid);
								return [x0 - 20 + k * (290 - (x0 - 20)), x0 + 20 + k * (760 - (x0 + 20)), y];
							};
							const [l0, r0, y0] = at(u);
							const [l1, r1, y1] = at(Math.min(1, u + 0.07));
							return <polygon key={off} points={`${l0},${y0} ${r0},${y0} ${r1},${y1} ${l1},${y1}`} fill={IR} opacity={0.5 * Math.sin(Math.PI * wave) * (1 - u * 0.5)} />;
						})}
				</svg>
			)}
			<div style={{position: 'absolute', left: 310, top: 1000}}>
				<FaceCloud w={460} h={580} mode="ir" yaw={-6 + Math.sin(Math.PI * wave) * 5} light={0.12 + wash * 0.88} dot={1.8} />
			</div>
			<div style={{position: 'absolute', left: 310, top: 1000, opacity: land}}>
				<FaceCloud w={460} h={580} mode="dots" yaw={-6} landed={land} dot={1.9} />
			</div>
			<DotBeam x0={70 + 0.84 * mw} y0={yMid} box={{x: 400, y: 1060, w: 280, h: 440}} p={fire * 1.3} color={IR} n={120} />
			<ScanLine x={310} y={1000} w={460} h={580} p={scan} color={IR} />
			{landed2 > 0 && (
				<div style={{position: 'absolute', left: 540, top: 1610, transform: 'translateX(-50%)', ...c.enter('lands', 'rise')}}>
					<Chip color={IR} variant="solid" size={30}>
						every dot, located
					</Chip>
				</div>
			)}
		</Camera>
	);
};

/** "On a flat wall, the pattern stays even." */
export const Wall: React.FC = () => {
	const c = useCue();
	const pal = usePalette();
	const dots = c.p('On', c.sec(0.5));
	const grid = c.p('even', c.sec(0.4));
	return (
		<Camera keys={[{at: 'wall', x: 540, y: 980, zoom: 1.2, dur: 0.45}, {at: 'even', x: 540, y: 1000, zoom: 1.0, dur: 0.45}]} drift={0.04}>
			<div style={{position: 'absolute', left: 90, top: 560, width: 900, height: 840, borderRadius: 24, background: 'linear-gradient(180deg,#d9dadf,#c3c5cc)', border: `1.5px solid ${pal.panelEdge}`, ...c.enter('On', 'zoom')}}>
				<div style={{position: 'absolute', left: 30, top: 40}}>
					<DotWall w={840} h={760} n={720} p={dots} color={IR} />
				</div>
				{grid > 0 && (
					<svg style={{position: 'absolute', left: 0, top: 0}} width={900} height={840}>
						{Array.from({length: 13}).map((_, i) => (
							<line key={`v${i}`} x1={30 + i * 70} y1={40} x2={30 + i * 70} y2={40 + 760 * grid} stroke="#2563EB" strokeOpacity={0.6} strokeDasharray="6 8" strokeWidth={2.5} />
						))}
						{Array.from({length: 12}).map((_, i) => (
							<line key={`h${i}`} x1={30} y1={40 + i * 70} x2={30 + 840 * grid} y2={40 + i * 70} stroke="#2563EB" strokeOpacity={0.6} strokeDasharray="6 8" strokeWidth={2.5} />
						))}
					</svg>
				)}
				<div style={{position: 'absolute', left: 30, top: -60, fontFamily: 'inherit'}}>
					<Chip size={28} color={pal.muted}>
						a flat wall
					</Chip>
				</div>
			</div>
		</Camera>
	);
};

/** "On your face, it bends around your nose, your cheeks, your eyes. And from that bend… a depth map… a 3D model of your face." */
export const Bends: React.FC = () => {
	const c = useCue();
	const pal = usePalette();
	const {fonts} = useKit();
	const fw = 680;
	const fh = 860;
	const fx = 200;
	const fy = 500;
	const yaw = tween(c.frame, [c.at('3D') - c.lead, c.at('face#2@end')], [-16, 34], E.inOut);
	const blend = c.p('builds', c.sec(0.9), E.inOut);
	const legend = c.p('map', c.sec(0.4));
	const o = {w: fw, h: fh, yaw: -16, pitch: 0};
	const P = (k: keyof typeof FACE) => at(faceToScreen(FACE[k][0], FACE[k][1], o), fx, fy);
	return (
		<Camera
			keys={[
				{at: 'bends', x: 540, y: 1020, zoom: 1.3, dur: 0.45},
				{at: 'cheeks', x: 440, y: 1010, zoom: 1.4, dur: 0.4},
				{at: 'eyes', x: 560, y: 900, zoom: 1.45, dur: 0.4},
				{at: 'bend', x: 540, y: 1000, zoom: 1, dur: 0.5},
				{at: 'map', x: 600, y: 960, zoom: 1.12, dur: 0.5},
			]}
			drift={0.03}
		>
			<div style={{position: 'absolute', left: fx, top: fy, ...c.enter('On', 'zoom')}}>
				<FaceCloud w={fw} h={fh} mode={blend > 0 ? 'depth' : 'dots'} from="dots" blend={blend} yaw={yaw} />
			</div>
			<Ring cx={P('nose').x} cy={P('nose').y} r={70} p={c.p('nose', c.sec(0.35)) * (1 - blend)} color="#ffffff" width={4} />
			<Ring cx={P('cheekL').x} cy={P('cheekL').y} r={62} p={c.p('cheeks', c.sec(0.35)) * (1 - blend)} color="#ffffff" width={4} />
			<Ring cx={P('cheekR').x} cy={P('cheekR').y} r={62} p={c.p('cheeks', c.sec(0.35)) * (1 - blend)} color="#ffffff" width={4} />
			<Ring cx={P('eyeL').x} cy={P('eyeL').y} r={52} p={c.p('eyes', c.sec(0.35)) * (1 - blend)} color="#ffffff" width={4} />
			<Ring cx={P('eyeR').x} cy={P('eyeR').y} r={52} p={c.p('eyes', c.sec(0.35)) * (1 - blend)} color="#ffffff" width={4} />
			{legend > 0 && (
				<div style={{position: 'absolute', left: 960, top: 640, opacity: legend}}>
					<div style={{width: 22, height: 520, borderRadius: 11, background: 'linear-gradient(180deg, rgb(240,70,40), rgb(250,190,40), rgb(160,230,70), rgb(30,200,190), rgb(40,110,230), rgb(48,18,120))'}} />
					<div style={{position: 'absolute', right: 34, top: -6, fontFamily: fonts.caption, fontWeight: 800, fontSize: 22, letterSpacing: '0.14em', color: pal.ink}}>NEAR</div>
					<div style={{position: 'absolute', right: 34, top: 500, fontFamily: fonts.caption, fontWeight: 800, fontSize: 22, letterSpacing: '0.14em', color: pal.ink}}>FAR</div>
				</div>
			)}
			<Note x={540} y={1630} align="center">
				Simplified: the pattern shifts with depth (structured light)
			</Note>
		</Camera>
	);
};
